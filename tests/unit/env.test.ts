import { describe, expect, it } from "vitest";
import { ConfigurationError, LIVE_REQUIRED, parseEnv } from "@/config/env";

const LIVE: Record<string, string> = {
  APP_MODE: "live",
  PAYMENT_MODE: "monime",
  ENABLE_LIVE_PAYMENTS: "true",
  DATABASE_URL: "postgres://example.test/db",
  SESSION_SECRET: "0123456789abcdef0123456789abcdef",
  NEXT_PUBLIC_SUPABASE_URL: "https://example.test",
  NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "placeholder-publishable",
  SUPABASE_SECRET_KEY: "placeholder-secret",
  SUPABASE_STORAGE_BUCKET: "bucket",
  MONIME_ACCESS_TOKEN: "placeholder-token",
  MONIME_SPACE_ID: "placeholder-space",
  MONIME_WEBHOOK_SECRET: "placeholder-webhook",
};

describe("environment configuration", () => {
  it("defaults to demo mode with simulated payments and the embedded database", () => {
    expect(parseEnv({})).toMatchObject({
      APP_MODE: "demo",
      PAYMENT_MODE: "mock",
      PGLITE_DATA_DIR: ".data/pglite",
      isDemo: true,
      isLive: false,
      ENABLE_LIVE_PAYMENTS: false,
    });
  });

  it("treats empty values as unset", () => {
    expect(parseEnv({ APP_MODE: "", PAYMENT_MODE: "" })).toMatchObject({ isDemo: true });
  });

  it("gives demo mode a session secret but never invents one for live mode", () => {
    expect(parseEnv({}).SESSION_SECRET).toBeTruthy();
    expect(parseEnv(LIVE).SESSION_SECRET).toBe(LIVE.SESSION_SECRET);
  });

  it("starts live mode when everything required is present", () => {
    expect(parseEnv(LIVE)).toMatchObject({ isLive: true, isDemo: false, PAYMENT_MODE: "monime" });
  });

  it.each(LIVE_REQUIRED)("refuses to start live mode without %s", (key) => {
    const { [key]: _omitted, ...rest } = LIVE;
    expect(() => parseEnv(rest)).toThrow(ConfigurationError);
    expect(() => parseEnv({ ...LIVE, [key]: "" })).toThrow(new RegExp(key));
  });

  it("never allows simulated payments in live mode", () => {
    expect(() => parseEnv({ ...LIVE, PAYMENT_MODE: "mock" })).toThrow(
      "Simulated payments are never used in live mode.",
    );
    const { PAYMENT_MODE: _omitted, ...withoutMode } = LIVE;
    expect(() => parseEnv(withoutMode)).toThrow(ConfigurationError);
  });

  it("requires a long session secret in live mode", () => {
    expect(() => parseEnv({ ...LIVE, SESSION_SECRET: "too-short" })).toThrow(
      /at least 32 characters/,
    );
  });

  it("keeps real payments off in demo mode unless explicitly enabled", () => {
    expect(() => parseEnv({ PAYMENT_MODE: "monime" })).toThrow(/ENABLE_LIVE_PAYMENTS=true/);
    expect(parseEnv({ PAYMENT_MODE: "monime", ENABLE_LIVE_PAYMENTS: "true" }).PAYMENT_MODE).toBe(
      "monime",
    );
  });

  it("lets demo mode use a hosted demo database, never the live one", () => {
    const hosted = {
      DEMO_DATABASE_URL: "postgres://demo.example.test/db",
      SESSION_SECRET: LIVE.SESSION_SECRET,
    };
    expect(parseEnv(hosted)).toMatchObject({
      isDemo: true,
      DEMO_DATABASE_URL: hosted.DEMO_DATABASE_URL,
    });
    expect(() => parseEnv({ ...hosted, DATABASE_URL: hosted.DEMO_DATABASE_URL })).toThrow(
      /must not be the same database/,
    );
  });

  it("refuses the public demo session secret once the demo is hosted", () => {
    expect(() => parseEnv({ VERCEL: "1" })).toThrow(/needs its own SESSION_SECRET/);
    expect(() => parseEnv({ DEMO_DATABASE_URL: "postgres://demo.example.test/db" })).toThrow(
      /needs its own SESSION_SECRET/,
    );
    expect(parseEnv({ VERCEL: "1", SESSION_SECRET: LIVE.SESSION_SECRET }).isDemo).toBe(true);
  });

  it("rejects an unknown mode", () => {
    expect(() => parseEnv({ APP_MODE: "staging" })).toThrow();
  });
});
