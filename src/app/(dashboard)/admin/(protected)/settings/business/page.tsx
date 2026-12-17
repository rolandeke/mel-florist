import type { Metadata } from "next";
import { ActionForm } from "@/components/admin/action-form";
import { minutesToTime } from "@/components/admin/settings/format";
import { PageHeader, Panel } from "@/components/admin/ui";
import { Checkbox, Field, Input, Textarea } from "@/components/ui/field";
import { Notice } from "@/components/ui/misc";
import { siteConfig } from "@/config/site";
import {
  endClosureAction,
  saveBusinessAction,
  saveHoursAction,
  startClosureAction,
} from "@/features/admin/settings-actions";
import { getBusinessHours, getBusinessProfile } from "@/features/admin/settings-queries";
import { businessDate, formatBusinessDate } from "@/features/scheduling/domain";
import { requireAdminPage } from "@/lib/auth/session";

export const metadata: Metadata = { title: "Business settings" };

const DAYS = [1, 2, 3, 4, 5, 6, 0];
const DAY_NAMES = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

export default async function BusinessSettingsPage() {
  await requireAdminPage("settings.manage");
  const [business, hours] = await Promise.all([getBusinessProfile(), getBusinessHours()]);
  const today = businessDate(new Date());
  const closure = business.closure ?? null;
  const directions = business.directions ?? [...siteConfig.directions];

  return (
    <>
      <PageHeader
        title="Business and opening hours"
        description="These details appear across the storefront, on order pages and in messages to customers."
        back={{ href: "/admin/settings", label: "Settings" }}
      />
      <div className="grid gap-6 xl:grid-cols-2">
        <Panel title="Profile and contact details">
          <ActionForm action={saveBusinessAction} submitLabel="Save details" className="space-y-4">
            <Field label="Business name" htmlFor="name">
              <Input id="name" name="name" defaultValue={business.name} required maxLength={80} />
            </Field>
            <Field label="Tagline" htmlFor="tagline" optional>
              <Input id="tagline" name="tagline" defaultValue={business.tagline} maxLength={120} />
            </Field>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Phone" htmlFor="phone" hint="As customers should see it.">
                <Input
                  id="phone"
                  name="phone"
                  type="tel"
                  defaultValue={business.phone}
                  required
                  autoComplete="off"
                />
              </Field>
              <Field
                label="WhatsApp number"
                htmlFor="whatsapp"
                hint="Country code first, digits only."
              >
                <Input
                  id="whatsapp"
                  name="whatsapp"
                  inputMode="numeric"
                  defaultValue={business.whatsapp}
                  required
                  autoComplete="off"
                />
              </Field>
            </div>
            <Field
              label="Email"
              htmlFor="email"
              optional
              hint="Leave empty if the shop has no public email."
            >
              <Input
                id="email"
                name="email"
                type="email"
                defaultValue={business.email}
                autoComplete="off"
              />
            </Field>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Street" htmlFor="street">
                <Input id="street" name="street" defaultValue={business.address.street} required />
              </Field>
              <Field label="Landmark" htmlFor="landmark" optional>
                <Input id="landmark" name="landmark" defaultValue={business.address.landmark} />
              </Field>
              <Field label="City" htmlFor="city">
                <Input id="city" name="city" defaultValue={business.address.city} required />
              </Field>
              <Field label="Country" htmlFor="country">
                <Input
                  id="country"
                  name="country"
                  defaultValue={business.address.country}
                  required
                />
              </Field>
            </div>
            <Field
              label="Directions to the shop"
              htmlFor="directions"
              hint="One step per line, in the order a visitor would follow them."
            >
              <Textarea
                id="directions"
                name="directions"
                defaultValue={directions.join("\n")}
                rows={6}
                maxLength={1500}
              />
            </Field>
          </ActionForm>
        </Panel>

        <div className="space-y-6">
          <Panel title="Opening hours">
            <ActionForm
              action={saveHoursAction}
              submitLabel="Save opening hours"
              className="space-y-3"
            >
              <p className="text-muted text-sm">
                Times are shop time (Freetown). Time slots outside these hours are not offered.
              </p>
              {DAYS.map((d) => {
                const row = hours.find((h) => h.dayOfWeek === d);
                return (
                  <fieldset
                    key={d}
                    className="border-border grid grid-cols-2 items-end gap-x-4 gap-y-2 border-t pt-3 sm:grid-cols-[1fr_8rem_8rem]"
                  >
                    <legend className="sr-only">{DAY_NAMES[d]}</legend>
                    <Checkbox
                      id={`open_${d}`}
                      name={`open_${d}`}
                      defaultChecked={row?.open ?? true}
                      label={<span className="font-medium">{DAY_NAMES[d]}</span>}
                      description="Open"
                      className="col-span-2 sm:col-span-1"
                    />
                    <Field label="Opens" htmlFor={`opens_${d}`}>
                      <Input
                        id={`opens_${d}`}
                        name={`opens_${d}`}
                        type="time"
                        defaultValue={minutesToTime(row?.opensMinutes ?? 540)}
                        required
                      />
                    </Field>
                    <Field label="Closes" htmlFor={`closes_${d}`}>
                      <Input
                        id={`closes_${d}`}
                        name={`closes_${d}`}
                        type="time"
                        defaultValue={minutesToTime(row?.closesMinutes ?? 1080)}
                        required
                      />
                    </Field>
                  </fieldset>
                );
              })}
            </ActionForm>
          </Panel>

          <Panel title="Temporary closure">
            {closure ? (
              <div className="space-y-4">
                <Notice
                  tone={closure.to < today ? "info" : "warning"}
                  title={
                    closure.to < today ? "This closure has passed" : "The shop is marked closed"
                  }
                >
                  {formatBusinessDate(closure.from)} to {formatBusinessDate(closure.to)}. Customers
                  see: “{closure.message}”. No orders can be scheduled on those days.
                </Notice>
                <ActionForm
                  action={endClosureAction}
                  submitLabel={closure.to < today ? "Clear this closure" : "End the closure now"}
                  submitProps={{ variant: "outline" }}
                />
              </div>
            ) : (
              <ActionForm
                action={startClosureAction}
                submitLabel="Close the shop for these days"
                submitProps={{ variant: "outline" }}
                className="space-y-4"
              >
                <p className="text-muted text-sm">
                  Use this for holidays or unexpected closures. The days are blocked for delivery
                  and collection, and your message is shown in the announcement bar until the
                  closure ends. Orders already placed are not changed.
                </p>
                <div className="grid gap-4 sm:grid-cols-2">
                  <Field label="First closed day" htmlFor="from">
                    <Input
                      id="from"
                      name="from"
                      type="date"
                      min={today}
                      defaultValue={today}
                      required
                    />
                  </Field>
                  <Field label="Last closed day" htmlFor="to">
                    <Input
                      id="to"
                      name="to"
                      type="date"
                      min={today}
                      defaultValue={today}
                      required
                    />
                  </Field>
                </div>
                <Field
                  label="Message for customers"
                  htmlFor="message"
                  hint="For example: “We are closed until Monday and will reopen at 9 am.”"
                >
                  <Input id="message" name="message" required minLength={5} maxLength={160} />
                </Field>
              </ActionForm>
            )}
          </Panel>
        </div>
      </div>
    </>
  );
}
