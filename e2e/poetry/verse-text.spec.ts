import { expect, test, type Page } from '@playwright/test';

test.use({ viewport: { width: 1280, height: 800 }, hasTouch: false, isMobile: false });

async function clickInPlace(page: Page, selector: string) {
  const box = await page.locator(selector).boundingBox();
  if (!box) throw new Error(`No visible box for ${selector}`);
  await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
}

async function waitForFonts(page: Page) {
  await page.evaluate(() => document.fonts.ready.then(() => undefined));
}

async function lineTop(page: Page, id: string) {
  return page.evaluate(
    (elementId) => document.getElementById(elementId)!.getBoundingClientRect().top,
    id,
  );
}

// Scroll so the chosen line sits on the reader's reference band (32% below the header).
async function scrollLineToReference(page: Page, id: string) {
  await page.evaluate((elementId) => {
    const line = document.getElementById(elementId)!;
    const header = document.getElementById('head')!.offsetHeight;
    const reference = header + (window.innerHeight - header) * 0.32;
    window.scrollTo({
      top: window.scrollY + line.getBoundingClientRect().top - reference,
      behavior: 'instant',
    });
  }, id);
}

test('only the chosen edition is rendered, even with an old verse setting', async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem('hopkins.reader.verse', 'both');
  });
  for (const [path, lang, line] of [
    ['/en/poetry/hopkins/the-windhover/', 'en', 'I caught this morning morning’s'],
    ['/poetry/hopkins/the-windhover/', 'zh-TW', '今晨我望見了清晨的寵兒'],
  ] as const) {
    await page.goto(path);
    await expect(page.locator('html')).toHaveAttribute('lang', lang);
    await expect(page.locator('#poem-windhover .vline')).toHaveCount(14);
    await expect(page.locator('.vline .vtext')).toHaveCount(14);
    const first = page.locator('#line-1 .vtext');
    await expect(first).toHaveAttribute('lang', lang);
    await expect(first).toContainText(line);
    await expect(first).toBeVisible();
    await expect(page.locator('.display-mode, .original-title')).toHaveCount(0);
  }
});

test('switching languages keeps the current line in view in both directions', async ({ page }) => {
  await page.goto('/en/poetry/hopkins/the-windhover/');
  await waitForFonts(page);
  await scrollLineToReference(page, 'line-11');
  const topBefore = await lineTop(page, 'line-11');
  expect(topBefore).toBeGreaterThan(250);
  expect(topBefore).toBeLessThan(360);
  await Promise.all([
    page.waitForURL((url) => url.pathname === '/poetry/hopkins/the-windhover/'),
    clickInPlace(page, '#language'),
  ]);
  await expect(page.locator('html')).toHaveAttribute('lang', 'zh-TW');
  await expect
    .poll(async () => Math.abs((await lineTop(page, 'line-11')) - topBefore))
    .toBeLessThanOrEqual(24);

  await Promise.all([
    page.waitForURL((url) => url.pathname === '/en/poetry/hopkins/the-windhover/'),
    clickInPlace(page, '#language'),
  ]);
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');
  await expect
    .poll(async () => Math.abs((await lineTop(page, 'line-11')) - topBefore))
    .toBeLessThanOrEqual(24);
});

test('shaped verse on Easter Wings keeps its shape until toggled', async ({ page }) => {
  await page.goto('/en/poetry/herbert/easter-wings/');
  const poem = page.locator('#poem-wings');
  const toggle = page.locator('.shape-switch');
  await expect(toggle).toHaveCount(1);
  await expect(poem).not.toHaveClass(/plain-verse/);
  await expect(toggle).toHaveAttribute('aria-pressed', 'true');
  await toggle.click();
  await expect(poem).toHaveClass(/plain-verse/);
  await expect(toggle).toHaveAttribute('aria-pressed', 'false');
  await toggle.click();
  await expect(poem).not.toHaveClass(/plain-verse/);
  await expect(toggle).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('#line-1 .vtext[lang="en"]')).toBeVisible();
  await page.locator('#language').click();
  await expect(page.locator('#line-1 .vtext[lang="zh-TW"]')).toBeVisible();
  await expect(poem).not.toHaveClass(/plain-verse/);
  await toggle.click();
  await expect(poem).toHaveClass(/plain-verse/);
});
