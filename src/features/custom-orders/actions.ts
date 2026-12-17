"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { rememberOrderToken } from "@/features/orders/services/access";
import { getSession } from "@/lib/auth/session";
import { clientKey, rateLimit } from "@/lib/security/rate-limit";
import { savePrivateImage, UploadError } from "@/lib/uploads";
import { createCustomRequest, customRequestSchema, respondToQuotation } from "./service";

export interface RequestState {
  message: string;
  fields?: Record<string, string>;
}

export async function submitCustomRequestAction(
  _prev: RequestState | null,
  formData: FormData,
): Promise<RequestState> {
  const limit = rateLimit(`custom:${clientKey(await headers())}`, 5, 60 * 60_000);
  if (!limit.ok)
    return {
      message:
        "You have sent several requests recently. Please try again later, or message the shop on WhatsApp.",
    };

  let builder: Record<string, unknown> | null = null;
  const rawBuilder = formData.get("builder");
  if (typeof rawBuilder === "string" && rawBuilder && rawBuilder.length < 4000) {
    try {
      const parsed: unknown = JSON.parse(rawBuilder);
      if (parsed && typeof parsed === "object" && !Array.isArray(parsed))
        builder = parsed as Record<string, unknown>;
    } catch {
      builder = null;
    }
  }
  const parsed = customRequestSchema.safeParse({
    name: formData.get("name") ?? "",
    phone: formData.get("phone") ?? "",
    email: formData.get("email") ?? "",
    occasion: formData.get("occasion") ?? "",
    recipientType: formData.get("recipientType") ?? "",
    colours: formData.getAll("colours").map(String),
    preferredFlowers: formData.getAll("preferredFlowers").map(String),
    avoid: formData.get("avoid") ?? "",
    budget: formData.get("budget") ?? "",
    fulfilment: formData.get("fulfilment") ?? "collection",
    fulfilmentDate: formData.get("fulfilmentDate") ?? "",
    instructions: formData.get("instructions") ?? "",
    source: builder ? "builder" : "florists_choice",
    builder,
  });
  if (!parsed.success) {
    const fields: Record<string, string> = {};
    for (const issue of parsed.error.issues) fields[String(issue.path[0])] ??= issue.message;
    return { message: "Please check the highlighted details.", fields };
  }

  let image: string | null = null;
  const file = formData.get("referenceImage");
  if (file instanceof File && file.size > 0) {
    try {
      image = await savePrivateImage(file, "requests");
    } catch (err) {
      if (err instanceof UploadError)
        return { message: err.message, fields: { referenceImage: err.message } };
      throw err;
    }
  }
  const session = await getSession();
  const { token } = await createCustomRequest(
    parsed.data,
    image,
    session?.role === "customer" ? session.userId : null,
  );
  redirect(`/custom-order/${token}?sent=1`);
}

export async function respondToQuotationAction(
  token: string,
  decision: "accept" | "decline",
  _prev: RequestState | null,
): Promise<RequestState> {
  const result = await respondToQuotation(token, decision);
  if (!result.ok) return { message: result.message };
  if (decision === "accept" && result.orderReference && result.orderToken) {
    await rememberOrderToken(result.orderReference, result.orderToken);
    redirect(`/checkout/payment?order=${encodeURIComponent(result.orderReference)}`);
  }
  redirect(`/custom-order/${token}`);
}
