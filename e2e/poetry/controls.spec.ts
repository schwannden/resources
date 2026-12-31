import { expect, test, type Page } from '@playwright/test';

test.use({ viewport: { width: 1280, height: 800 }, hasTouch: false, isMobile: false });

async function openHopkinsIndex(page: Page) {
  await page.goto('/en/poetry/hopkins/');
  await page.evaluate(() => document.fonts.ready.then(() => undefined));
}

async function audioState(page: Page) {
  return page.evaluate(() => {
    const audio = document.getElementById('audio-windhover') as HTMLAudioElement;
    return { paused: audio.paused, time: audio.currentTime };
  });
}

test('stress controls mark beats and follow them through the two-line excerpt', async ({
  page,
}) => {
  const mp3Requests: string[] = [];
  page.on('request', (request) => {
    if (new URL(request.url()).pathname.endsWith('.mp3')) mp3Requests.push(request.url());
  });
  await openHopkinsIndex(page);
  expect(mp3Requests).toEqual([]);
  await expect(page.locator('.beat-line b')).toHaveCount(10);
  const markButton = page.locator('#mark-beats');
  const hearButton = page.locator('#hearbeats');
  await expect(markButton).toHaveAttribute('aria-pressed', 'false');
  await expect(page.locator('.metre')).not.toHaveClass(/marked/);
  await expect(markButton.locator('span')).toHaveText('Show stresses');
  await expect(hearButton).toHaveAttribute('aria-pressed', 'false');
  await expect(page.locator('.clip-label')).toHaveText('Hear both lines');

  await markButton.click();
  await expect(markButton).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('.metre')).toHaveClass(/marked/);
  await expect(markButton.locator('span')).toHaveText('Hide stresses');
  await markButton.click();
  await expect(markButton).toHaveAttribute('aria-pressed', 'false');
  await expect(page.locator('.metre')).not.toHaveClass(/marked/);
  await expect(markButton.locator('span')).toHaveText('Show stresses');

  // A beat can begin and end between two browser test polls. Record the actual highlights.
  const firstBeats = await page.evaluateHandle(() => {
    const beats = Array.from(document.querySelectorAll('.beat-line b'));
    const seen: number[] = [];
    const observer = new MutationObserver(() => {
      const active = beats.findIndex((beat) => beat.classList.contains('live'));
      if (active !== -1 && active !== seen.at(-1)) seen.push(active);
      if (seen.length === 2) observer.disconnect();
    });
    for (const beat of beats) observer.observe(beat, { attributeFilter: ['class'] });
    return seen;
  });
  await hearButton.click();
  await expect(hearButton).toHaveAttribute('aria-pressed', 'true');
  await expect(hearButton).toHaveClass(/playing/);
  await expect(page.locator('.clip-label')).toHaveText('Pause');
  await expect(page.locator('#player')).toBeHidden();
  await expect.poll(() => audioState(page)).toMatchObject({ paused: false });
  expect(mp3Requests.some((url) => url.endsWith('/assets/poetry/windhover.mp3'))).toBe(true);
  await expect.poll(() => firstBeats.jsonValue()).toEqual([0, 1]);
  await firstBeats.dispose();
  expect(await page.evaluate(() => document.querySelectorAll('.beat-line b.live').length)).toBe(1);

  await hearButton.click();
  await expect(hearButton).toHaveAttribute('aria-pressed', 'false');
  await expect(page.locator('.clip-label')).toHaveText('Resume lines');
  await expect.poll(async () => (await audioState(page)).paused).toBe(true);
  await expect(page.locator('.beat-line b.live')).toHaveCount(0);

  await hearButton.click();
  await expect(hearButton).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('.clip-label')).toHaveText('Pause');
  await expect.poll(async () => (await audioState(page)).paused).toBe(false);
  await hearButton.click();
  await expect(hearButton).toHaveAttribute('aria-pressed', 'false');
  await expect(page.locator('.clip-label')).toHaveText('Resume lines');
  await expect.poll(async () => (await audioState(page)).paused).toBe(true);
});

test('sky controls step through six observations and load their image lazily', async ({ page }) => {
  const requested: string[] = [];
  page.on('request', (request) => requested.push(new URL(request.url()).pathname));
  await openHopkinsIndex(page);
  const slider = page.locator('#skyslider');
  const skyImages = page.locator('.sky-img');
  await expect(skyImages).toHaveCount(6);
  await expect(page.locator('.sky-img[src]')).toHaveCount(1);
  await expect(page.locator('.sky-img.active')).toHaveCount(1);
  expect(requested.some((path) => path.endsWith('/sky-1549.webp'))).toBe(false);
  expect(requested.some((path) => path.endsWith('/sky-1730.webp'))).toBe(false);

  const state = () =>
    page.evaluate(() => ({
      value: (document.getElementById('skyslider') as HTMLInputElement).value,
      valuetext: document.getElementById('skyslider')!.getAttribute('aria-valuetext') ?? '',
      time: document.getElementById('sky-time')!.textContent?.replace(/\s+/g, ' ').trim() ?? '',
      quote: document.getElementById('sky-quote')!.textContent ?? '',
      comment: document.getElementById('sky-comment')!.textContent ?? '',
      viewLabel: document.getElementById('sky-view')!.getAttribute('aria-label') ?? '',
      active: Array.from(document.querySelectorAll('.sky-img')).findIndex((img) =>
        img.classList.contains('active'),
      ),
      activeSrc: (
        document.querySelector('.sky-img.active') as HTMLImageElement | null
      )?.getAttribute('src'),
      pressed: Array.from(document.querySelectorAll('[data-sky]'))
        .filter((button) => button.getAttribute('aria-pressed') === 'true')
        .map((button) => Number((button as HTMLElement).dataset.sky)),
      prevDisabled: (document.getElementById('sky-prev') as HTMLButtonElement).disabled,
      nextDisabled: (document.getElementById('sky-next') as HTMLButtonElement).disabled,
    }));

  expect(await state()).toMatchObject({
    value: '2',
    time: '4:45 pm',
    active: 2,
    activeSrc: '/assets/poetry/sky-1645.webp',
    pressed: [2],
    prevDisabled: false,
    nextDisabled: false,
  });
  let current = await state();
  expect(current.quote).toContain('By 4.45');
  expect(current.comment).toContain('Red merges');
  expect(current.valuetext).toContain('4:45 pm');
  expect(current.viewLabel).toContain('Imagined view at 4:45');

  await page.locator('#sky-next').click();
  await expect.poll(async () => (await state()).value).toBe('3');
  current = await state();
  expect(current.time).toBe('5:00 pm');
  expect(current.quote).toContain('At 5 the red in the west was fainter');
  expect(current.active).toBe(3);
  expect(current.activeSrc).toBe('/assets/poetry/sky-1700.webp');
  expect(current.pressed).toEqual([3]);
  expect(current.valuetext).toContain('5:00 pm');
  await expect(page.locator('.sky-img[src]')).toHaveCount(2);
  await expect.poll(() => requested.some((path) => path.endsWith('/sky-1700.webp'))).toBe(true);

  await page.locator('[data-sky="5"]').click();
  await expect.poll(async () => (await state()).value).toBe('5');
  current = await state();
  expect(current.time).toBe('5:30 pm');
  expect(current.quote).toContain('faint dusky blush');
  expect(current.active).toBe(5);
  expect(current.activeSrc).toBe('/assets/poetry/sky-1730.webp');
  expect(current.pressed).toEqual([5]);
  expect(current.prevDisabled).toBe(false);
  expect(current.nextDisabled).toBe(true);
  await expect.poll(() => requested.some((path) => path.endsWith('/sky-1730.webp'))).toBe(true);
  await expect
    .poll(() =>
      page.evaluate(() => {
        const image = document.querySelector('.sky-img.active') as HTMLImageElement;
        return image.complete && image.naturalWidth > 0;
      }),
    )
    .toBe(true);

  await page.locator('#sky-prev').click();
  await expect.poll(async () => (await state()).value).toBe('4');
  current = await state();
  expect(current.time).toBe('5:20 pm');
  expect(current.nextDisabled).toBe(false);
  expect(current.pressed).toEqual([4]);

  await slider.focus();
  await page.keyboard.press('ArrowLeft');
  await expect.poll(async () => (await state()).value).toBe('3');
  current = await state();
  expect(current.time).toBe('5:00 pm');
  expect(current.pressed).toEqual([3]);
  expect(current.valuetext).toContain('5:00 pm');
});

test('reading preferences change theme and typography and persist across reloads', async ({
  page,
}) => {
  const stored = () =>
    page.evaluate(() => JSON.parse(localStorage.getItem('hopkins.reader.1') ?? '{}'));
  await page.goto('/en/poetry/hopkins/the-windhover/');
  const root = page.locator('html');
  await expect(root).toHaveAttribute('data-theme', 'night');
  await expect(root).toHaveAttribute('data-size', '2');
  await expect(root).not.toHaveClass(/air|hide-nums|hide-hints/);
  await expect(page.locator('meta[name="theme-color"]')).toHaveAttribute('content', '#15241f');

  await page.locator('#theme').click();
  await expect(root).toHaveAttribute('data-theme', 'paper');
  await expect(page.locator('#theme')).toHaveAttribute('aria-pressed', 'false');
  await expect(page.locator('#dark-mode')).not.toBeChecked();
  await expect(page.locator('meta[name="theme-color"]')).toHaveAttribute('content', '#faf6eb');
  expect(await stored()).toEqual({
    theme: 'paper',
    size: 2,
    air: false,
    numbers: true,
    hints: true,
  });

  await page.reload();
  await expect(root).toHaveAttribute('data-theme', 'paper');
  await expect(page.locator('#theme')).toHaveAttribute('aria-pressed', 'false');
  await expect(page.locator('#dark-mode')).not.toBeChecked();

  await page.locator('#text-btn').click();
  await expect(page.locator('#preferences')).toBeVisible();
  await expect(page.locator('#text-btn')).toHaveAttribute('aria-expanded', 'true');
  await page.locator('[data-size-change="1"]').click();
  await expect(root).toHaveAttribute('data-size', '3');
  await expect(page.locator('#sizelabel')).toHaveText('Text size · 112%');
  await page.locator('#air').check();
  await page.locator('#numbers').uncheck();
  await page.locator('#hints').uncheck();
  await expect(root).toHaveClass(/air/);
  await expect(root).toHaveClass(/hide-nums/);
  await expect(root).toHaveClass(/hide-hints/);
  expect(await stored()).toEqual({
    theme: 'paper',
    size: 3,
    air: true,
    numbers: false,
    hints: false,
  });

  await page.reload();
  await expect(root).toHaveAttribute('data-theme', 'paper');
  await expect(root).toHaveAttribute('data-size', '3');
  await expect(root).toHaveClass(/air/);
  await expect(root).toHaveClass(/hide-nums/);
  await expect(root).toHaveClass(/hide-hints/);
  await expect(page.locator('#air')).toBeChecked();
  await expect(page.locator('#numbers')).not.toBeChecked();
  await expect(page.locator('#hints')).not.toBeChecked();
  await expect(page.locator('#line-1')).toBeVisible();
});

test('Reset restores preferences, display mode and playback speed to defaults', async ({
  page,
}) => {
  await page.goto('/en/poetry/hopkins/the-windhover/');
  await page.locator('[data-track="windhover"]').first().click();
  await expect
    .poll(() =>
      page.evaluate(() => {
        const audio = document.getElementById('audio-windhover') as HTMLAudioElement;
        return Number.isFinite(audio.duration) && audio.duration > 60;
      }),
    )
    .toBe(true);
  await page.locator('#master').click();
  await expect.poll(async () => (await audioState(page)).paused).toBe(true);
  await page.locator('#speed').selectOption('1.5');
  expect(await page.evaluate(() => localStorage.getItem('hopkins.reader.speed'))).toBe('1.5');
  await page.locator('.display-mode button[data-mode="zh"]').click();
  await expect(page.locator('#top')).toHaveAttribute('data-mode', 'zh');
  await page.locator('#theme').click();
  await page.locator('#text-btn').click();
  await page.locator('[data-size-change="1"]').click();
  await page.locator('#air').check();
  await page.locator('#hints').uncheck();
  await expect(page.locator('html')).toHaveAttribute('data-size', '3');
  await expect(page.locator('html')).toHaveClass(/air/);

  await expect(page.locator('#preferences')).toBeVisible();
  await page.locator('#reset').click();
  const root = page.locator('html');
  await expect(root).toHaveAttribute('data-theme', 'night');
  await expect(root).toHaveAttribute('data-size', '2');
  await expect(root).not.toHaveClass(/air|hide-nums|hide-hints/);
  await expect(page.locator('#air')).not.toBeChecked();
  await expect(page.locator('#numbers')).toBeChecked();
  await expect(page.locator('#hints')).toBeChecked();
  await expect(page.locator('#dark-mode')).toBeChecked();
  await expect(page.locator('#theme')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('#top')).toHaveAttribute('data-mode', 'both');
  await expect(page.locator('#line-1 .vtext[lang="en"]')).toBeVisible();
  await expect(page.locator('#line-1 .vtext[lang="zh-TW"]')).toBeVisible();
  await expect(page.locator('#speed')).toHaveValue('1');
  expect(
    await page.evaluate(() => ({
      speed: localStorage.getItem('hopkins.reader.speed'),
      verse: localStorage.getItem('hopkins.reader.verse'),
      prefs: JSON.parse(localStorage.getItem('hopkins.reader.1') ?? '{}'),
    })),
  ).toEqual({
    speed: '1',
    verse: 'both',
    prefs: { theme: 'night', size: 2, air: false, numbers: true, hints: true },
  });
  await page.locator('#stop').click();
});
