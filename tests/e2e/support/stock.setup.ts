import { expect, test as setup } from "@playwright/test";
import { adminSignIn, AUTH } from "./app";

/**
 * The seeded demo stock is deliberately tight (most ivory and pink roses are
 * already committed to the demonstration orders), so a full run of journeys
 * would sell out and start failing for the wrong reason. Before the suites
 * run, the owner restocks the stems and wrap the journeys order — through the
 * real "Adjust stock" form, exactly as the shop would after a delivery.
 */
const RESTOCK = ["Ivory roses", "Pink roses", "Baby’s breath", "Blush wrap"];

setup("staff signs in", async ({ page }) => {
  await adminSignIn(page, "Staff");
  await page.context().storageState({ path: AUTH.Staff });
});

setup("owner signs in and restocks the flowers the journeys order", async ({ page }) => {
  await adminSignIn(page, "Owner");
  await page.context().storageState({ path: AUTH.Owner });
  await page.goto("/admin/inventory");
  const item = page.getByLabel("Stock item", { exact: true });
  for (const name of RESTOCK) {
    const option = item.locator("option").filter({ hasText: new RegExp(`^${name} \\(`) });
    const before = Number((await option.textContent())?.match(/\((\d+)/)?.[1]);
    await item.selectOption({ label: (await option.textContent()) ?? "" });
    await page.getByLabel("Change", { exact: true }).fill("400");
    await page
      .getByLabel("Reason", { exact: true })
      .selectOption({ label: "Restock (delivery received)" });
    await page.getByLabel("Note", { exact: true }).fill("End-to-end test restock");
    await page.getByRole("button", { name: "Record adjustment" }).click();
    await expect(
      item.locator("option").filter({ hasText: new RegExp(`^${name} \\(${before + 400} `) }),
    ).toBeAttached();
  }
});
