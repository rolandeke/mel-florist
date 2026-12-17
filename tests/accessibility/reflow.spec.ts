import { expect, test, type Page } from "@playwright/test";
import { addBouquetToBag, AUTH, BOUQUET } from "../e2e/support/app";

/**
 * WCAG 1.4.10 Reflow: at 320 CSS pixels wide a page must not need horizontal
 * scrolling. (Strips that scroll inside their own box, such as the checkout
 * day picker, are fine — the page itself must not grow wider.)
 */
async function expectNoHorizontalScroll(page: Page, label: string): Promise<void> {
  const { content, viewport } = await page.evaluate(() => ({
    content: document.documentElement.scrollWidth,
    viewport: document.documentElement.clientWidth,
  }));
  expect(
    content,
    `${label}: page is ${content}px wide in a ${viewport}px viewport`,
  ).toBeLessThanOrEqual(viewport);
}

test.use({ viewport: { width: 320, height: 720 }, reducedMotion: "reduce" });

test.describe("Pages reflow at 320px without horizontal scrolling", () => {
  for (const path of [
    "/",
    "/shop",
    `/shop/${BOUQUET.slug}`,
    "/help-me-choose",
    "/create",
    "/custom-order",
    "/track-order",
    "/faq",
    "/contact",
    "/admin/login",
  ]) {
    test(path, async ({ page }) => {
      await page.goto(path);
      await expect(page.getByRole("heading", { level: 1 }).first()).toBeVisible();
      await expectNoHorizontalScroll(page, path);
    });
  }

  test("bag and every checkout step", async ({ page }) => {
    await addBouquetToBag(page);
    await page.goto("/cart");
    await expect(page.getByRole("complementary", { name: "Order summary" })).toBeVisible();
    await expectNoHorizontalScroll(page, "/cart");

    await page.goto("/checkout");
    await page.getByLabel("Your full name").fill("Ada Testwell");
    await expectNoHorizontalScroll(page, "checkout: your details");
    await page.getByLabel("Phone number").fill("+232 76 555 0199");
    await page.getByRole("button", { name: "Continue" }).click();
    await page.getByRole("radio", { name: /Delivery in Freetown/ }).check();
    await expect(page.getByLabel("Delivery area")).toBeVisible();
    await expectNoHorizontalScroll(page, "checkout: delivery");
    await page.getByRole("radio", { name: /Collect from the shop/ }).check();
    await page.getByLabel("They are for me").check();
    await page.getByRole("button", { name: "Continue" }).click();
    const days = page.getByRole("group", { name: "Collection day" });
    await expect(days).toBeVisible();
    await expectNoHorizontalScroll(page, "checkout: date");
    await days
      .getByRole("radio", { name: /^(?!Today)/, disabled: false })
      .first()
      .check({ force: true });
    await expect(page.getByRole("group", { name: "Collection time" })).toBeVisible();
    await expectNoHorizontalScroll(page, "checkout: date and time");
  });
});

/** The owner runs the shop from a phone, so every dashboard page must fit one too. */
test.describe("Shop manager pages reflow on a 390px phone", () => {
  test.use({ storageState: AUTH.Owner, viewport: { width: 390, height: 844 } });
  for (const path of [
    "/admin",
    "/admin/orders",
    "/admin/orders/order_mf-1024",
    "/admin/custom-orders",
    "/admin/deliveries",
    "/admin/payments",
    "/admin/refunds",
    "/admin/reports",
    "/admin/products",
    "/admin/inventory",
    "/admin/customers",
    "/admin/settings/payments",
    "/admin/settings/delivery",
    "/admin/audit-logs",
    "/admin/demo",
  ]) {
    test(path, async ({ page }) => {
      await page.goto(path);
      await expect(page.getByRole("heading", { level: 1 }).first()).toBeVisible();
      await expectNoHorizontalScroll(page, path);
    });
  }
});
