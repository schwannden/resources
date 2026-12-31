import { expect, test, type Page } from '@playwright/test';

test.use({ viewport: { width: 1280, height: 800 }, hasTouch: false, isMobile: false });

async function offsetBelowHeader(page: Page, id: string) {
  return page.evaluate((elementId) => {
    const element = document.getElementById(elementId);
    if (!element) return Number.NaN;
    const header = document.getElementById('head')?.offsetHeight ?? 0;
    return element.getBoundingClientRect().top - header;
  }, id);
}

// A real pointer click reports the scroll position the reader is actually looking at.
async function clickInPlace(page: Page, selector: string) {
  const box = await page.locator(selector).boundingBox();
  if (!box) throw new Error(`No visible box for ${selector}`);
  await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
}

test.describe('fragment entry points with JavaScript', () => {
  test('legacy #windhover redirects to the localized poem and lands on its section', async ({
    page,
  }) => {
    for (const [from, pathname, lang, h1] of [
      ['/poetry/#windhover', '/poetry/hopkins/the-windhover/', 'zh-TW', '風中的紅隼'],
      ['/en/poetry/#windhover', '/en/poetry/hopkins/the-windhover/', 'en', 'The Windhover'],
    ] as const) {
      await page.goto(from);
      await page.waitForURL((url) => url.pathname === pathname && url.hash === '#windhover');
      await expect(page.locator('html')).toHaveAttribute('lang', lang);
      await expect(page.locator('h1')).toHaveText(h1);
      await expect
        .poll(async () => {
          const offset = await offsetBelowHeader(page, 'windhover');
          return offset >= 0 && offset <= 40;
        })
        .toBe(true);
    }
  });

  test('legacy fragments map original poem ids to their new pages and anchors', async ({
    page,
  }) => {
    await page.goto('/en/poetry/#sheer-plod');
    await page.waitForURL(
      (url) => url.pathname === '/en/poetry/hopkins/the-windhover/' && url.hash === '#sheer-plod',
    );
    await expect(page.locator('#sheer-plod .vtext[lang="en"]')).toContainText('No wonder of it');
    await expect
      .poll(async () => {
        const offset = await offsetBelowHeader(page, 'sheer-plod');
        return offset >= 0 && offset <= 40;
      })
      .toBe(true);

    await page.goto('/poetry/#ed-hope');
    await page.waitForURL(
      (url) =>
        url.pathname === '/poetry/dickinson/hope-is-the-thing-with-feathers/' &&
        url.hash === '#ed-hope',
    );
    await expect(page.locator('h1')).toContainText('希望');
    await expect(page.locator('#ed-hope')).toBeVisible();

    await page.goto('/poetry/hopkins/#windhover');
    await page.waitForURL(
      (url) => url.pathname === '/poetry/hopkins/the-windhover/' && url.hash === '#windhover',
    );
    await expect(page.locator('h1')).toHaveText('風中的紅隼');
  });

  test('deep links scroll a poem line below the sticky header', async ({ page }) => {
    await page.goto('/en/poetry/hopkins/the-windhover/#line-10');
    await expect(page.locator('h1')).toHaveText('The Windhover');
    expect(new URL(page.url()).hash).toBe('#line-10');
    await expect(page.locator('.heard')).toHaveCount(0);
    await expect
      .poll(async () => {
        const offset = await offsetBelowHeader(page, 'line-10');
        return Math.abs(offset - 16) <= 24;
      })
      .toBe(true);
    await expect(page.locator('#line-10')).toBeVisible();
  });

  test('switching language keeps a deep-linked line fragment and reading position', async ({
    page,
  }) => {
    await page.goto('/en/poetry/hopkins/the-windhover/#line-10');
    await expect(page.locator('h1')).toHaveText('The Windhover');
    await expect
      .poll(async () => {
        const offset = await offsetBelowHeader(page, 'line-10');
        return Math.abs(offset - 16) <= 24;
      })
      .toBe(true);

    await clickInPlace(page, '#language');
    await page.waitForURL(
      (url) => url.pathname === '/poetry/hopkins/the-windhover/' && url.hash === '#line-10',
    );
    await expect(page.locator('html')).toHaveAttribute('lang', 'zh-TW');
    await expect(page.locator('h1')).toHaveText('風中的紅隼');
    await expect
      .poll(async () => {
        const offset = await offsetBelowHeader(page, 'line-10');
        return offset >= 0 && offset <= 48;
      })
      .toBe(true);
  });

  test('deep link into a closed source note opens the details', async ({ page }) => {
    await page.goto('/poetry/hopkins/#ref-windhover');
    const details = page.locator('#ref-windhover');
    await expect.poll(() => details.evaluate((d) => (d as HTMLDetailsElement).open)).toBe(true);
    await expect
      .poll(async () => {
        const offset = await offsetBelowHeader(page, 'ref-windhover');
        return offset >= 0 && offset <= 40;
      })
      .toBe(true);
  });
});

test.describe('without JavaScript', () => {
  test.use({ javaScriptEnabled: false });

  test('static HTML carries the selected poem, navigation and audio fallback', async ({ page }) => {
    await page.goto('/poetry/hopkins/the-windhover/');
    await expect(page.locator('html')).toHaveAttribute('lang', 'zh-TW');
    await expect(page.locator('h1')).toHaveText('風中的紅隼');
    const lines = page.locator('#poem-windhover .vline');
    await expect(lines).toHaveCount(14);
    const firstLine = page.locator('#line-1');
    await expect(firstLine.locator('.vtext')).toHaveCount(1);
    await expect(firstLine.locator('.vtext[lang="en"]')).toHaveCount(0);
    await expect(firstLine.locator('.vtext[lang="zh-TW"]')).toBeVisible();
    await expect(firstLine.locator('.vtext[lang="zh-TW"]')).toContainText('今晨我望見了');
    expect(
      await page
        .locator('.vline')
        .evaluateAll((nodes) =>
          nodes.every((node) => node.querySelectorAll('.vtext').length === 1),
        ),
    ).toBe(true);

    await expect(page.locator('.byline')).toBeVisible();
    await expect(page.locator('.byline')).toHaveAttribute('href', '/poetry/hopkins/');
    await expect(page.locator('#language')).toBeVisible();
    await expect(page.locator('#language')).toHaveAttribute(
      'href',
      '/en/poetry/hopkins/the-windhover/',
    );
    await expect(page.locator('nav.adjacent a')).toHaveCount(2);

    // Interactive enhancements are hidden; the direct MP3 fallback is visible and served.
    await expect(page.locator('#poem-windhover .listen')).toBeHidden();
    await expect(page.locator('.display-mode')).toBeHidden();
    const fallback = page.locator('noscript a[href$="/assets/poetry/windhover.mp3"]');
    await expect(fallback).toBeVisible();
    await expect(fallback).toContainText('聆聽英語朗讀');
    const response = await page.request.get('/assets/poetry/windhover.mp3');
    expect(response.status()).toBe(200);
    expect(response.headers()['content-type']).toBe('audio/mpeg');
    expect((await response.body()).byteLength).toBeGreaterThan(100_000);
  });

  test('fragment deep links scroll to the requested line, section and source list', async ({
    page,
  }) => {
    await page.goto('/poetry/hopkins/the-windhover/#line-10');
    await expect(page.locator('h1')).toHaveText('風中的紅隼');
    await expect
      .poll(async () => {
        const offset = await offsetBelowHeader(page, 'line-10');
        return offset >= 0 && offset <= 40;
      })
      .toBe(true);
    await expect(page.locator('#line-10 .vtext[lang="zh-TW"]')).toBeVisible();

    await page.goto('/en/poetry/dickinson/#ed-sources');
    await expect(page.locator('#ed-sources h2')).toHaveText('Behind the pages');
    await expect
      .poll(async () => {
        const offset = await offsetBelowHeader(page, 'ed-sources');
        return offset >= 0 && offset <= 40;
      })
      .toBe(true);
    // Details still open natively without scripts.
    const details = page.locator('#ed-sources details').first();
    await details.locator('summary').click();
    expect(await details.evaluate((d) => (d as HTMLDetailsElement).open)).toBe(true);
    await expect(details.locator('a[href*="gutenberg.org"]').first()).toBeVisible();
  });

  test('#windhover without scripts reveals the poem link on the shelf and the section on the poem', async ({
    page,
  }) => {
    await page.goto('/poetry/#windhover');
    const poemLink = page.locator('details.contents-index a#windhover');
    await expect(poemLink).toHaveAttribute('href', '/poetry/hopkins/the-windhover/');
    await expect
      .poll(async () => {
        const details = page.locator('details.contents-index');
        if (!(await details.evaluate((d) => (d as HTMLDetailsElement).open))) return false;
        const box = await poemLink.boundingBox();
        return Boolean(box && box.y >= 0 && box.y < 800 && box.height > 0);
      })
      .toBe(true);
    await poemLink.click();
    await expect(page).toHaveURL(/\/poetry\/hopkins\/the-windhover\/$/);
    await expect(page.locator('h1')).toHaveText('風中的紅隼');
    await expect(page.locator('#windhover')).toBeVisible();

    await page.goto('/poetry/hopkins/the-windhover/#windhover');
    await expect(page.locator('h1')).toHaveText('風中的紅隼');
    await expect
      .poll(async () => {
        const offset = await offsetBelowHeader(page, 'windhover');
        return offset >= 0 && offset <= 40;
      })
      .toBe(true);
  });

  test('plain links navigate shelf → poet → poem and switch language', async ({ page }) => {
    await page.goto('/poetry/');
    const index = page.locator('details.contents-index');
    expect(await index.evaluate((d) => (d as HTMLDetailsElement).open)).toBe(false);
    await index.locator('summary').click();
    expect(await index.evaluate((d) => (d as HTMLDetailsElement).open)).toBe(true);
    await expect(index.locator('a[href^="/poetry/"]')).toHaveCount(27);

    await page.locator('.shelf a.volume[href="/poetry/hopkins/"]').click();
    await expect(page).toHaveURL(/\/poetry\/hopkins\/$/);
    await expect(page.locator('h1')).toContainText('霍普金斯');
    await page.locator('nav.readings a[data-reading="windhover"]').first().click();
    await expect(page).toHaveURL(/\/poetry\/hopkins\/the-windhover\/$/);
    await expect(page.locator('h1')).toHaveText('風中的紅隼');

    await page.locator('#language').click();
    await expect(page).toHaveURL(/\/en\/poetry\/hopkins\/the-windhover\/$/);
    await expect(page.locator('html')).toHaveAttribute('lang', 'en');
    await expect(page.locator('h1')).toHaveText('The Windhover');
    await expect(page.locator('#line-1 .vtext')).toContainText('I caught this morning');
    await expect(page.locator('.vtext[lang="zh-TW"]')).toHaveCount(0);
  });
});
