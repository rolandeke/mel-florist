import { expect, test, type Locator, type Page } from "@playwright/test";
import { addBouquetToBag } from "../e2e/support/app";

/** Presses Tab until `target` has focus. Fails if it is not reachable by keyboard. */
async function tabTo(page: Page, target: Locator, limit = 60): Promise<void> {
  for (let i = 0; i < limit; i++) {
    if (await target.evaluate((el) => el === document.activeElement).catch(() => false)) return;
    await page.keyboard.press("Tab");
  }
  await expect(target, "reachable with the Tab key").toBeFocused();
}

/** Tabs forwards and backwards and checks that focus never leaves the dialog. */
async function expectFocusTrapped(page: Page, dialog: Locator): Promise<void> {
  const inside = () => dialog.evaluate((el) => el.contains(document.activeElement));
  expect(await inside()).toBe(true);
  for (let i = 0; i < 25; i++) {
    await page.keyboard.press("Tab");
    expect(await inside(), `focus stayed in the dialog after ${i + 1} Tab presses`).toBe(true);
  }
  for (let i = 0; i < 5; i++) {
    await page.keyboard.press("Shift+Tab");
    expect(await inside()).toBe(true);
  }
}

test.describe("Keyboard access", () => {
  test("the skip link is the first stop and moves focus to the main content", async ({ page }) => {
    await page.goto("/");
    await page.keyboard.press("Tab");
    const skip = page.getByRole("link", { name: "Skip to content" });
    await expect(skip).toBeFocused();
    await expect(skip).toBeInViewport();
    await page.keyboard.press("Enter");
    await expect(page).toHaveURL(/#main$/);
    // The next Tab lands inside <main>, not back in the header.
    await page.keyboard.press("Tab");
    expect(
      await page.evaluate(() => document.querySelector("main")?.contains(document.activeElement)),
    ).toBe(true);
  });

  test("the mobile menu traps focus and returns it to the menu button", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/");
    const open = page.getByRole("button", { name: "Open menu" });
    await open.focus();
    await page.keyboard.press("Enter");
    const menu = page.getByRole("dialog", { name: "Menu" });
    await expect(menu).toBeVisible();
    await expect(menu.getByRole("navigation", { name: "Mobile" })).toBeVisible();
    await expectFocusTrapped(page, menu);
    await page.keyboard.press("Escape");
    await expect(menu).toBeHidden();
    await expect(open).toBeFocused();
  });

  test("the bag drawer traps focus and returns it to the bag button", async ({ page }) => {
    await addBouquetToBag(page);
    const drawer = page.getByRole("dialog", { name: "Your bag" });
    await page.keyboard.press("Escape");
    await expect(drawer).toBeHidden();

    const bag = page.getByRole("button", { name: "Shopping bag, 1 item" });
    await bag.focus();
    await page.keyboard.press("Enter");
    await expect(drawer).toBeVisible();
    await expectFocusTrapped(page, drawer);
    await page.keyboard.press("Escape");
    await expect(drawer).toBeHidden();
    await expect(bag).toBeFocused();
  });

  test("checkout can be completed with the keyboard up to the payment step", async ({ page }) => {
    await addBouquetToBag(page);
    await page.keyboard.press("Escape");
    await page.goto("/checkout");
    const next = page.getByRole("button", { name: "Continue", exact: true });

    // Step 1: details. Enter in a text field submits the step.
    const name = page.getByLabel("Your full name");
    await expect(name).toBeVisible();
    await tabTo(page, name);
    await page.keyboard.type("Ada Testwell");
    await page.keyboard.press("Enter");
    // The missing phone number is announced and focused.
    const phone = page.getByLabel("Phone number");
    await expect(phone).toBeFocused();
    await expect(phone).toHaveAttribute("aria-invalid", "true");
    await page.keyboard.type("+232 76 555 0199");
    await page.keyboard.press("Enter");

    // Step 2: focus moves to the new step's heading.
    await expect(page.getByRole("heading", { name: "Collection or delivery" })).toBeFocused();
    await tabTo(page, page.getByRole("radio", { name: /Collect from the shop/ }));
    const forMe = page.getByLabel("They are for me");
    await tabTo(page, forMe);
    await page.keyboard.press("Space");
    await expect(forMe).toBeChecked();
    await tabTo(page, next);
    await page.keyboard.press("Enter");

    // Step 3: day and time are radio groups (Tab in, arrows or Space to choose).
    await expect(page.getByRole("heading", { name: "Date and time" })).toBeFocused();
    const days = page.getByRole("group", { name: "Collection day" });
    await expect(days).toBeVisible();
    const tomorrow = days.getByRole("radio", { name: /^(?!Today)/, disabled: false }).first();
    await page.keyboard.press("Tab");
    expect(await days.evaluate((el) => el.contains(document.activeElement))).toBe(true);
    for (let i = 0; i < 3 && !(await tomorrow.evaluate((el) => el === document.activeElement)); i++)
      await page.keyboard.press("ArrowRight");
    await expect(tomorrow).toBeFocused();
    await page.keyboard.press("Space");
    await expect(tomorrow).toBeChecked();
    const times = page.getByRole("group", { name: "Collection time" });
    await expect(times).toBeVisible();
    await page.keyboard.press("Tab");
    expect(await times.evaluate((el) => el.contains(document.activeElement))).toBe(true);
    await page.keyboard.press("Space");
    await expect(times.getByRole("radio", { checked: true })).toHaveCount(1);
    await tabTo(page, next);
    await page.keyboard.press("Enter");

    // Step 4: accept the terms and continue.
    await expect(page.getByRole("heading", { name: "Review and confirm" })).toBeFocused();
    const terms = page.getByRole("checkbox", { name: /I agree to the/ });
    await tabTo(page, terms);
    await page.keyboard.press("Space");
    await expect(terms).toBeChecked();
    const pay = page.getByRole("button", { name: "Continue to payment" });
    // The button is disabled while the server re-prices the order; wait as a person would.
    await expect(pay).toBeEnabled();
    await tabTo(page, pay);
    await page.keyboard.press("Enter");

    await page.waitForURL(/\/checkout\/payment\?order=MF-\d+/);
    await expect(page.getByRole("heading", { name: "Secure your order", level: 1 })).toBeVisible();
    // The amount choice and the pay button are keyboard-operable too.
    const deposit = page.getByRole("radio", { name: /deposit/ });
    await tabTo(page, page.getByRole("radio", { name: /^Pay in full/ }));
    await page.keyboard.press("ArrowDown");
    await expect(deposit).toBeChecked();
    await tabTo(page, page.getByRole("button", { name: /^Pay NLe/ }));
  });
});
