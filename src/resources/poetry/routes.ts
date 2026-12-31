import poets from './content/poets.json';
import works from './content/works.json';

export type Locale = 'en' | 'zh-TW';
export type Work = (typeof works)[keyof typeof works];
export const readings = Object.entries(works);
export const workPath = (work: Work) => work.poet + '/' + work.slug;
export const url = (locale: Locale, path: string) =>
  (locale === 'en' ? '/en' : '') + '/poetry/' + (path ? path + '/' : '');

function page(path: string, item: (typeof poets)[keyof typeof poets], by?: typeof poets.herbert) {
  return {
    path,
    locales: {
      'zh-TW': { title: item.zh + (by ? ' · ' + by.zh : ''), description: item.summaryZh },
      en: { title: item.en + (by ? ' · ' + by.en : ''), description: item.summaryEn },
    },
  };
}

export const pages = [
  ...Object.entries(poets).map(([poet, info]) => page(poet, info)),
  ...readings.map(([, work]) => page(workPath(work), work, poets[work.poet as keyof typeof poets])),
];
