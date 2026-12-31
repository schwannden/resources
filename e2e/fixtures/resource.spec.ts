import { expect, test } from '@playwright/test';
import {
  FIXTURE_URL,
  ORIGIN,
  expectNoOverflow,
  guardExternal,
  waitForReactHydration,
} from './helpers';

test.describe('generic resource pages', () => {
  test('hydrates the embedded React widget and rotates its prompt', async ({ page }) => {
    const external = await guardExternal(page);
    await page.goto('/en/aurora-widget/');
    await expect(page.locator('html')).toHaveAttribute('lang', 'en');
    await expect(page.locator('.site-root')).toBeVisible();
    await expect(page.locator('.site-header')).toBeVisible();
    await expect(page.locator('h1')).toHaveText('Aurora Prompt Widget');
    await expect(page.locator('.resource-page')).toHaveAttribute('data-layout', 'embedded');
    await expect(page.locator('.resource-cover')).toHaveCount(0);
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
      'href',
      `${ORIGIN}/en/aurora-widget/`,
    );
    await expect(page.locator('link[rel="alternate"][hreflang="zh-TW"]')).toHaveAttribute(
      'href',
      ORIGIN + '/aurora-widget/',
    );
    await expect(page.locator('link[rel="alternate"][hreflang="en"]')).toHaveAttribute(
      'href',
      `${ORIGIN}/en/aurora-widget/`,
    );
    await expect(page.locator('link[rel="alternate"][hreflang="x-default"]')).toHaveAttribute(
      'href',
      ORIGIN + '/aurora-widget/',
    );

    const prompt = page.locator('[data-testid="prompt-value"]');
    const first = await prompt.textContent();
    await waitForReactHydration(page, '[data-testid="prompt-next"]');
    await page.locator('[data-testid="prompt-next"]').click();
    await expect(prompt).not.toHaveText(first ?? '');
    const second = await prompt.textContent();
    await page.locator('[data-testid="prompt-next"]').click();
    await expect(prompt).not.toHaveText(second ?? '');
    await page.locator('[data-testid="prompt-next"]').click();
    await expect(prompt).toHaveText(first ?? '');

    await page.locator('.site-lang').click();
    await expect(page.locator('h1')).toHaveText('極光閱讀提示');
    await waitForReactHydration(page, '[data-testid="prompt-next"]');
    await page.getByRole('button', { name: '換一題' }).click();
    await expect(prompt).toHaveText('找出一個撐起整節詩的字。');
    await expectNoOverflow(page);
    expect(external).toEqual([]);
  });

  test('renders the widget content without JavaScript and keeps it inert', async ({
    browser,
    baseURL,
  }) => {
    const context = await browser.newContext({
      javaScriptEnabled: false,
      baseURL: baseURL ?? FIXTURE_URL,
    });
    const page = await context.newPage();
    try {
      await page.goto('/en/aurora-widget/');
      await expect(page.locator('h1')).toHaveText('Aurora Prompt Widget');
      const prompt = page.locator('[data-testid="prompt-value"]');
      await expect(prompt).toBeVisible();
      const initial = await prompt.textContent();
      expect(initial).toBe('Read the first line aloud, then wait for a breath before the second.');
      await page.locator('[data-testid="prompt-next"]').click();
      await expect(prompt).toHaveText(initial ?? '');
    } finally {
      await context.close();
    }
  });

  test('renders standalone layout, cover, breadcrumbs and nested pages', async ({ page }) => {
    await guardExternal(page);
    await page.goto('/field-notes/');
    await expect(page.locator('h1')).toHaveText('田野筆記');
    await expect(page.locator('.resource-page')).toHaveAttribute('data-layout', 'standalone');
    const cover = page.locator('.resource-cover img');
    await expect(cover).toBeVisible();
    await expect(cover).toHaveAttribute('alt', '田野筆記 的封面');
    await expect
      .poll(() => cover.evaluate((image: HTMLImageElement) => image.naturalWidth))
      .toBeGreaterThan(0);
    await expect(page.locator('blockquote')).toContainText('我們所謂的開始，往往就是結束。');
    await expect(page.locator('.site-lang')).toHaveAttribute('href', '/en/field-notes/');
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
      'href',
      `${ORIGIN}/field-notes/`,
    );
    await expect(page.locator('link[rel="alternate"][hreflang="en"]')).toHaveAttribute(
      'href',
      `${ORIGIN}/en/field-notes/`,
    );

    await page.locator('.resource-subnav__link', { hasText: '第一道晨光' }).click();
    await expect(page).toHaveURL(/\/field-notes\/chapters\/first-light\/$/);
    await expect(page.locator('h1')).toHaveText('第一道晨光');
    await expect(page.locator('.resource-content')).toContainText('第一道晨光落在紙頁上');
    await expect(page.locator('meta[property="og:type"]')).toHaveAttribute('content', 'article');
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
      'href',
      `${ORIGIN}/field-notes/chapters/first-light/`,
    );
    await expect(page.locator('link[rel="alternate"][hreflang="en"]')).toHaveAttribute(
      'href',
      `${ORIGIN}/en/field-notes/chapters/first-light/`,
    );
    await expect(page.locator('.resource-subnav__link[aria-current="page"]')).toHaveText(
      '第一道晨光',
    );
    await expect(page.locator('.breadcrumbs__item')).toHaveText([/首頁/, /田野筆記/, /第一道晨光/]);
    await expect(page.locator('.breadcrumbs [aria-current="page"]')).toHaveText('第一道晨光');

    await page.reload();
    await expect(page.locator('h1')).toHaveText('第一道晨光');

    await page.locator('.site-lang').click();
    await expect(page).toHaveURL(/\/en\/field-notes\/chapters\/first-light\/$/);
    await expect(page.locator('h1')).toHaveText('First Light');
    await expect(page.locator('.resource-content')).toContainText('First light falls on the page');
    await expectNoOverflow(page);
  });

  test('links the same nested page in both languages', async ({ page, request }) => {
    await guardExternal(page);
    const zhPath = '/field-notes/chapters/first-light/marginalia/';
    await page.goto(zhPath);
    await expect(page.locator('h1')).toHaveText('頁邊札記');
    await expect(page.locator('.resource-content')).toContainText('讀一遍聽聲音');
    await page.locator('.site-lang').click();
    await expect(page.locator('h1')).toHaveText('Marginalia');
    await expect(page.locator('.resource-content')).toContainText('Read it once for sound');
    await expect(page.locator('.resource-subnav__link')).toHaveCount(3);
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
      'href',
      `${ORIGIN}/en/field-notes/chapters/first-light/marginalia/`,
    );
    await expect(page.locator('link[rel="alternate"][hreflang="zh-TW"]')).toHaveAttribute(
      'href',
      ORIGIN + zhPath,
    );
    await expect(page.locator('link[rel="alternate"][hreflang="x-default"]')).toHaveAttribute(
      'href',
      ORIGIN + zhPath,
    );
    await expect(page.locator('.site-lang')).toHaveAttribute('href', zhPath);
    await expect(page.locator('.breadcrumbs__item')).toHaveText([
      /Home/,
      /Field Notes/,
      /First Light/,
      /Marginalia/,
    ]);

    const marginalia = await request.get('/en/field-notes/chapters/first-light/marginalia/');
    expect(marginalia.status()).toBe(200);
  });

  test('restores a standalone app in the chosen language', async ({ page }) => {
    await guardExternal(page);
    await page.goto('/reading-room/');
    await expect(page.locator('h1')).toHaveText('閱讀室');
    await expect(page.locator('.site-lang')).toHaveAttribute('href', '/en/reading-room/');
    await page.locator('.site-lang').click();
    await expect(page).toHaveURL('/en/reading-room/');
    await expect(page.locator('h1')).toHaveText('Reading Room');
    await expect(page.locator('.resource-content')).toContainText('Time waits outside.');
  });
});
