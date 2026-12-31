import { expect, test } from '@playwright/test';

test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });

const MOBILE_ROUTES = [
  '/poetry/',
  '/en/poetry/',
  '/poetry/hopkins/',
  '/en/poetry/hopkins/',
  '/poetry/herbert/',
  '/en/poetry/dickinson/',
  '/poetry/hopkins/the-windhover/',
  '/en/poetry/hopkins/the-windhover/',
  '/poetry/herbert/easter-wings/',
  '/en/poetry/herbert/the-altar/',
  '/poetry/hopkins/carrion-comfort/',
];

test('pages reflow without horizontal scrolling at phone and narrow widths', async ({ page }) => {
  for (const route of MOBILE_ROUTES) {
    await page.goto(route);
    await page.evaluate(() => document.fonts.ready.then(() => undefined));
    const metrics = await page.evaluate(() => ({
      scrollWidth: document.documentElement.scrollWidth,
      bodyWidth: document.body.scrollWidth,
      innerWidth: window.innerWidth,
      h1Width: document.querySelector('h1')?.getBoundingClientRect().width ?? 0,
    }));
    expect(metrics.scrollWidth, `${route} horizontal overflow`).toBeLessThanOrEqual(
      metrics.innerWidth,
    );
    expect(metrics.bodyWidth, `${route} body overflow`).toBeLessThanOrEqual(metrics.innerWidth);
    expect(metrics.h1Width, `${route} heading width`).toBeGreaterThan(0);
    const lines = page.locator('.vline');
    if ((await lines.count()) > 0) {
      const lineOverflow = await lines.evaluateAll((nodes) =>
        nodes.some((node) => {
          const rect = node.getBoundingClientRect();
          return rect.left < -1 || rect.right > window.innerWidth + 1;
        }),
      );
      expect(lineOverflow, `${route} verse overflows the viewport`).toBe(false);
    }
  }

  await page.setViewportSize({ width: 320, height: 640 });
  for (const route of [
    '/poetry/',
    '/en/poetry/',
    '/en/poetry/hopkins/the-windhover/',
    '/poetry/herbert/easter-wings/',
    '/en/poetry/dickinson/hope-is-the-thing-with-feathers/',
  ]) {
    await page.goto(route);
    await page.evaluate(() => document.fonts.ready.then(() => undefined));
    const metrics = await page.evaluate(() => ({
      scrollWidth: document.documentElement.scrollWidth,
      innerWidth: window.innerWidth,
    }));
    expect(metrics.scrollWidth, `${route} overflows at 320px`).toBeLessThanOrEqual(
      metrics.innerWidth,
    );
  }
});

test('mobile contents dialog lists poems and navigates from a touch entry', async ({ page }) => {
  await page.goto('/en/poetry/hopkins/the-windhover/');
  await expect(page.locator('.desktop-nav')).toBeHidden();
  const toggle = page.locator('#contents-toggle');
  await expect(toggle).toBeVisible();
  await toggle.click();
  const dialog = page.locator('#mobile-contents');
  await expect(dialog).toBeVisible();
  const links = dialog.locator('a[href]');
  const hrefs = await links.evaluateAll((nodes) => nodes.map((a) => a.getAttribute('href') ?? ''));
  expect(hrefs.length).toBeGreaterThanOrEqual(10);
  expect(hrefs).toContain('/en/poetry/');
  expect(hrefs).toContain('#windhover');
  expect(hrefs).toContain('/en/poetry/hopkins/gods-grandeur/');
  expect(hrefs).toContain('/en/poetry/hopkins/carrion-comfort/');
  expect(hrefs).toContain('/en/poetry/hopkins/#sources');
  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();

  await toggle.click();
  await dialog.locator('a[href="/en/poetry/hopkins/gods-grandeur/"]').tap();
  await expect(page).toHaveURL(/\/en\/poetry\/hopkins\/gods-grandeur\/$/);
  await expect(page.locator('h1')).toContainText('Grandeur');
});

test('mobile audio player fits the viewport and responds to touch', async ({ page }) => {
  await page.goto('/en/poetry/hopkins/the-windhover/');
  const listen = page.locator('[data-track="windhover"]').first();
  await listen.scrollIntoViewIfNeeded();
  await listen.tap();
  await expect(page.locator('#player')).toBeVisible();
  await expect
    .poll(() =>
      page.evaluate(() => {
        const audio = document.getElementById('audio-windhover') as HTMLAudioElement;
        return Number.isFinite(audio.duration) && audio.duration > 60 && !audio.paused;
      }),
    )
    .toBe(true);
  await expect(page.locator('#to-poem')).toHaveText('The Windhover');

  const layout = await page.evaluate(() => {
    const player = document.getElementById('player')!.getBoundingClientRect();
    const ids = ['master', 'rewind', 'seekbar', 'speed', 'follow', 'stop', 'to-poem'];
    const controls: Record<string, { width: number; height: number }> = {};
    for (const id of ids) {
      const rect = document.getElementById(id)!.getBoundingClientRect();
      controls[id] = { width: rect.width, height: rect.height };
    }
    return {
      left: player.left,
      right: player.right,
      top: player.top,
      bottom: player.bottom,
      innerWidth: window.innerWidth,
      innerHeight: window.innerHeight,
      scrollWidth: document.documentElement.scrollWidth,
      controls,
    };
  });
  expect(layout.left).toBeGreaterThanOrEqual(0);
  expect(layout.right).toBeLessThanOrEqual(layout.innerWidth);
  expect(layout.top).toBeGreaterThan(0);
  expect(layout.bottom).toBeLessThanOrEqual(layout.innerHeight + 1);
  expect(layout.scrollWidth).toBeLessThanOrEqual(layout.innerWidth);
  for (const id of ['master', 'rewind', 'speed', 'follow', 'stop']) {
    expect(layout.controls[id]!.width, id).toBeGreaterThanOrEqual(24);
    expect(layout.controls[id]!.height, id).toBeGreaterThanOrEqual(24);
  }
  expect(layout.controls['seekbar']!.width).toBeGreaterThan(120);
  expect(layout.controls['to-poem']!.width).toBeGreaterThan(40);

  await page.locator('#master').tap();
  await expect
    .poll(() =>
      page.evaluate(() => (document.getElementById('audio-windhover') as HTMLAudioElement).paused),
    )
    .toBe(true);
  await page.locator('#stop').tap();
  await expect(page.locator('#player')).toBeHidden();
});
