import {
  RESERVED_RESOURCE_IDS,
  isReservedResourceId,
  isValidResourceFolder,
  routePagesSchema,
  type LocalizedText,
  type ResourceManifest,
  type RoutePage,
} from './manifest';
import { LOCALES, type Locale } from './site';
import { localizePath, stripSlashes } from './urls';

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

  const seenHrefs = new Set<string>();
  for (const resource of published) {
    const relativePaths = ['', ...resource.routes.map((route) => route.path)];
    for (const relativePath of relativePaths) {
      const localized = resourceLocalePaths(resource, relativePath);
      for (const locale of LOCALES) {
        const href = localized[locale];
        if (!href) continue;
        if (seenHrefs.has(href)) {
          throw new ResourceValidationError(`Duplicate resource URL: ${href}.`);
        }
        seenHrefs.add(href);
      }
    }
  }

  const byLocale = Object.fromEntries(
    LOCALES.map((locale) => {
      const resources = published.filter((resource) => resource.manifest.locales[locale]);
      const localeCatalog: LocaleCatalog = {
        locale,
        resources,
        categories: facetEntries(resources, (resource) =>
          resource.manifest.category ? [resource.manifest.category] : [],
        ),
        tags: facetEntries(resources, (resource) => resource.manifest.tags ?? []),
        searchEnabled: resources.length >= SEARCH_MIN_RESOURCES,
      };
      return [locale, localeCatalog];
    }),
  ) as Record<Locale, LocaleCatalog>;

  return { resources: published, byLocale };
}

/** Path relative to the site origin without leading or trailing slashes. */
export function resourcePath(resourceId: string, relativePath: string): string {
  const clean = stripSlashes(relativePath);
  return clean ? `${resourceId}/${clean}` : resourceId;
}

/**
 * Localized href paths for one page of a resource. Root pages exist in every
 * manifest locale; nested pages only in the locales declared by routes.ts.
 */
export function resourceLocalePaths(
  resource: CatalogResource,
  relativePath: string,
): Partial<Record<Locale, string>> {
  const clean = stripSlashes(relativePath);
  const meta: Partial<Record<Locale, LocalizedText>> = clean
    ? (resource.routes.find((route) => route.path === clean)?.locales ?? {})
    : resource.manifest.locales;
  const paths: Partial<Record<Locale, string>> = {};
  for (const locale of LOCALES) {
    if (meta[locale]) paths[locale] = localizePath(locale, resourcePath(resource.id, clean));
  }
  return paths;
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

function makeRoute(
  base: { kind: SiteRoute['kind']; logicalKey: string; locale: Locale },
  href: string,
  alternates: Partial<Record<Locale, string>>,
  extra: Record<string, string> = {},
): SiteRoute {
  return {
    ...base,
    ...extra,
    href,
    param: stripSlashes(href),
    alternates,
  } as SiteRoute;
}

function localizedRoutes(
  kind: SiteRoute['kind'],
  logicalKey: string,
  path: string,
  locales: Locale[],
  extra: Record<string, string> = {},
): SiteRoute[] {
  const alternates: Partial<Record<Locale, string>> = {};
  for (const locale of locales) alternates[locale] = localizePath(locale, path);
  return locales.map((locale) =>
    makeRoute({ kind, logicalKey, locale }, localizePath(locale, path), alternates, extra),
  );
}

export function buildSiteRoutes(catalog: Catalog): SiteRoute[] {
  const routes: SiteRoute[] = [];

  for (const resource of catalog.resources) {
    const relativePaths = ['', ...resource.routes.map((route) => route.path)];
    for (const relativePath of relativePaths) {
      const alternates = resourceLocalePaths(resource, relativePath);
      const locales = LOCALES.filter((locale) => alternates[locale]);
      routes.push(
        ...localizedRoutes(
          'resource',
          `resource:${resource.id}:${relativePath || 'root'}`,
          resourcePath(resource.id, relativePath),
          locales,
          { resourceId: resource.id, relativePath },
        ),
      );
    }
  }

  const searchLocales = LOCALES.filter((locale) => catalog.byLocale[locale].searchEnabled);
  routes.push(...localizedRoutes('search', 'search', 'search', searchLocales));

  const categoriesLocales = LOCALES.filter((locale) => catalog.byLocale[locale].categories.length);
  routes.push(...localizedRoutes('categories', 'categories', 'categories', categoriesLocales));

  const categoryKeys = [
    ...new Set(
      LOCALES.flatMap((locale) => catalog.byLocale[locale].categories.map((entry) => entry.key)),
    ),
  ].sort(compareText);
  for (const key of categoryKeys) {
    const locales = LOCALES.filter((locale) =>
      catalog.byLocale[locale].categories.some((entry) => entry.key === key),
    );
    routes.push(
      ...localizedRoutes('category', `category:${key}`, `categories/${key}`, locales, { key }),
    );
  }

  const tagsLocales = LOCALES.filter((locale) => catalog.byLocale[locale].tags.length);
  routes.push(...localizedRoutes('tags', 'tags', 'tags', tagsLocales));

  const tagKeys = [
    ...new Set(
      LOCALES.flatMap((locale) => catalog.byLocale[locale].tags.map((entry) => entry.key)),
    ),
  ].sort(compareText);
  for (const key of tagKeys) {
    const locales = LOCALES.filter((locale) =>
      catalog.byLocale[locale].tags.some((entry) => entry.key === key),
    );
    routes.push(...localizedRoutes('tag', `tag:${key}`, `tags/${key}`, locales, { key }));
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

export const HOME_PATHS: Partial<Record<Locale, string>> = {
  'zh-TW': localizePath('zh-TW', ''),
  en: localizePath('en', ''),
};

export function buildSitemapEntries(catalog: Catalog): SitemapEntry[] {
  const entries: SitemapEntry[] = [
    { href: HOME_PATHS['zh-TW']!, alternates: HOME_PATHS },
    { href: HOME_PATHS.en!, alternates: HOME_PATHS },
  ];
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
