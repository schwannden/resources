import { AxeBuilder } from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

const routes = ['/', '/en/', '/poetry/', '/en/poetry/'];

for (const path of routes) {
  test(`accessibility at ${path}`, async ({ page }) => {
    await page.goto(path);
    const result = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
      .analyze();
    expect(
      result.violations.map((violation) => [violation.id, violation.nodes.map((n) => n.target)]),
    ).toEqual([]);
  });
}
