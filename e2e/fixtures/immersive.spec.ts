import { expect, test } from '@playwright/test';
import { FIXTURE_URL, expectNoOverflow, guardExternal } from './helpers';

test.describe('immersive resource', () => {
  test('owns its layout, heading, navigation and script in both locales', async ({ page }) => {
    const external = await guardExternal(page);
    const stylesheets: string[] = [];
    page.on('response', (response) => {
      if (response.request().resourceType() === 'stylesheet') {
        stylesheets.push(response.url());
      }
    });

    await page.goto('/stage-note/');
    await expect(page.locator('html')).toHaveAttribute('lang', 'zh-TW');
    await expect(page.locator('.site-root')).toHaveCount(0);
    await expect(page.locator('.site-header')).toHaveCount(0);
    await expect(page.locator('.site-footer')).toHaveCount(0);
    await expect(page.locator('.site-main')).toHaveCount(0);
    await expect(page.locator('.breadcrumbs')).toHaveCount(0);
    await expect(page.locator('main')).toHaveCount(1);
    await expect(page.locator('h1')).toHaveCount(1);
    await expect(page.locator('h1')).toHaveText('舞台備忘');
    const main = page.locator('main.stage-note');
    await expect(main).toHaveAttribute('data-fixture-resource', 'stage-note');
    await expect(main).toHaveAttribute('data-fixture-locale', 'zh-TW');
    await expect(main).toHaveAttribute('data-fixture-path', 'root');
    await expect(page.locator('.stage-note__nav a:first-child')).toHaveAttribute('href', '/');
    await expect(page.locator('.stage-note__nav a:first-child')).toContainText('返回目錄');
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
      'href',
      'https://resources.schwannden.com/stage-note/',
    );
    await expect(page.locator('link[rel="alternate"][hreflang="en"]')).toHaveAttribute(
      'href',
      'https://resources.schwannden.com/en/stage-note/',
    );

    const background = await main.evaluate((element) => {
      const style = getComputedStyle(element);
      return { backgroundColor: style.backgroundColor, fontFamily: style.fontFamily };
    });
    expect(background.backgroundColor).toBe('rgb(16, 20, 28)');
    expect(background.fontFamily).toContain('Georgia');
    expect(stylesheets).toEqual([]);

    const count = page.locator('[data-testid="stage-count"]');
    await expect(count).toHaveText('0');
    await page.locator('[data-testid="stage-counter"]').click();
    await expect(count).toHaveText('1');
    await page.locator('[data-testid="stage-counter"]').click();
    await expect(count).toHaveText('2');

    await page.locator('[data-locale-switch]').click();
    await expect(page).toHaveURL('/en/stage-note/');
    await expect(page.locator('html')).toHaveAttribute('lang', 'en');
    await expect(page.locator('h1')).toHaveText('Stage Note');
    await expect(page.locator('.stage-note__nav a:first-child')).toHaveAttribute('href', '/en/');
    await expect(page.locator('.stage-note__nav a:first-child')).toContainText(
      'Back to the directory',
    );
    await expect(page.locator('.site-root')).toHaveCount(0);

    await page.locator('.stage-note__nav a:first-child').click();
    await expect(page).toHaveURL(/\/en\/$/);
    await expect(page.locator('.site-header')).toBeVisible();
    await expectNoOverflow(page);
    expect(external).toEqual([]);
  });

  test('renders its content and return link without JavaScript', async ({ browser, baseURL }) => {
    const context = await browser.newContext({
      javaScriptEnabled: false,
      baseURL: baseURL ?? FIXTURE_URL,
    });
    const page = await context.newPage();
    try {
      await page.goto('/stage-note/');
      await expect(page.locator('h1')).toHaveText('舞台備忘');
      await expect(page.locator('main.stage-note')).toBeVisible();
      await expect(page.locator('p.stage-note__lede')).toContainText('完全由資源自己掌控');
      await expect(page.locator('[data-testid="stage-count"]')).toHaveText('0');
      await expect(page.locator('.site-root')).toHaveCount(0);
      await page.locator('.stage-note__nav a:first-child').click();
      await expect(page).toHaveURL(/\/$/);
      await expect(page.locator('h1')).toHaveText('行間');
    } finally {
      await context.close();
    }
  });
});
