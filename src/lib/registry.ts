import type { ImageMetadata } from 'astro';
import { getCollection, type CollectionEntry } from 'astro:content';
import { covers, pages, routes } from 'virtual:resource-modules';
import { buildCatalog, type Catalog } from './catalog';
import type { ResourceManifest } from './manifest';

export async function loadCatalog(): Promise<Catalog> {
  const entries: CollectionEntry<'resources'>[] = await getCollection('resources');
  const inputs = await Promise.all(
    entries.map(async (entry) => {
      const folder = entry.id;
      const manifest = entry.data as ResourceManifest;
      const loadRoutes = routes[folder];
      const routeModule = loadRoutes ? await loadRoutes() : undefined;
      return {
        folder,
        manifest,
        routes: routeModule ? (routeModule.pages ?? null) : undefined,
        hasPage: Boolean(pages[folder]),
        coverExists: manifest.cover ? Boolean(covers[manifest.id]) : undefined,
      };
    }),
  );
  return buildCatalog(inputs);
}

export function getCoverImage(id: string): ImageMetadata | undefined {
  return covers[id];
}
