import {
  expect,
  type Browser,
  type BrowserContext,
  type Locator,
  type Page,
} from "@playwright/test";

/**
 * Shared steps for the storefront and owner journeys. Everything here drives
 * the real UI through roles, labels and visible text — no test-only hooks.
 *
 * Stock is finite in the demo database (the default Ivory wrap has only a
 * handful of sheets), so journeys order Blush Whisper in the plentiful
 * Blush pink wrap unless a test needs something else.
 */
export const BOUQUET = { slug: "blush-whisper", name: "Blush Whisper", wrap: "Blush pink" };

export const BUYER = { name: "Ada Testwell", phone: "+232 76 555 0199" };

/** "NLe 1,200" → 1200. */
export const nle = (text: string): number => {
  const match = text.replace(/,/g, "").match(/NLe\s*(-?\d+(?:\.\d+)?)/);
  if (!match) throw new Error(`No NLe amount in "${text}"`);
  return Number(match[1]);
};
export const money = (amount: number): string => `NLe ${amount.toLocaleString("en-GB")}`;

/** The <dd> paired with a <dt> label inside a definition list. */
export const definition = (scope: Page | Locator, term: string | RegExp): Locator =>
  scope.locator("dt").filter({ hasText: term }).first().locator("xpath=following-sibling::dd[1]");

export async function addBouquetToBag(
  page: Page,
  options: { slug?: string; wrap?: string; size?: RegExp } = {},
): Promise<void> {
  await page.goto(`/shop/${options.slug ?? BOUQUET.slug}`);
  if (options.size) await page.getByRole("radio", { name: options.size }).check({ force: true });
  await page
    .getByRole("radio", { name: options.wrap ?? BOUQUET.wrap, exact: true })
    .check({ force: true });
  await page
    .getByRole("button", { name: /^Add to bag/ })
    .filter({ visible: true })
    .first()
    .click();
  await expect(page.getByRole("dialog", { name: "Your bag" })).toBeVisible();
}

export async function fillPurchaser(page: Page, buyer = BUYER): Promise<void> {
  await page.getByLabel("Your full name").fill(buyer.name);
  await page.getByLabel("Phone number").fill(buyer.phone);
  await page.getByRole("button", { name: "Continue" }).click();
}

export async function chooseCollectionForSelf(page: Page): Promise<void> {
  await expect(page.getByRole("radio", { name: /Collect from the shop/ })).toBeChecked();
  await page.getByLabel("They are for me").check();
  await page.getByRole("button", { name: "Continue" }).click();
}

export async function chooseDelivery(
  page: Page,
  zone: RegExp,
  address = "12 Test Lane",
): Promise<void> {
  await page.getByRole("radio", { name: /Delivery in Freetown/ }).check();
  await page.getByLabel("They are for me").check();
  const area = page.getByLabel("Delivery area");
  const option = await area.locator("option").filter({ hasText: zone }).first().textContent();
  await area.selectOption({ label: option ?? "" });
  await page.getByLabel("Street address").fill(address);
  await page.getByRole("button", { name: "Continue" }).click();
}

/**
 * Picks a day and its first free time, then continues. `"tomorrow"` means the
 * first day after today that still has a free time (slots have a capacity, so
 * the nearest day can be fully booked); `"today"` returns false when today
 * cannot be booked any more.
 */
export async function chooseDayAndTime(
  page: Page,
  when: "tomorrow" | "today" = "tomorrow",
): Promise<boolean> {
  const days = page.getByRole("group", { name: /^(Collection|Delivery) day$/ });
  await expect(days).toBeVisible();
  const times = page.getByRole("group", { name: /^(Collection time|Delivery window)$/ });
  const free = times.getByRole("radio", { disabled: false });

  if (when === "today") {
    const today = days.getByRole("radio", { name: /^Today/, disabled: false });
    if ((await today.count()) === 0) return false;
    await today.check({ force: true });
    await expect(times).toBeVisible();
    if ((await free.count()) === 0) return false;
  } else {
    const later = days.getByRole("radio", { name: /^(?!Today)/, disabled: false });
    const candidates = await later.count();
    let found = false;
    for (let i = 0; i < candidates && !found; i++) {
      await later.nth(i).check({ force: true });
      await expect(times).toBeVisible();
      found = (await free.count()) > 0;
    }
    expect(found, "a bookable day with a free time exists").toBe(true);
  }
  await free.first().check({ force: true });
  await page.getByRole("button", { name: "Continue" }).click();
  return true;
}

/** Accepts the terms and places the order; resolves with the order reference. */
export async function confirmAndPlaceOrder(page: Page): Promise<string> {
  await page.getByRole("checkbox", { name: /I agree to the/ }).check();
  await page.getByRole("button", { name: "Continue to payment" }).click();
  await page.waitForURL(/\/checkout\/payment\?order=/);
  await expect(page.getByRole("heading", { name: "Secure your order" })).toBeVisible();
  const reference = new URL(page.url()).searchParams.get("order");
  if (!reference) throw new Error("No order reference in the payment URL");
  return reference;
}

/** Bag → checkout → payment page for a collection order tomorrow. */
export async function placeCollectionOrder(
  page: Page,
  options: { slug?: string; wrap?: string; size?: RegExp } = {},
): Promise<string> {
  await addBouquetToBag(page, options);
  await page.goto("/checkout");
  await fillPurchaser(page);
  await chooseCollectionForSelf(page);
  await chooseDayAndTime(page);
  return confirmAndPlaceOrder(page);
}

export type PayChoice = "full" | "minimum" | { custom: string };

/** Chooses an amount on the payment page and goes to the simulated provider. */
export async function startPayment(page: Page, choice: PayChoice): Promise<void> {
  if (choice === "full") await page.getByRole("radio", { name: /^Pay in full/ }).check();
  else if (choice === "minimum") await page.getByRole("radio", { name: /deposit/ }).check();
  else {
    await page.getByRole("radio", { name: /^Pay another amount/ }).check();
    await page.getByLabel("Amount to pay now (NLe)").fill(choice.custom);
  }
  await page.getByRole("button", { name: /^Pay (NLe|now)/ }).click();
}

export type MockOutcome = "approve" | "decline" | "cancel";

/** Answers the simulated provider page (demo mode only). */
export async function answerMockProvider(page: Page, outcome: MockOutcome): Promise<void> {
  await page.waitForURL(/\/checkout\/mock\//);
  await expect(page.getByText("Demo payment — no real money will be charged.")).toBeVisible();
  const name =
    outcome === "approve"
      ? /^Approve payment of NLe/
      : outcome === "decline"
        ? "Decline"
        : "Cancel";
  await page.getByRole("button", { name, exact: outcome !== "approve" }).click();
  await page.waitForURL(/\/order-confirmation\//);
}

/** Places a collection order and pays for it; ends on the confirmation page. */
export async function placePaidCollectionOrder(
  page: Page,
  choice: PayChoice = "minimum",
): Promise<string> {
  const reference = await placeCollectionOrder(page);
  await startPayment(page, choice);
  await answerMockProvider(page, "approve");
  return reference;
}

/** The status and payment badges sit together under the order heading. */
export async function expectOrderBadges(
  page: Page,
  status: string,
  payment: string,
): Promise<void> {
  const main = page.getByRole("main");
  await expect(main.getByText(status, { exact: true }).first()).toBeVisible();
  await expect(main.getByText(payment, { exact: true }).first()).toBeVisible();
}

/**
 * Signed-in browser state for the seeded demonstration accounts, saved once per
 * run by support/stock.setup.ts. Sign-in is rate limited (six attempts in ten
 * minutes per account), so journeys reuse a session instead of signing in each time.
 */
export const AUTH = {
  Owner: ".playwright/auth/owner.json",
  Staff: ".playwright/auth/staff.json",
} as const;
export type AdminAccount = keyof typeof AUTH;

/**
 * Signs in to the shop manager through the real form. The login page's own demo
 * buttons fill it in, so no credential appears in the tests.
 */
export async function adminSignIn(page: Page, account: AdminAccount): Promise<void> {
  await page.goto("/admin/login");
  await page.getByRole("button", { name: new RegExp(`^${account} ·`) }).click();
  await expect(page.getByLabel("Email address")).not.toHaveValue("");
  await page.getByRole("button", { name: "Sign in" }).click();
  await page.waitForURL(/\/admin$/);
  await expect(page.getByRole("navigation", { name: "Shop manager" })).toBeVisible();
}

/** A separate browser already signed in to the shop manager. Close it when done. */
export async function adminContext(
  browser: Browser,
  account: AdminAccount = "Owner",
): Promise<{ context: BrowserContext; admin: Page }> {
  const context = await browser.newContext({ storageState: AUTH[account] });
  const admin = await context.newPage();
  await admin.goto("/admin");
  await expect(admin.getByRole("navigation", { name: "Shop manager" })).toBeVisible();
  return { context, admin };
}

export async function openAdminOrder(page: Page, reference: string): Promise<void> {
  await page.goto("/admin/orders");
  await page.getByRole("searchbox", { name: "Search" }).fill(reference);
  await page.getByRole("button", { name: "Apply filters" }).click();
  await page.getByRole("table", { name: "Orders" }).getByRole("link", { name: reference }).click();
  await expect(page.getByRole("heading", { name: `Order ${reference}`, level: 1 })).toBeVisible();
}
