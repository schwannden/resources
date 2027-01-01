import { expect, type Page } from '@playwright/test';

export const FIXTURE_URL = 'http://127.0.0.1:4322';
export const GA_URL = 'http://127.0.0.1:4323';
export const ORIGIN = 'https://resources.schwannden.com';

export async function guardExternal(page: Page): Promise<string[]> {
  const external: string[] = [];
  await page.route('**/*', async (route) => {
    const url = new URL(route.request().url());
    if (url.hostname === '127.0.0.1' || url.hostname === 'localhost') {
      await route.continue();
      return;
    }
    external.push(url.href);
    await route.fulfill({ status: 200, contentType: 'text/javascript', body: '/* blocked */' });
  });
  return external;
}

export async function expectNoOverflow(page: Page): Promise<void> {
  const overflow = await page.evaluate(() => {
    const width = document.documentElement.scrollWidth;
    return width - window.innerWidth;
  });
  expect(overflow, 'page must not overflow horizontally').toBeLessThanOrEqual(1);
}

export async function waitForReactHydration(page: Page, selector: string): Promise<void> {
  await page.waitForFunction((target) => {
    const element = document.querySelector(target);
    return element !== null && Object.keys(element).some((key) => key.startsWith('__react'));
  }, selector);
}

export async function dataLayerEntries(page: Page): Promise<unknown[][]> {
  return page.evaluate(() => {
    const dataLayer =
      (window as unknown as { dataLayer?: unknown[] }).dataLayer ?? ([] as unknown[]);
    return dataLayer
      .filter((entry) => entry !== null && typeof entry === 'object' && 'length' in entry)
      .map((entry) => Array.from(entry as ArrayLike<unknown>));
  });
}
