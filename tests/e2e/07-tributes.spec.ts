import path from "node:path";
import { expect, test } from "@playwright/test";
import { adminContext } from "./support/app";

/** Funeral tributes: shown on the Sympathy page, quoted on request, managed in the dashboard. */
test("a tribute added in the dashboard appears on the Sympathy page and asks for a quotation", async ({
  browser,
  page,
}) => {
  const name = `Heart wreath ${Date.now()}`;
  const { context, admin } = await adminContext(browser);
  await admin.goto("/admin/tributes");
  const add = admin.locator("form").last();
  await add.getByLabel("Name", { exact: true }).fill(name);
  await admin.locator("#trib-new-description").fill("A heart of white roses on a stand.");
  await admin
    .locator("#trib-new-photo")
    .setInputFiles(path.join(process.cwd(), "public/images/tributes/casket-spray-1.webp"));
  await admin.locator("#trib-new-photo-alt").fill("A heart-shaped wreath of white roses");
  await add.getByRole("button", { name: "Add tribute" }).click();
  await expect(admin.getByText(`Tribute “${name}” added.`)).toBeVisible();
  await context.close();

  await page.goto("/occasions/sympathy");
  await expect(page.getByRole("heading", { name: "White casket spray" })).toBeVisible();
  const tribute = page.getByRole("article").filter({ hasText: name });
  await expect(
    tribute.getByRole("img", { name: "A heart-shaped wreath of white roses" }),
  ).toBeVisible();
  await expect(tribute.getByText("Price on request")).toBeVisible();
  await tribute.getByRole("link", { name: "Request a quotation" }).click();
  await expect(page).toHaveURL(/\/custom-order\?occasion=sympathy&tribute=/);
  await expect(page.getByLabel("Occasion")).toHaveValue("Sympathy");
  await expect(page.getByLabel("Tell us what you have in mind")).toHaveValue(
    new RegExp(`quotation for the ${name.toLowerCase()}`),
  );
});
