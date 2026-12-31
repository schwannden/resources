import type { ResourceManifest } from './manifest';
import type { Locale } from './site';

type LocalizedLabel = Record<Locale, string>;

const CATEGORY_LABELS: Record<string, LocalizedLabel> = {
  literature: { 'zh-TW': '文學', en: 'Literature' },
  poetry: { 'zh-TW': '詩歌', en: 'Poetry' },
  tools: { 'zh-TW': '工具', en: 'Tools' },
  notes: { 'zh-TW': '筆記', en: 'Notes' },
  music: { 'zh-TW': '音樂', en: 'Music' },
  art: { 'zh-TW': '藝術', en: 'Art' },
  history: { 'zh-TW': '歷史', en: 'History' },
  science: { 'zh-TW': '科學', en: 'Science' },
  essays: { 'zh-TW': '隨筆', en: 'Essays' },
  translation: { 'zh-TW': '翻譯', en: 'Translation' },
  language: { 'zh-TW': '語言', en: 'Language' },
  design: { 'zh-TW': '設計', en: 'Design' },
  reference: { 'zh-TW': '參考', en: 'Reference' },
};

const TAG_LABELS: Record<string, LocalizedLabel> = {
  poetry: { 'zh-TW': '詩歌', en: 'Poetry' },
  literature: { 'zh-TW': '文學', en: 'Literature' },
  reading: { 'zh-TW': '閱讀', en: 'Reading' },
  notes: { 'zh-TW': '筆記', en: 'Notes' },
  audio: { 'zh-TW': '聲音', en: 'Audio' },
  interactive: { 'zh-TW': '互動', en: 'Interactive' },
  bilingual: { 'zh-TW': '雙語', en: 'Bilingual' },
  classic: { 'zh-TW': '經典', en: 'Classic' },
  translation: { 'zh-TW': '翻譯', en: 'Translation' },
  reference: { 'zh-TW': '參考', en: 'Reference' },
  history: { 'zh-TW': '歷史', en: 'History' },
  language: { 'zh-TW': '語言', en: 'Language' },
};

const TYPE_LABELS: Record<ResourceManifest['type'], LocalizedLabel> = {
  application: { 'zh-TW': '應用', en: 'Application' },
  widget: { 'zh-TW': '小工具', en: 'Widget' },
  collection: { 'zh-TW': '選集', en: 'Collection' },
  document: { 'zh-TW': '文件', en: 'Document' },
  external: { 'zh-TW': '外部連結', en: 'External link' },
  download: { 'zh-TW': '下載', en: 'Download' },
};

/** Fallback for keys without a curated label: never invent a translation. */
function fallbackLabel(key: string, locale: Locale): string {
  if (locale === 'en') {
    return key
      .split('-')
      .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
      .join(' ');
  }
  return key;
}

export function categoryLabel(key: string, locale: Locale): string {
  return CATEGORY_LABELS[key]?.[locale] ?? fallbackLabel(key, locale);
}

export function tagLabel(key: string, locale: Locale): string {
  return TAG_LABELS[key]?.[locale] ?? fallbackLabel(key, locale);
}

export function typeLabel(type: ResourceManifest['type'], locale: Locale): string {
  return TYPE_LABELS[type][locale];
}
