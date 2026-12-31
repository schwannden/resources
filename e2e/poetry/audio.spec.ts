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

const MP3 = '**/assets/poetry/windhover.mp3';

async function mp3Body(page: Page) {
  const response = await page.request.get('/assets/poetry/windhover.mp3');
  expect(response.status()).toBe(200);
  return response.body();
}

async function fullMp3Response(page: Page) {
  const body = await mp3Body(page);
  const state = { requests: 0 };
  await page.route(MP3, async (route) => {
    state.requests += 1;
    await route.fulfill({
      status: 200,
      headers: { 'content-type': 'audio/mpeg' },
      body,
    });
  });
  return state;
}

function deferred() {
  let resolve!: () => void;
  const promise = new Promise<void>((done) => {
    resolve = done;
  });
  return { promise, resolve };
}

async function gateMp3(page: Page) {
  const body = await mp3Body(page);
  const gate = deferred();
  const started = deferred();
  const settled = deferred();
  const state = { requests: 0 };
  await page.route(MP3, async (route) => {
    state.requests += 1;
    started.resolve();
    await gate.promise;
    await route.fulfill({
      status: 200,
      headers: { 'content-type': 'audio/mpeg' },
      body,
    });
    settled.resolve();
  });
  return {
    state,
    started: started.promise,
    settled: settled.promise,
    release: gate.resolve,
  };
}

async function failThenServeMp3(page: Page) {
  const body = await mp3Body(page);
  const state = { requests: 0 };
  await page.route(MP3, async (route) => {
    state.requests += 1;
    if (state.requests === 1) {
      await route.fulfill({ status: 503, contentType: 'text/plain', body: 'unavailable' });
      return;
    }
    await route.fulfill({
      status: 200,
      headers: { 'content-type': 'audio/mpeg' },
      body,
    });
  });
  return state;
}

async function settleFrames(page: Page) {
  await page.evaluate(
    () =>
      new Promise<void>((resolve) =>
        requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
      ),
  );
}

async function recordPlays(page: Page) {
  await page.addInitScript(() => {
    const plays: Array<{ time: number; rate: number; detached: boolean }> = [];
    const original = HTMLMediaElement.prototype.play;
    HTMLMediaElement.prototype.play = function (this: HTMLMediaElement) {
      plays.push({ time: this.currentTime, rate: this.playbackRate, detached: !this.isConnected });
      return original.call(this);
    };
    Object.assign(window, { __mediaPlays: plays });
  });
  return () =>
    page.evaluate(
      () =>
        (
          window as unknown as {
            __mediaPlays: Array<{ time: number; rate: number; detached: boolean }>;
          }
        ).__mediaPlays,
    );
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

  // Scroll past line 3. With one translation per page, it can fit alongside line 8.
  await page.mouse.move(300, 320);
  await page.mouse.wheel(0, page.viewportSize()!.height);
  await expect(page.locator('#follow')).toHaveAttribute('aria-pressed', 'false');
  await expect.poll(() => page.evaluate(() => window.scrollY)).not.toBe(scrollBeforeWheel);
  const scrollAfterWheel = await settledScrollY(page);
  await expect(page.locator('#line-3')).not.toBeInViewport();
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

test('full 200 responses without byte ranges stay seekable and reuse one fetch', async ({
  page,
}) => {
  const plays = await recordPlays(page);
  const mp3 = await fullMp3Response(page);
  await page.goto('/en/poetry/hopkins/the-windhover/');
  await playWindhover(page);
  const availability = await page.evaluate((selector) => {
    const audio = document.querySelector(selector) as HTMLAudioElement;
    return {
      blob: audio.src.startsWith('blob:'),
      seekableEnd: audio.seekable.length ? audio.seekable.end(0) : 0,
    };
  }, AUDIO);
  expect(availability.blob).toBe(true);
  expect(availability.seekableEnd).toBeGreaterThan(60);

  await page.locator('#master').click();
  await expect.poll(() => audioPaused(page)).toBe(true);
  await seekTo(page, 47);
  await expect.poll(async () => Math.abs(47 - (await audioTime(page)))).toBeLessThan(0.75);
  await expect(page.locator('.heard')).toHaveId('line-9');

  await page.locator('#speed').selectOption('1.5');
  await page.locator('#line-1 .gloss').first().click();
  const hear = page.locator('#note-list article.selected .hear-word');
  await hear.click();
  await expect(hear).toHaveAttribute('aria-pressed', 'true');
  await expect.poll(async () => (await plays()).filter((play) => play.detached).length).toBe(1);
  const excerpt = (await plays()).find((play) => play.detached);
  expect(excerpt?.time ?? 0).toBeCloseTo(3.18, 2);
  expect(excerpt?.rate).toBe(1.5);
  await hear.click();
  await expect(hear).toHaveAttribute('aria-pressed', 'false');
  expect(mp3.requests).toBe(1);
});

test('full 200 responses keep the stress clip offset, rate and pause on resume', async ({
  page,
}) => {
  const mp3 = await fullMp3Response(page);
  await page.goto('/en/poetry/hopkins/');
  await expect(page.locator('.beat-line b')).toHaveCount(10);
  const hearButton = page.locator('#hearbeats');
  await hearButton.click();
  await expect.poll(() => audioPaused(page)).toBe(false);
  await expect.poll(() => audioTime(page)).toBeGreaterThan(3.15);
  expect(
    await page.evaluate(
      (selector) => (document.querySelector(selector) as HTMLAudioElement).src.startsWith('blob:'),
      AUDIO,
    ),
  ).toBe(true);
  await page.evaluate((selector) => {
    (document.querySelector(selector) as HTMLAudioElement).playbackRate = 1.25;
  }, AUDIO);
  await hearButton.click();
  await expect.poll(() => audioPaused(page)).toBe(true);
  const paused = await page.evaluate((selector) => {
    const audio = document.querySelector(selector) as HTMLAudioElement;
    return { time: audio.currentTime, rate: audio.playbackRate };
  }, AUDIO);
  expect(paused.time).toBeGreaterThan(3.1);
  expect(paused.rate).toBe(1.25);

  await hearButton.click();
  await expect.poll(() => audioPaused(page)).toBe(false);
  await expect.poll(() => audioTime(page)).toBeGreaterThan(paused.time + 0.05);
  const resumed = await page.evaluate((selector) => {
    const audio = document.querySelector(selector) as HTMLAudioElement;
    return { time: audio.currentTime, rate: audio.playbackRate };
  }, AUDIO);
  expect(resumed.rate).toBe(1.25);
  expect(resumed.time).toBeLessThan(paused.time + 2);
  await hearButton.click();
  await expect.poll(() => audioPaused(page)).toBe(true);

  const sample = page.locator('.sample[data-track="windhover"]');
  await sample.click();
  await waitForAudioReady(page);
  await expect.poll(() => audioPaused(page)).toBe(false);
  expect(
    await page.evaluate(
      (selector) => (document.querySelector(selector) as HTMLAudioElement).src.startsWith('blob:'),
      AUDIO,
    ),
  ).toBe(true);
  expect(mp3.requests).toBe(1);
});

test('a pending recording can be paused and resumed without a second request', async ({ page }) => {
  const mp3 = await gateMp3(page);
  await page.goto('/en/poetry/hopkins/the-windhover/');
  const listen = page.locator('[data-track="windhover"]').first();
  await listen.click();
  await mp3.started;
  await expect(page.locator('#player')).toBeVisible();
  await expect(page.locator('#master')).toHaveAttribute('aria-label', 'Pause');
  await page.locator('#master').click();
  await expect(page.locator('#master')).toHaveAttribute('aria-label', 'Play');

  mp3.release();
  await mp3.settled;
  await settleFrames(page);
  expect(await audioPaused(page)).toBe(true);
  await expect(page.locator('#player')).toBeVisible();
  await expect(page.locator(AUDIO)).toHaveAttribute('src', '/assets/poetry/windhover.mp3');

  await page.locator('#master').click();
  await waitForAudioReady(page);
  await expect.poll(() => audioPaused(page)).toBe(false);
  expect(
    await page.evaluate(
      (selector) => (document.querySelector(selector) as HTMLAudioElement).src.startsWith('blob:'),
      AUDIO,
    ),
  ).toBe(true);
  expect(mp3.state.requests).toBe(1);
});

test('stopping a pending recording prevents playback when it arrives', async ({ page }) => {
  const mp3 = await gateMp3(page);
  await page.goto('/en/poetry/hopkins/the-windhover/');
  const listen = page.locator('[data-track="windhover"]').first();
  await listen.click();
  await mp3.started;
  await page.locator('#stop').click();
  await expect(page.locator('#player')).toBeHidden();

  mp3.release();
  await mp3.settled;
  await settleFrames(page);
  await expect(page.locator('#player')).toBeHidden();
  expect(await audioPaused(page)).toBe(true);
  expect(await audioTime(page)).toBe(0);
  await expect(page.locator(AUDIO)).toHaveAttribute('src', '/assets/poetry/windhover.mp3');

  await listen.click();
  await waitForAudioReady(page);
  await expect.poll(() => audioPaused(page)).toBe(false);
  expect(mp3.state.requests).toBe(1);
});

test('closing the glossary while an excerpt is loading cancels it and reuses the fetch', async ({
  page,
}) => {
  const plays = await recordPlays(page);
  const mp3 = await gateMp3(page);
  await page.goto('/en/poetry/hopkins/the-windhover/');
  await page.evaluate(() => {
    const speed = document.getElementById('speed') as HTMLSelectElement;
    speed.value = '1.5';
    speed.dispatchEvent(new Event('change', { bubbles: true }));
  });
  await page.locator('#line-1 .gloss').first().click();
  const hear = page.locator('#note-list article.selected .hear-word');
  await hear.click();
  await mp3.started;
  await expect(hear).toHaveAttribute('aria-pressed', 'true');
  await page.locator('#glossary [data-close]').click();
  await expect(page.locator('#glossary')).toBeHidden();
  await expect(page.locator('#note-list .hear-word.playing')).toHaveCount(0);
  await expect(page.locator('#note-list article.sounding')).toHaveCount(0);

  mp3.release();
  await mp3.settled;
  await settleFrames(page);
  await expect(page.locator('#note-list .hear-word.playing')).toHaveCount(0);
  expect(await plays()).toEqual([]);
  expect(await audioPaused(page)).toBe(true);
  await expect(page.locator(AUDIO)).toHaveAttribute('src', '/assets/poetry/windhover.mp3');

  await page.locator('#line-1 .gloss').first().click();
  const again = page.locator('#note-list article.selected .hear-word');
  await again.click();
  await expect(again).toHaveAttribute('aria-pressed', 'true');
  await expect.poll(async () => (await plays()).filter((play) => play.detached).length).toBe(1);
  const excerpt = (await plays()).find((play) => play.detached);
  expect(excerpt?.time ?? 0).toBeCloseTo(3.18, 2);
  expect(excerpt?.rate).toBe(1.5);
  await again.click();
  await expect(again).toHaveAttribute('aria-pressed', 'false');
  expect(mp3.state.requests).toBe(1);
});

test('stress playback toggled while loading waits for resume and reuses the fetch', async ({
  page,
}) => {
  const mp3 = await gateMp3(page);
  await page.goto('/en/poetry/hopkins/');
  const hearButton = page.locator('#hearbeats');
  await hearButton.click();
  await mp3.started;
  await expect(hearButton).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('.clip-label')).toHaveText('Pause');
  await hearButton.click();
  await expect(hearButton).toHaveAttribute('aria-pressed', 'false');
  await expect(page.locator('.clip-label')).toHaveText('Resume lines');

  mp3.release();
  await mp3.settled;
  await settleFrames(page);
  expect(await audioPaused(page)).toBe(true);
  await expect(page.locator(AUDIO)).toHaveAttribute('src', '/assets/poetry/windhover.mp3');

  await hearButton.click();
  await expect.poll(() => audioPaused(page)).toBe(false);
  await expect.poll(() => audioTime(page)).toBeGreaterThan(3.11);
  expect(mp3.state.requests).toBe(1);
  await hearButton.click();
  await expect.poll(() => audioPaused(page)).toBe(true);
});

test('a failed MP3 fetch is reported and retried by the player', async ({ page }) => {
  const mp3 = await failThenServeMp3(page);
  await page.goto('/en/poetry/hopkins/the-windhover/');
  const listen = page.locator('[data-track="windhover"]').first();
  await listen.click();
  await expect(page.locator('#status')).toBeVisible();
  await expect(page.locator('#status')).toHaveText('This browser could not play the recording.');
  await expect(page.locator('#player')).toBeHidden();
  expect(mp3.requests).toBe(1);

  await listen.click();
  await waitForAudioReady(page);
  await expect.poll(() => audioPaused(page)).toBe(false);
  expect(mp3.requests).toBe(2);
});

test('a failed MP3 fetch is reported and retried by the glossary excerpt', async ({ page }) => {
  const mp3 = await failThenServeMp3(page);
  await page.goto('/en/poetry/hopkins/the-windhover/');
  await page.locator('#line-1 .gloss').first().click();
  const hear = page.locator('#note-list article.selected .hear-word');
  await hear.click();
  await expect(page.locator('#excerpt-error')).toBeVisible();
  await expect(page.locator('#excerpt-error')).toHaveText(
    'This browser could not play the recording.',
  );
  await expect(hear).toHaveAttribute('aria-pressed', 'false');
  expect(mp3.requests).toBe(1);

  await hear.click();
  await expect(hear).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('#excerpt-error')).toBeHidden();
  expect(mp3.requests).toBe(2);
  await hear.click();
  await expect(hear).toHaveAttribute('aria-pressed', 'false');
});

test('a failed MP3 fetch is reported and retried by the stress exercise', async ({ page }) => {
  const mp3 = await failThenServeMp3(page);
  await page.goto('/en/poetry/hopkins/');
  const hearButton = page.locator('#hearbeats');
  await hearButton.click();
  await expect(page.locator('#status')).toBeVisible();
  await expect(page.locator('#status')).toHaveText('This browser could not play the recording.');
  await expect(hearButton).toHaveAttribute('aria-pressed', 'false');
  await expect(page.locator('.clip-label')).toHaveText('Hear both lines');
  expect(mp3.requests).toBe(1);

  await hearButton.click();
  await expect.poll(() => audioPaused(page)).toBe(false);
  await expect.poll(() => audioTime(page)).toBeGreaterThan(3.11);
  expect(mp3.requests).toBe(2);
  await hearButton.click();
  await expect.poll(() => audioPaused(page)).toBe(true);
});

test('recording blob URLs survive bfcache pagehide and are released on unload', async ({
  page,
}) => {
  await page.addInitScript(() => {
    const created: string[] = [];
    const revoked: string[] = [];
    const originalCreate = URL.createObjectURL.bind(URL);
    const originalRevoke = URL.revokeObjectURL.bind(URL);
    URL.createObjectURL = (value: Blob | MediaSource) => {
      const url = originalCreate(value);
      created.push(url);
      return url;
    };
    URL.revokeObjectURL = (url: string) => {
      revoked.push(url);
      originalRevoke(url);
    };
    Object.assign(window, { __blobUrls: { created, revoked } });
  });
  await fullMp3Response(page);
  await page.goto('/en/poetry/hopkins/the-windhover/');
  await playWindhover(page);
  const readUrls = () =>
    page.evaluate(() => {
      const store = (window as unknown as { __blobUrls: { created: string[]; revoked: string[] } })
        .__blobUrls;
      return { created: [...store.created], revoked: [...store.revoked] };
    });
  await expect.poll(async () => (await readUrls()).created.length).toBe(1);
  const url = (await readUrls()).created[0] ?? '';
  expect(url.startsWith('blob:')).toBe(true);

  await page.evaluate(() =>
    window.dispatchEvent(new PageTransitionEvent('pagehide', { persisted: true })),
  );
  expect((await readUrls()).revoked).toEqual([]);
  expect(
    await page.evaluate(
      (value) =>
        fetch(value).then(
          () => true,
          () => false,
        ),
      url,
    ),
  ).toBe(true);

  await page.evaluate(() =>
    window.dispatchEvent(new PageTransitionEvent('pagehide', { persisted: false })),
  );
  expect((await readUrls()).revoked).toContain(url);
  expect(
    await page.evaluate(
      (value) =>
        fetch(value).then(
          () => true,
          () => false,
        ),
      url,
    ),
  ).toBe(false);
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
