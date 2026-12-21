import { expect, test } from "@playwright/test";
import {
  adminContext,
  answerMockProvider,
  BUYER,
  chooseCollectionForSelf,
  chooseDayAndTime,
  confirmAndPlaceOrder,
  definition,
  expectOrderBadges,
  fillPurchaser,
  money,
  nle,
  startPayment,
} from "./support/app";

/** Spec §34 journey 4: complete the flower finder. */
test.describe("Flower finder", () => {
  test("five answers give suggestions within the budget, and it can be started again", async ({
    page,
  }) => {
    await page.goto("/help-me-choose");
    const question = page.getByRole("status").filter({ hasText: /^Question \d of 5$/ });
    const answer = (name: string | RegExp) =>
      page.getByRole("main").getByRole("button", { name, exact: typeof name === "string" });

    await expect(question).toHaveText("Question 1 of 5");
    await answer("Partner").click();
    await expect(question).toHaveText("Question 2 of 5");
    await expect(page.getByRole("heading", { name: "What is the occasion?" })).toBeVisible();
    await answer("Birthday").click();
    await expect(question).toHaveText("Question 3 of 5");
    await answer("Romantic").click();
    await expect(question).toHaveText("Question 4 of 5");

    // Going back keeps the journey usable.
    await page.getByRole("button", { name: "Previous question" }).click();
    await expect(question).toHaveText("Question 3 of 5");
    await answer("Romantic").click();

    const limit = 1500;
    await expect(page.getByRole("button", { name: "Use this limit" })).toBeDisabled();
    await page.getByLabel("Or set your own limit (NLe)").fill(String(limit));
    await page.getByRole("button", { name: "Use this limit" }).click();
    await expect(question).toHaveText("Question 5 of 5");
    await answer("I am flexible on the date").click();

    await expect(
      page.getByRole("heading", { name: "We think they will love these" }),
    ).toBeVisible();
    const answers = page.getByRole("list", { name: "Your answers" });
    await expect(answers.getByRole("button")).toHaveCount(5);
    await expect(answers).toContainText(`Up to ${money(limit)}`);

    const suggestions = page.getByRole("link", { name: "Personalise this bouquet" });
    await expect(suggestions.first()).toBeVisible();
    const prices = await page
      .getByRole("main")
      .getByRole("listitem")
      .getByText(/· NLe [\d,]+$/)
      .allTextContents();
    expect(prices.length).toBe(await suggestions.count());
    expect(prices.length).toBeGreaterThan(0);
    for (const price of prices) expect(nle(price)).toBeLessThanOrEqual(limit);
    await expect(page.getByText("Best match")).toHaveCount(1);

    // A suggestion leads to the product page.
    await suggestions.first().click();
    await page.waitForURL(/\/shop\/[\w-]+/);
    await expect(
      page
        .getByRole("button", { name: /^Add to bag/ })
        .filter({ visible: true })
        .first(),
    ).toBeVisible();

    await page.goto("/help-me-choose");
    await answer("Friend").click();
    await answer("Thank you").click();
    await answer("Classic").click();
    await answer("Up to NLe 1,000").click();
    await answer("I am flexible on the date").click();
    await expect(
      page.getByRole("heading", { name: "We think they will love these" }),
    ).toBeVisible();
    await page.getByRole("button", { name: "Start again" }).click();
    await expect(question).toHaveText("Question 1 of 5");
    await expect(page.getByRole("heading", { name: "Who are you shopping for?" })).toBeVisible();
  });
});

/** Spec §34 journey 3 (custom bouquet) and the 70% custom deposit rule. */
test.describe("Bouquet builder", () => {
  test("a self-designed bouquet reaches the bag with the 70% custom minimum", async ({ page }) => {
    await page.goto("/create");
    const sofar = page.getByRole("complementary", { name: "Your bouquet so far" });
    await expect(sofar.getByText("Add flowers to begin.")).toBeVisible();

    const morePink = page.getByRole("button", { name: "One more Pink Roses" });
    for (let i = 0; i < 6; i++) await morePink.click();
    await page.getByRole("button", { name: "One more White Baby’s breath" }).click();
    await expect(definition(sofar, "Stems")).toHaveText("7 of 40 max");
    const estimate = nle(await definition(sofar, "Estimated price").innerText());
    expect(estimate).toBeGreaterThan(0);
    const minimum = Math.ceil(estimate * 0.7);
    await expect(definition(sofar, "Minimum payment (70%)")).toHaveText(money(minimum));
    await page.getByRole("button", { name: "Continue" }).click();

    await expect(page.getByRole("heading", { name: "Wrapping and ribbon" })).toBeVisible();
    await page.getByRole("radio", { name: /^Blush pink/ }).check({ force: true });
    await page
      .getByRole("group", { name: "Ribbon" })
      .getByRole("radio", { name: "Gold" })
      .check({ force: true });
    await expect(definition(sofar, "Ribbon")).toHaveText("Gold");
    await page.getByRole("button", { name: "Continue" }).click();

    await expect(page.getByRole("heading", { name: "Extras and your message" })).toBeVisible();
    await page.getByRole("button", { name: "Continue" }).click();

    await expect(page.getByRole("heading", { name: "Review your bouquet" })).toBeVisible();
    await expect(definition(page.getByRole("main"), "Flowers")).toContainText("6 pink roses");
    await expect(page.getByText("Custom bouquets need a 70% minimum payment.")).toBeVisible();
    await page.getByRole("button", { name: `Add to bag · ${money(estimate)}` }).click();

    // The bag is priced by the server with the custom-bouquet rule.
    await page.waitForURL(/\/cart$/);
    await expect(page.getByRole("main").getByText("Your custom bouquet").first()).toBeVisible();
    const summary = page.getByRole("complementary", { name: "Order summary" });
    await expect(definition(summary, "Subtotal")).toHaveText(money(estimate));
    await expect(definition(summary, "Minimum payment today")).toHaveText(money(minimum));
    await expect(definition(summary, "Balance if you pay the minimum")).toHaveText(
      money(estimate - minimum),
    );

    // And the stored order carries the same 70% minimum.
    await summary.getByRole("link", { name: "Proceed to checkout" }).click();
    await page.waitForURL(/\/checkout$/);
    await fillPurchaser(page);
    await chooseCollectionForSelf(page);
    await chooseDayAndTime(page, "tomorrow");
    await confirmAndPlaceOrder(page);
    await expect(page.getByText(`A minimum payment of ${money(minimum)}`)).toBeVisible();
    await expect(page.getByRole("radio", { name: /^Pay a 70% deposit/ })).toBeVisible();
    await startPayment(page, "minimum");
    await answerMockProvider(page, "approve");
    await expectOrderBadges(page, "Awaiting confirmation", "Deposit paid");
    await expect(definition(page, "Paid so far")).toHaveText(money(minimum));
    await expect(page.getByText("6 Pink Roses", { exact: false })).toBeVisible();
  });
});

/** Spec §34 journeys 5 and 6: request a quotation, accept it and pay the deposit. */
test.describe("Florist’s Choice custom request", () => {
  test("request → owner sends a quotation → customer accepts and pays the deposit", async ({
    page,
    browser,
  }) => {
    await page.goto("/custom-order");
    await page.getByLabel(/^Occasion/).selectOption({ label: "Anniversaries" });
    await page
      .getByRole("group", { name: /^Preferred colours/ })
      .getByRole("checkbox", { name: "Pink" })
      .check({ force: true });
    await page.getByLabel("Your budget (NLe)").fill("800");
    await page.getByLabel(/^Tell us what you have in mind/).fill("Soft and romantic, please.");
    await page.getByLabel("Your name").fill(BUYER.name);
    await page.getByLabel("Phone or WhatsApp").fill(BUYER.phone);
    await page.getByRole("button", { name: "Send my request" }).click();

    await page.waitForURL(/\/custom-order\/[\w-]{20,}/);
    await expect(
      page.getByRole("heading", { name: "Thank you — we have your request", level: 1 }),
    ).toBeVisible();
    await expect(page.getByText("Nothing is charged until you accept it.")).toBeVisible();
    const requestUrl = page.url().split("?")[0] ?? "";
    const requestRef =
      (await page.getByText(/^Custom request CR-\d+$/).innerText()).match(/CR-\d+/)?.[0] ?? "";
    expect(requestRef).toMatch(/^CR-\d+$/);

    // The owner prices it in the shop manager (a separate signed-in browser).
    const { context: staffContext, admin } = await adminContext(browser);
    try {
      await admin
        .getByRole("navigation", { name: "Shop manager" })
        .getByRole("link", { name: "Custom requests" })
        .click();
      await admin
        .getByRole("table", { name: "Custom bouquet requests" })
        .getByRole("link", { name: requestRef })
        .click();
      await expect(
        admin.getByRole("heading", { name: `Request ${requestRef}`, level: 1 }),
      ).toBeVisible();
      await expect(admin.getByText("Soft and romantic, please.")).toBeVisible();
      const line = admin.getByRole("group", { name: "Quotation line 1" });
      await line.getByLabel("Line 1 description").fill("Bespoke pink rose and lily bouquet");
      await line.getByLabel("Price (NLe)").fill("800");
      await admin.getByLabel(/^Note to the customer/).fill("We will use the freshest pinks.");
      await admin.getByRole("button", { name: "Send quotation" }).click();
      await expect(admin.getByRole("heading", { name: "Send a revised quotation" })).toBeVisible();
    } finally {
      await staffContext.close();
    }

    // The customer sees the quotation on their private page and accepts.
    await page.goto(requestUrl);
    await expect(
      page.getByRole("heading", { name: "Your quotation is ready", level: 1 }),
    ).toBeVisible();
    const quote = page.getByRole("region", { name: "Quotation" });
    await expect(quote).toContainText("Bespoke pink rose and lily bouquet");
    await expect(quote).toContainText("We will use the freshest pinks.");
    await expect(quote).toContainText(`A minimum payment of 70% (${money(560)})`);
    await quote.getByRole("button", { name: "Accept and continue to payment" }).click();

    await page.waitForURL(/\/checkout\/payment\?order=MF-\d+/);
    const reference = new URL(page.url()).searchParams.get("order") ?? "";
    await expect(page.getByText(`A minimum payment of ${money(560)}`)).toBeVisible();
    await expect(definition(page, "Order total")).toHaveText(money(800));
    await startPayment(page, "minimum");
    await answerMockProvider(page, "approve");
    await expect(page).toHaveURL(new RegExp(`/order-confirmation/${reference}`));
    await expectOrderBadges(page, "Awaiting confirmation", "Deposit paid");
    await expect(definition(page, "Paid so far")).toHaveText(money(560));
    await expect(definition(page, "Balance to pay")).toHaveText(money(240));

    // The request page now points at the order instead of offering the quotation again.
    await page.goto(requestUrl);
    await expect(page.getByText("Quotation accepted")).toBeVisible();
    await expect(page.getByRole("button", { name: "Accept and continue to payment" })).toHaveCount(
      0,
    );
  });
});
