import { expect, test, type Page } from '@playwright/test';

test.use({ viewport: { width: 1280, height: 800 }, hasTouch: false, isMobile: false });

async function waitForWindhoverAudio(page: Page) {
  await expect
    .poll(() =>
      page.evaluate(() => {
        const audio = document.getElementById('audio-windhover') as HTMLAudioElement;
        return Number.isFinite(audio.duration) && audio.duration > 60;
      }),
    )
    .toBe(true);
  await expect
    .poll(() =>
      page.evaluate(() => Number(document.getElementById('seekbar')!.getAttribute('max'))),
    )
    .toBeGreaterThan(60);
}

test('skip link on shelves and poet pages moves focus to the main reading region', async ({
  page,
}) => {
  await page.goto('/en/poetry/');
  await page.keyboard.press('Tab');
  const skip = page.locator('.skip');
  await expect(skip).toBeFocused();
  await expect(skip).toBeVisible();
  const outline = await skip.evaluate((element) => {
    const style = getComputedStyle(element);
    return { style: style.outlineStyle, width: parseFloat(style.outlineWidth) };
  });
  expect(outline.style).not.toBe('none');
  expect(outline.width).toBeGreaterThan(0);
  const box = await skip.boundingBox();
  expect(box).not.toBeNull();
  expect(box!.y).toBeGreaterThanOrEqual(0);
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/\/en\/poetry\/#poets$/);
  await expect(page.locator('main#poets')).toBeFocused();
  await expect(page.locator('h1')).toContainText('Choose a');

  await page.goto('/poetry/hopkins/');
  await page.keyboard.press('Tab');
  await expect(page.locator('.skip')).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/\/poetry\/hopkins\/#hopkins$/);
  await expect(page.locator('main#hopkins')).toBeFocused();
  await expect(page.locator('h1')).toContainText('霍普金斯');
});

test('skip link and Back to top on poem pages keep the reader on the poem', async ({ page }) => {
  await page.goto('/en/poetry/hopkins/the-windhover/');
  await page.keyboard.press('Tab');
  await expect(page.locator('.skip')).toBeFocused();
  await page.keyboard.press('Enter');
  const skipLeftPoem = await page
    .waitForURL((url) => url.pathname !== '/en/poetry/hopkins/the-windhover/', { timeout: 1500 })
    .then(
      () => true,
      () => false,
    );
  expect.soft(skipLeftPoem, 'skip link must not navigate away from the poem').toBe(false);
  if (!skipLeftPoem) {
    await expect(page.locator('main#hopkins')).toBeFocused();
    await expect(page.locator('h1')).toHaveText('The Windhover');
  }

  await page.goto('/en/poetry/herbert/the-altar/');
  const backToTop = page.locator('footer a[href^="#"]', { hasText: 'Back to top' }).first();
  await backToTop.click();
  const topLeftPoem = await page
    .waitForURL((url) => url.pathname !== '/en/poetry/herbert/the-altar/', { timeout: 1500 })
    .then(
      () => true,
      () => false,
    );
  expect.soft(topLeftPoem, 'Back to top must not navigate away from the poem').toBe(false);
  if (!topLeftPoem) {
    await expect(page.locator('h1')).toHaveText('The Altar');
    await expect.poll(() => page.evaluate(() => window.scrollY)).toBeLessThan(100);
  }
});

test('reading settings menu opens from the keyboard and Escape returns focus', async ({ page }) => {
  await page.goto('/en/poetry/hopkins/the-windhover/');
  const trigger = page.locator('#text-btn');
  await trigger.focus();
  await page.keyboard.press('Enter');
  await expect(page.locator('#preferences')).toBeVisible();
  await expect(trigger).toHaveAttribute('aria-expanded', 'true');
  await page.keyboard.press('Escape');
  await expect(page.locator('#preferences')).toBeHidden();
  await expect(trigger).toHaveAttribute('aria-expanded', 'false');
  await expect(trigger).toBeFocused();
});

test('Escape closes word-note and archive dialogs and restores focus to the opener', async ({
  page,
}) => {
  await page.goto('/en/poetry/hopkins/the-windhover/');
  const word = page.locator('#line-1 .gloss').first();
  await word.focus();
  await page.keyboard.press('Enter');
  await expect(page.locator('#glossary')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.locator('#glossary')).toBeHidden();
  await expect(word).toBeFocused();

  const scan = page.locator('.tools .aux [data-scan="windhover"]');
  await scan.focus();
  await page.keyboard.press('Enter');
  await expect(page.locator('#plate')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.locator('#plate')).toBeHidden();
  await expect(scan).toBeFocused();
});

test('choice widget switches panels with arrow keys', async ({ page }) => {
  await page.goto('/en/poetry/hopkins/the-windhover/');
  const choice = page.locator('[data-choice]').first();
  await choice.scrollIntoViewIfNeeded();
  const options = choice.locator('[data-option]');
  await expect(options).toHaveCount(3);
  const panels = choice.locator('[data-panel]');
  await expect(panels).toHaveCount(3);
  const pressed = () =>
    options.evaluateAll((buttons) =>
      buttons
        .filter((button) => button.getAttribute('aria-pressed') === 'true')
        .map((button) => (button as HTMLElement).dataset.option),
    );
  expect(await pressed()).toEqual(['clasp']);
  await expect(choice.locator('[data-panel="clasp"]')).toBeVisible();
  await expect(choice.locator('[data-panel="bend"]')).toBeHidden();

  await options.nth(0).focus();
  await page.keyboard.press('ArrowRight');
  await expect(options.nth(1)).toBeFocused();
  expect(await pressed()).toEqual(['bend']);
  await expect(choice.locator('[data-panel="clasp"]')).toBeHidden();
  await expect(choice.locator('[data-panel="bend"]')).toBeVisible();

  await page.keyboard.press('ArrowRight');
  await expect(options.nth(2)).toBeFocused();
  expect(await pressed()).toEqual(['arm']);
  await expect(choice.locator('[data-panel="arm"]')).toBeVisible();

  await page.keyboard.press('ArrowRight');
  await expect(options.nth(0)).toBeFocused();
  expect(await pressed()).toEqual(['clasp']);
  await page.keyboard.press('ArrowLeft');
  await expect(options.nth(2)).toBeFocused();
  expect(await pressed()).toEqual(['arm']);
});

test('audio player controls operate from the keyboard', async ({ page }) => {
  await page.goto('/en/poetry/hopkins/the-windhover/');
  const listen = page.locator('[data-track="windhover"]').first();
  await listen.focus();
  await page.keyboard.press('Enter');
  await expect(page.locator('#player')).toBeVisible();
  await waitForWindhoverAudio(page);
  await expect
    .poll(() =>
      page.evaluate(() => (document.getElementById('audio-windhover') as HTMLAudioElement).paused),
    )
    .toBe(false);

  const master = page.locator('#master');
  await master.focus();
  await page.keyboard.press('Space');
  await expect
    .poll(() =>
      page.evaluate(() => (document.getElementById('audio-windhover') as HTMLAudioElement).paused),
    )
    .toBe(true);
  await expect(master).toHaveAttribute('aria-label', 'Play');
  await page.keyboard.press('Enter');
  await expect
    .poll(() =>
      page.evaluate(() => (document.getElementById('audio-windhover') as HTMLAudioElement).paused),
    )
    .toBe(false);
  await expect(master).toHaveAttribute('aria-label', 'Pause');
  await page.keyboard.press('Space');
  await expect
    .poll(() =>
      page.evaluate(() => (document.getElementById('audio-windhover') as HTMLAudioElement).paused),
    )
    .toBe(true);

  await page.locator('#seekbar').evaluate((element) => {
    const input = element as HTMLInputElement;
    input.value = '40';
    input.dispatchEvent(new Event('input', { bubbles: true }));
    input.dispatchEvent(new Event('change', { bubbles: true }));
  });
  await expect
    .poll(() =>
      page.evaluate(() => {
        const audio = document.getElementById('audio-windhover') as HTMLAudioElement;
        return Math.abs(audio.currentTime - 40);
      }),
    )
    .toBeLessThan(0.75);
  await page.locator('#seekbar').focus();
  await page.keyboard.press('ArrowRight');
  await expect
    .poll(() =>
      page.evaluate(
        () => (document.getElementById('audio-windhover') as HTMLAudioElement).currentTime,
      ),
    )
    .toBeGreaterThan(40.02);
  await expect
    .poll(() =>
      page.evaluate(
        () => (document.getElementById('audio-windhover') as HTMLAudioElement).currentTime,
      ),
    )
    .toBeLessThan(40.5);

  const stop = page.locator('#stop');
  await stop.focus();
  await page.keyboard.press('Enter');
  await expect(page.locator('#player')).toBeHidden();
  await expect(listen).toBeFocused();
});
