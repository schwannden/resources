import { expect, test } from '@playwright/test';
import { messages } from '../../src/lib/messages';
import { SITE_INTRO, SITE_NAME } from '../../src/lib/site';
import { FIXTURE_URL, expectNoOverflow, guardExternal, waitForReactHydration } from './helpers';

test.describe('fixture catalog', () => {
  test('shows the localized home directory and conditional browse links', async ({ page }) => {
    const external = await guardExternal(page);
    await page.goto('/');
    await expect(page.locator('html')).toHaveAttribute('lang', 'zh-TW');
    await expect(page).toHaveTitle(messages['zh-TW'].homeTitle);
    await expect(page.locator('h1')).toHaveText(SITE_NAME['zh-TW']);
    await expect(page.locator('.home-hero__intro')).toHaveText(SITE_INTRO['zh-TW']);
    await expect(page.locator('.resource-grid .resource-card')).toHaveCount(3);
    expect(
      await page
        .locator('.resource-grid .resource-card__title a')
        .evaluateAll((links) => links.map((link) => link.getAttribute('href'))),
    ).toEqual(['/field-notes/', '/reading-room/', '/stage-note/']);
    expect(
      await page
        .locator('.browse-card')
        .evaluateAll((links) => links.map((link) => link.getAttribute('href'))),
    ).toEqual(['/search/', '/categories/', '/tags/']);
    expect(
      await page
        .locator('.site-nav__link')
        .evaluateAll((links) => links.map((link) => link.getAttribute('href'))),
    ).toEqual(['/', '/search/', '/categories/', '/tags/']);
    await expectNoOverflow(page);

    await page.goto('/en/');
    await expect(page.locator('html')).toHaveAttribute('lang', 'en');
    await expect(page).toHaveTitle(messages.en.homeTitle);
    await expect(page.locator('h1')).toHaveText(SITE_NAME.en);
    await expect(page.locator('.home-hero__intro')).toHaveText(SITE_INTRO.en);
    expect(
      await page
        .locator('.resource-grid .resource-card__title a')
        .evaluateAll((links) => links.map((link) => link.getAttribute('href'))),
    ).toEqual(['/en/aurora-widget/', '/en/field-notes/', '/en/stage-note/']);
    expect(
      await page
        .locator('.browse-card')
        .evaluateAll((links) => links.map((link) => link.getAttribute('href'))),
    ).toEqual(['/en/search/', '/en/categories/', '/en/tags/']);
    await expect(page.locator('.site-lang')).toHaveAttribute('href', '/');
    await expectNoOverflow(page);
    expect(external).toEqual([]);
  });

  test('filters resources in the React search island', async ({ page }) => {
    await guardExternal(page);
    await page.goto('/search/');
    await expect(page.locator('h1')).toHaveText('搜尋');
    await expect(page.locator('#search-results .resource-card')).toHaveCount(3);
    await waitForReactHydration(page, '#catalog-search-input');

    await page.locator('#catalog-search-input').fill('詩歌');
    await expect(page.locator('#search-results .resource-card')).toHaveCount(2);
    expect(
      await page
        .locator('#search-results .resource-card__title a')
        .evaluateAll((links) => links.map((link) => link.getAttribute('href'))),
    ).toEqual(['/field-notes/', '/reading-room/']);
    await expect(page.locator('.search-summary__count')).toHaveText('共 2 個資源');

    await page.locator('.search-panel__clear').click();
    await expect(page.locator('#search-results .resource-card')).toHaveCount(3);

    await page.locator('#catalog-search-input').fill('沒有這種東西');
    await expect(page.locator('#search-results .resource-card')).toHaveCount(0);
    await expect(page.locator('.search-empty')).toContainText(
      messages['zh-TW'].searchNoResultsTitle,
    );
    await page.locator('.search-empty button').click();
    await expect(page.locator('#search-results .resource-card')).toHaveCount(3);

    await page.goto('/en/search/');
    await waitForReactHydration(page, '#catalog-search-input');
    await page.locator('#catalog-search-input').fill('audio');
    await expect(page.locator('#search-results .resource-card')).toHaveCount(2);
    await expect(page.locator('.search-summary__count')).toHaveText('2 resources');
    await page.locator('#catalog-search-input').fill('widget');
    await expect(page.locator('#search-results .resource-card')).toHaveCount(1);
    expect(
      await page
        .locator('#search-results .resource-card__title a')
        .evaluateAll((links) => links.map((link) => link.getAttribute('href'))),
    ).toEqual(['/en/aurora-widget/']);
  });

  test('lists every resource without JavaScript on the search page', async ({
    browser,
    baseURL,
    request,
  }) => {
    const context = await browser.newContext({
      javaScriptEnabled: false,
      baseURL: baseURL ?? FIXTURE_URL,
    });
    const page = await context.newPage();
    try {
      const response = await request.get('/search/');
      expect(await response.text()).toContain('目前未啟用 JavaScript');

      await page.goto('/search/');
      await expect(page.locator('#search-results .resource-card')).toHaveCount(3);
      await expect(page.locator('#catalog-search-input')).toBeVisible();
      await expect(page.locator('.search-summary__count')).toHaveText('共 3 個資源');
      await page.locator('#catalog-search-input').fill('zzz');
      await expect(page.locator('#search-results .resource-card')).toHaveCount(3);

      await page.goto('/');
      await expect(page.locator('.resource-card')).toHaveCount(3);
      await expect(page.locator('.browse-card')).toHaveCount(3);
    } finally {
      await context.close();
    }
  });

  test('renders only the facets whose thresholds are met per locale', async ({ page }) => {
    await guardExternal(page);

    await page.goto('/categories/');
    await expect(page.locator('.facet-card__link')).toHaveCount(1);
    await expect(page.locator('.facet-card__link')).toHaveAttribute(
      'href',
      '/categories/literature/',
    );
    await page.goto('/categories/literature/');
    await expect(page.locator('h1')).toHaveText('分類：文學');
    expect(
      await page
        .locator('.resource-card__title a')
        .evaluateAll((links) => links.map((link) => link.getAttribute('href'))),
    ).toEqual(['/field-notes/', '/reading-room/']);

    await page.goto('/en/categories/');
    await expect(page.locator('.facet-card__link')).toHaveCount(1);
    await expect(page.locator('.facet-card__link')).toHaveAttribute(
      'href',
      '/en/categories/tools/',
    );
    await page.goto('/en/categories/tools/');
    await expect(page.locator('h1')).toHaveText('Category: Tools');
    expect(
      await page
        .locator('.resource-card__title a')
        .evaluateAll((links) => links.map((link) => link.getAttribute('href'))),
    ).toEqual(['/en/aurora-widget/', '/en/stage-note/']);

    await page.goto('/tags/');
    await expect(page.locator('.facet-card__link')).toHaveCount(1);
    await expect(page.locator('.facet-card__link')).toHaveAttribute('href', '/tags/poetry/');
    await page.goto('/tags/poetry/');
    await expect(page.locator('.resource-card')).toHaveCount(2);

    await page.goto('/en/tags/');
    expect(
      await page
        .locator('.facet-card__link')
        .evaluateAll((links) => links.map((link) => link.getAttribute('href'))),
    ).toEqual(['/en/tags/audio/', '/en/tags/interactive/']);
    await page.goto('/en/tags/audio/');
    await expect(page.locator('h1')).toHaveText('Tag: Audio');
    await expect(page.locator('.resource-card')).toHaveCount(2);
    await page.goto('/en/tags/interactive/');
    await expect(page.locator('.resource-card')).toHaveCount(2);
  });

  test('returns 404 for drafts, missing translations and disabled facets', async ({ request }) => {
    for (const path of [
      '/draft-journal/',
      '/en/draft-journal/',
      '/en/reading-room/',
      '/aurora-widget/',
      '/field-notes/chapters/first-light/marginalia/',
      '/categories/tools/',
      '/en/categories/literature/',
      '/tags/not-a-tag/',
      '/en/tags/poetry/',
    ]) {
      const response = await request.get(path);
      expect(response.status(), path).toBe(404);
      expect(await response.text(), path).toContain('找不到這一頁');
    }
  });

  test('serves sitemap and robots without drafts or search pages', async ({ request }) => {
    const sitemap = await request.get('/sitemap.xml');
    expect(sitemap.status()).toBe(200);
    const xml = await sitemap.text();
    expect(xml).toContain('<loc>https://resources.schwannden.com/field-notes/</loc>');
    expect(xml).toContain(
      '<loc>https://resources.schwannden.com/en/field-notes/chapters/first-light/marginalia/</loc>',
    );
    expect(xml).not.toContain('draft-journal');
    expect(xml).not.toContain('/search/');
    expect(xml).not.toContain('<loc>https://resources.schwannden.com/categories/tools/</loc>');
    expect(xml).not.toContain(
      '<loc>https://resources.schwannden.com/en/categories/literature/</loc>',
    );
    expect(xml).toContain('/tags/poetry/');
    expect(xml).toContain('/en/tags/interactive/');

    const robots = await request.get('/robots.txt');
    expect(await robots.text()).toContain('Sitemap: https://resources.schwannden.com/sitemap.xml');
  });
});
