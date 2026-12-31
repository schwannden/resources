import { buildSitemapEntries, type Catalog } from './catalog';
import { buildAlternates } from './seo';
import { SITE_ORIGIN } from './site';
import { absoluteUrl } from './urls';

export function escapeXml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

export function renderSitemapXml(catalog: Catalog, origin: string = SITE_ORIGIN): string {
  const entries = buildSitemapEntries(catalog);
  const urls = entries
    .map((entry) => {
      const loc = escapeXml(absoluteUrl(origin, entry.href));
      const links = buildAlternates(entry.alternates, origin)
        .map(
          (alternate) =>
            `    <xhtml:link rel="alternate" hreflang="${escapeXml(alternate.hreflang)}" href="${escapeXml(alternate.href)}" />`,
        )
        .join('\n');
      return `  <url>\n    <loc>${loc}</loc>\n${links}\n  </url>`;
    })
    .join('\n');
  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">',
    urls,
    '</urlset>',
    '',
  ].join('\n');
}

export function renderRobotsTxt(origin: string = SITE_ORIGIN): string {
  const sitemap = escapeXml(absoluteUrl(origin, '/sitemap.xml'));
  return ['User-agent: *', 'Allow: /', '', `Sitemap: ${sitemap}`, ''].join('\n');
}
