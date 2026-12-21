import "server-only";
import { z } from "zod";

const bool = z
  .string()
  .optional()
  .transform((v) => v === "true");

const schema = z.object({
  APP_MODE: z.enum(["demo", "live"]).default("demo"),
  PAYMENT_MODE: z.enum(["mock", "monime"]).default("mock"),
  NEXT_PUBLIC_APP_URL: z.string().url().default("http://localhost:3000"),
  DATABASE_URL: z.string().optional(),
  /** Demo mode only: a hosted Postgres (e.g. a Supabase project) holding demonstration data. */
  DEMO_DATABASE_URL: z.string().optional(),
  /** Set by Vercel on every deployment. */
  VERCEL: z.string().optional(),
  PGLITE_DATA_DIR: z.string().default(".data/pglite"),
  DEMO_RESET_ON_BOOT: bool,
  SESSION_SECRET: z.string().optional(),
  NEXT_PUBLIC_SUPABASE_URL: z.string().optional(),
  NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: z.string().optional(),
  SUPABASE_SECRET_KEY: z.string().optional(),
  SUPABASE_STORAGE_BUCKET: z.string().optional(),
  MONIME_API_BASE_URL: z.string().optional(),
  MONIME_ACCESS_TOKEN: z.string().optional(),
  MONIME_SPACE_ID: z.string().optional(),
  MONIME_WEBHOOK_SECRET: z.string().optional(),
  ENABLE_LIVE_PAYMENTS: bool,
  /** Long-lived Instagram token (Instagram Login, instagram_business_basic). Optional. */
  INSTAGRAM_ACCESS_TOKEN: z.string().optional(),
  /** Resend API key (server-only). With EMAIL_FROM, live mode emails customers about their orders. */
  RESEND_API_KEY: z.string().optional(),
  /** Sender on a domain verified in Resend, e.g. "Mels' Florist <orders@example.com>". */
  EMAIL_FROM: z.string().max(200).optional(),
  /** Optional address customers' replies go to, e.g. the shop's own inbox. */
  EMAIL_REPLY_TO: z.string().email().optional(),
});

export type AppEnv = z.infer<typeof schema> & { isDemo: boolean; isLive: boolean };

const DEMO_FALLBACK_SECRET = "demo-mode-session-secret-not-for-production-use-0001";

/**
 * Variables that must be present (non-empty) before live mode will start.
 * SUPABASE_SECRET_KEY is used only by `pnpm live:staff` on a trusted machine,
 * so the running site does not need it.
 */
export const LIVE_REQUIRED = [
  "DATABASE_URL",
  "SESSION_SECRET",
  "NEXT_PUBLIC_SUPABASE_URL",
  "NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY",
  "MONIME_ACCESS_TOKEN",
  "MONIME_SPACE_ID",
  "MONIME_WEBHOOK_SECRET",
] as const;

export class ConfigurationError extends Error {}

/** Pure: validates a raw environment object. Exported for tests. */
export function parseEnv(raw: Record<string, string | undefined>): AppEnv {
  const cleaned = Object.fromEntries(
    Object.entries(raw).map(([k, v]) => [k, v === "" ? undefined : v]),
  );
  const env = schema.parse(cleaned);
  const isLive = env.APP_MODE === "live";

  if (isLive) {
    const missing = LIVE_REQUIRED.filter((k) => !env[k]);
    if (missing.length > 0) {
      throw new ConfigurationError(
        `Live mode cannot start: missing required configuration: ${missing.join(", ")}.`,
      );
    }
    if (env.PAYMENT_MODE !== "monime") {
      throw new ConfigurationError(
        "Live mode requires PAYMENT_MODE=monime. Simulated payments are never used in live mode.",
      );
    }
    if ((env.SESSION_SECRET ?? "").length < 32) {
      throw new ConfigurationError("SESSION_SECRET must be at least 32 characters in live mode.");
    }
  } else {
    if (env.PAYMENT_MODE === "monime" && !env.ENABLE_LIVE_PAYMENTS) {
      throw new ConfigurationError(
        "PAYMENT_MODE=monime requires ENABLE_LIVE_PAYMENTS=true and Monime credentials.",
      );
    }
    if (env.DEMO_DATABASE_URL && env.DEMO_DATABASE_URL === env.DATABASE_URL) {
      throw new ConfigurationError(
        "DEMO_DATABASE_URL must not be the same database as DATABASE_URL: demo data is reset freely.",
      );
    }
    // A hosted demo is reachable by others, so the public fallback secret would let anyone forge a sign-in.
    const hosted = Boolean(env.VERCEL || env.DEMO_DATABASE_URL);
    if (hosted && (env.SESSION_SECRET ?? "").length < 32) {
      throw new ConfigurationError(
        "A hosted demo needs its own SESSION_SECRET of at least 32 characters.",
      );
    }
  }

  return {
    ...env,
    SESSION_SECRET: env.SESSION_SECRET || (isLive ? undefined : DEMO_FALLBACK_SECRET),
    isDemo: !isLive,
    isLive,
  };
}

let cached: AppEnv | undefined;
export function getEnv(): AppEnv {
  cached ??= parseEnv(process.env);
  return cached;
}
