import { expect, test } from "@playwright/test";
import {
  answerMockProvider,
  definition,
  expectOrderBadges,
  money,
  nle,
  placePaidCollectionOrder,
} from "./support/app";

/** Spec §34 journeys 9 and 10: track the order as a customer and pay the outstanding balance. */
test.describe("Order tracking and the balance payment", () => {
  test("a failed balance payment keeps the deposit; the retry settles the order", async ({
    page,
  }) => {
    const reference = await placePaidCollectionOrder(page, "minimum");
    const paid = nle(await definition(page, "Paid so far").innerText());
    const balance = nle(await definition(page, "Balance to pay").innerText());
    expect(balance).toBeGreaterThan(0);

    await page.getByRole("link", { name: "Open tracking page" }).click();
    await page.waitForURL(/\/track-order\/[\w-]{20,}$/);
    const trackingUrl = page.url();
    await expect(page.getByRole("heading", { name: `Order ${reference}`, level: 1 })).toBeVisible();
    await expectOrderBadges(page, "Awaiting confirmation", "Deposit paid");

    // First attempt at the balance is declined by the provider.
    await page.getByRole("link", { name: "Pay remaining balance" }).click();
    await page.waitForURL(/\/pay-balance\//);
    await expect(
      page.getByRole("heading", { name: "Pay your remaining balance", level: 1 }),
    ).toBeVisible();
    await expect(page.getByRole("radio", { name: /^Pay the remaining balance/ })).toBeChecked();
    await page.getByRole("button", { name: `Pay ${money(balance)}` }).click();
    await page.waitForURL(/\/checkout\/mock\//);
    await expect(definition(page, "Amount")).toHaveText(money(balance));
    await answerMockProvider(page, "decline");

    await expect(page.getByText(/Anything you paid earlier is safe/)).toBeVisible();
    await expectOrderBadges(page, "Awaiting confirmation", "Deposit paid");
    await expect(definition(page, "Paid so far")).toHaveText(money(paid));
    await expect(definition(page, "Balance to pay")).toHaveText(money(balance));

    // The tracking page agrees, and the retry from there succeeds.
    await page.goto(trackingUrl);
    await expectOrderBadges(page, "Awaiting confirmation", "Deposit paid");
    await expect(definition(page, "Paid so far")).toHaveText(money(paid));
    await page.getByRole("link", { name: "Pay remaining balance" }).click();
    await page.getByRole("button", { name: `Pay ${money(balance)}` }).click();
    await answerMockProvider(page, "approve");

    await expectOrderBadges(page, "Awaiting confirmation", "Paid in full");
    await expect(definition(page, "Paid so far")).toHaveText(money(paid + balance));
    await expect(definition(page, "Paid in full")).toHaveText(money(0));
    await expect(page.getByRole("link", { name: "Pay remaining balance" })).toHaveCount(0);

    // Nothing is left to pay, so the balance page sends the customer back to tracking.
    await page.goto(trackingUrl.replace("/track-order/", "/pay-balance/"));
    await expect(page).toHaveURL(trackingUrl);
    await expectOrderBadges(page, "Awaiting confirmation", "Paid in full");
  });

  test("the private link opens the order; an order number or a wrong token does not", async ({
    page,
    browser,
  }) => {
    const reference = await placePaidCollectionOrder(page, "minimum");
    await page.getByRole("link", { name: "Open tracking page" }).click();
    await page.waitForURL(/\/track-order\/[\w-]{20,}$/);
    const trackingUrl = page.url();

    // A different browser with no cookies: only the link itself grants access.
    const stranger = await browser.newContext();
    const other = await stranger.newPage();
    try {
      await other.goto(trackingUrl);
      await expect(
        other.getByRole("heading", { name: `Order ${reference}`, level: 1 }),
      ).toBeVisible();
      await expect(other.getByRole("heading", { name: "Progress" })).toBeVisible();
      await expect(other.getByText("Payment received — done")).toBeVisible();
      await expect(other.getByRole("heading", { name: "What you ordered" })).toBeVisible();

      // The order number alone opens nothing.
      const confirmation = await other.goto(`/order-confirmation/${reference}`);
      expect(confirmation?.status()).toBe(404);
      const payment = await other.goto(`/checkout/payment?order=${reference}`);
      expect(payment?.status()).toBe(404);

      await other.goto("/track-order");
      const field = other.getByLabel("Tracking link or code");
      await field.fill(reference);
      await other.getByRole("button", { name: "Find my order" }).click();
      await expect(other.getByRole("main").getByRole("alert")).toContainText(
        "For your privacy an order number alone cannot open an order.",
      );
      await expect(other).toHaveURL(/\/track-order$/);

      await field.fill("not-a-real-tracking-code-0000000000");
      await other.getByRole("button", { name: "Find my order" }).click();
      await expect(other.getByRole("main").getByRole("alert")).toContainText(
        "We could not find an order for that tracking link.",
      );

      // Pasting the whole private link works.
      await field.fill(trackingUrl);
      await other.getByRole("button", { name: "Find my order" }).click();
      await other.waitForURL(trackingUrl);
      await expect(
        other.getByRole("heading", { name: `Order ${reference}`, level: 1 }),
      ).toBeVisible();

      // An invalid token is a plain 404 that reveals nothing.
      const missing = await other.goto("/track-order/AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA");
      expect(missing?.status()).toBe(404);
      await expect(other.getByText("Page not found")).toBeVisible();
      await expect(other.getByText(reference)).toHaveCount(0);
    } finally {
      await stranger.close();
    }
  });
});
