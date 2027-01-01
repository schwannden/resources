import { expect, test, type Page } from '@playwright/test';
import { messages } from '../../src/lib/messages';
import { SITE_INTRO, SITE_NAME, SITE_TAGLINE, type Locale } from '../../src/lib/site';

const ORIGIN = 'https://resources.schwannden.com';
const approvedIntro: Record<Locale, string> = {
  'zh-TW': '我把喜歡的詩和閱讀筆記整理在這裡，邀你一邊聽，一邊讀。',
  en: 'Here I share poems I love and my reading notes. Listen along as you read.',
};

async function guardExternal(page: Page): Promise<string[]> {
  const external: string[] = [];
  await page.route('**/*', async (route) => {
    const url = new URL(route.request().url());
    if (url.hostname === '127.0.0.1' || url.hostname === 'localhost') {
      await route.continue();
      return;
    }
    external.push(url.href);
    await route.fulfill({ status: 200, contentType: 'text/javascript', body: '/* blocked */' });
  });
  return external;
}

async function dismissConsentIfPresent(page: Page): Promise<void> {
  const banner = page.locator('[data-analytics-consent]');
  if ((await banner.count()) > 0 && (await banner.isVisible())) {
    await page.locator('[data-analytics-decline]').click();
    await expect(banner).toBeHidden();
  }
}

async function jsonLdNodes(page: Page): Promise<Record<string, unknown>[]> {
  return page.evaluate(() =>
    Array.from(document.querySelectorAll('script[type="application/ld+json"]')).flatMap(
      (element) => {
        const parsed: unknown = JSON.parse(element.textContent ?? '[]');
        return (Array.isArray(parsed) ? parsed : [parsed]) as Array<Record<string, unknown>>;
      },
    ),
  );
}

async function expectGenericHome(page: Page, locale: Locale): Promise<void> {
  const title = messages[locale].homeTitle;
  const intro = SITE_INTRO[locale];
  const ogAlt = messages[locale].siteOgAlt;
  await expect(page).toHaveTitle(title);
  await expect(page.locator('h1')).toHaveText(SITE_NAME[locale]);
  await expect(page.locator('.home-hero__copy .site-eyebrow')).toHaveText(
    messages[locale].homeEyebrow,
  );
  await expect(page.locator('.home-hero__tagline')).toHaveText(SITE_TAGLINE[locale]);
  await expect(page.locator('.home-hero__intro')).toHaveText(intro);
  await expect(page.locator('meta[name="description"]')).toHaveAttribute('content', intro);
  await expect(page.locator('meta[property="og:site_name"]')).toHaveAttribute(
    'content',
    SITE_NAME[locale],
  );
  for (const [selector, expected] of [
    ['meta[property="og:title"]', title],
    ['meta[property="og:description"]', intro],
    ['meta[property="og:image:alt"]', ogAlt],
    ['meta[name="twitter:title"]', title],
    ['meta[name="twitter:description"]', intro],
    ['meta[name="twitter:image:alt"]', ogAlt],
  ] as const) {
    await expect(page.locator(selector)).toHaveAttribute('content', expected);
  }
  expect(await jsonLdNodes(page)).toContainEqual(
    expect.objectContaining({
      '@type': 'WebSite',
      name: SITE_NAME[locale],
      description: intro,
      inLanguage: locale,
    }),
  );
}

async function internalLinks(page: Page): Promise<string[]> {
  return page.evaluate(() => {
    const hrefs = new Set<string>();
    for (const anchor of Array.from(document.querySelectorAll('a[href]'))) {
      const raw = anchor.getAttribute('href') ?? '';
      if (!raw.startsWith('/') || raw.startsWith('//')) continue;
      hrefs.add(raw.split('#')[0] ?? raw);
    }
    return [...hrefs];
  });
}

async function expectNoOverflow(page: Page): Promise<void> {
  const overflow = await page.evaluate(() => {
    const width = document.documentElement.scrollWidth;
    return width - window.innerWidth;
  });
  expect(overflow, 'page must not overflow horizontally').toBeLessThanOrEqual(1);
}

test.describe('production site shell', () => {
  test('uses the directory palette for the book in both color schemes', async ({ page }) => {
    for (const [colorScheme, paper, ink, accent] of [
      ['light', '#f6efe1', 'rgb(32, 26, 21)', 'rgb(155, 47, 33)'],
      ['dark', '#15120f', 'rgb(243, 234, 217)', 'rgb(242, 145, 124)'],
    ] as const) {
      await page.emulateMedia({ colorScheme });
      await page.goto('/');
      await expect(
        page.locator(`meta[name="theme-color"][media="(prefers-color-scheme: ${colorScheme})"]`),
      ).toHaveAttribute('content', paper);
      for (const selector of ['.site-brand__mark', '.site-footer__mark']) {
        const mark = page.locator(selector);
        await expect(mark).toHaveAttribute('aria-hidden', 'true');
        await expect(mark.locator('path').first()).toHaveCSS('stroke', ink);
        await expect(mark.locator('circle')).toHaveCSS('fill', accent);
      }
    }
  });

  test('shares the browser icons and selects the right card for each edition', async ({
    page,
    request,
  }) => {
    for (const [path, image, alt] of [
      ['/', '/og-image.png', messages['zh-TW'].siteOgAlt],
      ['/en/', '/og-image-en.png', messages.en.siteOgAlt],
      ['/poetry/', '/assets/poetry/og-image.png', '英詩選讀 · 行間'],
      [
        '/en/poetry/hopkins/the-windhover/',
        '/assets/poetry/og-image-en.png',
        'The Poetry Reader · Between the Lines',
      ],
    ] as const) {
      await page.goto(path);
      await expect(page.locator('link[rel="icon"][type="image/svg+xml"]')).toHaveAttribute(
        'href',
        '/favicon.svg',
      );
      await expect(page.locator('link[rel="icon"][sizes="16x16 32x32 48x48"]')).toHaveAttribute(
        'href',
        '/favicon.ico',
      );
      await expect(page.locator('link[rel="apple-touch-icon"]')).toHaveAttribute(
        'href',
        '/apple-touch-icon.png',
      );
      await expect(page.locator('link[rel="manifest"]')).toHaveAttribute(
        'href',
        '/site.webmanifest',
      );
      await expect(page.locator('meta[property="og:image"]')).toHaveAttribute(
        'content',
        ORIGIN + image,
      );
      await expect(page.locator('meta[property="og:image:alt"]')).toHaveAttribute('content', alt);
      await expect(page.locator('meta[name="twitter:image"]')).toHaveAttribute(
        'content',
        ORIGIN + image,
      );
      const response = await request.get(image);
      expect(response.status()).toBe(200);
      expect(response.headers()['content-type']).toBe('image/png');
    }
  });

  test('serves the Chinese home page with metadata, shell and working links', async ({
    page,
    request,
  }) => {
    const external = await guardExternal(page);
    const response = await page.goto('/');
    expect(response?.status()).toBe(200);

    await expect(page.locator('html')).toHaveAttribute('lang', 'zh-TW');
    await expectGenericHome(page, 'zh-TW');
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute('href', `${ORIGIN}/`);
    await expect(page.locator('link[rel="alternate"][hreflang="en"]')).toHaveAttribute(
      'href',
      `${ORIGIN}/en/`,
    );
    await expect(page.locator('link[rel="alternate"][hreflang="x-default"]')).toHaveAttribute(
      'href',
      `${ORIGIN}/`,
    );
    await expect(page.locator('meta[property="og:url"]')).toHaveAttribute('content', `${ORIGIN}/`);
    await expect(page.locator('header.site-header')).toBeVisible();
    await expect(page.locator('footer.site-footer')).toBeVisible();
    await expect(page.locator('.site-skip')).toHaveAttribute('href', '#main');
    await expect(page.locator('main#main')).toBeVisible();

    const navLinks = await page
      .locator('.site-nav__link')
      .evaluateAll((links) => links.map((link) => link.getAttribute('href') ?? ''));
    expect(navLinks.length).toBeGreaterThan(0);
    for (const href of navLinks) {
      const res = await request.get(href);
      expect(res.status(), `nav link ${href}`).toBe(200);
    }
    await expect(page.locator('.site-nav__link[aria-current="page"]')).toHaveAttribute('href', '/');

    const hrefs = await internalLinks(page);
    for (const href of hrefs) {
      const res = await request.get(href);
      expect(res.status(), `internal link ${href}`).toBe(200);
    }

    const resourceLink = page.locator('.resource-card__title a, .feature-card__title a').first();
    if ((await resourceLink.count()) > 0) {
      const href = await resourceLink.getAttribute('href');
      const resourceResponse = await page.goto(href ?? '');
      expect(resourceResponse?.status()).toBe(200);
      await expect(page.locator('h1')).not.toBeEmpty();
      const canonical = await page.locator('link[rel="canonical"]').getAttribute('href');
      expect(new URL(canonical ?? '').pathname).toBe(new URL(page.url()).pathname);
    } else {
      await expect(page.locator('.empty-state')).toBeVisible();
    }

    await dismissConsentIfPresent(page);
    await page.waitForTimeout(200);
    expect(external).toEqual([]);
  });

  test('serves the English home page and language switch', async ({ page }) => {
    const external = await guardExternal(page);
    const response = await page.goto('/en/');
    expect(response?.status()).toBe(200);
    await expect(page.locator('html')).toHaveAttribute('lang', 'en');
    await expectGenericHome(page, 'en');
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute('href', `${ORIGIN}/en/`);
    await expect(page.locator('link[rel="alternate"][hreflang="zh-TW"]')).toHaveAttribute(
      'href',
      `${ORIGIN}/`,
    );
    await expect(page.locator('link[rel="alternate"][hreflang="x-default"]')).toHaveAttribute(
      'href',
      `${ORIGIN}/`,
    );
    await expect(page.locator('.site-lang')).toHaveAttribute('href', '/');
    await expect(page.locator('.site-lang')).toHaveAttribute('hreflang', 'zh-TW');

    await dismissConsentIfPresent(page);
    await expect(page.locator('.site-lang')).toHaveText('中文');
    await page.locator('.site-lang').click();
    await expect(page).toHaveURL(/\/$/);
    await expect(page.locator('html')).toHaveAttribute('lang', 'zh-TW');
    expect(external).toEqual([]);
  });

  test('discovers Poetry with its approved introduction in the catalog card or grid', async ({
    page,
  }) => {
    for (const [path, locale, href, title] of [
      ['/', 'zh-TW', '/poetry/', '英詩選讀'],
      ['/en/', 'en', '/en/poetry/', 'The Poetry Reader'],
    ] as const) {
      await page.goto(path);
      const card = page.locator('[data-resource-id="poetry"]');
      await expect(card).toHaveCount(1);
      await expect(card.getByRole('link', { name: title, exact: true })).toHaveAttribute(
        'href',
        href,
      );
      await expect(card.getByText(approvedIntro[locale])).toBeVisible();
    }
  });

  test('matches conditional catalog routes to the navigation', async ({ page, request }) => {
    await guardExternal(page);
    await page.goto('/');
    await dismissConsentIfPresent(page);

    const nav = await page
      .locator('.site-nav__link')
      .evaluateAll((links) => links.map((link) => link.getAttribute('href') ?? ''));
    const has = (path: string) => nav.includes(path);

    for (const [path, expectedPresent] of [
      ['/search/', has('/search/')],
      ['/categories/', has('/categories/')],
      ['/tags/', has('/tags/')],
    ] as const) {
      const res = await request.get(path);
      expect(res.status(), `${path} presence should match nav`).toBe(expectedPresent ? 200 : 404);
      if (expectedPresent) {
        await page.goto(path);
        await expect(page.locator('h1')).not.toBeEmpty();
        await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
          'href',
          `${ORIGIN}${path}`,
        );
      }
    }
  });

  test('returns a real 404, redirects trailing slashes and serves sitemap and robots', async ({
    page,
    request,
  }) => {
    const external = await guardExternal(page);
    const missing = await page.goto('/this-page-does-not-exist/');
    expect(missing?.status()).toBe(404);
    await expect(page.locator('html')).toHaveAttribute('lang', 'zh-TW');
    await expect(page.locator('h1')).toHaveText('找不到這一頁');
    await expect(page.locator('link[rel="canonical"]')).toHaveCount(0);
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', /noindex/);
    await expect(page.locator('.site-header')).toBeVisible();
    await page.locator('.not-found__links a[href="/"]').click();
    await expect(page).toHaveURL(/\/$/);

    const missingEn = await page.goto('/en/not-a-real-page/');
    expect(missingEn?.status()).toBe(404);
    await expect(page.locator('html')).toHaveAttribute('lang', 'en');
    await expect(page.locator('h1')).toHaveText('Page not found');
    await expect(page.locator('.site-brand')).toHaveAttribute('href', '/en/');
    await expect(page.locator('.not-found__links a')).toHaveText('Back to home');
    await expect(page.locator('link[rel="canonical"]')).toHaveCount(0);

    const redirect = await request.get('/en', { maxRedirects: 0 });
    expect(redirect.status()).toBe(301);
    expect(redirect.headers().location).toBe('/en/');
    const redirectWithQuery = await request.get('/en?ref=test', { maxRedirects: 0 });
    expect(redirectWithQuery.status()).toBe(301);
    expect(redirectWithQuery.headers().location).toBe('/en/?ref=test');

    const sitemap = await request.get('/sitemap.xml');
    expect(sitemap.status()).toBe(200);
    expect(sitemap.headers()['content-type']).toContain('xml');
    const sitemapText = await sitemap.text();
    expect(sitemapText).toContain('<urlset');
    expect(sitemapText).toContain(`<loc>${ORIGIN}/</loc>`);
    expect(sitemapText).not.toContain('/search/');

    const robots = await request.get('/robots.txt');
    expect(robots.status()).toBe(200);
    expect(await robots.text()).toContain(`Sitemap: ${ORIGIN}/sitemap.xml`);

    const missingAsset = await request.get('/does-not-exist.css');
    expect(missingAsset.status()).toBe(404);
    expect(external).toEqual([]);
  });

  test('renders meaningful content without JavaScript', async ({ browser, baseURL }) => {
    const context = await browser.newContext({
      javaScriptEnabled: false,
      baseURL: baseURL ?? 'http://127.0.0.1:4321',
    });
    const page = await context.newPage();
    try {
      const response = await page.goto('/');
      expect(response?.status()).toBe(200);
      await expect(page).toHaveTitle(messages['zh-TW'].homeTitle);
      await expect(page.locator('h1')).toHaveText(SITE_NAME['zh-TW']);
      await expect(page.locator('.site-nav')).toBeVisible();
      await expect(page.locator('.home-directory')).toBeVisible();
      const hasResource = (await page.locator('.resource-card, .feature-card').count()) > 0;
      if (hasResource) {
        const href = await page
          .locator('.resource-card__title a, .feature-card__title a')
          .first()
          .getAttribute('href');
        const resourceResponse = await page.goto(href ?? '');
        expect(resourceResponse?.status()).toBe(200);
        await expect(page.locator('h1')).not.toBeEmpty();
        const text = await page.locator('body').innerText();
        expect(text.trim().length).toBeGreaterThan(40);
      } else {
        await expect(page.locator('.empty-state')).toBeVisible();
      }
    } finally {
      await context.close();
    }
  });

  test('supports keyboard skip navigation and fits narrow viewports', async ({ page }) => {
    await guardExternal(page);
    await page.goto('/');
    await dismissConsentIfPresent(page);

    await page.keyboard.press('Tab');
    const skip = page.locator('.site-skip');
    await expect(skip).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(page).toHaveURL(/#main$/);
    await expect(page.locator('main#main')).toBeVisible();

    for (const path of ['/', '/en/', '/missing-page/']) {
      await page.goto(path);
      await expectNoOverflow(page);
      await expect(page.locator('h1')).toBeVisible();
    }
  });
});
