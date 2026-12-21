import { describe, expect, it } from "vitest";
import { parseEnv } from "@/config/env";
import { onlinePaymentsOpen } from "@/lib/payments";
import { sameDatabase } from "../../scripts/database/live-shared";

const live = {
  APP_MODE: "live",
  PAYMENT_MODE: "monime",
  DATABASE_URL: "postgres://u:p@db.example:5432/postgres",
  SESSION_SECRET: "x".repeat(40),
  NEXT_PUBLIC_SUPABASE_URL: "https://example.supabase.co",
  NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "sb_publishable_x",
  MONIME_ACCESS_TOKEN: "mon_x",
  MONIME_SPACE_ID: "spc-x",
  MONIME_WEBHOOK_SECRET: "whsec",
};

describe("going live", () => {
  it("starts live mode without the unused Supabase secret key and storage bucket", () => {
    expect(parseEnv(live).isLive).toBe(true);
  });

  it("keeps online payment closed until ENABLE_LIVE_PAYMENTS is true", () => {
    expect(onlinePaymentsOpen(parseEnv(live))).toBe(false);
    expect(onlinePaymentsOpen(parseEnv({ ...live, ENABLE_LIVE_PAYMENTS: "false" }))).toBe(false);
    expect(onlinePaymentsOpen(parseEnv({ ...live, ENABLE_LIVE_PAYMENTS: "true" }))).toBe(true);
  });

  it("leaves the demo's simulated payments open", () => {
    expect(onlinePaymentsOpen(parseEnv({}))).toBe(true);
  });

  it("recognises the same database behind different spellings", () => {
    const pooler = "postgresql://postgres.abc:pw@aws-1-eu-west-1.pooler.supabase.com:6543/postgres";
    expect(sameDatabase(pooler, pooler.replace("pw", "other"))).toBe(true);
    expect(sameDatabase(pooler, pooler.replace("postgres.abc", "postgres.xyz"))).toBe(false);
  });
});

describe("Monime base URL", () => {
  it("accepts the API root with or without /v1", async () => {
    const { normaliseMonimeBaseUrl } = await import("@/lib/payments/monime");
    for (const url of [
      "https://api.monime.io",
      "https://api.monime.io/",
      "https://api.monime.io/v1",
      " https://api.monime.io/v1/ ",
    ])
      expect(normaliseMonimeBaseUrl(url)).toBe("https://api.monime.io");
  });
});
