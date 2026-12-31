import { expect, test, type Page } from '@playwright/test';

test.use({ viewport: { width: 1280, height: 800 }, hasTouch: false, isMobile: false });

async function seekTo(page: Page, seconds: number) {
  await page.locator('#seekbar').evaluate((element, value) => {
    const input = element as HTMLInputElement;
    input.value = String(value);
    input.dispatchEvent(new Event('input', { bubbles: true }));
    input.dispatchEvent(new Event('change', { bubbles: true }));
  }, seconds);
}

async function waitForPlayerReady(page: Page) {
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

test('tapping a word opens the glossary at that entry with localized labels', async ({ page }) => {
  await page.goto('/en/poetry/hopkins/the-windhover/');
  const word = page.locator('#line-1 .gloss').first();
  await expect(word).toHaveAttribute('aria-label', 'minion, word note');
  await word.click();
  const dialog = page.locator('#glossary');
  await expect(dialog).toBeVisible();
  await expect(page.locator('#gloss-title')).toHaveText('The Windhover');
  await expect(page.locator('#note-browse')).toHaveText('All 16 notes');
  await expect(page.locator('#note-list article')).toHaveCount(16);
  await expect(page.locator('#note-list article.selected')).toHaveCount(1);
  await expect(page.locator('#note-list article.selected .label')).toHaveText('Line 1');
  await expect(page.locator('#note-list article.selected h3')).toHaveText('minion');
  await expect(page.locator('#note-jump option')).toHaveCount(17);
  await expect(page.locator('#note-jump')).toHaveValue('');

  // The jump menu selects another entry and resets itself for the next jump.
  await page.locator('#note-jump').selectOption({ index: 2 });
  await expect(page.locator('#note-list article.selected .label')).toHaveText('Line 2');
  await expect(page.locator('#note-list article.selected h3')).toHaveText('dauphin');
  await expect(page.locator('#note-jump')).toHaveValue('');
  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();

  await page.locator('#language').click();
  const translated = page.locator('#line-1 .gloss');
  await expect(translated).toHaveText('寵兒');
  await expect(translated).toHaveAttribute('aria-label', '寵兒，查看詞註');
  await translated.click();
  await expect(dialog).toBeVisible();
  await expect(page.locator('#gloss-title')).toHaveText('風中的紅隼');
  await expect(page.locator('#note-browse')).toHaveText('全部 16 則');
  await expect(page.locator('#note-list article.selected .label')).toHaveText('第 1 行');
  await expect(page.locator('#note-list article.selected h3')).toContainText('寵兒');
  const selected = page.locator('#note-list article.selected');
  await expect(selected.locator('.lemma')).toHaveText('minion');
  await expect(selected.locator('.lemma')).toHaveAttribute('lang', 'en-GB');
  await expect(selected.locator('.meaning')).toHaveText('深受喜愛的人，尤其指宮廷裡的寵兒。');
  await expect(selected.locator('.in-context')).toContainText('今天英文裡的 minion');
  await selected.locator('.hear-word').click();
  await expect(selected.locator('.line-quote mark')).toHaveText('minion');
  await expect(selected.locator('.line-quote')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();
});

test('prose word notes open from the poet introduction at the linked quote', async ({ page }) => {
  await page.goto('/en/poetry/hopkins/');
  const noteRef = page.locator('.note-ref[data-key="windhover"]');
  await expect(noteRef).toHaveCount(1);
  await noteRef.scrollIntoViewIfNeeded();
  await noteRef.click();
  const dialog = page.locator('#glossary');
  await expect(dialog).toBeVisible();
  await expect(page.locator('#gloss-title')).toHaveText('The Windhover');
  await expect(page.locator('#note-list article.selected .label')).toHaveText('Line 12');
  await expect(page.locator('#note-list article.selected h3')).toHaveText('shéer plód');
  const quote = page.locator('#note-list article.selected .line-quote');
  await expect(quote).toContainText('No wonder of it');
  await expect(quote.locator('mark')).toHaveText('shéer plód');
  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();
});

test('glossary excerpt plays on its own playhead without moving the main recording', async ({
  page,
}) => {
  await page.goto('/en/poetry/hopkins/the-windhover/');
  await page.locator('[data-track="windhover"]').first().click();
  await waitForPlayerReady(page);
  await page.locator('#master').click();
  await expect
    .poll(() =>
      page.evaluate(() => (document.getElementById('audio-windhover') as HTMLAudioElement).paused),
    )
    .toBe(true);
  await seekTo(page, 30);
  await expect
    .poll(() =>
      page.evaluate(() => {
        const audio = document.getElementById('audio-windhover') as HTMLAudioElement;
        return Math.abs(audio.currentTime - 30);
      }),
    )
    .toBeLessThan(0.75);
  await expect(page.locator('.heard')).toHaveId('line-6');

  await page.locator('#line-1 .gloss').first().click();
  await expect(page.locator('#glossary')).toBeVisible();
  const hear = page.locator('#note-list article.selected .hear-word');
  await expect(hear).toHaveAttribute('aria-pressed', 'false');
  const started = Date.now();
  await hear.click();
  await expect(hear).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('#note-list article.selected')).toHaveClass(/sounding/);
  await expect
    .poll(() =>
      page.evaluate(() => (document.getElementById('audio-windhover') as HTMLAudioElement).paused),
    )
    .toBe(true);
  expect(
    await page.evaluate(() =>
      Math.abs((document.getElementById('audio-windhover') as HTMLAudioElement).currentTime - 30),
    ),
  ).toBeLessThan(0.75);

  // The excerpt stops at its own clip end, far short of the 85-second recording.
  await expect(hear).toHaveAttribute('aria-pressed', 'false', { timeout: 9000 });
  const elapsed = Date.now() - started;
  expect(elapsed).toBeGreaterThan(1200);
  expect(elapsed).toBeLessThan(8000);
  expect(await page.evaluate(() => document.getElementById('excerpt-error')!.hidden)).toBe(true);
  expect(
    await page.evaluate(() =>
      Math.abs((document.getElementById('audio-windhover') as HTMLAudioElement).currentTime - 30),
    ),
  ).toBeLessThan(0.75);
  await expect(page.locator('#current')).toHaveText('0:30');

  // The main recording resumes from where it was paused, not from the start.
  await page.locator('#glossary [data-close]').click();
  await expect(page.locator('#glossary')).toBeHidden();
  await page.locator('#master').click();
  await expect
    .poll(() =>
      page.evaluate(
        () => (document.getElementById('audio-windhover') as HTMLAudioElement).currentTime,
      ),
    )
    .toBeGreaterThan(30.05);
  await expect
    .poll(() =>
      page.evaluate(
        () => (document.getElementById('audio-windhover') as HTMLAudioElement).currentTime,
      ),
    )
    .toBeLessThan(45);
  await page.locator('#stop').click();
});

test('starting an excerpt pauses a playing recording and leaves it parked there', async ({
  page,
}) => {
  await page.goto('/en/poetry/hopkins/the-windhover/');
  await page.locator('[data-track="windhover"]').first().click();
  await waitForPlayerReady(page);
  await seekTo(page, 40);
  await expect
    .poll(() =>
      page.evaluate(() => {
        const audio = document.getElementById('audio-windhover') as HTMLAudioElement;
        return !audio.paused && Math.abs(audio.currentTime - 40) < 2;
      }),
    )
    .toBe(true);

  await page.locator('#line-1 .gloss').first().click();
  await expect(page.locator('#glossary')).toBeVisible();
  const hear = page.locator('#note-list article.selected .hear-word');
  await hear.click();
  await expect
    .poll(() =>
      page.evaluate(() => (document.getElementById('audio-windhover') as HTMLAudioElement).paused),
    )
    .toBe(true);
  const parked = await page.evaluate(
    () => (document.getElementById('audio-windhover') as HTMLAudioElement).currentTime,
  );
  expect(parked).toBeGreaterThan(38);
  await expect(hear).toHaveAttribute('aria-pressed', 'false', { timeout: 9000 });
  const after = await page.evaluate(() => {
    const audio = document.getElementById('audio-windhover') as HTMLAudioElement;
    return {
      paused: audio.paused,
      time: audio.currentTime,
      clock: document.getElementById('current')!.textContent,
    };
  });
  expect(after.paused).toBe(true);
  expect(Math.abs(after.time - parked)).toBeLessThan(1.5);
  expect(after.clock).not.toBe('0:00');

  await page.locator('#glossary [data-close]').click();
  await page.locator('#master').click();
  await expect
    .poll(() =>
      page.evaluate((mark) => {
        const audio = document.getElementById('audio-windhover') as HTMLAudioElement;
        return !audio.paused && audio.currentTime >= mark;
      }, parked),
    )
    .toBe(true);
  await page.locator('#stop').click();
});

test('closing the glossary stops its excerpt and restores focus to the word', async ({ page }) => {
  await page.goto('/en/poetry/hopkins/the-windhover/');
  const word = page.locator('#line-1 .gloss').first();
  await word.click();
  await expect(page.locator('#glossary')).toBeVisible();
  const hear = page.locator('#note-list article.selected .hear-word');
  await hear.click();
  await expect(hear).toHaveAttribute('aria-pressed', 'true');
  await page.locator('#glossary [data-close]').click();
  await expect(page.locator('#glossary')).toBeHidden();
  await expect(page.locator('#note-list .hear-word.playing')).toHaveCount(0);
  await expect(page.locator('#note-list article.sounding')).toHaveCount(0);
  await expect(word).toBeFocused();
});
