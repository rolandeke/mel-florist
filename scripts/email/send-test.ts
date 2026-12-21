/**
 * Sends ONE test email through Resend, to check the key and the sending domain.
 *   pnpm email:test --to you@example.com
 * Uses RESEND_API_KEY and EMAIL_FROM from .env.local. Without EMAIL_FROM it sends from Resend's
 * shared test address, which Resend only delivers to the address of the Resend account itself.
 */
import { parseArgs } from "node:util";
import { sendWithResend } from "@/lib/email/resend";

async function main() {
  const { values } = parseArgs({ options: { to: { type: "string" } } });
  const to = values.to?.trim();
  if (!to || !/^[^\s@]+@[^\s@]+$/.test(to))
    throw new Error("Give the address: --to you@example.com");
  const key = process.env.RESEND_API_KEY;
  if (!key) throw new Error("RESEND_API_KEY is not set.");
  const from = process.env.EMAIL_FROM || "Mels' Florist (test) <onboarding@resend.dev>";
  const result = await sendWithResend(key, {
    from,
    to,
    subject: "Test email from the Mels' Florist website",
    text: "This is a test. If you can read it, email from the website works.",
    html: "<p>This is a test. If you can read it, email from the website works.</p>",
    idempotencyKey: `mels-test-${Date.now()}`,
  });
  if (result.ok) console.log(`Sent from ${from}. Resend id: ${result.id}`);
  else {
    console.error(`Not sent: ${result.error}`);
    process.exitCode = 1;
  }
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
});
