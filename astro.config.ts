import { defineConfig } from 'astro/config';
import react from '@astrojs/react';
import tailwindcss from '@tailwindcss/vite';
import resourcePipeline from './src/integrations/resource-pipeline';
import { DEFAULT_LOCALE, LOCALES, SITE_ORIGIN } from './src/lib/site';

export default defineConfig({
  site: SITE_ORIGIN,
  i18n: {
    defaultLocale: DEFAULT_LOCALE,
    locales: [...LOCALES],
    routing: { prefixDefaultLocale: false },
  },
  output: 'static',
  prerenderConflictBehavior: 'error',
  trailingSlash: 'always',
  build: { format: 'directory' },
  outDir: process.env.ASTRO_OUT_DIR ?? './dist',
  publicDir: process.env.ASTRO_PUBLIC_DIR ?? './public',
  devToolbar: { enabled: false },
  integrations: [react(), resourcePipeline()],
  vite: {
    plugins: [tailwindcss()],
  },
});
