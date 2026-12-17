"use client";

import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import { Checkbox, Field, Input } from "@/components/ui/field";
import {
  addAddressAction,
  updateProfileAction,
  type AccountState,
} from "@/features/account/actions";
import { cn } from "@/lib/utils/cn";

function Outcome({ state }: { state: AccountState | null }) {
  if (!state) return null;
  return (
    <p
      role={state.ok ? "status" : "alert"}
      className={cn("text-sm font-medium", state.ok ? "text-success" : "text-error")}
    >
      {state.message}
    </p>
  );
}

interface Profile {
  name: string;
  phone: string;
  whatsapp: string;
  email: string;
  notifyWhatsapp: boolean;
  notifyEmail: boolean;
  notifySms: boolean;
  marketingOptIn: boolean;
}

export function ProfileForm({ profile }: { profile: Profile }) {
  const [state, action, pending] = useActionState<AccountState | null, FormData>(
    updateProfileAction,
    null,
  );
  return (
    <form action={action} className="max-w-xl space-y-4">
      <Field label="Full name" htmlFor="p-name">
        <Input id="p-name" name="name" autoComplete="name" defaultValue={profile.name} required />
      </Field>
      <Field
        label="Email address"
        htmlFor="p-email"
        hint="Your sign-in email cannot be changed here."
      >
        <Input id="p-email" value={profile.email} readOnly disabled />
      </Field>
      <Field label="Phone number" htmlFor="p-phone">
        <Input
          id="p-phone"
          name="phone"
          type="tel"
          autoComplete="tel"
          defaultValue={profile.phone}
          required
        />
      </Field>
      <Field label="WhatsApp number" htmlFor="p-whatsapp" optional>
        <Input id="p-whatsapp" name="whatsapp" type="tel" defaultValue={profile.whatsapp} />
      </Field>
      <fieldset className="pt-2">
        <legend className="font-display text-wine mb-1 text-xl">
          How may we update you about orders?
        </legend>
        <Checkbox
          id="p-nw"
          name="notifyWhatsapp"
          label="WhatsApp"
          defaultChecked={profile.notifyWhatsapp}
        />
        <Checkbox id="p-ne" name="notifyEmail" label="Email" defaultChecked={profile.notifyEmail} />
        <Checkbox id="p-ns" name="notifySms" label="SMS" defaultChecked={profile.notifySms} />
        <Checkbox
          id="p-mk"
          name="marketingOptIn"
          label="Occasional news and offers"
          description="Entirely optional. You can change this at any time."
          defaultChecked={profile.marketingOptIn}
        />
      </fieldset>
      <Button type="submit" loading={pending}>
        Save details
      </Button>
      <Outcome state={state} />
    </form>
  );
}

export function AddressForm() {
  const [state, action, pending] = useActionState<AccountState | null, FormData>(
    addAddressAction,
    null,
  );
  return (
    <form action={action} className="grid max-w-xl gap-4 sm:grid-cols-2">
      <Field label="Name for this address" htmlFor="a-label" hint="For example “Mum’s house”.">
        <Input id="a-label" name="label" maxLength={40} required />
      </Field>
      <Field label="Recipient’s name" htmlFor="a-name">
        <Input id="a-name" name="recipientName" required />
      </Field>
      <Field label="Recipient’s phone" htmlFor="a-phone" optional>
        <Input id="a-phone" name="phone" type="tel" />
      </Field>
      <Field label="Nearest landmark" htmlFor="a-landmark" optional>
        <Input id="a-landmark" name="landmark" />
      </Field>
      <Field label="Address" htmlFor="a-address" className="sm:col-span-2">
        <Input id="a-address" name="address" required />
      </Field>
      <div className="space-y-2 sm:col-span-2">
        <Button type="submit" loading={pending}>
          Save address
        </Button>
        <Outcome state={state} />
      </div>
    </form>
  );
}
