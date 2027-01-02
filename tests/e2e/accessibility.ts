import AxeBuilder from "@axe-core/playwright";
import type { Page } from "@playwright/test";

/** WCAG A and AA problems, and common page-structure mistakes, that a machine can detect. One line each. */
export async function accessibilityProblems(page: Page): Promise<string[]> {
  const { violations } = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa", "best-practice"])
    .analyze();
  return violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target).join(", ")}`);
}
