import { createHmac } from "node:crypto";
import { describe, expect, it } from "vitest";
import { verifyMonimeSignature } from "@/lib/payments/monime";

const SECRET = "whsec_test_only_not_a_real_secret";
const NOW = 1_800_000_000;
const BODY = JSON.stringify({
  event: { id: "evt_1", name: "checkout_session.completed" },
  object: { id: "scs_1" },
});

const sign = (body: string, t: number, secret = SECRET) =>
  createHmac("sha256", secret).update(`${t}_${body}`).digest("base64");
const header = (t: number, v1: string) => `t=${t},v1=${v1}`;
const verify = (body: string, h: string | null, secret = SECRET, now = NOW) =>
  verifyMonimeSignature(body, h, secret, now);

describe("Monime webhook signature", () => {
  it("accepts a correctly signed, fresh request", () => {
    expect(verify(BODY, header(NOW, sign(BODY, NOW)))).toBe(true);
  });

  it("tolerates whitespace around the header parts", () => {
    expect(verify(BODY, ` t=${NOW} , v1=${sign(BODY, NOW)} `)).toBe(true);
  });

  it("rejects a body that was altered after signing", () => {
    const tampered = BODY.replace("scs_1", "scs_2");
    expect(verify(tampered, header(NOW, sign(BODY, NOW)))).toBe(false);
  });

  it("rejects a signature made with a different secret", () => {
    expect(verify(BODY, header(NOW, sign(BODY, NOW, "another-secret")))).toBe(false);
    expect(verify(BODY, header(NOW, sign(BODY, NOW)), "another-secret")).toBe(false);
  });

  it("rejects a timestamp that was changed without re-signing", () => {
    expect(verify(BODY, header(NOW - 10, sign(BODY, NOW)))).toBe(false);
  });

  it("accepts a request up to five minutes old and rejects anything older", () => {
    expect(verify(BODY, header(NOW - 300, sign(BODY, NOW - 300)))).toBe(true);
    expect(verify(BODY, header(NOW - 301, sign(BODY, NOW - 301)))).toBe(false);
  });

  it("accepts up to a minute of clock skew and rejects timestamps further ahead", () => {
    expect(verify(BODY, header(NOW + 60, sign(BODY, NOW + 60)))).toBe(true);
    expect(verify(BODY, header(NOW + 61, sign(BODY, NOW + 61)))).toBe(false);
  });

  it("rejects a missing header", () => {
    expect(verify(BODY, null)).toBe(false);
    expect(verify(BODY, "")).toBe(false);
  });

  it.each([
    ["no timestamp", `v1=${sign(BODY, NOW)}`],
    ["no signature", `t=${NOW}`],
    ["an empty signature", `t=${NOW},v1=`],
    ["a non-numeric timestamp", `t=yesterday,v1=${sign(BODY, NOW)}`],
    ["a fractional timestamp", `t=${NOW}.5,v1=${sign(BODY, NOW)}`],
    ["free text", "not a signature header"],
    ["the wrong scheme", `t=${NOW},v0=${sign(BODY, NOW)}`],
  ])("rejects a header with %s", (_label, value) => {
    expect(verify(BODY, value)).toBe(false);
  });

  it("rejects a signature of the wrong length or encoding", () => {
    expect(verify(BODY, header(NOW, sign(BODY, NOW).slice(0, 20)))).toBe(false);
    expect(verify(BODY, header(NOW, "!!!not-base64!!!"))).toBe(false);
    const hex = createHmac("sha256", SECRET).update(`${NOW}_${BODY}`).digest("hex");
    expect(verify(BODY, header(NOW, hex))).toBe(false);
  });

  it("uses the current time when none is supplied", () => {
    const t = Math.floor(Date.now() / 1000);
    expect(verifyMonimeSignature(BODY, header(t, sign(BODY, t)), SECRET)).toBe(true);
    expect(verifyMonimeSignature(BODY, header(NOW, sign(BODY, NOW)), SECRET)).toBe(false);
  });
});
