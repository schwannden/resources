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
    await expect(page.locator('link[rel="alternate"][hreflang="zh-TW"]')).toHaveCount(0);
    await expect(page.locator('link[rel="alternate"][hreflang="en"]')).toHaveAttribute(
      'href',
      `${ORIGIN}/en/aurora-widget/`,
    );
    await expect(page.locator('link[rel="alternate"][hreflang="x-default"]')).toHaveCount(0);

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
    await expect(page.locator('blockquote[lang="en"]')).toContainText(
      'What we call the beginning is often the end.',
    );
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

  test('handles nested pages that exist in only one locale', async ({ page, request }) => {
    await guardExternal(page);
    const missing = await page.goto('/field-notes/chapters/first-light/marginalia/');
    expect(missing?.status()).toBe(404);

    await page.goto('/en/field-notes/chapters/first-light/marginalia/');
    await expect(page.locator('h1')).toHaveText('Marginalia');
    await expect(page.locator('.resource-content')).toContainText('read it once for sound');
    await expect(page.locator('.resource-subnav__link')).toHaveCount(3);
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
      'href',
      `${ORIGIN}/en/field-notes/chapters/first-light/marginalia/`,
    );
    await expect(page.locator('link[rel="alternate"][hreflang="zh-TW"]')).toHaveCount(0);
    await expect(page.locator('link[rel="alternate"][hreflang="x-default"]')).toHaveCount(0);
    await expect(page.locator('.site-lang')).toHaveAttribute('href', '/');
    await expect(page.locator('.breadcrumbs__item')).toHaveText([
      /Home/,
      /Field Notes/,
      /First Light/,
      /Marginalia/,
    ]);

    const marginalia = await request.get('/en/field-notes/chapters/first-light/marginalia/');
    expect(marginalia.status()).toBe(200);
  });

  test('offers the other locale home when a resource has no translation', async ({ page }) => {
    await guardExternal(page);
    await page.goto('/reading-room/');
    await expect(page.locator('h1')).toHaveText('閱讀室');
    await expect(page.locator('link[rel="alternate"][hreflang="en"]')).toHaveCount(0);
    await expect(page.locator('meta[property="og:locale:alternate"]')).toHaveCount(0);
    await expect(page.locator('.site-lang')).toHaveAttribute('href', '/en/');
    await page.locator('.site-lang').click();
    await expect(page).toHaveURL(/\/en\/$/);
    await expect(page.locator('html')).toHaveAttribute('lang', 'en');
  });
});
