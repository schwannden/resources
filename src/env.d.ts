/// <reference types="astro/client" />

declare module 'virtual:resource-modules' {
  import type { ImageMetadata } from 'astro';

  export const pages: Record<string, boolean>;
  export const routes: Record<string, () => Promise<{ pages?: unknown }>>;
  export const covers: Record<string, ImageMetadata>;
}
