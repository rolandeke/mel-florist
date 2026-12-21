import { expect, test } from "@playwright/test";
import { BOUQUET, definition, money, nle } from "./support/app";

/** Spec §34 journeys 1 and 3: browse, filter, customise a bouquet, add extras, bag totals. */
test.describe("Browse, personalise and add to bag", () => {
  test("@mobile filter the shop, personalise a bouquet and see the bag totals", async ({
    page,
  }) => {
    await page.goto("/shop");
    await expect(page.getByRole("heading", { name: "Our bouquets", level: 1 })).toBeVisible();
    const count = page.getByRole("status").filter({ hasText: /bouquets?$/ });
    await expect(count).toHaveText("12 bouquets");

    // Filters live in a sidebar on desktop and in a sheet on small screens.
    const openFilters = page.getByRole("button", { name: "Filter", exact: true });
    const inSheet = await openFilters.isVisible();
    if (inSheet) await openFilters.click();
    const filters = inSheet
      ? page.getByRole("dialog", { name: "Filter" })
      : page.getByRole("complementary", { name: "Filters" });
    // Each filter is applied through the URL, so the control reflects the new state once it lands.
    const birthdays = filters.getByRole("checkbox", { name: "Birthdays" });
    await birthdays.click();
    await expect(birthdays).toBeChecked();
    const band = filters.getByRole("radio", { name: "NLe 1,000 – 2,000" });
    await band.click();
    await expect(band).toBeChecked();
    if (inSheet) {
      await filters.getByRole("button", { name: /^Show \d+ bouquets?$/ }).click();
      await expect(page.getByRole("dialog", { name: "Filter" })).toBeHidden();
    }

    await expect(count).not.toHaveText("12 bouquets");
    await expect(page).toHaveURL(/occasion=birthdays/);
    const cards = page.getByRole("main").getByRole("article");
    const shown = await cards.count();
    expect(shown).toBeGreaterThan(0);
    await expect(count).toHaveText(new RegExp(`^${shown} bouquets?$`));
    // A bouquet is listed when one of its sizes falls in the band, so its starting price is at most
    // the band's top.
    for (const price of await cards.getByText(/^from NLe/).allTextContents())
      expect(nle(price)).toBeLessThanOrEqual(2000);

    // Open a product from the filtered results.
    await cards.getByRole("link", { name: BOUQUET.name }).click();
    await expect(page.getByRole("heading", { name: BOUQUET.name, level: 1 })).toBeVisible();

    // Size, wrap and ribbon.
    const deluxe = page.getByRole("radio", { name: /^Deluxe/ });
    const classicPrice = nle(await definition(page, "Your bouquet").innerText());
    await deluxe.check({ force: true });
    await expect(definition(page, "Your bouquet")).not.toHaveText(money(classicPrice));
    const deluxePrice = nle(await definition(page, "Your bouquet").innerText());
    expect(deluxePrice).toBeGreaterThan(classicPrice);
    await page.getByRole("radio", { name: BOUQUET.wrap, exact: true }).check({ force: true });
    await expect(page.getByRole("group", { name: `Wrapping · ${BOUQUET.wrap}` })).toBeVisible();
    await page
      .getByRole("group", { name: /^Ribbon/ })
      .getByRole("radio", { name: "Gold" })
      .check({ force: true });
    await expect(page.getByRole("group", { name: "Ribbon · Gold" })).toBeVisible();

    // An extra: one box of chocolates.
    await page.getByRole("button", { name: "Add one Chocolates" }).click();
    const extra = 150;

    // Greeting card with a live preview.
    await page.getByRole("radio", { name: /^Personalised message card/ }).check({ force: true });
    const preview = page.getByRole("figure", { name: "Greeting card preview" });
    await expect(preview).toContainText("Your message will appear here.");
    await page.getByLabel(/^To/).fill("Mama");
    await page.getByLabel("Your message").fill("Happy birthday, with all my love.");
    await page.getByLabel(/^From/).fill("Ada");
    await expect(preview).toContainText("Mama");
    await expect(preview).toContainText("Happy birthday, with all my love.");
    await expect(preview).toContainText("Ada");
    await expect(preview).not.toContainText("Your message will appear here.");

    // The on-page estimate follows the choices (50% default deposit rule).
    const total = deluxePrice + extra;
    await expect(definition(page, "Your bouquet")).toHaveText(money(total));
    await expect(definition(page, /^Minimum payment to secure your order/)).toHaveText(
      money(Math.ceil(total / 2)),
    );

    // Desktop shows the price on the button; small screens use a sticky bar with the price beside it.
    await page
      .getByRole("button", { name: /^Add to bag/ })
      .filter({ visible: true })
      .first()
      .click();
    const drawer = page.getByRole("dialog", { name: "Your bag" });
    await expect(drawer).toBeVisible();
    await expect(drawer.getByRole("link", { name: BOUQUET.name })).toBeVisible();
    await expect(drawer).toContainText("Deluxe");
    await expect(drawer).toContainText(`${BOUQUET.wrap} wrap`);
    await expect(drawer).toContainText("Gold ribbon");
    await expect(drawer).toContainText("Chocolates");
    await drawer.getByRole("link", { name: "View bag" }).click();

    // Bag page: server-priced totals.
    await page.waitForURL(/\/cart$/);
    const summary = page.getByRole("complementary", { name: "Order summary" });
    await expect(definition(summary, "Subtotal")).toHaveText(money(total));
    await expect(definition(summary, "Order total")).toHaveText(money(total));
    await expect(definition(summary, "Minimum payment today")).toHaveText(
      money(Math.ceil(total / 2)),
    );
    await expect(definition(summary, "Balance if you pay the minimum")).toHaveText(
      money(total - Math.ceil(total / 2)),
    );

    // Quantity changes are repriced: two bouquets, while the box of chocolates stays one per line.
    await page.getByRole("button", { name: "Increase quantity" }).click();
    await expect(definition(summary, "Subtotal")).toHaveText(money(deluxePrice * 2 + extra));
    await page.getByRole("button", { name: "Decrease quantity" }).click();
    await expect(definition(summary, "Subtotal")).toHaveText(money(total));
    await expect(summary.getByRole("link", { name: "Proceed to checkout" })).toBeVisible();
  });
});
