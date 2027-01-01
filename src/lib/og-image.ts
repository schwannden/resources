import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { messages } from './messages';
import type { SeoImageInput } from './seo';
import { SITE_NAME, socialFile, type Locale } from './site';

export function defaultOgImage(locale: Locale): SeoImageInput {
  return {
    path: `/${socialFile(locale)}`,
    alt: messages[locale].siteOgAlt,
    width: 1200,
    height: 630,
  };
}

// A published app can supply a localized preview without changing its directory cover.
export function resourceOgImage(
  id: string,
  locale: Locale,
  title: string,
): SeoImageInput | undefined {
  const file = `assets/${id}/${socialFile(locale)}`;
  if (!existsSync(join(process.env.ASTRO_PUBLIC_DIR ?? 'public', file))) return;
  return { path: `/${file}`, alt: `${title} · ${SITE_NAME[locale]}`, width: 1200, height: 630 };
}
