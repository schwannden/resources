import {
  RESERVED_RESOURCE_IDS,
  isReservedResourceId,
  isValidResourceFolder,
  routePagesSchema,
  type LocalizedText,
  type ResourceManifest,
  type RoutePage,
} from './manifest';
import { DEFAULT_LOCALE, LOCALES, type Locale } from './site';
import { localizedPaths, stripSlashes } from './urls';

export const SEARCH_MIN_RESOURCES = 3;
export const FACET_MIN_RESOURCES = 2;

export interface ResourceInput {
  folder: string;
  manifest: ResourceManifest;
  /** Raw `pages` export from an optional routes.ts, or undefined when the file is absent. */
  routes?: unknown;
  hasPage: boolean;
  coverExists?: boolean;
}

export interface CatalogResource {
  id: string;
  folder: string;
  manifest: ResourceManifest;
  routes: RoutePage[];
  hasCover: boolean;
}

export interface FacetEntry {
  key: string;
  resources: CatalogResource[];
}

export interface LocaleCatalog {
  locale: Locale;
  resources: CatalogResource[];
  categories: FacetEntry[];
  tags: FacetEntry[];
  searchEnabled: boolean;
}

export interface Catalog {
  resources: CatalogResource[];
  byLocale: Record<Locale, LocaleCatalog>;
}

export class ResourceValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'ResourceValidationError';
  }
}

function issueSummary(issues: Array<{ path: PropertyKey[]; message: string }>): string {
  return issues
    .map((issue) => {
      const path = issue.path.length ? `${issue.path.map(String).join('.')}: ` : '';
      return `${path}${issue.message}`;
    })
    .join('; ');
}

function validateRoutes(folder: string, manifest: ResourceManifest, raw: unknown): RoutePage[] {
  if (raw === undefined) return [];
  const parsed = routePagesSchema.safeParse(raw);
  if (!parsed.success) {
    throw new ResourceValidationError(
      `Resource "${folder}" has an invalid routes.ts pages export: ${issueSummary(parsed.error.issues)}.`,
    );
  }
  for (const page of parsed.data) {
    for (const locale of LOCALES) {
      if (manifest.status === 'published' && !page.locales[locale]) {
        throw new ResourceValidationError(
          `Resource "${folder}" route "${page.path}" needs a "${locale}" title and description to publish.`,
        );
      }
      if (page.locales[locale] && !manifest.locales[locale]) {
        throw new ResourceValidationError(
          `Resource "${folder}" route "${page.path}" declares locale "${locale}" that resource.yaml does not provide.`,
        );
      }
    }
  }
  return parsed.data;
}

function validateResource(input: ResourceInput): CatalogResource {
  const { folder, manifest } = input;
  if (!isValidResourceFolder(folder)) {
    throw new ResourceValidationError(
      `Resource folder "${folder}" is invalid: use lowercase kebab-case (a-z, 0-9, single hyphens).`,
    );
  }
  if (isReservedResourceId(folder)) {
    throw new ResourceValidationError(
      `Resource "${folder}" uses a reserved path segment (${RESERVED_RESOURCE_IDS.join(', ')}).`,
    );
  }
  if (manifest.id !== folder) {
    throw new ResourceValidationError(
      `Resource folder "${folder}" does not match resource.yaml id "${manifest.id}".`,
    );
  }
  const routes = validateRoutes(folder, manifest, input.routes);
  if (manifest.status === 'published') {
    if (!input.hasPage) {
      throw new ResourceValidationError(
        `Resource "${folder}" is published but has no index.astro entry component.`,
      );
    }
    if (manifest.cover && input.coverExists === false) {
      throw new ResourceValidationError(
        `Resource "${folder}" cover file "${manifest.cover}" was not found under its assets directory.`,
      );
    }
  }
  return {
    id: manifest.id,
    folder,
    manifest,
    routes,
    hasCover: Boolean(manifest.cover) && input.coverExists !== false,
  };
}

function compareText(a: string, b: string): number {
  return a < b ? -1 : a > b ? 1 : 0;
}

function facetEntries(
  resources: CatalogResource[],
  valuesOf: (resource: CatalogResource) => string[],
): FacetEntry[] {
  const groups = new Map<string, CatalogResource[]>();
  for (const resource of resources) {
    for (const key of new Set(valuesOf(resource))) {
      const list = groups.get(key) ?? [];
      list.push(resource);
      groups.set(key, list);
    }
  }
  return [...groups.entries()]
    .filter(([, list]) => list.length >= FACET_MIN_RESOURCES)
    .map(([key, list]) => ({ key, resources: list }))
    .sort((a, b) => compareText(a.key, b.key));
}

export function buildCatalog(inputs: ResourceInput[]): Catalog {
  const folders = new Set<string>();
  const validated = inputs.map((input) => {
    if (folders.has(input.folder)) {
      throw new ResourceValidationError(`Duplicate resource folder "${input.folder}".`);
    }
    folders.add(input.folder);
    return validateResource(input);
  });

  const published = validated
    .filter((resource) => resource.manifest.status === 'published')
    .sort((a, b) => compareText(a.id, b.id));

  // Both editions have the same pages, so thresholds and membership are shared.
  const common = {
    resources: published,
    categories: facetEntries(published, (resource) =>
      resource.manifest.category ? [resource.manifest.category] : [],
    ),
    tags: facetEntries(published, (resource) => resource.manifest.tags ?? []),
    searchEnabled: published.length >= SEARCH_MIN_RESOURCES,
  };
  const byLocale = Object.fromEntries(
    LOCALES.map((locale) => [locale, { locale, ...common }]),
  ) as Record<Locale, LocaleCatalog>;

  return { resources: published, byLocale };
}

/** Path relative to the site origin without leading or trailing slashes. */
export function resourcePath(resourceId: string, relativePath: string): string {
  const clean = stripSlashes(relativePath);
  return clean ? `${resourceId}/${clean}` : resourceId;
}

export function resourceLocalePaths(
  resource: CatalogResource,
  relativePath: string,
): Record<Locale, string> {
  return localizedPaths(resourcePath(resource.id, relativePath));
}

export function resourcePageMeta(
  resource: CatalogResource,
  relativePath: string,
  locale: Locale,
): LocalizedText | undefined {
  const clean = stripSlashes(relativePath);
  if (!clean) return resource.manifest.locales[locale];
  return resource.routes.find((route) => route.path === clean)?.locales[locale];
}

export interface SiteRouteBase {
  logicalKey: string;
  href: string;
  param: string;
  locale: Locale;
  alternates: Partial<Record<Locale, string>>;
}

export interface ResourceSiteRoute extends SiteRouteBase {
  kind: 'resource';
  resourceId: string;
  relativePath: string;
}

export interface SearchSiteRoute extends SiteRouteBase {
  kind: 'search';
}

export interface CategoriesSiteRoute extends SiteRouteBase {
  kind: 'categories';
}

export interface TagsSiteRoute extends SiteRouteBase {
  kind: 'tags';
}

export interface CategorySiteRoute extends SiteRouteBase {
  kind: 'category';
  key: string;
}

export interface TagSiteRoute extends SiteRouteBase {
  kind: 'tag';
  key: string;
}

export type SiteRoute =
  | ResourceSiteRoute
  | SearchSiteRoute
  | CategoriesSiteRoute
  | TagsSiteRoute
  | CategorySiteRoute
  | TagSiteRoute;

type RouteDetails =
  | Pick<ResourceSiteRoute, 'kind' | 'resourceId' | 'relativePath'>
  | Pick<CategorySiteRoute | TagSiteRoute, 'kind' | 'key'>
  | Pick<SearchSiteRoute | CategoriesSiteRoute | TagsSiteRoute, 'kind'>;

export function buildSiteRoutes(catalog: Catalog): SiteRoute[] {
  const routes: SiteRoute[] = [];

  function add(path: string, logicalKey: string, details: RouteDetails) {
    const alternates = localizedPaths(path);
    for (const locale of LOCALES) {
      const href = alternates[locale];
      routes.push({ ...details, logicalKey, locale, href, param: stripSlashes(href), alternates });
    }
  }

  for (const resource of catalog.resources) {
    for (const relativePath of ['', ...resource.routes.map((route) => route.path)]) {
      add(
        resourcePath(resource.id, relativePath),
        `resource:${resource.id}:${relativePath || 'root'}`,
        { kind: 'resource', resourceId: resource.id, relativePath },
      );
    }
  }
  const { searchEnabled, categories, tags } = catalog.byLocale[DEFAULT_LOCALE];
  if (searchEnabled) add('search', 'search', { kind: 'search' });
  if (categories.length) add('categories', 'categories', { kind: 'categories' });
  for (const { key } of categories) {
    add(`categories/${key}`, `category:${key}`, { kind: 'category', key });
  }
  if (tags.length) add('tags', 'tags', { kind: 'tags' });
  for (const { key } of tags) {
    add(`tags/${key}`, `tag:${key}`, { kind: 'tag', key });
  }

  routes.sort((a, b) => compareText(a.href, b.href));
  const hrefs = new Set<string>();
  for (const route of routes) {
    if (hrefs.has(route.href))
      throw new ResourceValidationError(`Duplicate site route: ${route.href}`);
    hrefs.add(route.href);
  }
  return routes;
}

export interface SitemapEntry {
  href: string;
  alternates: Partial<Record<Locale, string>>;
}

export const HOME_PATHS = localizedPaths('');

export function buildSitemapEntries(catalog: Catalog): SitemapEntry[] {
  const entries: SitemapEntry[] = LOCALES.map((locale) => ({
    href: HOME_PATHS[locale],
    alternates: HOME_PATHS,
  }));
  for (const route of buildSiteRoutes(catalog)) {
    if (route.kind === 'search') continue;
    entries.push({ href: route.href, alternates: route.alternates });
  }
  entries.sort((a, b) => compareText(a.href, b.href));
  const seen = new Set<string>();
  for (const entry of entries) {
    if (seen.has(entry.href))
      throw new ResourceValidationError(`Duplicate sitemap URL: ${entry.href}`);
    seen.add(entry.href);
  }
  return entries;
}

export function findFacet(
  localeCatalog: LocaleCatalog,
  kind: 'categories' | 'tags',
  key: string,
): FacetEntry | undefined {
  return localeCatalog[kind].find((entry) => entry.key === key);
}

export function getResource(catalog: Catalog, id: string): CatalogResource | undefined {
  return catalog.resources.find((resource) => resource.id === id);
}
