import { createHmac } from "node:crypto";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { MockPaymentProvider } from "@/lib/payments/mock";
import { MonimePaymentProvider } from "@/lib/payments/monime";
import { PaymentProviderError, type CreateCheckoutInput } from "@/lib/payments/types";

/** Placeholder credentials: nothing here is a real Monime value and no request leaves the test. */
const CONFIG = {
  baseUrl: "https://monime.invalid/",
  accessToken: "test-access-token",
  spaceId: "test-space",
  webhookSecret: "test-webhook-secret",
};
const provider = new MonimePaymentProvider(CONFIG);

const fetchMock = vi.fn<typeof fetch>();
const reply = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
const lastCall = () => {
  const [url, init] = fetchMock.mock.calls.at(-1)!;
  return {
    url: String(url),
    init: init!,
    headers: init!.headers as Record<string, string>,
    body: init!.body ? (JSON.parse(String(init!.body)) as Record<string, unknown>) : undefined,
  };
};

beforeEach(() => {
  fetchMock.mockReset();
  vi.stubGlobal("fetch", fetchMock);
});
afterEach(() => {
  vi.unstubAllGlobals();
});

const INPUT: CreateCheckoutInput = {
  attemptReference: "PA-1035-1",
  orderReference: "MF-1035",
  amount: 40_000,
  currency: "SLE",
  description: "Payment for order MF-1035",
  idempotencyKey: "idem-123",
  returnUrl: "https://shop.invalid/api/payments/return?attempt=PA-1035-1",
  cancelUrl: "https://shop.invalid/api/payments/return?attempt=PA-1035-1&cancelled=1",
};

describe("Monime checkout sessions", () => {
  it("creates a hosted checkout for exactly the requested amount", async () => {
    fetchMock.mockResolvedValue(
      reply({
        success: true,
        result: {
          id: "scs_1",
          status: "pending",
          redirectUrl: "https://checkout.monime.invalid/scs_1",
          expireTime: "2027-01-13T09:30:00Z",
        },
      }),
    );
    const session = await provider.createCheckout(INPUT);
    expect(session).toEqual({
      sessionId: "scs_1",
      redirectUrl: "https://checkout.monime.invalid/scs_1",
      expiresAt: new Date("2027-01-13T09:30:00Z"),
    });
    const call = lastCall();
    expect(call.url).toBe("https://monime.invalid/v1/checkout-sessions");
    expect(call.init.method).toBe("POST");
    expect(call.body).toMatchObject({
      reference: "PA-1035-1",
      successUrl: INPUT.returnUrl,
      cancelUrl: INPUT.cancelUrl,
      metadata: { order_ref: "MF-1035", attempt_ref: "PA-1035-1" },
      lineItems: [{ type: "custom", price: { currency: "SLE", value: 40_000 }, quantity: 1 }],
    });
  });

  it("authenticates with the space and sends the idempotency key", async () => {
    fetchMock.mockResolvedValue(
      reply({
        success: true,
        result: { id: "scs_1", status: "pending", redirectUrl: "https://x.invalid" },
      }),
    );
    await provider.createCheckout(INPUT);
    expect(lastCall().headers).toMatchObject({
      Authorization: "Bearer test-access-token",
      "Monime-Space-Id": "test-space",
      "Idempotency-Key": "idem-123",
      "Content-Type": "application/json",
    });
    expect(lastCall().init.cache).toBe("no-store");
  });

  it("leaves the expiry open when Monime does not give one", async () => {
    fetchMock.mockResolvedValue(
      reply({
        success: true,
        result: { id: "scs_1", status: "pending", redirectUrl: "https://x.invalid" },
      }),
    );
    expect((await provider.createCheckout(INPUT)).expiresAt).toBeUndefined();
  });

  it("fails when Monime returns no checkout URL", async () => {
    fetchMock.mockResolvedValue(
      reply({ success: true, result: { id: "scs_1", status: "pending" } }),
    );
    await expect(provider.createCheckout(INPUT)).rejects.toThrow(
      new PaymentProviderError("Monime did not return a checkout URL."),
    );
  });

  it("reports a refused request by its reason code only, never the credentials", async () => {
    fetchMock.mockResolvedValue(
      reply(
        { success: false, error: { code: 401, reason: "unauthorized", message: "Bad token" } },
        401,
      ),
    );
    const error = await provider.createCheckout(INPUT).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(PaymentProviderError);
    expect((error as Error).message).toBe("Monime request failed (401: unauthorized).");
    expect((error as Error).message).not.toContain(CONFIG.accessToken);
  });

  it.each([
    ["a non-JSON body", new Response("<html>Bad gateway</html>", { status: 502 }), "(502)"],
    ["success without a result", reply({ success: true }), "(200)"],
    ["an explicit failure on HTTP 200", reply({ success: false }), "(200)"],
  ])("treats %s as a failure", async (_label, response, code) => {
    fetchMock.mockResolvedValue(response);
    await expect(provider.createCheckout(INPUT)).rejects.toThrow(`Monime request failed ${code}.`);
  });
});

describe("Monime session state", () => {
  it("reads the status and the amount from Monime's own record", async () => {
    fetchMock.mockResolvedValue(
      reply({
        success: true,
        result: {
          id: "scs 1/x",
          status: "completed",
          lineItems: { data: [{ price: { currency: "SLE", value: 20_000 }, quantity: 2 }] },
        },
      }),
    );
    expect(await provider.getSessionState("scs 1/x")).toEqual({
      state: "completed",
      amount: 40_000,
      currency: "SLE",
    });
    const call = lastCall();
    expect(call.url).toBe("https://monime.invalid/v1/checkout-sessions/scs%201%2Fx");
    expect(call.init.method).toBe("GET");
    expect(call.init.body).toBeUndefined();
    expect(call.headers).not.toHaveProperty("Content-Type");
  });

  it("reports no amount when Monime does not include one", async () => {
    fetchMock.mockResolvedValue(
      reply({ success: true, result: { id: "scs_1", status: "pending" } }),
    );
    expect(await provider.getSessionState("scs_1")).toEqual({
      state: "pending",
      amount: undefined,
      currency: undefined,
    });
  });

  it("assumes a quantity of one when none is given", async () => {
    fetchMock.mockResolvedValue(
      reply({
        success: true,
        result: {
          id: "scs_1",
          status: "completed",
          lineItems: { data: [{ price: { currency: "SLE", value: 40_000 } }] },
        },
      }),
    );
    expect((await provider.getSessionState("scs_1")).amount).toBe(40_000);
  });
});

describe("Monime webhooks", () => {
  const signed = (body: string, secret = CONFIG.webhookSecret) => {
    const t = Math.floor(Date.now() / 1000);
    const v1 = createHmac("sha256", secret).update(`${t}_${body}`).digest("base64");
    return new Headers({ "monime-signature": `t=${t},v1=${v1}` });
  };
  const payload = (name: string, over: object = {}) =>
    JSON.stringify({ event: { id: "evt_1", name }, object: { id: "scs_1" }, ...over });
  const completedSession = (status = "completed") =>
    reply({
      success: true,
      result: {
        id: "scs_1",
        status,
        lineItems: { data: [{ price: { currency: "SLE", value: 40_000 }, quantity: 1 }] },
      },
    });

  it("rejects an unsigned request without reading it or calling Monime", async () => {
    const result = await provider.parseWebhook(
      payload("checkout_session.completed"),
      new Headers(),
    );
    expect(result).toEqual({ ok: false, status: 401, reason: "Invalid signature." });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("rejects a request signed with the wrong secret", async () => {
    const body = payload("checkout_session.completed");
    const result = await provider.parseWebhook(body, signed(body, "attacker-secret"));
    expect(result).toMatchObject({ ok: false, status: 401 });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("rejects a body that was altered after signing", async () => {
    const body = payload("checkout_session.completed");
    const result = await provider.parseWebhook(body.replace("scs_1", "scs_2"), signed(body));
    expect(result).toMatchObject({ ok: false, status: 401 });
  });

  it("rejects a correctly signed body that is not JSON", async () => {
    const body = "not json";
    expect(await provider.parseWebhook(body, signed(body))).toEqual({
      ok: false,
      status: 400,
      reason: "Body is not valid JSON.",
    });
  });

  it.each([
    [
      "no event id",
      JSON.stringify({ event: { name: "checkout_session.completed" }, object: { id: "s" } }),
    ],
    ["no event name", JSON.stringify({ event: { id: "evt_1" }, object: { id: "s" } })],
    [
      "no session id",
      JSON.stringify({ event: { id: "evt_1", name: "checkout_session.completed" } }),
    ],
  ])("rejects a signed payload with %s", async (_label, body) => {
    expect(await provider.parseWebhook(body, signed(body))).toEqual({
      ok: false,
      status: 400,
      reason: "Unexpected payload shape.",
    });
  });

  it("takes the paid amount from Monime's session record, never from the webhook body", async () => {
    fetchMock.mockResolvedValue(completedSession());
    // The body claims a different amount; it must be ignored.
    const body = payload("checkout_session.completed", { data: { amount: 1 } });
    const result = await provider.parseWebhook(body, signed(body));
    expect(result).toMatchObject({
      ok: true,
      event: {
        provider: "monime",
        eventId: "evt_1",
        type: "succeeded",
        sessionId: "scs_1",
        providerRef: "scs_1",
        amount: 40_000,
        currency: "SLE",
      },
    });
    expect(lastCall().url).toBe("https://monime.invalid/v1/checkout-sessions/scs_1");
  });

  it("does not report a success when Monime says the session is not completed", async () => {
    fetchMock.mockResolvedValue(completedSession("pending"));
    const body = payload("checkout_session.completed");
    expect(await provider.parseWebhook(body, signed(body))).toMatchObject({
      ok: true,
      event: null,
    });
  });

  it.each([
    ["checkout_session.cancelled", "cancelled"],
    ["checkout_session.expired", "expired"],
  ])("maps %s to a %s event without an amount", async (name, type) => {
    const body = payload(name);
    const result = await provider.parseWebhook(body, signed(body));
    expect(result).toMatchObject({ ok: true, event: { type, sessionId: "scs_1" } });
    if (result.ok) expect(result.event).not.toHaveProperty("amount");
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("acknowledges event types it does not handle, with no event to apply", async () => {
    const body = payload("payout.completed");
    const result = await provider.parseWebhook(body, signed(body));
    expect(result).toMatchObject({ ok: true, event: null });
    if (result.ok) expect(result.raw).toMatchObject({ event: { name: "payout.completed" } });
  });
});

describe("refunds", () => {
  it("are not supported through Monime's API", async () => {
    expect(await provider.requestRefund()).toEqual({ status: "unsupported" });
    expect(fetchMock).not.toHaveBeenCalled();
  });
});

describe("the simulated demo provider", () => {
  const mock = new MockPaymentProvider();

  it("is named mock so its payments can never be mistaken for Monime's", () => {
    expect(mock.name).toBe("mock");
    expect(provider.name).toBe("monime");
  });

  it("opens a local checkout page and never contacts a network", async () => {
    const session = await mock.createCheckout(INPUT);
    expect(session.sessionId).toMatch(/^mock_sess_[0-9a-f]{20}$/);
    expect(session.redirectUrl).toBe(`/checkout/mock/${session.sessionId}`);
    expect(session.expiresAt!.getTime()).toBeGreaterThan(Date.now());
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("gives every checkout its own session id", async () => {
    const a = await mock.createCheckout(INPUT);
    const b = await mock.createCheckout(INPUT);
    expect(a.sessionId).not.toBe(b.sessionId);
  });

  it("has no remote state and accepts no webhooks", async () => {
    expect(await mock.getSessionState()).toEqual({ state: "pending" });
    expect(await mock.parseWebhook()).toMatchObject({ ok: false, status: 400 });
  });

  it("simulates a completed refund with a reference", async () => {
    const result = await mock.requestRefund({ providerRef: "refund_abcdefgh" });
    expect(result.status).toBe("completed");
    expect(result.reference).toMatch(/^mock_refund_abcdefgh_/);
  });
});
