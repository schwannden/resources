type FixtureLocale = 'zh-TW' | 'en';

interface FixtureRoutePage {
  path: string;
  locales: Record<FixtureLocale, { title: string; description: string }>;
}

export const pages = [
  {
    path: 'chapters/first-light',
    locales: {
      'zh-TW': {
        title: '第一道晨光',
        description: '從一行詩的停頓開始，讀見聲音如何落在紙上。',
      },
      en: {
        title: 'First Light',
        description: 'Beginning with a pause in a line, notice how sound settles on the page.',
      },
    },
  },
  {
    path: 'chapters/first-light/marginalia',
    locales: {
      'zh-TW': {
        title: '頁邊札記',
        description: '重讀時用鉛筆寫在頁邊的筆記。',
      },
      en: {
        title: 'Marginalia',
        description: 'Notes pencilled in the margin after a second reading.',
      },
    },
  },
] satisfies FixtureRoutePage[];
