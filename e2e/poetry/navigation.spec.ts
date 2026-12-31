import { expect, test, type Page } from '@playwright/test';

test.use({ viewport: { width: 1280, height: 800 }, hasTouch: false, isMobile: false });

// Click the element where it renders without Playwright scrolling it into view first.
// Sticky-header links would otherwise be scrolled to their static document position.
async function clickInPlace(page: Page, selector: string) {
  const box = await page.locator(selector).boundingBox();
  if (!box) throw new Error(`No visible box for ${selector}`);
  await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
}

const POET_COUNTS = { herbert: 12, dickinson: 12, hopkins: 3 } as const;

test('shelf pages localize heading, directory links and the 27-poem index', async ({ page }) => {
  await page.goto('/poetry/');
  await expect(page.locator('html')).toHaveAttribute('lang', 'zh-TW');
  await expect(page.locator('h1')).toHaveText('選一位詩人');
  await expect(page.locator('.shelf a.volume')).toHaveCount(3);
  expect(
    (
      await page
        .locator('.shelf a.volume')
        .evaluateAll((links) => links.map((a) => a.getAttribute('href')))
    ).sort(),
  ).toEqual(['/poetry/dickinson/', '/poetry/herbert/', '/poetry/hopkins/']);
  await expect(page.locator('.directory-link')).toHaveAttribute('href', '/');
  await expect(page.locator('.directory-link')).toContainText('資源目錄');
  const languageZh = page.locator('#language');
  await expect(languageZh).toHaveAttribute('href', '/en/poetry/');
  await expect(languageZh).toHaveAttribute('hreflang', 'en');
  await expect(languageZh).toHaveAttribute('lang', 'en');
  await expect(languageZh).toHaveAttribute('aria-label', 'Switch to English');

  const indexZh = page.locator('details.contents-index');
  expect(await indexZh.evaluate((d) => (d as HTMLDetailsElement).open)).toBe(false);
  await indexZh.locator('summary').click();
  expect(await indexZh.evaluate((d) => (d as HTMLDetailsElement).open)).toBe(true);
  await expect(indexZh.locator('nav.readings')).toHaveCount(3);
  expect(
    (
      await indexZh
        .locator('a[href]')
        .evaluateAll((links) => links.map((a) => a.getAttribute('href')))
    ).filter((href) => href?.startsWith('/poetry/')),
  ).toHaveLength(27);

  await page.goto('/en/poetry/');
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');
  await expect(page.locator('h1')).toContainText('Choose a');
  await expect(page.locator('.shelf a.volume')).toHaveCount(3);
  await expect(page.locator('.directory-link')).toHaveAttribute('href', '/en/');
  await expect(page.locator('.directory-link')).toContainText('All resources');
  const languageEn = page.locator('#language');
  await expect(languageEn).toHaveAttribute('href', '/poetry/');
  await expect(languageEn).toHaveAttribute('hreflang', 'zh-TW');
  await expect(languageEn).toHaveAttribute('lang', 'zh-TW');
  await expect(languageEn).toHaveAttribute('aria-label', '切換為繁體中文');
  const indexEn = page.locator('details.contents-index');
  await indexEn.locator('summary').click();
  await expect(indexEn.locator('nav.readings')).toHaveCount(3);
  expect(
    (
      await indexEn
        .locator('a[href]')
        .evaluateAll((links) => links.map((a) => a.getAttribute('href')))
    ).filter((href) => href?.startsWith('/en/poetry/')),
  ).toHaveLength(27);
});

test('poet pages list their poems in the current locale and link to every poem page', async ({
  page,
}) => {
  for (const [poet, count] of Object.entries(POET_COUNTS)) {
    for (const prefix of ['', '/en']) {
      await page.goto(`${prefix}/poetry/${poet}/`);
      await expect(page.locator('html')).toHaveAttribute('lang', prefix === '' ? 'zh-TW' : 'en');
      const readings = page.locator('nav.readings a[data-reading]');
      await expect(readings).toHaveCount(count);
      const hrefs = await readings.evaluateAll((links) =>
        links.map((a) => a.getAttribute('href') ?? ''),
      );
      expect(new Set(hrefs).size).toBe(count);
      for (const href of hrefs) {
        expect(href.startsWith(`${prefix}/poetry/${poet}/`)).toBe(true);
      }
    }
  }
});

test('shelf → poet → poem navigation exposes byline, adjacent links and original title', async ({
  page,
}) => {
  await page.goto('/poetry/');
  await page.locator('.shelf a.volume[href="/poetry/hopkins/"]').click();
  await expect(page).toHaveURL(/\/poetry\/hopkins\/$/);
  await expect(page.locator('h1')).toContainText('霍普金斯');

  await page.locator('nav.readings a[data-reading="windhover"]').first().click();
  await expect(page).toHaveURL(/\/poetry\/hopkins\/the-windhover\/$/);
  await expect(page.locator('html')).toHaveAttribute('lang', 'zh-TW');
  await expect(page.locator('h1')).toHaveText('風中的紅隼');
  const originalTitle = page.locator('.original-title');
  await expect(originalTitle).toHaveText('The Windhover');
  await expect(originalTitle).toHaveAttribute('lang', 'en');
  await expect(page.locator('.byline')).toHaveAttribute('href', '/poetry/hopkins/');
  await expect(page.locator('.byline')).toContainText('霍普金斯');
  const adjacent = page.locator('nav.adjacent a');
  await expect(adjacent).toHaveCount(2);
  await expect(adjacent.nth(0)).toHaveAttribute('href', '/poetry/hopkins/gods-grandeur/');
  await expect(adjacent.nth(0)).toContainText('天主的威榮');
  await expect(adjacent.nth(1)).toHaveAttribute('href', '/poetry/hopkins/carrion-comfort/');
  await expect(adjacent.nth(1)).toContainText('腐肉的慰藉');

  await page.goto('/en/poetry/herbert/the-altar/');
  await expect(page.locator('h1')).toHaveText('The Altar');
  const enTitle = page.locator('.original-title');
  await expect(enTitle).toHaveText('祭壇');
  await expect(enTitle).toHaveAttribute('lang', 'zh-TW');
  await expect(page.locator('.byline')).toHaveAttribute('href', '/en/poetry/herbert/');
  await expect(page.locator('.byline')).toContainText('George Herbert');
  const enAdjacent = page.locator('nav.adjacent a');
  await expect(enAdjacent.nth(0)).toHaveAttribute('href', '/en/poetry/herbert/');
  await expect(enAdjacent.nth(1)).toHaveAttribute('href', '/en/poetry/herbert/easter-wings/');
  await expect(enAdjacent.nth(1)).toContainText('Easter Wings');
});

test('language switch on poet and poem pages keeps the path and flips locale', async ({ page }) => {
  await page.goto('/poetry/hopkins/');
  const poetSwitch = page.locator('#language');
  await expect(poetSwitch).toHaveAttribute('href', '/en/poetry/hopkins/');
  await expect(poetSwitch).toHaveAttribute('aria-label', 'Switch to English');
  await Promise.all([
    page.waitForURL((url) => url.pathname === '/en/poetry/hopkins/'),
    clickInPlace(page, '#language'),
  ]);
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');
  await expect(page.locator('h1')).toContainText('Gerard Manley');
  await expect(page.locator('#language')).toHaveAttribute('href', '/poetry/hopkins/');

  await page.goto('/en/poetry/hopkins/the-windhover/');
  const poemSwitch = page.locator('#language');
  await expect(poemSwitch).toHaveAttribute('href', '/poetry/hopkins/the-windhover/');
  await expect(poemSwitch).toHaveAttribute('hreflang', 'zh-TW');
  await expect(poemSwitch).toHaveAttribute('aria-label', '切換為繁體中文');
  await Promise.all([
    page.waitForURL((url) => url.pathname === '/poetry/hopkins/the-windhover/'),
    clickInPlace(page, '#language'),
  ]);
  await expect(page.locator('html')).toHaveAttribute('lang', 'zh-TW');
  await expect(page.locator('h1')).toHaveText('風中的紅隼');
  await expect(page.locator('.display-mode button[data-mode="both"]')).toHaveText('英中對照');
});

test('browser history walks shelf → poet → poem and back', async ({ page }) => {
  await page.goto('/poetry/');
  await page.locator('.shelf a.volume[href="/poetry/herbert/"]').click();
  await expect(page).toHaveURL(/\/poetry\/herbert\/$/);
  await page.locator('nav.readings a[data-reading="altar"]').first().click();
  await expect(page).toHaveURL(/\/poetry\/herbert\/the-altar\/$/);
  await expect(page.locator('h1')).toHaveText('祭壇');

  await page.goBack();
  await expect(page).toHaveURL(/\/poetry\/herbert\/$/);
  await expect(page.locator('h1')).toContainText('赫伯特');
  await page.goBack();
  await expect(page).toHaveURL(/\/poetry\/$/);
  await expect(page.locator('h1')).toHaveText('選一位詩人');
});
