import { expect, test, type Page } from '@playwright/test';

test.use({ viewport: { width: 1280, height: 800 }, hasTouch: false, isMobile: false });

async function openWindhoverGallery(page: Page) {
  await page.locator('.tools .aux [data-scan="windhover"]').click();
  await expect(page.locator('#plate')).toBeVisible();
  await expect
    .poll(() =>
      page.evaluate(() => {
        const sheet = document.getElementById('sheet') as HTMLImageElement;
        return sheet.complete && sheet.naturalWidth > 0;
      }),
    )
    .toBe(true);
}

test('archive scan opens lazily with page controls and an external source link', async ({
  page,
}) => {
  const requested: string[] = [];
  page.on('request', (request) => requested.push(new URL(request.url()).pathname));

  await page.goto('/en/poetry/hopkins/the-windhover/');
  await page.evaluate(() => document.fonts.ready.then(() => undefined));
  expect(requested.some((path) => path.endsWith('/pg29.webp'))).toBe(false);
  await expect(page.locator('#plate')).toBeHidden();

  await openWindhoverGallery(page);
  expect(requested.some((path) => path.endsWith('/pg29.webp'))).toBe(true);
  await expect(page.locator('#plate-title')).toHaveText('The Windhover · 1918');
  await expect(page.locator('#count')).toHaveText('1 / 2');
  await expect(page.locator('#plate-prev')).toBeDisabled();
  await expect(page.locator('#plate-next')).toBeEnabled();
  await expect(page.locator('#sheet')).toHaveAttribute('src', '/assets/poetry/pg29.webp');
  const alt = await page.locator('#sheet').getAttribute('alt');
  expect(alt).toContain('The Windhover · 1918');
  expect(alt).toContain('p. 29');
  await expect(page.locator('#original-link')).toHaveAttribute(
    'href',
    /^https:\/\/archive\.org\/details\/.+\/page\/29\//,
  );
  await expect(page.locator('#original-link')).toHaveAttribute('target', '_blank');
  await expect(page.locator('#original-link')).toHaveAttribute('rel', /noopener/);
  await expect(page.locator('[data-zoom="out"]')).toBeDisabled();
  await expect(page.locator('[data-zoom="in"]')).toBeEnabled();

  await page.locator('#plate-next').click();
  await expect(page.locator('#count')).toHaveText('2 / 2');
  await expect(page.locator('#plate-next')).toBeDisabled();
  await expect(page.locator('#plate-prev')).toBeEnabled();
  await expect
    .poll(() => page.locator('#sheet').getAttribute('src'))
    .toBe('/assets/poetry/pg109.webp');
  await expect(page.locator('#original-link')).toHaveAttribute('href', /\/page\/109\//);
  await expect
    .poll(() =>
      page.evaluate(() => (document.getElementById('sheet') as HTMLImageElement).naturalWidth),
    )
    .toBeGreaterThan(0);

  await page.locator('#plate-prev').click();
  await expect(page.locator('#count')).toHaveText('1 / 2');
  await expect(page.locator('#plate-prev')).toBeDisabled();
  await expect(page.locator('#sheet')).toHaveAttribute('src', '/assets/poetry/pg29.webp');
});

test('zooming a scan changes fit, click-to-zoom and keyboard controls', async ({ page }) => {
  await page.goto('/en/poetry/hopkins/the-windhover/');
  const opener = page.locator('.tools .aux [data-scan="windhover"]');
  await opener.click();
  await expect(page.locator('#plate')).toBeVisible();
  await expect
    .poll(() =>
      page.evaluate(() => {
        const sheet = document.getElementById('sheet') as HTMLImageElement;
        return sheet.complete && sheet.naturalWidth > 0;
      }),
    )
    .toBe(true);
  const sheet = page.locator('#sheet');
  const sheetWidth = () => sheet.evaluate((img) => parseFloat((img as HTMLElement).style.width));
  const fitWidth = await sheetWidth();
  expect(fitWidth).toBeGreaterThan(50);

  await page.locator('[data-zoom="in"]').click();
  await expect.poll(sheetWidth).toBeGreaterThan(fitWidth + 1);
  await expect(sheet).toHaveClass(/large/);
  await expect(page.locator('[data-zoom="out"]')).toBeEnabled();
  await expect(page.locator('[data-zoom="in"]')).toBeEnabled();

  await page.locator('[data-zoom="fit"]').click();
  await expect.poll(sheetWidth).toBeLessThan(fitWidth + 1);
  await expect(sheet).not.toHaveClass(/large/);
  await expect(page.locator('[data-zoom="out"]')).toBeDisabled();

  await sheet.click();
  await expect(sheet).toHaveClass(/large/);
  await expect.poll(sheetWidth).toBeGreaterThan(fitWidth * 2);
  await sheet.click();
  await expect(sheet).not.toHaveClass(/large/);
  await expect(page.locator('[data-zoom="out"]')).toBeDisabled();

  await page.locator('#frame').focus();
  await page.keyboard.press('ArrowRight');
  await expect(page.locator('#count')).toHaveText('2 / 2');
  // The zoom controls ignore keys until the new page image has decoded.
  await expect
    .poll(() =>
      page.evaluate(() => {
        const sheet = document.getElementById('sheet') as HTMLImageElement;
        return sheet.complete && sheet.naturalWidth > 0 && sheet.style.visibility === 'visible';
      }),
    )
    .toBe(true);
  await page.keyboard.press('+');
  await expect(sheet).toHaveClass(/large/);
  await page.keyboard.press('-');
  await expect(sheet).not.toHaveClass(/large/);
  await page.keyboard.press('ArrowLeft');
  await expect(page.locator('#count')).toHaveText('1 / 2');
  await expect(page.locator('#plate-prev')).toBeDisabled();

  await page.keyboard.press('Escape');
  await expect(page.locator('#plate')).toBeHidden();
  await expect(opener).toBeFocused();
});

test('citation link inside a source note opens the gallery at the cited page', async ({ page }) => {
  await page.goto('/en/poetry/hopkins/');
  const details = page.locator('#ref-windhover');
  expect(await details.evaluate((d) => (d as HTMLDetailsElement).open)).toBe(false);
  await details.locator('summary').click();
  await expect.poll(() => details.evaluate((d) => (d as HTMLDetailsElement).open)).toBe(true);
  const citation = details.locator('.linkbtn[data-scan="windhover"]').first();
  await expect(citation).toHaveAttribute('data-start', '1');
  await citation.click();
  await expect(page.locator('#plate')).toBeVisible();
  await expect(page.locator('#plate-title')).toHaveText('The Windhover · 1918');
  await expect(page.locator('#count')).toHaveText('2 / 2');
  await expect
    .poll(() => page.locator('#sheet').getAttribute('src'))
    .toBe('/assets/poetry/pg109.webp');
  await expect(page.locator('#plate-next')).toBeDisabled();
  await expect(page.locator('#plate-prev')).toBeEnabled();
  await page.keyboard.press('Escape');
  await expect(page.locator('#plate')).toBeHidden();
});
