import type { ImageMetadata } from 'astro';
import {
  getResource,
  resourceLocalePaths,
  resourcePageMeta,
  type Catalog,
  type CatalogResource,
} from './catalog';
import { messages } from './messages';
import { localeSwitchLink, type LocaleSwitchLink } from './navigation';
import { defaultOgImage, resourceOgImage } from './og-image';
import { getCoverImage, loadCatalog } from './registry';
import { buildSeo, pageTitle, type Seo } from './seo';
import type { Locale } from './site';
import { resourceJsonLd } from './structured-data';
import { localizePath, stripSlashes } from './urls';

export interface ResourceCrumb {
  label: string;
  href?: string;
}

export interface ResourceSubnavItem {
  label: string;
  href: string;
  current: boolean;
}

/** Build-time props shared by every app, including full-page readers. */
export interface ResourceProps {
  locale: Locale;
  path: string;
  title: string;
  homeHref: string;
  language: LocaleSwitchLink;
}

export function resourceProps(page: ResolvedResourcePage): ResourceProps {
  return {
    locale: page.locale,
    path: page.relativePath,
    title: page.title,
    homeHref: localizePath(page.locale, ''),
    language: localeSwitchLink(page.seo, page.locale),
  };
}

export interface ResolvedResourcePage {
  catalog: Catalog;
  resource: CatalogResource;
  locale: Locale;
  relativePath: string;
  isNested: boolean;
  title: string;
  description: string;
  canonicalPath: string;
  alternates: Partial<Record<Locale, string>>;
  seo: Seo;
  cover?: ImageMetadata;
  coverAlt?: string;
  crumbs: ResourceCrumb[];
  subnav: ResourceSubnavItem[];
}

export async function resolveResourcePage(
  resourceId: string,
  locale: Locale,
  relativePath: string,
): Promise<ResolvedResourcePage> {
  const catalog = await loadCatalog();
  const resource = getResource(catalog, resourceId);
  if (!resource) throw new Error(`Unknown resource "${resourceId}".`);
  const clean = stripSlashes(relativePath);
  const meta = resourcePageMeta(resource, clean, locale);
  if (!meta) {
    throw new Error(`Resource "${resourceId}" has no "${locale}" content at path "${clean}".`);
  }
  const alternates = resourceLocalePaths(resource, clean);
  const canonicalPath = alternates[locale];
  if (!canonicalPath) {
    throw new Error(`Resource "${resourceId}" has no "${locale}" route at path "${clean}".`);
  }
  const isNested = clean !== '';
  const cover = getCoverImage(resource.id);
  const coverAlt = cover ? messages[locale].coverAlt(meta.title) : undefined;
  const rootMeta = resource.manifest.locales[locale];
  if (!rootMeta) throw new Error(`Resource "${resourceId}" has no "${locale}" root content.`);
  const seo = buildSeo({
    locale,
    title: pageTitle(meta.title, locale),
    description: meta.description,
    canonicalPath,
    alternates,
    type: isNested ? 'article' : 'website',
    image:
      resourceOgImage(resource.id, locale, rootMeta.title) ??
      (cover
        ? {
            path: cover.src,
            alt: coverAlt ?? meta.title,
            width: cover.width,
            height: cover.height,
          }
        : defaultOgImage(locale)),
    jsonLd: resourceJsonLd({
      locale,
      name: meta.title,
      description: meta.description,
      canonicalPath,
      type: resource.manifest.type,
      nested: isNested,
    }),
  });

  const rootHref = localizePath(locale, resource.id);
  const nestedPages = resource.routes;

  const subnav: ResourceSubnavItem[] = [
    {
      label: messages[locale].resourceOverview,
      href: rootHref,
      current: !isNested,
    },
    ...nestedPages.map((route) => ({
      label: route.locales[locale]!.title,
      href: localizePath(locale, `${resource.id}/${route.path}`),
      current: route.path === clean,
    })),
  ];

  const crumbs: ResourceCrumb[] = [
    { label: messages[locale].breadcrumbHome, href: localizePath(locale, '') },
  ];
  if (isNested) {
    crumbs.push({ label: rootMeta.title, href: rootHref });
    const segments = clean.split('/');
    for (let length = 1; length < segments.length; length += 1) {
      const prefix = segments.slice(0, length).join('/');
      const ancestor = resource.routes.find((route) => route.path === prefix);
      const ancestorMeta = ancestor?.locales[locale];
      if (ancestorMeta) {
        crumbs.push({
          label: ancestorMeta.title,
          href: localizePath(locale, `${resource.id}/${prefix}`),
        });
      }
    }
  }
  crumbs.push({ label: meta.title });

  return {
    catalog,
    resource,
    locale,
    relativePath: clean,
    isNested,
    title: meta.title,
    description: meta.description,
    canonicalPath,
    alternates,
    seo,
    ...(cover ? { cover, coverAlt } : {}),
    crumbs,
    subnav,
  };
}

export async function resourceStaticPaths(resourceId: string) {
  const catalog = await loadCatalog();
  const resource = getResource(catalog, resourceId);
  if (!resource) throw new Error(`Unknown resource "${resourceId}".`);
  // An undefined rest parameter renders the root of the same isolated app.
  return [undefined, ...resource.routes.map((route) => route.path)].map((subpath) => ({
    params: { subpath },
  }));
}
