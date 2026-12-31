import { expect, test, type Page } from '@playwright/test';

test.use({ viewport: { width: 1280, height: 800 }, hasTouch: false, isMobile: false });

const AUDIO = '#audio-windhover';

async function seekTo(page: Page, seconds: number) {
  await page.locator('#seekbar').evaluate((element, value) => {
    const input = element as HTMLInputElement;
    input.value = String(value);
    input.dispatchEvent(new Event('input', { bubbles: true }));
    input.dispatchEvent(new Event('change', { bubbles: true }));
  }, seconds);
}

async function audioTime(page: Page) {
  return page.evaluate(
    (selector) => (document.querySelector(selector) as HTMLAudioElement).currentTime,
    AUDIO,
  );
}

async function audioPaused(page: Page) {
  return page.evaluate(
    (selector) => (document.querySelector(selector) as HTMLAudioElement).paused,
    AUDIO,
  );
}

// A line can enter the reading band before smooth scrolling or a wheel gesture ends.
async function settledScrollY(page: Page) {
  return page.evaluate(async () => {
    let y = window.scrollY;
    let stillFrames = 0;
    while (stillFrames < 4) {
      await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));
      stillFrames = y === window.scrollY ? stillFrames + 1 : 0;
      y = window.scrollY;
    }
    return y;
  });
}

async function duration(page: Page) {
  return page.evaluate((selector) => {
    const audio = document.querySelector(selector) as HTMLAudioElement;
    return Number.isFinite(audio.duration) ? audio.duration : 0;
  }, AUDIO);
}

async function waitForAudioReady(page: Page) {
  await expect.poll(() => duration(page), { timeout: 10_000 }).toBeGreaterThan(60);
  await expect
    .poll(() =>
      page.evaluate(() => Number(document.getElementById('seekbar')!.getAttribute('max'))),
    )
    .toBeGreaterThan(60);
}

async function playWindhover(page: Page) {
  await page.locator('[data-track="windhover"]').first().click();
  await waitForAudioReady(page);
}

// The heard line should stay above the fixed player and below the sticky header.
async function heardInReadingBand(page: Page) {
  return page.evaluate(() => {
    const line = document.querySelector('.heard');
    if (!line) return false;
    const rect = line.getBoundingClientRect();
    const header = document.getElementById('head')!.offsetHeight;
    const playerTop = document.getElementById('player')!.getBoundingClientRect().top;
    return rect.top >= header && rect.bottom <= playerTop - 8;
  });
}

test('a poem requests no recording until Listen is pressed', async ({ page }) => {
  const mp3Requests: string[] = [];
  const mp3Statuses: number[] = [];
  page.on('request', (request) => {
    if (new URL(request.url()).pathname.endsWith('.mp3')) {
      mp3Requests.push(new URL(request.url()).pathname);
    }
  });
  page.on('response', (response) => {
    if (new URL(response.url()).pathname.endsWith('.mp3')) mp3Statuses.push(response.status());
  });

  await page.goto('/en/poetry/hopkins/the-windhover/');
  await page.evaluate(() => document.fonts.ready.then(() => undefined));
  await expect(page.locator('#player')).toBeHidden();
  await expect(page.locator('.heard')).toHaveCount(0);
  expect(mp3Requests).toEqual([]);
  const attributes = await page.locator(AUDIO).evaluate((audio) => ({
    preload: audio.getAttribute('preload'),
    autoplay: audio.hasAttribute('autoplay'),
    ended: (audio as HTMLAudioElement).readyState,
  }));
  expect(attributes).toEqual({ preload: 'none', autoplay: false, ended: 0 });

  const requestPromise = page.waitForRequest((request) =>
    new URL(request.url()).pathname.endsWith('.mp3'),
  );
  await page.locator('[data-track="windhover"]').first().click();
  const request = await requestPromise;
  expect(new URL(request.url()).pathname).toBe('/assets/poetry/windhover.mp3');

  await expect(page.locator('#player')).toBeVisible();
  await waitForAudioReady(page);
  await expect.poll(() => audioPaused(page)).toBe(false);
  await expect.poll(() => audioTime(page)).toBeGreaterThan(0.1);
  expect(mp3Requests).toEqual(['/assets/poetry/windhover.mp3']);
  expect(mp3Statuses.length).toBeGreaterThan(0);
  expect(mp3Statuses.every((status) => status < 400)).toBe(true);

  await expect(page.locator('#to-poem')).toHaveText('The Windhover');
  await expect(page.locator('#voice-credit')).toHaveText('Michael Maggs · English');
  await expect(page.locator('#master')).toHaveAttribute('aria-label', 'Pause');
  await expect(page.locator('#total')).toHaveText(/^1:\d{2}$/);
  await expect(page.locator('#speed')).toHaveValue('1');
  await expect(page.locator('#player')).toBeVisible();
});

test('seeking and rewind update the clock, the slider and the heard line', async ({ page }) => {
  await page.goto('/en/poetry/hopkins/the-windhover/');
  await playWindhover(page);
  await page.locator('#master').click();
  await expect.poll(() => audioPaused(page)).toBe(true);

  await seekTo(page, 40);
  await expect.poll(async () => Math.abs(40 - (await audioTime(page)))).toBeLessThan(0.75);
  await expect(page.locator('#current')).toHaveText('0:40');
  await expect(page.locator('#seekbar')).toHaveAttribute('aria-valuetext', /^0:40 of 1:\d{2}$/);
  await expect(page.locator('.heard')).toHaveCount(1);
  await expect(page.locator('.heard')).toHaveId('line-8');

  // Back ten seconds moves the playhead and the heard line with it.
  await page.locator('#rewind').click();
  await expect.poll(async () => Math.abs(30 - (await audioTime(page)))).toBeLessThan(0.75);
  await expect(page.locator('#current')).toHaveText('0:30');
  await expect(page.locator('.heard')).toHaveId('line-6');

  await seekTo(page, 47);
  await expect.poll(async () => Math.abs(47 - (await audioTime(page)))).toBeLessThan(0.75);
  await expect(page.locator('#current')).toHaveText('0:47');
  await expect(page.locator('.heard')).toHaveCount(1);
  await expect(page.locator('.heard')).toHaveId('line-9');
  await expect(page.locator('#current')).not.toHaveText('0:00');
});

test('speed control changes playback rate and survives a reload', async ({ page }) => {
  await page.goto('/en/poetry/hopkins/the-windhover/');
  await playWindhover(page);
  await page.locator('#speed').selectOption('1.5');
  await expect
    .poll(() =>
      page.evaluate(
        (selector) => (document.querySelector(selector) as HTMLAudioElement).playbackRate,
        AUDIO,
      ),
    )
    .toBe(1.5);
  expect(await page.evaluate(() => localStorage.getItem('hopkins.reader.speed'))).toBe('1.5');

  await page.reload();
  await expect(page.locator('#speed')).toHaveValue('1.5');
  await playWindhover(page);
  await expect
    .poll(() =>
      page.evaluate(
        (selector) => (document.querySelector(selector) as HTMLAudioElement).playbackRate,
        AUDIO,
      ),
    )
    .toBe(1.5);
  await expect.poll(() => audioPaused(page)).toBe(false);
});

test('line following tracks the heard line and yields to manual scrolling', async ({ page }) => {
  await page.goto('/en/poetry/hopkins/the-windhover/');
  await playWindhover(page);
  await page.locator('#master').click();
  await expect.poll(() => audioPaused(page)).toBe(true);
  await expect(page.locator('#follow')).toHaveAttribute('aria-pressed', 'true');

  // A paused seek still brings the heard line into the reading band while following.
  await seekTo(page, 40);
  await expect(page.locator('.heard')).toHaveId('line-8');
  await expect.poll(() => heardInReadingBand(page)).toBe(true);
  const scrollBeforeWheel = await settledScrollY(page);
  expect(scrollBeforeWheel).toBeGreaterThan(200);

  // Manual scrolling turns following off and the next seek must not drag the page.
  await page.mouse.move(300, 320);
  await page.mouse.wheel(0, -200);
  await expect(page.locator('#follow')).toHaveAttribute('aria-pressed', 'false');
  await expect.poll(() => page.evaluate(() => window.scrollY)).not.toBe(scrollBeforeWheel);
  const scrollAfterWheel = await settledScrollY(page);
  await seekTo(page, 15);
  await expect(page.locator('.heard')).toHaveId('line-3');
  // Only layout reflow (the heard-line highlight has a border) may nudge the scroll a few pixels.
  expect(Math.abs((await settledScrollY(page)) - scrollAfterWheel)).toBeLessThanOrEqual(8);
  expect(await heardInReadingBand(page)).toBe(false);

  // Re-enabling following aligns the current line again.
  await page.locator('#follow').click();
  await expect(page.locator('#follow')).toHaveAttribute('aria-pressed', 'true');
  await expect.poll(() => heardInReadingBand(page)).toBe(true);

  // Real playback crosses the next line boundary and updates the heard line.
  await page.locator('#speed').selectOption('1.5');
  await seekTo(page, 45.1);
  await expect(page.locator('.heard')).toHaveId('line-8');
  await page.locator('#master').click();
  await expect.poll(() => audioPaused(page)).toBe(false);
  await expect(page.locator('.heard')).toHaveId('line-9', { timeout: 6000 });
  await expect.poll(() => heardInReadingBand(page)).toBe(true);

  // A reading key also counts as a manual override.
  await page.evaluate(() => {
    document.getElementById('hopkins')!.focus({ preventScroll: true });
  });
  await page.keyboard.press('ArrowDown');
  await expect(page.locator('#follow')).toHaveAttribute('aria-pressed', 'false');
  await page.locator('#stop').click();
});

test('Chinese player labels, stop closes the player and restores focus to Listen', async ({
  page,
}) => {
  await page.goto('/poetry/hopkins/the-windhover/');
  const listen = page.locator('[data-track="windhover"]').first();
  await expect(listen).toHaveAttribute('aria-label', '聽〈風中的紅隼〉英語朗讀');
  await listen.click();
  await waitForAudioReady(page);

  await expect(page.locator('#player')).toBeVisible();
  await expect(page.locator('#player')).toHaveAttribute('aria-label', '英語詩歌朗讀播放器');
  await expect(page.locator('#to-poem')).toHaveText('風中的紅隼');
  await expect(page.locator('#voice-credit')).toHaveText('英語朗讀 · 麥可・馬格斯');
  await expect(page.locator('#master')).toHaveAttribute('aria-label', '暫停');
  await expect(page.locator('#speed')).toHaveAttribute('aria-label', '播放速度');
  await expect(page.locator('#seekbar')).toHaveAttribute('aria-valuetext', /^0:00，全長 1:\d{2}$/);

  await page.locator('#master').click();
  await expect.poll(() => audioPaused(page)).toBe(true);
  await expect(page.locator('#master')).toHaveAttribute('aria-label', '播放');

  await page.locator('#stop').click();
  await expect(page.locator('#player')).toBeHidden();
  await expect(listen).toBeFocused();
  await expect
    .poll(() =>
      page.evaluate((selector) => {
        const audio = document.querySelector(selector) as HTMLAudioElement;
        return { paused: audio.paused, time: audio.currentTime };
      }, AUDIO),
    )
    .toEqual({ paused: true, time: 0 });
});

test('poet page sample plays on demand and opens the poem from the player', async ({ page }) => {
  const mp3Requests: string[] = [];
  page.on('request', (request) => {
    if (new URL(request.url()).pathname.endsWith('.mp3')) {
      mp3Requests.push(new URL(request.url()).pathname);
    }
  });
  await page.goto('/en/poetry/hopkins/');
  await page.evaluate(() => document.fonts.ready.then(() => undefined));
  expect(mp3Requests).toEqual([]);
  await expect(page.locator('#player')).toBeHidden();

  const sample = page.locator('.sample[data-track="windhover"]');
  const requestPromise = page.waitForRequest((request) =>
    new URL(request.url()).pathname.endsWith('.mp3'),
  );
  await sample.click();
  await requestPromise;
  await expect(page.locator('#player')).toBeVisible();
  await waitForAudioReady(page);
  await expect.poll(() => audioPaused(page)).toBe(false);
  await expect(page.locator('#to-poem')).toHaveText('The Windhover');
  await expect(page.locator('#voice-credit')).toHaveText('Michael Maggs · English');
  await expect(sample).toHaveClass(/playing/);
  await expect(sample).toHaveAttribute('aria-label', 'Pause The Windhover');
  expect(mp3Requests).toEqual(['/assets/poetry/windhover.mp3']);

  await Promise.all([
    page.waitForURL((url) => url.pathname === '/en/poetry/hopkins/the-windhover/'),
    page.locator('#to-poem').click(),
  ]);
  await expect(page.locator('h1')).toHaveText('The Windhover');
  await expect(page.locator('#player')).toBeHidden();
});
