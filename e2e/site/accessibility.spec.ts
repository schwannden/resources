import { AxeBuilder } from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';

const routes = ['/', '/en/', '/poetry/', '/en/poetry/'];
const readerRoutes = ['/poetry/hopkins/the-windhover/', '/en/poetry/hopkins/the-windhover/'];
const readerThemes = ['night', 'paper'];

async function expectNoViolations(page: Page) {
  const result = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
    .analyze();
  expect(
    result.violations.map((violation) => [violation.id, violation.nodes.map((n) => n.target)]),
  ).toEqual([]);
}

async function waitForAnimations(page: Page) {
  await page.evaluate(() =>
    Promise.all(
      document.getAnimations().map((animation) => animation.finished.catch(() => undefined)),
    ),
  );
}

async function openReader(page: Page, path: string, theme: string) {
  await page.addInitScript((value) => {
    try {
      localStorage.setItem('hopkins.reader.1', JSON.stringify({ theme: value }));
    } catch {
      /* Storage is optional. */
    }
  }, theme);
  await page.goto(path);
  await expect(page.locator('html')).toHaveAttribute('data-theme', theme);
}

for (const path of routes) {
  test(`accessibility at ${path}`, async ({ page }) => {
    await page.goto(path);
    await expectNoViolations(page);
  });
}

for (const path of readerRoutes) {
  for (const theme of readerThemes) {
    test(`accessibility at ${path} in the ${theme} theme`, async ({ page }) => {
      await openReader(page, path, theme);
      await expectNoViolations(page);
    });

    test(`accessibility with the glossary open at ${path} in the ${theme} theme`, async ({
      page,
    }) => {
      await openReader(page, path, theme);
      await page.locator('#line-1 .gloss').first().click();
      await expect(page.locator('#glossary')).toBeVisible();
      await expect(page.locator('#note-list article.selected')).toBeVisible();
      // The sheet fades in; contrast checks need its final opacity.
      await waitForAnimations(page);
      await expectNoViolations(page);
    });
  }
}
