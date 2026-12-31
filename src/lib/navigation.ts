import type { LocaleCatalog } from './catalog';
import { messages } from './messages';
import type { Seo } from './seo';
import { otherLocale, type Locale } from './site';
import { localizePath } from './urls';

export type NavKey = 'home' | 'search' | 'categories' | 'tags' | 'resource';

export interface NavLink {
  key: NavKey;
  label: string;
  href: string;
}

export interface LocaleSwitchLink {
  href: string;
  label: string;
  lang: Locale;
  hreflang: Locale;
}

export function buildNavLinks(localeCatalog: LocaleCatalog): NavLink[] {
  const { locale } = localeCatalog;
  const copy = messages[locale];
  const links: NavLink[] = [{ key: 'home', label: copy.home, href: localizePath(locale, '') }];
  if (localeCatalog.searchEnabled) {
    links.push({ key: 'search', label: copy.search, href: localizePath(locale, 'search') });
  }
  if (localeCatalog.categories.length > 0) {
    links.push({
      key: 'categories',
      label: copy.categories,
      href: localizePath(locale, 'categories'),
    });
  }
  if (localeCatalog.tags.length > 0) {
    links.push({ key: 'tags', label: copy.tags, href: localizePath(locale, 'tags') });
  }
  return links;
}

/** Uses the translated page when it exists, otherwise the other locale home. */
export function localeSwitchLink(seo: Seo, locale: Locale): LocaleSwitchLink {
  const target = otherLocale(locale);
  const alternate = seo.alternates.find((link) => link.hreflang === target);
  const href = alternate ? new URL(alternate.href).pathname : localizePath(target, '');
  return { href, label: target === 'en' ? 'English' : '中文', lang: target, hreflang: target };
}
