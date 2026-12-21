import "server-only";

/**
 * Minimal Resend client (server-only). Confirmed in Resend's API reference, read 21 December 2026:
 * POST https://api.resend.com/emails with `Authorization: Bearer <key>` and a User-Agent (required);
 * body { from, to, subject, html, text, reply_to }; success → { id }; the `Idempotency-Key` header
 * (1–256 characters, kept 24 hours) makes a repeated request return the first result without
 * sending again. 429 and 5xx are worth retrying; other errors are not.
 */
export const RESEND_ENDPOINT = "https://api.resend.com/emails";

export interface OutgoingEmail {
  from: string;
  to: string;
  subject: string;
  html: string;
  text: string;
  replyTo?: string | null;
  idempotencyKey: string;
}

export type SendResult =
  { ok: true; id: string } | { ok: false; retryable: boolean; error: string };

export async function sendWithResend(
  apiKey: string,
  email: OutgoingEmail,
  fetchImpl: typeof fetch = fetch,
): Promise<SendResult> {
  let res: Response;
  try {
    res = await fetchImpl(RESEND_ENDPOINT, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
        "User-Agent": "mels-florist/1.0",
        "Idempotency-Key": email.idempotencyKey.slice(0, 256),
      },
      body: JSON.stringify({
        from: email.from,
        to: [email.to],
        subject: email.subject,
        html: email.html,
        text: email.text,
        ...(email.replyTo ? { reply_to: email.replyTo } : {}),
      }),
      signal: AbortSignal.timeout(15_000),
    });
  } catch {
    return { ok: false, retryable: true, error: "Could not reach Resend." };
  }
  const body = (await res.json().catch(() => null)) as {
    id?: unknown;
    name?: unknown;
    message?: unknown;
  } | null;
  if (res.ok && typeof body?.id === "string") return { ok: true, id: body.id };
  // Resend's error name and message describe the problem (e.g. an unverified domain); they do not
  // echo the key. The recipient's address is never included in what is stored.
  const detail = [body?.name, body?.message].filter((v) => typeof v === "string").join(": ");
  return {
    ok: false,
    retryable: res.status === 429 || res.status >= 500,
    error: `Resend ${res.status}${detail ? ` ${detail}` : ""}`
      .replace(/[^\s@<>"']+@[^\s@<>"']+/g, "[address]")
      .slice(0, 300),
  };
}
