import { getEnv } from "@/config/env";

/**
 * Destructive demo commands may only ever touch the embedded demo database.
 * Refuses in live mode, when a DATABASE_URL is present, or when NODE_ENV /
 * the host suggests a production deployment.
 */
export function assertDemoDatabase(command: string): void {
  const env = getEnv();
  const reasons: string[] = [];
  if (!env.isDemo) reasons.push(`APP_MODE is "${env.APP_MODE}", not "demo"`);
  if (env.DATABASE_URL) reasons.push("DATABASE_URL is set (a real database is configured)");
  if (process.env.VERCEL_ENV === "production") reasons.push("this is a production deployment");
  if (reasons.length) {
    console.error(`Refusing to run ${command}: ${reasons.join("; ")}.`);
    process.exit(1);
  }
}
