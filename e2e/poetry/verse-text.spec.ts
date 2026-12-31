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

test('poem renders the English original beside its Chinese translation in both locales', async ({
  page,
}) => {
  for (const [path, lang, originalLang] of [
    ['/en/poetry/hopkins/the-windhover/', 'en', 'zh-TW'],
    ['/poetry/hopkins/the-windhover/', 'zh-TW', 'en'],
  ] as const) {
    await page.goto(path);
    await expect(page.locator('html')).toHaveAttribute('lang', lang);
    await expect(page.locator('#poem-windhover .vline')).toHaveCount(14);
    const first = page.locator('#line-1 .vtext');
    await expect(first).toHaveCount(2);
    await expect(first.nth(0)).toHaveAttribute('lang', 'en');
    await expect(first.nth(0)).toContainText('I caught this morning morning’s');
    await expect(first.nth(1)).toHaveAttribute('lang', 'zh-TW');
    await expect(first.nth(1)).toContainText('今晨我望見了清晨的寵兒');
    await expect(first.nth(0)).toBeVisible();
    await expect(first.nth(1)).toBeVisible();
    expect(
      await page
        .locator('#poem-windhover .vline')
        .evaluateAll((lines) =>
          lines.every((line) => line.querySelectorAll('.vtext').length === 2),
        ),
    ).toBe(true);
    const originalTitle = page.locator('.original-title');
    await expect(originalTitle).toHaveAttribute('lang', originalLang);
  }
});

test('display mode switches verse language in place and persists the choice', async ({ page }) => {
  await page.goto('/en/poetry/hopkins/the-windhover/');
  const reader = page.locator('#top');
  const enLine = page.locator('#line-1 .vtext[lang="en"]');
  const zhLine = page.locator('#line-1 .vtext[lang="zh-TW"]');
  await expect(reader).toHaveAttribute('data-mode', 'both');
  await expect(enLine).toBeVisible();
  await expect(zhLine).toBeVisible();

  const zhButton = page.locator('.display-mode button[data-mode="zh"]');
  const enButton = page.locator('.display-mode button[data-mode="en"]');
  const bothButton = page.locator('.display-mode button[data-mode="both"]');

  await zhButton.click();
  await expect(reader).toHaveAttribute('data-mode', 'zh');
  await expect(zhButton).toHaveAttribute('aria-pressed', 'true');
  await expect(bothButton).toHaveAttribute('aria-pressed', 'false');
  await expect(enLine).toBeHidden();
  await expect(zhLine).toBeVisible();
  expect(await page.evaluate(() => localStorage.getItem('hopkins.reader.verse'))).toBe('zh');

  await enButton.click();
  await expect(reader).toHaveAttribute('data-mode', 'en');
  await expect(enLine).toBeVisible();
  await expect(zhLine).toBeHidden();
  expect(await page.evaluate(() => localStorage.getItem('hopkins.reader.verse'))).toBe('en');

  await bothButton.click();
  await expect(reader).toHaveAttribute('data-mode', 'both');
  await expect(enLine).toBeVisible();
  await expect(zhLine).toBeVisible();

  // A saved single-language mode is restored on reload.
  await zhButton.click();
  await page.reload();
  await expect(reader).toHaveAttribute('data-mode', 'zh');
  await expect(zhButton).toHaveAttribute('aria-pressed', 'true');
  await expect(enLine).toBeHidden();
  await expect(zhLine).toBeVisible();
});

test('switching display mode mid-poem through Reset keeps the reading position', async ({
  page,
}) => {
  for (const mode of ['zh', 'en'] as const) {
    await page.goto('/en/poetry/hopkins/the-windhover/');
    await page.evaluate((value) => localStorage.setItem('hopkins.reader.verse', value), mode);
    await page.reload();
    await waitForFonts(page);
    await expect(page.locator('#top')).toHaveAttribute('data-mode', mode);
    await scrollLineToReference(page, 'line-11');
    const before = {
      top: await lineTop(page, 'line-11'),
      scrollY: await page.evaluate(() => window.scrollY),
      docHeight: await page.evaluate(() => document.documentElement.scrollHeight),
    };
    expect(before.top).toBeGreaterThan(250);
    expect(before.top).toBeLessThan(360);

    await clickInPlace(page, '#text-btn');
    await expect(page.locator('#preferences')).toBeVisible();
    await clickInPlace(page, '#reset');
    await expect(page.locator('#top')).toHaveAttribute('data-mode', 'both');

    // The verse grows substantially, yet the line being read stays in place.
    await expect
      .poll(async () => Math.abs((await lineTop(page, 'line-11')) - before.top))
      .toBeLessThanOrEqual(48);
    const after = await page.evaluate(() => ({
      scrollY: window.scrollY,
      docHeight: document.documentElement.scrollHeight,
    }));
    expect(after.docHeight - before.docHeight).toBeGreaterThan(400);
    expect(after.scrollY).toBeGreaterThan(before.scrollY + 200);
    await expect(page.locator('#line-11 .vtext[lang="en"]')).toBeVisible();
    await expect(page.locator('#line-11 .vtext[lang="zh-TW"]')).toBeVisible();
  }
});

test('language switch keeps the reading position in parallel and single-language modes', async ({
  page,
}) => {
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

  // Same retention when the reader is in Chinese-only mode.
  await page.evaluate(() => localStorage.setItem('hopkins.reader.verse', 'zh'));
  await page.goto('/en/poetry/hopkins/the-windhover/');
  await waitForFonts(page);
  await expect(page.locator('#top')).toHaveAttribute('data-mode', 'zh');
  await scrollLineToReference(page, 'line-11');
  const zhTopBefore = await lineTop(page, 'line-11');
  await Promise.all([
    page.waitForURL((url) => url.pathname === '/poetry/hopkins/the-windhover/'),
    clickInPlace(page, '#language'),
  ]);
  await expect(page.locator('html')).toHaveAttribute('lang', 'zh-TW');
  await expect(page.locator('#top')).toHaveAttribute('data-mode', 'zh');
  await expect
    .poll(async () => Math.abs((await lineTop(page, 'line-11')) - zhTopBefore))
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
  await expect(page.locator('#line-1 .vtext[lang="zh-TW"]')).toBeVisible();
});
