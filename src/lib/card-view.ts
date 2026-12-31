import type { Catalog, CatalogResource } from './catalog';
import { messages } from './messages';
import type { Locale } from './site';
import { categoryLabel, tagLabel, typeLabel } from './taxonomy';
import { localizePath } from './urls';

export interface CardFacet {
  key: string;
  label: string;
  href?: string;
}

export interface ResourceCardData {
  id: string;
  href: string;
  title: string;
  description: string;
  typeLabel: string;
  category?: CardFacet;
  tags: CardFacet[];
}

export interface SearchItem extends ResourceCardData {
  cover?: { src: string; width: number; height: number; alt: string };
}

function facetHref(
  catalog: Catalog,
  locale: Locale,
  kind: 'categories' | 'tags',
  key: string,
): string | undefined {
  const enabled = catalog.byLocale[locale][kind].some((entry) => entry.key === key);
  return enabled ? localizePath(locale, `${kind}/${key}`) : undefined;
}

export function resourceCardData(
  catalog: Catalog,
  resource: CatalogResource,
  locale: Locale,
): ResourceCardData {
  const localized = resource.manifest.locales[locale];
  if (!localized) throw new Error(`Resource "${resource.id}" has no "${locale}" metadata.`);
  const categoryKey = resource.manifest.category;
  return {
    id: resource.id,
    href: localizePath(locale, resource.id),
    title: localized.title,
    description: localized.description,
    typeLabel: typeLabel(resource.manifest.type, locale),
    ...(categoryKey
      ? {
          category: {
            key: categoryKey,
            label: categoryLabel(categoryKey, locale),
            href: facetHref(catalog, locale, 'categories', categoryKey),
          },
        }
      : {}),
    tags: (resource.manifest.tags ?? []).map((key) => ({
      key,
      label: tagLabel(key, locale),
      href: facetHref(catalog, locale, 'tags', key),
    })),
  };
}

export function buildSearchItems(
  catalog: Catalog,
  locale: Locale,
  coverOf: (id: string) => { src: string; width: number; height: number } | undefined,
): SearchItem[] {
  return catalog.byLocale[locale].resources.map((resource) => {
    const data = resourceCardData(catalog, resource, locale);
    const cover = coverOf(resource.id);
    return {
      ...data,
      ...(cover ? { cover: { ...cover, alt: messages[locale].coverAlt(data.title) } } : {}),
    };
  });
}
