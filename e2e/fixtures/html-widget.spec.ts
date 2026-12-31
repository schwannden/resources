import { expect, test, type Page } from '@playwright/test';
import { ORIGIN, expectNoOverflow, guardExternal } from './helpers';

const WIDGET_URL = 'http://127.0.0.1:4324';
const RESOURCE_PATH = '/en/word-counter/';
const RESOURCE_URL = `${ORIGIN}${RESOURCE_PATH}`;
const IFRAME_SELECTOR = 'iframe[data-testid="word-counter-frame"]';

function recordLocalRequests(page: Page, paths: string[]): void {
  page.on('request', (request) => {
    const url = new URL(request.url());
    if (url.origin === WIDGET_URL) paths.push(url.pathname);
  });
}

test.describe('isolated HTML widget fixture', () => {
  test('discovers the card from the manifest and serves only the English route', async ({
    page,
    request,
  }) => {
    const external = await guardExternal(page);
    const requestedPaths: string[] = [];
    recordLocalRequests(page, requestedPaths);

    await page.goto(`${WIDGET_URL}/`);
    await expect(page.locator('html')).toHaveAttribute('lang', 'zh-TW');
    await expect(page.locator('.empty-state')).toBeVisible();
    await expect(page.locator('.feature-card, .resource-card')).toHaveCount(0);
    await expect(page.locator('a[href="/word-counter/"]')).toHaveCount(0);

    const zhRoute = await request.get(`${WIDGET_URL}/word-counter/`);
    expect(zhRoute.status()).toBe(404);

    await page.goto(`${WIDGET_URL}/en/`);
    await expect(page.locator('html')).toHaveAttribute('lang', 'en');
    const card = page.locator('.feature-card[data-resource-id="word-counter"]');
    await expect(card).toBeVisible();
    const cardLink = card.locator('.feature-card__title a');
    await expect(cardLink).toHaveText('Word Counter');
    await expect(cardLink).toHaveAttribute('href', RESOURCE_PATH);
    await expect(card.locator('.feature-card__description')).toContainText(
      'counts words and characters',
    );

    await cardLink.click();
    await expect(page).toHaveURL(new RegExp(`${RESOURCE_PATH}$`));
    await expect(page.locator('html')).toHaveAttribute('lang', 'en');
    await expect(page.locator('.site-root')).toBeVisible();
    await expect(page.locator('.site-header')).toBeVisible();
    await expect(page.locator('.site-footer')).toBeVisible();
    await expect(page.locator('h1')).toHaveText('Word Counter');
    await expect(page.locator('.resource-page')).toHaveAttribute(
      'data-resource-id',
      'word-counter',
    );
    await expect(page.locator('.resource-page')).toHaveAttribute('data-layout', 'embedded');
    await expect(page.locator('.resource-cover')).toHaveCount(0);
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute('href', RESOURCE_URL);
    await expect(page.locator('link[rel="alternate"][hreflang="en"]')).toHaveAttribute(
      'href',
      RESOURCE_URL,
    );
    await expect(page.locator('link[rel="alternate"][hreflang="zh-TW"]')).toHaveCount(0);
    await expect(page.locator('link[rel="alternate"][hreflang="x-default"]')).toHaveCount(0);
    await expect(page.locator('.site-lang')).toHaveAttribute('href', '/');

    await expectNoOverflow(page);
    expect(requestedPaths.some((path) => path.includes('poetry'))).toBe(false);
    expect(external).toEqual([]);
  });

  test('runs the widget in a sandboxed iframe with accessible live results and responsive height', async ({
    page,
  }) => {
    const external = await guardExternal(page);
    const requestedPaths: string[] = [];
    recordLocalRequests(page, requestedPaths);

    await page.goto(`${WIDGET_URL}${RESOURCE_PATH}`);
    await expect(page.locator('h1')).toHaveText('Word Counter');
    await expect(page.locator('.resource-page')).toHaveAttribute('data-layout', 'embedded');

    const iframe = page.locator(IFRAME_SELECTOR);
    await expect(iframe).toHaveCount(1);
    await expect(iframe).toHaveAttribute('sandbox', 'allow-scripts');
    await expect(iframe).toHaveAttribute('title', 'Word and character counter');
    expect(await iframe.getAttribute('src')).toBeNull();
    expect(await iframe.getAttribute('srcdoc')).toContain('id="word-input"');
    await expect(page.locator('#word-input, textarea, .counter')).toHaveCount(0);

    const frame = page.frameLocator(IFRAME_SELECTOR);
    await expect(frame.locator('html')).toHaveAttribute('data-widget-ready', 'true');
    await expect(page.locator('html')).not.toHaveAttribute('data-widget-ready', 'true');

    const input = frame.getByLabel('Text to count');
    const words = frame.locator('#word-count');
    const chars = frame.locator('#char-count');
    await expect(input).toBeVisible();
    await expect(input).toHaveAttribute('aria-describedby', 'counter-hint');
    await expect(frame.locator('output')).toHaveCount(2);
    await expect(frame.locator('.counter__results')).toHaveAttribute('aria-live', 'polite');
    await expect(words).toHaveAttribute('for', 'word-input');
    await expect(chars).toHaveAttribute('for', 'word-input');
    await expect(words).toHaveText('0');
    await expect(chars).toHaveText('0');

    await input.fill('  one two  ');
    await expect(words).toHaveText('2');
    await expect(chars).toHaveText('11');
    await input.fill('one\ntwo   three');
    await expect(words).toHaveText('3');
    await expect(chars).toHaveText('15');
    await input.fill('');
    await expect(words).toHaveText('0');
    await expect(chars).toHaveText('0');

    await expect
      .poll(async () => {
        const frameHeight = await iframe.evaluate((element) => element.clientHeight);
        const contentHeight = await frame
          .locator('body')
          .evaluate((element) => Math.ceil(element.scrollHeight));
        return Math.abs(frameHeight - contentHeight);
      })
      .toBeLessThanOrEqual(1);
    const styleHeight = await iframe.evaluate((element) => element.style.height);
    expect(styleHeight).toMatch(/^\d+px$/);
    expect(Number.parseFloat(styleHeight)).toBeGreaterThan(150);

    await expectNoOverflow(page);
    expect(requestedPaths.some((path) => path.includes('poetry'))).toBe(false);
    expect(external).toEqual([]);
  });

  test('publishes only the English URL in the sitemap and has no Poetry dependency', async ({
    page,
    request,
  }) => {
    const external = await guardExternal(page);
    await page.goto(`${WIDGET_URL}${RESOURCE_PATH}`);
    await expect(page.locator('h1')).toHaveText('Word Counter');

    const sitemap = await request.get(`${WIDGET_URL}/sitemap.xml`);
    expect(sitemap.status()).toBe(200);
    const xml = await sitemap.text();
    const locales = [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((match) => match[1]);
    expect(locales).toEqual([`${ORIGIN}/`, `${ORIGIN}/en/`, RESOURCE_URL]);
    expect(xml).toContain(`<xhtml:link rel="alternate" hreflang="en" href="${RESOURCE_URL}" />`);
    expect(xml).not.toContain(`${ORIGIN}/word-counter/`);
    expect(xml.toLowerCase()).not.toContain('poetry');

    const robots = await request.get(`${WIDGET_URL}/robots.txt`);
    expect(await robots.text()).toContain(`Sitemap: ${ORIGIN}/sitemap.xml`);

    for (const path of ['/word-counter/', '/poetry/', '/en/poetry/', '/assets/poetry/']) {
      const response = await request.get(`${WIDGET_URL}${path}`);
      expect(response.status(), path).toBe(404);
    }

    const pageHtml = await (await request.get(`${WIDGET_URL}${RESOURCE_PATH}`)).text();
    expect(pageHtml).not.toContain('/assets/poetry');
    await expectNoOverflow(page);
    expect(external).toEqual([]);
  });
});
