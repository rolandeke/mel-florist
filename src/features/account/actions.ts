"use server";

import { revalidatePath } from "next/cache";
import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { schema as s } from "@/db/client";
import { phoneSchema } from "@/features/checkout/schema";
import { requireCustomer } from "./queries";

export interface AccountState {
  ok: boolean;
  message: string;
}

const profileSchema = z.object({
  name: z.string().trim().min(2, "Enter your name.").max(80),
  phone: phoneSchema,
  whatsapp: z.union([phoneSchema, z.literal("")]),
  notifyWhatsapp: z.boolean(),
  notifyEmail: z.boolean(),
  notifySms: z.boolean(),
  marketingOptIn: z.boolean(),
});

export async function updateProfileAction(
  _prev: AccountState | null,
  formData: FormData,
): Promise<AccountState> {
  const { customer, session, db } = await requireCustomer();
  const parsed = profileSchema.safeParse({
    name: formData.get("name") ?? "",
    phone: formData.get("phone") ?? "",
    whatsapp: formData.get("whatsapp") ?? "",
    notifyWhatsapp: formData.get("notifyWhatsapp") === "on",
    notifyEmail: formData.get("notifyEmail") === "on",
    notifySms: formData.get("notifySms") === "on",
    marketingOptIn: formData.get("marketingOptIn") === "on",
  });
  if (!parsed.success)
    return { ok: false, message: parsed.error.issues[0]?.message ?? "Please check your details." };
  await db.transaction(async (tx) => {
    await tx
      .update(s.customers)
      .set({ ...parsed.data, whatsapp: parsed.data.whatsapp || null })
      .where(eq(s.customers.id, customer.id));
    await tx.update(s.users).set({ name: parsed.data.name }).where(eq(s.users.id, session.userId));
  });
  revalidatePath("/account", "layout");
  return { ok: true, message: "Your details have been saved." };
}

const addressSchema = z.object({
  label: z.string().trim().min(1, "Give this address a name, such as “Mum’s house”.").max(40),
  recipientName: z.string().trim().min(2, "Enter the recipient’s name.").max(80),
  phone: z.union([phoneSchema, z.literal("")]),
  address: z.string().trim().min(4, "Enter the address.").max(200),
  landmark: z.string().trim().max(160),
});

export async function addAddressAction(
  _prev: AccountState | null,
  formData: FormData,
): Promise<AccountState> {
  const { customer, db } = await requireCustomer();
  const parsed = addressSchema.safeParse(
    Object.fromEntries(
      ["label", "recipientName", "phone", "address", "landmark"].map((k) => [
        k,
        formData.get(k) ?? "",
      ]),
    ),
  );
  if (!parsed.success)
    return { ok: false, message: parsed.error.issues[0]?.message ?? "Please check the address." };
  const existing = await db
    .select({ id: s.customerAddresses.id })
    .from(s.customerAddresses)
    .where(eq(s.customerAddresses.customerId, customer.id));
  if (existing.length >= 10) return { ok: false, message: "You can save up to 10 addresses." };
  await db
    .insert(s.customerAddresses)
    .values({
      customerId: customer.id,
      ...parsed.data,
      phone: parsed.data.phone || null,
      landmark: parsed.data.landmark || null,
    });
  revalidatePath("/account/addresses");
  return { ok: true, message: "Address saved." };
}

export async function removeAddressAction(id: string): Promise<void> {
  const { customer, db } = await requireCustomer();
  // Scoped to the signed-in customer: an id belonging to someone else matches nothing.
  await db
    .delete(s.customerAddresses)
    .where(and(eq(s.customerAddresses.id, id), eq(s.customerAddresses.customerId, customer.id)));
  revalidatePath("/account/addresses");
}
