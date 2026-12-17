import { expect, test } from "@playwright/test";

/** Spec §33/§38: the private demonstration is labelled and never indexed. */
test.describe("Demo mode safeguards", () => {
  test("the storefront shows the Demo indicator", async ({ page }) => {
    for (const path of ["/", "/shop", "/cart"]) {
      await page.goto(path);
      await expect(page.getByText("Demo", { exact: true }).first()).toBeVisible();
    }
    await page.goto("/");
    await expect(page.getByRole("contentinfo")).toContainText("Demonstration site.");
  });

  test("robots.txt disallows everything and pages are marked noindex", async ({
    page,
    request,
  }) => {
    const robots = await request.get("/robots.txt");
    expect(robots.ok()).toBe(true);
    const body = await robots.text();
    expect(body).toMatch(/User-Agent: \*/i);
    expect(body).toMatch(/^Disallow: \/$/m);
    expect(body).not.toMatch(/^Allow:/m);
    expect(body).not.toMatch(/sitemap/i);

    await page.goto("/");
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", /noindex/);
  });

  test("the private commercial arrangement is not mentioned on the storefront", async ({
    page,
  }) => {
    for (const path of ["/", "/about", "/faq", "/terms"]) {
      await page.goto(path);
      await expect(page.getByText(/free first[- ]year|first year free/i)).toHaveCount(0);
    }
  });
});
