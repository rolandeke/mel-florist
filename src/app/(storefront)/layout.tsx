import { AnnouncementBar } from "@/components/layout/announcement-bar";
import { MobileTabBar } from "@/components/layout/mobile-tab-bar";
import { SiteFooter } from "@/components/layout/site-footer";
import { SiteHeader } from "@/components/layout/site-header";
import { BagDrawer } from "@/components/storefront/bag-drawer";
import { getEnv } from "@/config/env";
import { loadCatalogue } from "@/features/catalogue/queries";
import { getActiveAnnouncements, getSettings } from "@/features/settings/service";
import { getSession } from "@/lib/auth/session";

// Every storefront page reads live catalogue, stock and policy data.
export const dynamic = "force-dynamic";

export default async function StorefrontLayout({ children }: { children: React.ReactNode }) {
  const [catalogue, announcements, settings, session] = await Promise.all([
    loadCatalogue(),
    getActiveAnnouncements(),
    getSettings(),
    getSession(),
  ]);
  const demo = getEnv().isDemo;
  return (
    <>
      <a
        href="#main"
        className="focus:bg-primary focus:text-primary-foreground sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-[60] focus:rounded-md focus:px-4 focus:py-3"
      >
        Skip to content
      </a>
      <AnnouncementBar items={announcements} demo={demo} />
      <SiteHeader
        occasions={catalogue.occasions.map((o) => ({ slug: o.slug, name: o.name }))}
        signedIn={Boolean(session)}
      />
      <main id="main" className="min-h-[60vh]">
        {children}
      </main>
      <SiteFooter business={settings.business} demo={demo} />
      <MobileTabBar />
      <BagDrawer />
    </>
  );
}
