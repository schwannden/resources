import { expect, test } from '@playwright/test';

test('an explicit language choice persists across tabs and preserves a shared passage', async ({
  page,
  context,
}) => {
  await page.goto('/poetry/hopkins/the-windhover/?edition=1918#line-10');
  const catalog = await context.newPage();
  await catalog.goto('/');
  await page.locator('#language').click();
  await expect(page).toHaveURL('/en/poetry/hopkins/the-windhover/?edition=1918#line-10');
  await expect(catalog).toHaveURL('/en/');
  await expect(catalog.locator('.site-brand__name')).toHaveText('Between the Lines');
  await catalog.goto('/poetry/herbert/the-altar/?from=share#line-2');
  await expect(catalog).toHaveURL('/en/poetry/herbert/the-altar/?from=share#line-2');
  await expect(catalog.locator('h1')).toHaveText('The Altar');
  const missing = await catalog.goto('/missing-translation/');
  expect(missing?.status()).toBe(404);
  await expect(catalog.locator('h1')).toHaveText('Page not found');
  await expect(catalog).toHaveURL('/missing-translation/');
});

test('language links and localized content work when storage is unavailable', async ({ page }) => {
  await page.addInitScript(() => {
    for (const name of ['localStorage', 'sessionStorage']) {
      Object.defineProperty(window, name, {
        get() {
          throw new DOMException('Storage blocked', 'SecurityError');
        },
      });
    }
  });
  await page.goto('/en/');
  await page.locator('.site-lang').click();
  await page.getByRole('link', { name: '英詩選讀', exact: true }).click();
  await expect(page.locator('h1')).toHaveText('選一位詩人');
  await page.locator('#language').click();
  await expect(page.locator('h1')).toContainText('Choose a poet');
  await page.locator('.directory-link').click();
  await expect(page).toHaveURL('/en/');
});
