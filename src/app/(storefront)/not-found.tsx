import type { Metadata } from "next";
import Link from "next/link";
import { RoseMark } from "@/components/brand/rose-mark";
import { buttonClasses } from "@/components/ui/button";
import { ArrowLink } from "@/components/ui/misc";

export const metadata: Metadata = { title: "Page not found", robots: { index: false } };

export default function StorefrontNotFound() {
  return (
    <div className="container-page flex flex-col items-center py-20 text-center lg:py-28">
      <RoseMark className="text-primary/60 h-24 w-20" />
      <p className="eyebrow mt-8 mb-4">Page not found</p>
      <h1 className="text-section max-w-[16ch]">
        This page seems to have <span className="display-italic">wandered off.</span>
      </h1>
      <p className="text-foreground/85 mt-5 max-w-md text-lg">
        The link may be out of date, or the bouquet may no longer be in the collection. Let us help
        you find something lovely instead.
      </p>
      <div className="mt-8 flex flex-wrap items-center justify-center gap-x-7 gap-y-2">
        <Link href="/shop" className={buttonClasses({ size: "lg" })}>
          Shop Flowers
        </Link>
        <ArrowLink href="/help-me-choose">Help Me Choose</ArrowLink>
        <ArrowLink href="/track-order">Track an order</ArrowLink>
      </div>
    </div>
  );
}
