import type { Metadata } from "next";
import Link from "next/link";
import { OpeningHours } from "@/components/content/opening-hours";
import { PageIntro } from "@/components/content/page-intro";
import { whatsappLink } from "@/components/layout/nav";
import { IllustrativeTag } from "@/components/ui/badge";
import { buttonClasses } from "@/components/ui/button";
import { ArrowLink, Notice } from "@/components/ui/misc";
import { getEnv } from "@/config/env";
import { loadCatalogue } from "@/features/catalogue/queries";
import { formatLead, formatMinutes } from "@/features/content/format";
import { getDeliveryZones, getOpeningHours, getTimeSlots } from "@/features/content/shop-info";
import { getActivePolicy, getSettings } from "@/features/settings/service";
import { formatMoney } from "@/lib/money";

export const metadata: Metadata = {
  title: "Delivery and collection",
  description:
    "Collect your flowers free from the shop at IMAT Junction or have them delivered in Freetown. Delivery areas, fees, time slots and same-day ordering explained.",
  alternates: { canonical: "/delivery-information" },
};

export default async function DeliveryInformationPage() {
  const [settings, { config: policy }, zones, slots, hours, catalogue] = await Promise.all([
    getSettings(),
    getActivePolicy(),
    getDeliveryZones(),
    getTimeSlots(),
    getOpeningHours(),
    loadCatalogue(),
  ]);
  const { business, scheduling } = settings;
  const demo = getEnv().isDemo;
  const unverified = zones.some((z) => !z.verified);
  const anyExpress = zones.some((z) => z.express);
  const deliverySlots = slots.filter((x) => x.kind !== "collection");
  const collectionSlots = slots.filter((x) => x.kind !== "delivery");
  const leads = catalogue.products.map((p) => p.leadTimeHours);
  const minLead = leads.length ? Math.min(...leads) : null;
  const maxLead = leads.length ? Math.max(...leads) : null;

  return (
    <>
      <PageIntro
        eyebrow="Delivery and collection"
        title={
          <>
            Getting your flowers <span className="display-italic">where they need to be.</span>
          </>
        }
        lede="Collect from the shop at IMAT Junction at no charge, or have your bouquet delivered to selected areas of Freetown. You choose the day and a time window at checkout."
      />

      <div className="container-page pb-20 lg:pb-28">
        {demo && (
          <Notice title="Demonstration data" className="mb-10 max-w-3xl">
            The delivery areas, fees, time slots, cut-off times and opening hours on this page are
            illustrative. They will be replaced with the shop’s confirmed details before launch.
          </Notice>
        )}
        {/* Collection */}
        <section
          aria-labelledby="collection-heading"
          className="border-border grid gap-x-16 gap-y-6 border-t py-12 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.6fr)]"
        >
          <div>
            <p className="eyebrow mb-3">Free</p>
            <h2 id="collection-heading" className="text-title">
              Collection from the shop
            </h2>
          </div>
          <div className="max-w-[65ch]">
            <p className="text-foreground/85 text-lg">
              Collect from {business.address.street}, {business.address.landmark},{" "}
              {business.address.city}. There is no charge for collection.
            </p>
            <p className="text-foreground/85 mt-4">
              Choose a collection time at checkout and bring your order reference with you.
              {policy.allowBalanceAtPickup
                ? " If there is a balance on your order you can pay it online beforehand or settle it at the shop when you collect."
                : " Any balance on your order must be paid before the flowers are handed over."}
            </p>
            {collectionSlots.length > 0 && (
              <>
                <h3 className="font-display mt-7 text-xl">Collection times</h3>
                <ul className="mt-2 flex flex-wrap gap-2">
                  {collectionSlots.map((x) => (
                    <li
                      key={x.id}
                      className="border-border-strong rounded-sm border px-3 py-1.5 text-sm"
                    >
                      {x.label}
                    </li>
                  ))}
                </ul>
              </>
            )}
            <h3 className="font-display mt-7 mb-2 text-xl">Shop opening hours</h3>
            <OpeningHours days={hours} demo={demo} />
            <ArrowLink href="/contact" className="mt-4">
              Directions to the shop
            </ArrowLink>
          </div>
        </section>

        {/* Zones */}
        <section
          aria-labelledby="zones-heading"
          className="border-border grid gap-x-16 gap-y-6 border-t py-12 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.6fr)]"
        >
          <div>
            <p className="eyebrow mb-3">Freetown</p>
            <h2 id="zones-heading" className="text-title">
              Delivery areas and fees
            </h2>
          </div>
          <div className="max-w-[65ch]">
            {unverified && (
              <Notice tone="warning" title="Illustrative delivery areas and fees" className="mb-6">
                The areas and fees marked “Unverified” are demonstration data. Coverage and prices
                have not yet been confirmed by the shop — please check with the shop before relying
                on them.
              </Notice>
            )}
            {zones.length === 0 ? (
              <p className="text-foreground/85">
                Delivery areas have not been published yet. Please message the shop to ask about
                delivery to your area.
              </p>
            ) : (
              <div className="-mx-1 overflow-x-auto px-1">
                <table className="w-full min-w-[19rem] text-left">
                  <caption className="sr-only">
                    Delivery areas with fees and same-day availability
                  </caption>
                  <thead>
                    <tr className="border-border-strong text-muted border-b text-xs tracking-wide uppercase">
                      <th scope="col" className="py-3 pr-4 font-medium">
                        Area
                      </th>
                      <th scope="col" className="py-3 pr-4 text-right font-medium">
                        Fee
                      </th>
                      {anyExpress && (
                        <th scope="col" className="py-3 pr-4 text-right font-medium">
                          Express
                        </th>
                      )}
                      <th scope="col" className="py-3 text-right font-medium">
                        Same day
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {zones.map((z) => (
                      <tr key={z.id} className="border-border border-b align-top">
                        <th scope="row" className="py-3.5 pr-4 font-normal">
                          <span className="font-display text-wine text-xl leading-tight">
                            {z.name}
                          </span>
                          {!z.verified && (
                            <IllustrativeTag className="mt-1 ml-0 block w-fit sm:ml-3 sm:inline-flex">
                              Unverified
                            </IllustrativeTag>
                          )}
                        </th>
                        <td className="py-3.5 pr-4 text-right tabular-nums">
                          {z.fee === 0 ? "Free" : formatMoney(z.fee)}
                        </td>
                        {anyExpress && (
                          <td className="py-3.5 pr-4 text-right tabular-nums">
                            {z.express ? (
                              formatMoney(z.expressFee)
                            ) : (
                              <span className="text-muted">Not offered</span>
                            )}
                          </td>
                        )}
                        <td className="py-3.5 text-right">
                          {z.sameDay ? "Yes" : <span className="text-muted">No</span>}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
            <p className="text-foreground/85 mt-6">
              The fee for your area is added at checkout and shown before you pay.
              {policy.deliveryFeeUpfront &&
                " The delivery fee is paid in full with your initial payment."}{" "}
              Coverage is confirmed with the shop: if the recipient’s area is not listed, or you are
              unsure which area applies, please ask before ordering.
            </p>
            <a
              href={whatsappLink(
                business.whatsapp,
                "Hello Mels’ Florist, I would like to ask about delivery to an area in Freetown.",
              )}
              target="_blank"
              rel="noopener noreferrer"
              className={buttonClasses({ variant: "outline" }) + " mt-5"}
            >
              Ask about delivery on WhatsApp
            </a>
          </div>
        </section>

        {/* Timing */}
        <section
          aria-labelledby="timing-heading"
          className="border-border grid gap-x-16 gap-y-6 border-t py-12 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.6fr)]"
        >
          <div>
            <p className="eyebrow mb-3">When</p>
            <h2 id="timing-heading" className="text-title">
              Time slots, same-day orders and notice
            </h2>
          </div>
          <div className="max-w-[65ch]">
            {deliverySlots.length > 0 && (
              <>
                <h3 className="font-display text-xl">Delivery windows</h3>
                <ul className="mt-2 flex flex-wrap gap-2">
                  {deliverySlots.map((x) => (
                    <li
                      key={x.id}
                      className="border-border-strong rounded-sm border px-3 py-1.5 text-sm"
                    >
                      {x.label}
                    </li>
                  ))}
                </ul>
                <p className="text-muted mt-3 text-sm">
                  Each window has limited places. Windows that are full, or that fall outside the
                  shop’s opening hours on the day you choose, are not offered at checkout.
                </p>
              </>
            )}
            <dl className="border-border mt-7 border-t">
              <div className="border-border grid gap-1 border-b py-4 sm:grid-cols-[12rem_1fr] sm:gap-6">
                <dt className="font-medium">Same-day cut-off</dt>
                <dd className="text-foreground/85">
                  Orders for today close at {formatMinutes(scheduling.sameDayCutoffMinutes)}{" "}
                  Freetown time. Same-day orders need a minimum initial payment of{" "}
                  {policy.sameDayDepositPercent}%.
                </dd>
              </div>
              {minLead !== null && maxLead !== null && (
                <div className="border-border grid gap-1 border-b py-4 sm:grid-cols-[12rem_1fr] sm:gap-6">
                  <dt className="font-medium">Preparation time</dt>
                  <dd className="text-foreground/85">
                    {minLead === maxLead
                      ? `Bouquets need ${formatLead(minLead)} to prepare.`
                      : `Bouquets need between ${formatLead(minLead)} and ${formatLead(maxLead)} to prepare, depending on the arrangement and size.`}{" "}
                    Today’s time slots are only offered when there is enough time to make your
                    bouquet properly.
                  </dd>
                </div>
              )}
              <div className="border-border grid gap-1 border-b py-4 sm:grid-cols-[12rem_1fr] sm:gap-6">
                <dt className="font-medium">Ordering ahead</dt>
                <dd className="text-foreground/85">
                  You can book up to {scheduling.maxAdvanceDays} days in advance.
                </dd>
              </div>
              <div className="border-border grid gap-1 border-b py-4 sm:grid-cols-[12rem_1fr] sm:gap-6">
                <dt className="font-medium">Before dispatch</dt>
                <dd className="text-foreground/85">
                  {policy.balanceRequiredBeforeDispatch
                    ? `Any remaining balance must be paid before your flowers leave the shop. Please settle it at least ${formatLead(policy.balanceDueHoursBefore)} before your delivery time.`
                    : `Please settle any remaining balance at least ${formatLead(policy.balanceDueHoursBefore)} before your delivery time.`}
                </dd>
              </div>
            </dl>
          </div>
        </section>

        {/* Surprise */}
        <section
          aria-labelledby="surprise-heading"
          className="border-border grid gap-x-16 gap-y-6 border-y py-12 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.6fr)]"
        >
          <div>
            <p className="eyebrow mb-3">Gifts</p>
            <h2 id="surprise-heading" className="text-title">
              Surprise deliveries
            </h2>
          </div>
          <div className="max-w-[65ch]">
            <p className="text-foreground/85 text-lg">
              Sending flowers to someone who is not expecting them? Tell us at checkout how you
              would like it handled.
            </p>
            <ul className="marker:text-accent text-foreground/85 mt-4 list-disc space-y-2 pl-5">
              <li>Leave prices out of what the recipient receives.</li>
              <li>Leave the card unsigned.</li>
              <li>Keep your name private from the recipient.</li>
              <li>
                Ask us to contact you first, rather than the recipient, if there is a question about
                the delivery.
              </li>
              <li>Add delivery instructions and a nearby landmark to help the rider.</li>
            </ul>
            <p className="text-foreground/85 mt-4">
              The shop always keeps the purchaser’s details so that it can process the order and
              reach you. A recipient’s phone number is helpful for delivery but is only used for
              that purpose.
            </p>
            <div className="mt-6 flex flex-wrap items-center gap-x-7 gap-y-2">
              <Link href="/shop" className={buttonClasses()}>
                Shop Flowers
              </Link>
              <ArrowLink href="/faq">More questions answered</ArrowLink>
            </div>
          </div>
        </section>
      </div>
    </>
  );
}
