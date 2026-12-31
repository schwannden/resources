import { globSync, readFileSync } from 'node:fs';
import { expect, test } from '@playwright/test';
import { parse } from 'yaml';
import { manifestSchema } from '../../src/lib/manifest';
import { SITE_NAME, type Locale } from '../../src/lib/site';
import { localizePath } from '../../src/lib/urls';

// The same journey runs automatically when a draft becomes a published app.
for (const file of globSync('src/resources/*/resource.yaml').sort()) {
  const { id, status, locales } = manifestSchema.parse(parse(readFileSync(file, 'utf8')));
  if (status === 'draft') continue;

  test(`${id} shares the directory language in both directions`, async ({ page }, testInfo) => {
    const errors: string[] = [];
    page.on('pageerror', (error) => errors.push(error.message));
    const card = page.locator(`[data-resource-id="${id}"]`);
    const changeLanguage = page.locator('a[data-locale-switch]:visible').first();

    const open = async (locale: Locale) => {
      const link = card.getByRole('link', { name: locales[locale]!.title, exact: true });
      await expect(link).toHaveAttribute('href', localizePath(locale, id));
      await link.click();
      await expect(page).toHaveURL(localizePath(locale, id));
    };
    const checkApp = async (locale: Locale) => {
      await expect(page).toHaveURL(localizePath(locale, id));
      await expect(page.locator('html')).toHaveAttribute('lang', locale);
      await expect(page.locator('h1')).toBeVisible();
      await expect(changeLanguage).toBeVisible();
      await page.evaluate(() => document.fonts.ready);
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth - innerWidth),
      ).toBeLessThanOrEqual(1);
      if (process.env.npm_lifecycle_event === 'test:resources') {
        await page.evaluate(() =>
          Promise.all(
            Array.from(document.images)
              .filter(
                (image) => image.getBoundingClientRect().top < innerHeight && image.currentSrc,
              )
              .map((image) => image.decode()),
          ),
        );
        await page.screenshot({
          path: `test-results/resources/${id}/${testInfo.project.name}-${locale}.png`,
          animations: 'disabled',
        });
      }
    };

    await page.goto('/');
    await changeLanguage.click();
    await expect(page).toHaveURL('/en/');
    await open('en');
    await checkApp('en');
    await changeLanguage.click();
    await checkApp('zh-TW');

    // Back returns to the directory in the new language, even with a cached history entry.
    await page.goBack();
    await expect(page).toHaveURL('/');
    await page.reload();
    await expect(page.locator('h1')).toHaveText(SITE_NAME['zh-TW']);
    await open('zh-TW');
    await changeLanguage.click();
    await expect(page).toHaveURL(localizePath('en', id));
    await page.locator('a[href="/en/"]:visible').first().click();
    await expect(page).toHaveURL('/en/');
    await expect(page.locator('h1')).toHaveText(SITE_NAME.en);
    await page.goto('/');
    await expect(page).toHaveURL('/en/');
    expect(errors).toEqual([]);
  });
}
