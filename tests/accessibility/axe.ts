import AxeBuilder from "@axe-core/playwright";
import { expect, type Page } from "@playwright/test";

/** WCAG 2.2 level A and AA (which includes the 2.0 and 2.1 criteria). */
export const WCAG_TAGS = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"];

/**
 * Runs axe on the current page and fails on serious or critical violations.
 * Minor and moderate findings are attached to the report, not hidden.
 */
export async function expectNoSeriousViolations(page: Page, label: string): Promise<void> {
  // Entrance animations fade content in; let them finish so contrast is measured at rest.
  await page.evaluate(() =>
    Promise.all(document.getAnimations().map((a) => a.finished.catch(() => undefined))),
  );
  const results = await new AxeBuilder({ page }).withTags(WCAG_TAGS).analyze();
  const describe = (v: (typeof results.violations)[number]) =>
    [
      `${v.id} (${v.impact}) — ${v.help}`,
      ...v.nodes
        .slice(0, 6)
        .map((n) => `    ${n.target.join(" ")}\n      ${n.failureSummary?.replace(/\n\s*/g, " ")}`),
      v.nodes.length > 6 ? `    … and ${v.nodes.length - 6} more` : "",
    ]
      .filter(Boolean)
      .join("\n");
  const blocking = results.violations.filter(
    (v) => v.impact === "serious" || v.impact === "critical",
  );
  const lesser = results.violations.filter((v) => !blocking.includes(v));
  if (lesser.length)
    console.log(`[axe] ${label}: minor/moderate findings\n${lesser.map(describe).join("\n")}`);
  expect(
    blocking.map(describe).join("\n\n"),
    `${label}: serious or critical WCAG 2.2 A/AA violations`,
  ).toBe("");
}
