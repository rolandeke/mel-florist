import { expect, test } from "@playwright/test";
import {
  addBouquetToBag,
  AUTH,
  answerMockProvider,
  BOUQUET,
  openAdminOrder,
  placeCollectionOrder,
  startPayment,
} from "../e2e/support/app";
import { expectNoSeriousViolations } from "./axe";

test.use({ reducedMotion: "reduce" });

test.describe("Storefront pages have no serious WCAG 2.2 A/AA violations", () => {
  const pages: [string, string, RegExp | string][] = [
    ["home", "/", /./],
    ["shop", "/shop", "Our bouquets"],
    ["product", `/shop/${BOUQUET.slug}`, BOUQUET.name],
    ["flower finder", "/help-me-choose", "Help me choose"],
    ["bouquet builder", "/create", /Design it yourself/],
    ["custom request", "/custom-order", /Tell us the feeling/],
    ["track order", "/track-order", "Track your order"],
    ["FAQ", "/faq", /./],
    ["contact", "/contact", /./],
    ["customer sign-in", "/login", /./],
    ["admin sign-in", "/admin/login", "Shop manager"],
  ];
  for (const [label, path, heading] of pages) {
    test(label, async ({ page }) => {
      await page.goto(path);
      await expect(page.getByRole("heading", { level: 1, name: heading }).first()).toBeVisible();
      await expectNoSeriousViolations(page, label);
    });
  }

  test("product page with the greeting card editor open", async ({ page }) => {
    await page.goto(`/shop/${BOUQUET.slug}`);
    await page.getByRole("radio", { name: /^Personalised message card/ }).check({ force: true });
    await expect(page.getByRole("figure", { name: "Greeting card preview" })).toBeVisible();
    await expectNoSeriousViolations(page, "product + card editor");
  });

  test("bag drawer, bag page and every checkout step", async ({ page }) => {
    await addBouquetToBag(page);
    await expectNoSeriousViolations(page, "bag drawer");

    await page.goto("/cart");
    await expect(page.getByRole("complementary", { name: "Order summary" })).toContainText(
      "Minimum payment today",
    );
    await expectNoSeriousViolations(page, "bag");

    await page.goto("/checkout");
    await expect(page.getByLabel("Your full name")).toBeVisible();
    await expectNoSeriousViolations(page, "checkout: your details");

    // Validation errors are part of the experience too.
    await page.getByRole("button", { name: "Continue" }).click();
    await expect(page.getByRole("main").getByRole("alert").first()).toBeVisible();
    await expectNoSeriousViolations(page, "checkout: validation errors");

    await page.getByLabel("Your full name").fill("Ada Testwell");
    await page.getByLabel("Phone number").fill("+232 76 555 0199");
    await page.getByRole("button", { name: "Continue" }).click();
    await page.getByRole("radio", { name: /Delivery in Freetown/ }).check();
    await expect(page.getByLabel("Delivery area")).toBeVisible();
    await expectNoSeriousViolations(page, "checkout: delivery");

    await page.getByRole("radio", { name: /Collect from the shop/ }).check();
    await page.getByLabel("They are for me").check();
    await page.getByRole("button", { name: "Continue" }).click();
    const days = page.getByRole("group", { name: "Collection day" });
    await expect(days).toBeVisible();
    await days
      .getByRole("radio", { name: /^(?!Today)/, disabled: false })
      .first()
      .check({ force: true });
    await expect(page.getByRole("group", { name: "Collection time" })).toBeVisible();
    await expectNoSeriousViolations(page, "checkout: date and time");

    await page
      .getByRole("group", { name: "Collection time" })
      .getByRole("radio", { disabled: false })
      .first()
      .check({ force: true });
    await page.getByRole("button", { name: "Continue" }).click();
    await expect(page.getByRole("button", { name: "Continue to payment" })).toBeVisible();
    await expectNoSeriousViolations(page, "checkout: review");
  });

  test("payment, simulated provider, confirmation and tracking", async ({ page }) => {
    await placeCollectionOrder(page);
    await expectNoSeriousViolations(page, "payment");
    await page.getByRole("radio", { name: /^Pay another amount/ }).check();
    await page.getByLabel("Amount to pay now (NLe)").fill("1");
    await page.getByRole("button", { name: /^Pay (NLe|now)/ }).click();
    await expect(page.getByRole("main").getByRole("alert")).toBeVisible();
    await expectNoSeriousViolations(page, "payment: amount error");

    await startPayment(page, "minimum");
    await page.waitForURL(/\/checkout\/mock\//);
    await expectNoSeriousViolations(page, "simulated provider");
    await answerMockProvider(page, "approve");
    await expectNoSeriousViolations(page, "order confirmation");

    await page.getByRole("link", { name: "Open tracking page" }).click();
    await page.waitForURL(/\/track-order\/[\w-]{20,}$/);
    await expectNoSeriousViolations(page, "order tracking");
    await page.getByRole("link", { name: "Pay remaining balance" }).click();
    await page.waitForURL(/\/pay-balance\//);
    await expectNoSeriousViolations(page, "pay balance");
  });

  test("flower finder results", async ({ page }) => {
    await page.goto("/help-me-choose");
    const main = page.getByRole("main");
    for (const name of ["Partner", "Birthday", "Romantic", "NLe 1,000 – 2,000"])
      await main.getByRole("button", { name, exact: true }).click();
    await main.getByRole("button", { name: "I am flexible on the date" }).click();
    await expect(
      page.getByRole("heading", { name: "We think they will love these" }),
    ).toBeVisible();
    await expectNoSeriousViolations(page, "flower finder results");
  });

  test("not-found page", async ({ page }) => {
    await page.goto("/shop/this-bouquet-does-not-exist");
    await expect(page.getByText("Page not found")).toBeVisible();
    await expectNoSeriousViolations(page, "not found");
  });
});

test.describe("Shop manager pages have no serious WCAG 2.2 A/AA violations", () => {
  test.use({ storageState: AUTH.Owner });

  test("overview", async ({ page }) => {
    await page.goto("/admin");
    await expect(page.getByRole("region", { name: "Today" })).toBeVisible();
    await expectNoSeriousViolations(page, "admin overview");
  });

  test("orders list", async ({ page }) => {
    await page.goto("/admin/orders");
    await expect(page.getByRole("table", { name: "Orders" })).toBeVisible();
    await expectNoSeriousViolations(page, "admin orders");
  });

  test("order detail", async ({ page }) => {
    await openAdminOrder(page, "MF-1024");
    await expectNoSeriousViolations(page, "admin order detail");
  });

  test("payment settings", async ({ page }) => {
    await page.goto("/admin/settings/payments");
    await expect(
      page.getByRole("heading", { name: "Payments and deposits", level: 1 }),
    ).toBeVisible();
    await expectNoSeriousViolations(page, "admin payment settings");
  });

  test("custom requests, inventory and products", async ({ page }) => {
    for (const [path, label] of [
      ["/admin/custom-orders", "admin custom requests"],
      ["/admin/inventory", "admin inventory"],
      ["/admin/products", "admin products"],
    ] as const) {
      await page.goto(path);
      await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
      await expectNoSeriousViolations(page, label);
    }
  });
});
