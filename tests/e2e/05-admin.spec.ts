import { expect, test, type Page } from "@playwright/test";
import {
  adminContext,
  AUTH,
  definition,
  expectOrderBadges,
  money,
  nle,
  openAdminOrder,
  placeCollectionOrder,
  placePaidCollectionOrder,
} from "./support/app";

const badges = async (page: Page, status: string, payment: string) => {
  const main = page.getByRole("main");
  await expect(main.getByText(status, { exact: true }).first()).toBeVisible();
  await expect(main.getByText(payment, { exact: true }).first()).toBeVisible();
};

/** Spec §34 "Authorisation" and journeys 7, 8 and 11. */
test.describe("Shop manager access", () => {
  test("unauthenticated visitors are sent to the admin sign-in page", async ({ page }) => {
    for (const path of ["/admin", "/admin/orders", "/admin/settings/payments", "/admin/demo"]) {
      await page.goto(path);
      await expect(page).toHaveURL(/\/admin\/login$/);
      await expect(page.getByRole("heading", { name: "Shop manager", level: 1 })).toBeVisible();
    }
  });

  test("wrong credentials are refused without saying which part was wrong", async ({ page }) => {
    await page.goto("/admin/login");
    await page.getByLabel("Email address").fill("nobody@example.test");
    await page.getByLabel("Password").fill("definitely-not-the-password");
    await page.getByRole("button", { name: "Sign in" }).click();
    await expect(page.getByRole("main").getByRole("alert")).toBeVisible();
    await expect(page).toHaveURL(/\/admin\/login$/);
  });

  test.describe("signed in as the owner", () => {
    test.use({ storageState: AUTH.Owner });

    test("the overview and the MF-1024 demonstration order", async ({ page }) => {
      await page.goto("/admin");
      await expect(page.getByRole("heading", { level: 1 })).toContainText("Mel");
      await expect(page.getByText(/^Demonstration mode/)).toBeVisible();
      await expect(page.getByRole("region", { name: "Today" })).toBeVisible();
      await expect(page.getByRole("table", { name: "Most recent orders" })).toBeVisible();

      await openAdminOrder(page, "MF-1024");
      await badges(page, "Preparing", "Deposit paid");
      await expect(page.getByRole("heading", { name: "Payment summary" })).toBeVisible();
      await expect(page.getByRole("heading", { name: "Next steps" })).toBeVisible();
    });
  });

  test.describe("signed in as staff", () => {
    test.use({ storageState: AUTH.Staff });

    test("payment settings and refunds are refused", async ({ page }) => {
      await page.goto("/admin");
      for (const path of ["/admin/settings/payments", "/admin/refunds"]) {
        await page.goto(path);
        await expect(page).toHaveURL(/\/admin\?denied=1$/);
        await expect(
          page.getByText("Your account does not have access to that page."),
        ).toBeVisible();
      }
      const nav = page.getByRole("navigation", { name: "Shop manager" });
      await expect(nav.getByRole("link", { name: "Orders" })).toBeVisible();
      await expect(nav.getByRole("link", { name: "Refunds" })).toHaveCount(0);
      // Staff can still work on orders.
      await page.goto("/admin/orders");
      await expect(page.getByRole("heading", { name: "Orders", level: 1 })).toBeVisible();
    });
  });
});

test.describe("Order lifecycle in the shop manager", () => {
  test("an unpaid order cannot be confirmed", async ({ page, browser }) => {
    const reference = await placeCollectionOrder(page);
    const { context, admin } = await adminContext(browser);
    try {
      await openAdminOrder(admin, reference);
      await badges(admin, "Awaiting payment", "Unpaid");
      await expect(
        admin.getByText(/Waiting for the customer’s initial payment of NLe/),
      ).toBeVisible();
      await expect(admin.getByRole("button", { name: "Confirm order" })).toHaveCount(0);
      await expect(admin.getByRole("button", { name: "Start preparing" })).toHaveCount(0);
    } finally {
      await context.close();
    }
  });

  test("confirm → prepare → ready → offline balance → collection", async ({ page, browser }) => {
    const reference = await placePaidCollectionOrder(page, "minimum");
    const balance = nle(await definition(page, "Balance to pay").innerText());
    await page.getByRole("link", { name: "Open tracking page" }).click();
    await page.waitForURL(/\/track-order\/[\w-]{20,}$/);
    const trackingUrl = page.url();

    const { context, admin } = await adminContext(browser);
    try {
      await openAdminOrder(admin, reference);
      await badges(admin, "Awaiting confirmation", "Deposit paid");
      // Nothing can be skipped: only confirmation is on offer.
      await expect(admin.getByRole("button", { name: "Start preparing" })).toHaveCount(0);

      await admin.getByRole("button", { name: "Confirm order" }).click();
      await badges(admin, "Confirmed", "Deposit paid");

      await admin.getByRole("button", { name: "Start preparing" }).click();
      await badges(admin, "Preparing", "Deposit paid");

      await admin.getByRole("button", { name: "Mark ready for pickup" }).click();
      await badges(admin, "Ready for pickup", "Deposit paid");

      // The customer sees the progress on their private page.
      await page.goto(trackingUrl);
      await expectOrderBadges(page, "Ready for pickup", "Deposit paid");
      await expect(page.getByText("Ready for collection — done")).toBeVisible();

      // Collection is blocked while a balance is outstanding.
      await expect(admin.getByRole("button", { name: "Record collection" })).toHaveCount(0);
      await expect(admin.getByText("Record collection — not available yet")).toBeVisible();

      // The balance is taken in cash at the counter: offline, with a reason.
      await expect(definition(admin, "Outstanding balance")).toHaveText(money(balance));
      const offlineForm = admin
        .locator("form")
        .filter({ has: admin.getByRole("button", { name: "Record offline payment" }) });
      await admin.getByLabel("Amount received (NLe)").fill(String(balance));
      await admin.getByLabel("How it was received").selectOption({ label: "Cash" });
      await admin.getByRole("button", { name: "Record offline payment" }).click();
      // A reason is mandatory.
      await badges(admin, "Ready for pickup", "Deposit paid");
      await offlineForm.getByLabel("Reason").fill("Balance paid in cash at the counter");
      await admin.getByRole("button", { name: "Record offline payment" }).click();
      await badges(admin, "Ready for pickup", "Paid in full");
      await expect(definition(admin, "Outstanding balance")).toHaveText(money(0));
      const ledger = admin.getByRole("table", {
        name: "Verified payments and refunds for this order",
      });
      const offline = ledger
        .getByRole("row")
        .filter({ hasText: "Balance paid in cash at the counter" });
      await expect(offline).toContainText(money(balance));
      await expect(offline).toContainText(/cash/i);
      await expect(offline).not.toContainText(/monime|mock provider/i);

      await admin.getByRole("button", { name: "Record collection" }).click();
      await badges(admin, "Collected", "Paid in full");
    } finally {
      await context.close();
    }

    await page.goto(trackingUrl);
    await expectOrderBadges(page, "Collected", "Paid in full");
    await expect(page.getByText("Collected — done")).toBeVisible();
    await expect(page.getByRole("link", { name: "Pay remaining balance" })).toHaveCount(0);
  });
});

/** Spec §34 journeys 13 and 14. */
test.describe("Deposit policy changes", () => {
  const setDefaultDeposit = async (admin: Page, percent: number) => {
    await admin.goto("/admin/settings/payments");
    await admin.getByLabel("Default deposit (%)").fill(String(percent));
    await admin.getByLabel(/^Note for this version/).fill(`End-to-end test: default ${percent}%`);
    await admin.getByRole("button", { name: "Save as a new policy version" }).click();
    // The "In force now" panel is rendered from the saved policy.
    await expect(definition(admin, /^Default deposit$/)).toHaveText(`${percent}%`);
  };

  test("a new percentage applies to new orders only; existing orders keep their terms", async ({
    page,
    browser,
  }) => {
    // Order placed under the seeded 50% policy.
    const before = await placeCollectionOrder(page);
    const total = nle(await definition(page, "Order total").innerText());
    await expect(
      page.getByText(`A minimum payment of ${money(Math.ceil(total / 2))}`),
    ).toBeVisible();

    const { context, admin } = await adminContext(browser);
    try {
      try {
        await setDefaultDeposit(admin, 30);
        // A new order is quoted at 30%.
        const after = await placeCollectionOrder(page);
        const newMinimum = Math.ceil(total * 0.3);
        await expect(page.getByText(`A minimum payment of ${money(newMinimum)}`)).toBeVisible();
        await expect(page.getByRole("radio", { name: /^Pay a 30% deposit/ })).toBeVisible();

        await openAdminOrder(admin, after);
        await expect(definition(admin, "Required initial payment (30%)")).toHaveText(
          money(newMinimum),
        );

        // The earlier order still carries its 50% snapshot.
        await openAdminOrder(admin, before);
        await expect(definition(admin, "Required initial payment (50%)")).toHaveText(
          money(Math.ceil(total / 2)),
        );
        await page.goto(`/checkout/payment?order=${before}`);
        await expect(
          page.getByText(`A minimum payment of ${money(Math.ceil(total / 2))}`),
        ).toBeVisible();
        await expect(page.getByRole("radio", { name: /^Pay a 50% deposit/ })).toBeVisible();
      } finally {
        // Put the demonstration default back for the tests that follow.
        await setDefaultDeposit(admin, 50);
      }
      // Both changes are kept as versions; only the restored one is active.
      const versions = admin.getByRole("table", { name: "Payment policy versions, newest first" });
      const superseded = versions
        .getByRole("row")
        .filter({ hasText: "End-to-end test: default 30%" })
        .first();
      await expect(superseded).toContainText("30% / 70% / 100%");
      await expect(superseded).not.toContainText("Active");
      await expect(versions.getByRole("row").filter({ hasText: "Active" })).toContainText(
        "50% / 70% / 100%",
      );
    } finally {
      await context.close();
    }
  });
});
