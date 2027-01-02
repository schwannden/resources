import { expect, test, type Page } from '@playwright/test';
import { FIXTURE_URL, GA_URL, dataLayerEntries, guardExternal } from './helpers';

async function waitForAnalytics(page: Page): Promise<void> {
  await page.waitForFunction(
    () => (window as unknown as { __siteAnalyticsLoaded?: boolean }).__siteAnalyticsLoaded === true,
  );
}

test.describe('analytics opt-in build', () => {
  test('shows the consent notice, loads only after acceptance and strips query strings', async ({
    page,
  }) => {
    const external = await guardExternal(page);
    await page.goto(`${GA_URL}/`);

    const banner = page.locator('[data-analytics-consent]');
    const settings = page.locator('[data-analytics-settings]');
    await expect(banner).toBeVisible();
    await expect(banner).toContainText('允許分析');
    await expect(banner).toContainText('不會傳送搜尋字詞或頁面內容');
    await expect(settings).toBeHidden();
    expect(external).toEqual([]);

    await page.locator('[data-analytics-accept]').click();
    await expect(banner).toBeHidden();
    await expect(settings).toBeVisible();
    await waitForAnalytics(page);
    expect(await page.evaluate(() => localStorage.getItem('site-analytics-consent'))).toBe(
      'granted',
    );

    expect(external).toEqual(['https://www.googletagmanager.com/gtag/js?id=G-TESTFIXTURE1']);
    expect(
      await page.evaluate(() => {
        const dataLayer = (window as unknown as { dataLayer?: unknown[] }).dataLayer ?? [];
        return dataLayer.find(
          (entry) => entry !== null && typeof entry === 'object' && !('length' in entry),
        );
      }),
    ).toEqual({
      site_page_location: `${GA_URL}/`,
      site_page_referrer: '',
    });
    const entries = await dataLayerEntries(page);
    expect(entries.filter((entry) => entry[0] === 'config')).toEqual([
      [
        'config',
        'G-TESTFIXTURE1',
        {
          send_page_view: false,
          allow_google_signals: false,
          allow_ad_personalization_signals: false,
          cookie_flags: 'SameSite=Lax;Secure',
          page_location: `${GA_URL}/`,
        },
      ],
    ]);
    const pageView = entries.find((entry) => entry[0] === 'event' && entry[1] === 'page_view');
    expect(pageView?.[2]).toEqual({
      page_title: '行間 · Schwannden 的網頁應用與小工具',
      page_location: `${GA_URL}/`,
    });
    expect(
      entries.filter((entry) => entry[0] === 'event' && entry[1] === 'page_view'),
    ).toHaveLength(1);

    await page.goto(`${GA_URL}/en/search/?q=secret-term#frag`, {
      referer: `${GA_URL}/?q=previous-secret#frag`,
    });
    await waitForAnalytics(page);
    await expect(banner).toBeHidden();
    await expect(settings).toBeVisible();
    const nextEntries = await dataLayerEntries(page);
    const nextView = nextEntries.find((entry) => entry[0] === 'event' && entry[1] === 'page_view');
    expect(nextView?.[2]).toMatchObject({
      page_title: 'Search · Between the Lines',
      page_location: `${GA_URL}/en/search/`,
      page_referrer: `${GA_URL}/`,
    });
    expect(nextEntries.filter((entry) => entry[0] === 'config')).toHaveLength(1);
    expect(
      nextEntries.filter((entry) => entry[0] === 'event' && entry[1] === 'page_view'),
    ).toHaveLength(1);
    expect(JSON.stringify(nextEntries)).not.toContain('secret-term');
    expect(JSON.stringify(nextEntries)).not.toContain('previous-secret');
    expect(JSON.stringify(nextEntries)).not.toContain('#frag');
    expect(external).toHaveLength(2);
  });

  test('never loads analytics after decline and remembers the decision', async ({ page }) => {
    const external = await guardExternal(page);
    await page.goto(`${GA_URL}/`);
    const banner = page.locator('[data-analytics-consent]');
    const settings = page.locator('[data-analytics-settings]');
    await expect(banner).toBeVisible();
    await expect(banner).toContainText('拒絕');

    await page.locator('[data-analytics-decline]').click();
    await expect(banner).toBeHidden();
    await expect(settings).toBeVisible();
    expect(await page.evaluate(() => localStorage.getItem('site-analytics-consent'))).toBe(
      'denied',
    );
    expect(
      await page.evaluate(
        () => (window as unknown as Record<string, unknown>)['ga-disable-G-TESTFIXTURE1'],
      ),
    ).toBe(true);
    expect(
      await page.evaluate(
        () => (window as unknown as { __siteAnalyticsLoaded?: boolean }).__siteAnalyticsLoaded,
      ),
    ).toBeUndefined();
    await page.waitForTimeout(200);
    expect(external).toEqual([]);

    await page.reload();
    await expect(banner).toBeHidden();
    await expect(settings).toBeVisible();
    await expect
      .poll(() =>
        page.evaluate(
          () => (window as unknown as Record<string, unknown>)['ga-disable-G-TESTFIXTURE1'],
        ),
      )
      .toBe(true);
    await page.waitForTimeout(200);
    expect(external).toEqual([]);
    expect(await page.evaluate(() => localStorage.getItem('site-analytics-consent'))).toBe(
      'denied',
    );
  });

  test('reopens consent settings and applies a changed decision', async ({ page }) => {
    const external = await guardExternal(page);
    await page.goto(`${GA_URL}/`);
    const banner = page.locator('[data-analytics-consent]');
    const settings = page.locator('[data-analytics-settings]');

    await page.locator('[data-analytics-decline]').click();
    await expect(settings).toBeVisible();
    await settings.click();
    await expect(banner).toBeVisible();
    await expect(settings).toBeHidden();

    await page.locator('[data-analytics-accept]').click();
    await expect(banner).toBeHidden();
    await expect(settings).toBeVisible();
    await waitForAnalytics(page);
    expect(await page.evaluate(() => localStorage.getItem('site-analytics-consent'))).toBe(
      'granted',
    );
    expect(external).toEqual(['https://www.googletagmanager.com/gtag/js?id=G-TESTFIXTURE1']);

    await settings.click();
    await page.locator('[data-analytics-decline]').click();
    expect(await page.evaluate(() => localStorage.getItem('site-analytics-consent'))).toBe(
      'denied',
    );
    expect(
      await page.evaluate(
        () => (window as unknown as Record<string, unknown>)['ga-disable-G-TESTFIXTURE1'],
      ),
    ).toBe(true);
    expect(external).toHaveLength(1);
  });

  test('reopened consent notice focuses Accept and dismisses on Escape', async ({ page }) => {
    const external = await guardExternal(page);
    await page.goto(`${GA_URL}/`);
    const banner = page.locator('[data-analytics-consent]');
    const settings = page.locator('[data-analytics-settings]');
    await expect(banner).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(banner).toBeVisible();

    await page.locator('[data-analytics-decline]').click();
    await expect(settings).toBeVisible();
    await settings.click();
    await expect(banner).toBeVisible();
    await expect(page.locator('[data-analytics-accept]')).toBeFocused();

    await page.keyboard.press('Escape');
    await expect(banner).toBeHidden();
    await expect(settings).toBeVisible();
    await expect(settings).toBeFocused();
    expect(await page.evaluate(() => localStorage.getItem('site-analytics-consent'))).toBe(
      'denied',
    );
    expect(external).toEqual([]);
  });

  test('suppresses the banner and analytics for GPC and DNT', async ({ browser }) => {
    const scripts = [
      () => {
        Object.defineProperty(navigator, 'globalPrivacyControl', {
          get: () => true,
          configurable: true,
        });
      },
      () => {
        Object.defineProperty(navigator, 'doNotTrack', {
          get: () => '1',
          configurable: true,
        });
      },
    ];
    for (const initScript of scripts) {
      const context = await browser.newContext({ baseURL: GA_URL });
      await context.addInitScript(initScript);
      const page = await context.newPage();
      try {
        const external = await guardExternal(page);
        await page.goto('/');
        await expect
          .poll(() =>
            page.evaluate(
              () => (window as unknown as Record<string, unknown>)['ga-disable-G-TESTFIXTURE1'],
            ),
          )
          .toBe(true);
        await expect(page.locator('[data-analytics-consent]')).toBeHidden();
        await expect(page.locator('[data-analytics-settings]')).toBeHidden();
        await page.waitForTimeout(200);
        expect(external).toEqual([]);
        expect(
          await page.evaluate(() => localStorage.getItem('site-analytics-consent')),
        ).toBeNull();
      } finally {
        await context.close();
      }
    }
  });

  test('renders English consent copy on English pages', async ({ page }) => {
    await guardExternal(page);
    await page.goto(`${GA_URL}/en/`);
    const banner = page.locator('[data-analytics-consent]');
    await expect(banner).toBeVisible();
    await expect(banner).toContainText('Allow analytics');
    await expect(banner).toContainText('Decline');
    await expect(banner).toContainText('Search terms and page content are never sent.');
  });
});

test.describe('non-GA build', () => {
  test('ships no consent UI, analytics code or external requests', async ({ page }) => {
    const external = await guardExternal(page);
    await page.goto(`${FIXTURE_URL}/`);
    await expect(page.locator('[data-analytics-consent]')).toHaveCount(0);
    await expect(page.locator('[data-analytics-settings]')).toHaveCount(0);
    await page.waitForTimeout(200);
    expect(external).toEqual([]);
    expect(await page.evaluate(() => localStorage.getItem('site-analytics-consent'))).toBeNull();
    expect(
      await page.evaluate(
        () =>
          (window as unknown as { __siteAnalyticsLoaded?: boolean; dataLayer?: unknown[] })
            .__siteAnalyticsLoaded,
      ),
    ).toBeUndefined();
    expect(
      await page.evaluate(() => (window as unknown as { dataLayer?: unknown[] }).dataLayer),
    ).toBeUndefined();
  });
});
