import type { APIRoute } from 'astro';
import { renderSitemapXml } from '../lib/feeds';
import { loadCatalog } from '../lib/registry';

export const GET: APIRoute = async () => {
  const catalog = await loadCatalog();
  return new Response(renderSitemapXml(catalog), {
    headers: { 'Content-Type': 'application/xml; charset=utf-8' },
  });
};
