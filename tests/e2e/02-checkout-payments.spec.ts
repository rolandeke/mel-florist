import { expect, test } from "@playwright/test";
import {
  addBouquetToBag,
  answerMockProvider,
  BOUQUET,
  BUYER,
  chooseCollectionForSelf,
  chooseDayAndTime,
  chooseDelivery,
  confirmAndPlaceOrder,
  definition,
  expectOrderBadges,
  fillPurchaser,
  money,
  nle,
  placeCollectionOrder,
  startPayment,
} from "./support/app";

/** Spec §34 journeys 1 and 2, plus the deposit and payment rules of §20. */
test.describe("Guest checkout and the minimum payment", () => {
  test("@mobile collection order secured with the minimum deposit", async ({ page }) => {
    await addBouquetToBag(page);
    await page
      .getByRole("dialog", { name: "Your bag" })
      .getByRole("link", { name: "Checkout" })
      .click();
    await page.waitForURL(/\/checkout$/);
    await expect(page.getByRole("heading", { name: "Checkout", level: 1 })).toBeVisible();

    await fillPurchaser(page);
    await chooseCollectionForSelf(page);
    await chooseDayAndTime(page, "tomorrow");

    // Review step: the server quote explains the minimum before anything is charged.
    const summary = page.getByRole("complementary", { name: "Order summary" });
    const total = nle(await definition(summary, "Order total").innerText());
    const minimum = Math.ceil(total / 2);
    await expect(definition(summary, "Collection from the shop")).toHaveText("Free");
    await expect(definition(summary, "Minimum payment today")).toHaveText(money(minimum));
    await expect(page.getByText("How payment works")).toBeVisible();

    const reference = await confirmAndPlaceOrder(page);
    expect(reference).toMatch(/^MF-\d+$/);

    // Payment page offers full, minimum and another amount; nothing is paid yet.
    await expect(page.getByRole("radio", { name: /^Pay in full/ })).toBeVisible();
    await expect(page.getByRole("radio", { name: /^Pay a 50% deposit/ })).toBeVisible();
    await expect(page.getByRole("radio", { name: /^Pay another amount/ })).toBeVisible();
    const order = page.getByRole("complementary", { name: "Order summary" });
    await expect(definition(order, "Paid so far")).toHaveText(money(0));

    await startPayment(page, "minimum");
    await page.waitForURL(/\/checkout\/mock\//);
    await expect(definition(page, "Order")).toHaveText(reference);
    await expect(definition(page, "Amount")).toHaveText(money(minimum));
    await answerMockProvider(page, "approve");

    // Confirmation reads the database: deposit verified, shop still has to confirm.
    await expect(page).toHaveURL(new RegExp(`/order-confirmation/${reference}`));
    await expect(
      page.getByRole("heading", { name: `Thank you, ${BUYER.name.split(" ")[0]}.`, level: 1 }),
    ).toBeVisible();
    await expectOrderBadges(page, "Awaiting confirmation", "Deposit paid");
    await expect(definition(page, "Paid so far")).toHaveText(money(minimum));
    await expect(definition(page, "Balance to pay")).toHaveText(money(total - minimum));
    await expect(page.getByText(`Balance to pay: ${money(total - minimum)}`)).toBeVisible();
    await expect(page.getByRole("link", { name: "Pay remaining balance" })).toBeVisible();
    await expect(page.getByRole("link", { name: "Open tracking page" })).toBeVisible();
    await expect(page.getByText(BOUQUET.name).first()).toBeVisible();
  });

  test("paying in full leaves no balance", async ({ page }) => {
    const reference = await placeCollectionOrder(page);
    const total = nle(await definition(page, "Order total").innerText());
    await startPayment(page, "full");
    await answerMockProvider(page, "approve");

    await expect(page).toHaveURL(new RegExp(`/order-confirmation/${reference}`));
    await expectOrderBadges(page, "Awaiting confirmation", "Paid in full");
    await expect(definition(page, "Paid so far")).toHaveText(money(total));
    await expect(definition(page, "Paid in full")).toHaveText(money(0));
    await expect(page.getByRole("link", { name: "Pay remaining balance" })).toHaveCount(0);
    await expect(page.getByText(/^Balance to pay/)).toHaveCount(0);
  });

  test("a browser redirect is never proof of payment", async ({ page }) => {
    const reference = await placeCollectionOrder(page);
    // Pretend to come back from the provider without having paid.
    await page.goto(`/order-confirmation/${reference}?payment=received`);
    await expectOrderBadges(page, "Awaiting payment", "Unpaid");
    await expect(page.getByRole("heading", { name: "Your order", level: 1 })).toBeVisible();
    await expect(definition(page, "Paid so far")).toHaveText(money(0));
    await expect(page.getByRole("link", { name: "Continue to payment" })).toBeVisible();
  });

  test("another amount below the minimum is rejected; one above it is accepted", async ({
    page,
  }) => {
    const reference = await placeCollectionOrder(page);
    const total = nle(await definition(page, "Order total").innerText());
    const minimum = Math.ceil(total / 2);

    await startPayment(page, { custom: String(minimum - 75) });
    await expect(page.getByRole("main").getByRole("alert")).toHaveText(
      `The minimum payment for this order is ${money(minimum)}.`,
    );
    await expect(page.getByLabel("Amount to pay now (NLe)")).toHaveAttribute(
      "aria-invalid",
      "true",
    );
    await expect(page).toHaveURL(/\/checkout\/payment\?order=/);

    await page.getByLabel("Amount to pay now (NLe)").fill(String(total + 10));
    await page.getByRole("button", { name: /^Pay (NLe|now)/ }).click();
    await expect(page.getByRole("main").getByRole("alert")).toHaveText(
      `The most you can pay is ${money(total)}.`,
    );

    // Nothing was charged by the rejected attempts.
    await page.goto(`/order-confirmation/${reference}`);
    await expectOrderBadges(page, "Awaiting payment", "Unpaid");

    await page.getByRole("link", { name: "Continue to payment" }).click();
    const chosen = minimum + 25;
    await startPayment(page, { custom: String(chosen) });
    await page.waitForURL(/\/checkout\/mock\//);
    await expect(definition(page, "Amount")).toHaveText(money(chosen));
    await answerMockProvider(page, "approve");
    await expect(page.getByText("Awaiting confirmation", { exact: true }).first()).toBeVisible();
    await expect(definition(page, "Paid so far")).toHaveText(money(chosen));
    await expect(definition(page, "Balance to pay")).toHaveText(money(total - chosen));
  });

  test("declined and cancelled payments leave the order awaiting payment; a retry succeeds", async ({
    page,
  }) => {
    const reference = await placeCollectionOrder(page);
    const total = nle(await definition(page, "Order total").innerText());
    const minimum = Math.ceil(total / 2);

    await startPayment(page, "minimum");
    await answerMockProvider(page, "decline");
    await expect(page).toHaveURL(new RegExp(`/order-confirmation/${reference}`));
    await expect(
      page.getByText(/That payment did not go through and nothing was taken/),
    ).toBeVisible();
    await expectOrderBadges(page, "Awaiting payment", "Unpaid");
    await expect(definition(page, "Paid so far")).toHaveText(money(0));
    await expect(page.getByText(`Pay ${money(minimum)} to secure your order`)).toBeVisible();

    await page.getByRole("link", { name: "Continue to payment" }).click();
    await startPayment(page, "minimum");
    await answerMockProvider(page, "cancel");
    await expect(page.getByText(/The payment was cancelled/)).toBeVisible();
    await expectOrderBadges(page, "Awaiting payment", "Unpaid");
    await expect(definition(page, "Paid so far")).toHaveText(money(0));

    await page.getByRole("link", { name: "Continue to payment" }).click();
    await startPayment(page, "minimum");
    await answerMockProvider(page, "approve");
    await expectOrderBadges(page, "Awaiting confirmation", "Deposit paid");
    await expect(definition(page, "Paid so far")).toHaveText(money(minimum));
  });

  test("delivery adds the area fee and collects all of it in the minimum payment", async ({
    page,
  }) => {
    await addBouquetToBag(page);
    await page.goto("/checkout");
    await fillPurchaser(page);
    const summary = page.getByRole("complementary", { name: "Order summary" });
    const subtotal = nle(await definition(summary, "Subtotal").innerText());

    await chooseDelivery(page, /^Lumley/);
    const fee = nle(await definition(summary, "Delivery to Lumley").innerText());
    expect(fee).toBeGreaterThan(0);
    await expect(definition(summary, "Order total")).toHaveText(money(subtotal + fee));
    // 50% of the flowers plus the whole delivery fee.
    const minimum = Math.ceil(subtotal / 2) + fee;
    await expect(definition(summary, "Minimum payment today")).toHaveText(money(minimum));

    await chooseDayAndTime(page, "tomorrow");
    const reference = await confirmAndPlaceOrder(page);
    await expect(page.getByText(`A minimum payment of ${money(minimum)}`)).toBeVisible();
    await expect(definition(page, "Delivery to Lumley")).toHaveText(money(fee));

    await startPayment(page, "minimum");
    await page.waitForURL(/\/checkout\/mock\//);
    await expect(definition(page, "Amount")).toHaveText(money(minimum));
    await answerMockProvider(page, "approve");
    await expect(page).toHaveURL(new RegExp(`/order-confirmation/${reference}`));
    await expectOrderBadges(page, "Awaiting confirmation", "Deposit paid");
    await expect(definition(page, "Paid so far")).toHaveText(money(minimum));
    await expect(definition(page, "Balance to pay")).toHaveText(money(subtotal + fee - minimum));
    await expect(
      page.getByText("The balance must be paid before your order goes out for delivery."),
    ).toBeVisible();
  });

  test("a same-day order must be paid in full", async ({ page }) => {
    await addBouquetToBag(page);
    await page.goto("/checkout");
    await fillPurchaser(page);
    await chooseCollectionForSelf(page);
    const bookedToday = await chooseDayAndTime(page, "today");
    test.skip(
      !bookedToday,
      "No same-day collection time is bookable right now (past the cut-off or lead time). The app offers no clock override, so the same-day rule is covered by the unit tests instead.",
    );

    const summary = page.getByRole("complementary", { name: "Order summary" });
    const total = nle(await definition(summary, "Order total").innerText());
    await expect(definition(summary, "Minimum payment today")).toHaveText(money(total));
    await expect(summary.getByText("Full payment is required for this order")).toBeVisible();

    await confirmAndPlaceOrder(page);
    await expect(page.getByText(`A minimum payment of ${money(total)}`)).toBeVisible();
    await expect(page.getByRole("radio", { name: /^Pay in full/ })).toBeChecked();
    await expect(page.getByRole("radio", { name: /deposit/ })).toHaveCount(0);
    await expect(page.getByRole("radio", { name: /^Pay another amount/ })).toHaveCount(0);
    await startPayment(page, "full");
    await answerMockProvider(page, "approve");
    await expectOrderBadges(page, "Awaiting confirmation", "Paid in full");
  });
});
