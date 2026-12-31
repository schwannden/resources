import { expect, test, type Page } from '@playwright/test';

test.use({ viewport: { width: 1280, height: 800 }, hasTouch: false, isMobile: false });

async function waitForRecording(page: Page, audioId: string) {
  await expect
    .poll(() =>
      page.evaluate((id) => {
        const audio = document.getElementById(id) as HTMLAudioElement;
        return Number.isFinite(audio.duration) && audio.duration > 10;
      }, audioId),
    )
    .toBe(true);
  await expect
    .poll(() =>
      page.evaluate(() => Number(document.getElementById('seekbar')!.getAttribute('max'))),
    )
    .toBeGreaterThan(10);
}

async function citationAligned(page: Page, id: string) {
  return page.evaluate((elementId) => {
    const element = document.getElementById(elementId);
    if (!element) return false;
    const header = document.getElementById('head')?.offsetHeight ?? 0;
    const top = element.getBoundingClientRect().top;
    const offset = top - header;
    // The last section can be shorter than the viewport with the runner's fonts.
    const atEnd = document.documentElement.scrollHeight - scrollY - innerHeight <= 1;
    return offset >= 0 && top < innerHeight / 2 && (offset <= 40 || atEnd);
  }, id);
}

test('human reader credits appear on the poem, in the player and in recording metadata', async ({
  page,
}) => {
  await page.goto('/en/poetry/hopkins/the-windhover/');
  await expect(page.locator('#audio-windhover')).toHaveAttribute('data-reader', 'Michael Maggs');
  await expect(page.locator('.poemfoot')).toContainText('English reading by Michael Maggs');
  await page.locator('[data-track="windhover"]').first().click();
  await waitForRecording(page, 'audio-windhover');
  await expect(page.locator('#player')).toBeVisible();
  await expect(page.locator('#voice-credit')).toHaveText('Michael Maggs · English');
  await expect(page.locator('#to-poem')).toHaveText('The Windhover');
  await page.locator('#stop').click();
  await expect(page.locator('#player')).toBeHidden();

  await page.goto('/poetry/hopkins/the-windhover/');
  await expect(page.locator('.poemfoot')).toContainText('英語朗讀・麥可・馬格斯');
  await page.locator('[data-track="windhover"]').first().click();
  await waitForRecording(page, 'audio-windhover');
  await expect(page.locator('#voice-credit')).toHaveText('英語朗讀 · 麥可・馬格斯');
  await expect(page.locator('#to-poem')).toHaveText('風中的紅隼');
  await page.locator('#stop').click();

  await page.goto('/en/poetry/dickinson/hope-is-the-thing-with-feathers/');
  await expect(page.locator('#audio-hope')).toHaveAttribute('data-reader', 'Ann Simmons');
  const librivox = page.locator('.poemfoot a[href^="https://librivox.org/"]');
  await expect(librivox).toContainText('Read by Ann Simmons');
  await expect(librivox).toHaveAttribute('target', '_blank');
  await expect(librivox).toHaveAttribute('rel', /noopener/);
  await expect(librivox).toHaveAttribute('rel', /noreferrer/);
  await page.locator('[data-track="hope"]').first().click();
  await waitForRecording(page, 'audio-hope');
  await expect(page.locator('#voice-credit')).toHaveText('Ann Simmons · English');
  await page.locator('#stop').click();

  await page.goto('/poetry/dickinson/hope-is-the-thing-with-feathers/');
  await expect(page.locator('.poemfoot a[href^="https://librivox.org/"]')).toContainText(
    'Ann Simmons',
  );
  await page.locator('[data-track="hope"]').first().click();
  await waitForRecording(page, 'audio-hope');
  await expect(page.locator('#voice-credit')).toHaveText('英語 · Ann Simmons');
  await page.locator('#stop').click();
});

test('poem citations lead to the poet sources and open external references', async ({ page }) => {
  await page.goto('/en/poetry/dickinson/hope-is-the-thing-with-feathers/');
  const printText = page.locator('.poemfoot a[href="/en/poetry/dickinson/#ed-sources"]');
  await expect(printText).toContainText('Early print text');
  const sourceLink = page.locator('a.source-link');
  await expect(sourceLink).toHaveAttribute('href', '/en/poetry/dickinson/#ed-sources');
  await expect(sourceLink).toContainText('Edition, recording and sources');
  await sourceLink.click();
  await page.waitForURL(
    (url) => url.pathname === '/en/poetry/dickinson/' && url.hash === '#ed-sources',
  );
  await expect(page.locator('#ed-sources h2')).toHaveText('Behind the pages');
  await expect.poll(() => citationAligned(page, 'ed-sources')).toBe(true);
  await expect(page.locator('#ed-sources h2')).toBeInViewport({ ratio: 1 });
  const details = page.locator('#ed-sources details').first();
  await details.locator('summary').click();
  await expect.poll(() => details.evaluate((d) => (d as HTMLDetailsElement).open)).toBe(true);
  const citation = details.locator('a[href*="gutenberg.org"]').first();
  await expect(citation).toBeVisible();
  await expect(citation).toHaveAttribute('target', '_blank');
  await expect(citation).toHaveAttribute('rel', /noopener/);
  await expect(citation).toHaveAttribute('rel', /noreferrer/);

  // A Hopkins poem links to its source note, which opens with the cited references.
  await page.goto('/poetry/hopkins/the-windhover/');
  const hopkinsSource = page.locator('a.source-link');
  await expect(hopkinsSource).toContainText('版本、朗讀與出處');
  await expect(hopkinsSource).toHaveAttribute('href', '/poetry/hopkins/#ref-windhover');
  await hopkinsSource.click();
  await page.waitForURL(
    (url) => url.pathname === '/poetry/hopkins/' && url.hash === '#ref-windhover',
  );
  const note = page.locator('#ref-windhover');
  await expect.poll(() => note.evaluate((d) => (d as HTMLDetailsElement).open)).toBe(true);
  await expect.poll(() => citationAligned(page, 'ref-windhover')).toBe(true);
  const reference = note.locator('a[href^="https://archive.org/"]').first();
  await expect(reference).toBeVisible();
  await expect(reference).toHaveAttribute('target', '_blank');
  await expect(reference).toHaveAttribute('rel', /noopener/);
  await expect(reference).toHaveAttribute('rel', /noreferrer/);
  await expect(note.locator('a.back-to-text')).toHaveAttribute(
    'href',
    '/poetry/hopkins/the-windhover/',
  );
});
