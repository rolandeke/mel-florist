import type { Metadata } from "next";
import Link from "next/link";
import { ActionForm } from "@/components/admin/action-form";
import { formatDateTime, toDateTimeInput } from "@/components/admin/settings/format";
import { DataTable, PageHeader, Panel, type Column } from "@/components/admin/ui";
import { Badge } from "@/components/ui/badge";
import { buttonClasses } from "@/components/ui/button";
import { Checkbox, Field, Input, Select } from "@/components/ui/field";
import {
  deleteAnnouncementAction,
  saveAnnouncementAction,
  saveAppearanceAction,
} from "@/features/admin/settings-actions";
import { getAllAnnouncements } from "@/features/admin/settings-queries";
import { getSettings } from "@/features/settings/service";
import { requireAdminPage } from "@/lib/auth/session";

export const metadata: Metadata = { title: "Appearance and announcements" };

type Announcement = Awaited<ReturnType<typeof getAllAnnouncements>>[number];

const BASE = "/admin/settings/appearance";
const editLink = "text-primary inline-flex min-h-11 items-center underline underline-offset-4";

function state(
  a: Announcement,
  now: number,
): { label: string; tone: "success" | "warning" | "neutral" } {
  if (!a.active) return { label: "Off", tone: "neutral" };
  if (a.startsAt && a.startsAt.getTime() > now) return { label: "Scheduled", tone: "warning" };
  if (a.endsAt && a.endsAt.getTime() < now) return { label: "Ended", tone: "neutral" };
  return { label: "Showing now", tone: "success" };
}

function AnnouncementForm({ item }: { item: Announcement | null }) {
  return (
    <ActionForm
      key={item?.id ?? "new"}
      action={saveAnnouncementAction}
      submitLabel={item ? "Save announcement" : "Add announcement"}
      className="space-y-4"
    >
      <input type="hidden" name="id" value={item?.id ?? ""} />
      <Field label="Message" htmlFor="ann-message" hint="One short line, up to 140 characters.">
        <Input
          id="ann-message"
          name="message"
          defaultValue={item?.message ?? ""}
          required
          minLength={5}
          maxLength={140}
        />
      </Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field
          label="Link to a page on this site"
          htmlFor="ann-link"
          optional
          hint="Must start with “/”, for example /shop or /delivery-information."
        >
          <Input
            id="ann-link"
            name="linkUrl"
            defaultValue={item?.linkUrl ?? ""}
            maxLength={200}
            placeholder="/shop"
          />
        </Field>
        <Field label="Link text" htmlFor="ann-link-label" optional>
          <Input
            id="ann-link-label"
            name="linkLabel"
            defaultValue={item?.linkLabel ?? ""}
            maxLength={40}
          />
        </Field>
        <Field
          label="Show from"
          htmlFor="ann-starts"
          optional
          hint="Shop time. Empty = straight away."
        >
          <Input
            id="ann-starts"
            name="startsAt"
            type="datetime-local"
            defaultValue={toDateTimeInput(item?.startsAt)}
          />
        </Field>
        <Field
          label="Show until"
          htmlFor="ann-ends"
          optional
          hint="Shop time. Empty = until switched off."
        >
          <Input
            id="ann-ends"
            name="endsAt"
            type="datetime-local"
            defaultValue={toDateTimeInput(item?.endsAt)}
          />
        </Field>
        <Field label="Display order" htmlFor="ann-order" hint="Lower numbers show first.">
          <Input
            id="ann-order"
            name="sortOrder"
            inputMode="numeric"
            defaultValue={String(Math.max(item?.sortOrder ?? 0, 0))}
          />
        </Field>
      </div>
      <Checkbox
        id="ann-active"
        name="active"
        defaultChecked={item?.active ?? true}
        label="Switched on"
      />
    </ActionForm>
  );
}

export default async function AppearanceSettingsPage({
  searchParams,
}: {
  searchParams: Promise<{ edit?: string }>;
}) {
  await requireAdminPage("settings.manage");
  const { edit } = await searchParams;
  const [{ appearance }, announcements] = await Promise.all([getSettings(), getAllAnnouncements()]);
  const now = new Date().getTime();
  const editing = edit ? (announcements.find((a) => a.id === edit) ?? null) : null;

  const columns: Column<Announcement>[] = [
    { key: "message", header: "Announcement", primary: true, cell: (a) => a.message },
    {
      key: "state",
      header: "Status",
      cell: (a) => {
        const st = state(a, now);
        return <Badge tone={st.tone}>{st.label}</Badge>;
      },
    },
    {
      key: "link",
      header: "Link",
      cell: (a) => (a.linkUrl ? `${a.linkLabel ?? "Link"} → ${a.linkUrl}` : "—"),
    },
    {
      key: "schedule",
      header: "Schedule",
      cell: (a) =>
        !a.startsAt && !a.endsAt
          ? "Always"
          : `${a.startsAt ? formatDateTime(a.startsAt) : "Now"} – ${a.endsAt ? formatDateTime(a.endsAt) : "no end"}`,
    },
    {
      key: "edit",
      header: "Change",
      cell: (a) => (
        <Link href={`${BASE}?edit=${a.id}#announcement-form`} className={editLink}>
          Edit<span className="sr-only"> announcement: {a.message}</span>
        </Link>
      ),
    },
  ];

  return (
    <>
      <PageHeader
        title="Appearance and announcements"
        description="The announcement bar at the top of the storefront, and what the homepage shows."
        back={{ href: "/admin/settings", label: "Settings" }}
      />
      <div className="space-y-6">
        <Panel
          title="Announcement bar"
          padded={false}
          action={
            <Link
              href={`${BASE}?edit=new#announcement-form`}
              className={buttonClasses({ variant: "outline", size: "sm" })}
            >
              Add an announcement
            </Link>
          }
        >
          <DataTable
            columns={columns}
            rows={announcements}
            rowKey={(a) => a.id}
            empty="No announcements. The bar is hidden when there is nothing to show."
            caption="Announcements"
          />
          {(editing || edit === "new") && (
            <div id="announcement-form" className="border-border scroll-mt-24 border-t p-5">
              <h3 className="mb-4 font-medium">
                {editing ? "Edit announcement" : "New announcement"}
              </h3>
              <AnnouncementForm item={editing} />
              <div className="mt-2 flex flex-wrap items-center gap-x-6">
                <Link href={BASE} className={editLink}>
                  Close without saving
                </Link>
                {editing && (
                  <ActionForm
                    action={deleteAnnouncementAction}
                    submitLabel="Delete this announcement"
                    submitProps={{ variant: "ghost", size: "sm" }}
                  >
                    <input type="hidden" name="id" value={editing.id} />
                  </ActionForm>
                )}
              </div>
            </div>
          )}
        </Panel>

        <Panel title="Homepage" className="max-w-2xl">
          <ActionForm
            action={saveAppearanceAction}
            submitLabel="Save appearance"
            className="space-y-4"
          >
            <Field label="Main headline" htmlFor="heroHeadline">
              <Select id="heroHeadline" name="heroHeadline" defaultValue={appearance.heroHeadline}>
                <option value="say-it-beautifully">Say it beautifully with flowers.</option>
                <option value="some-feelings">
                  Some feelings are better expressed with flowers.
                </option>
              </Select>
            </Field>
            <div>
              <Checkbox
                id="showReviews"
                name="showReviews"
                defaultChecked={appearance.showReviews}
                label="Show customer reviews on the homepage"
                description="Only approved reviews are ever shown."
              />
              <Checkbox
                id="showJournal"
                name="showJournal"
                defaultChecked={appearance.showJournal}
                label="Show journal articles on the homepage"
                description="Only published articles are ever shown."
              />
            </div>
          </ActionForm>
        </Panel>
      </div>
    </>
  );
}
