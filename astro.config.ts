import { defineConfig } from 'astro/config';
import react from '@astrojs/react';
import tailwindcss from '@tailwindcss/vite';
import resourcePipeline from './src/integrations/resource-pipeline';

export default defineConfig({
  site: 'https://resources.schwannden.com',
  output: 'static',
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
