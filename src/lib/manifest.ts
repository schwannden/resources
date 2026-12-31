import { z } from 'zod';
import { LOCALES } from './site.ts';

export const SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

/** Top-level routes a resource directory may not claim. */
export const RESERVED_RESOURCE_IDS = [
  'en',
  'tags',
  'categories',
  'search',
  'assets',
  '404',
  'sitemap',
  'robots',
  'pagefind',
  '_astro',
  'index',
] as const;

export const RESOURCE_TYPES = [
  'application',
  'widget',
  'collection',
  'document',
  'external',
  'download',
] as const;

export const RESOURCE_LAYOUTS = ['embedded', 'standalone', 'immersive'] as const;

export const RESOURCE_STATUSES = ['draft', 'published'] as const;

export const COVER_PATH_PATTERN =
  /^\.\/assets\/(?:[A-Za-z0-9][A-Za-z0-9._-]*\/)*[A-Za-z0-9][A-Za-z0-9._-]*\.(?:webp|png|jpe?g|avif|svg)$/i;

export const ROUTE_PATH_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*(?:\/[a-z0-9]+(?:-[a-z0-9]+)*)*$/;

export const localizedTextSchema = z
  .object({
    title: z.string().trim().min(1, 'title must not be empty').max(120),
    description: z.string().trim().min(1, 'description must not be empty').max(400),
  })
  .strict();

export type LocalizedText = z.infer<typeof localizedTextSchema>;

const localesSchema = z
  .object({
    'zh-TW': localizedTextSchema.optional(),
    en: localizedTextSchema.optional(),
  })
  .strict()
  .refine((value) => LOCALES.some((locale) => value[locale] !== undefined), {
    message: 'locales must include at least one complete locale entry (title and description)',
  });

export type ManifestLocales = z.infer<typeof localesSchema>;

export const manifestSchema = z
  .object({
    schema_version: z.literal(1),
    id: z.string().regex(SLUG_PATTERN, 'id must be lowercase kebab-case'),
    type: z.enum(RESOURCE_TYPES),
    layout: z.enum(RESOURCE_LAYOUTS),
    status: z.enum(RESOURCE_STATUSES),
    category: z.string().regex(SLUG_PATTERN, 'category must be lowercase kebab-case').optional(),
    tags: z
      .array(z.string().regex(SLUG_PATTERN, 'tags must be lowercase kebab-case'))
      .max(12)
      .refine((tags) => new Set(tags).size === tags.length, 'tags must not repeat')
      .optional(),
    cover: z
      .string()
      .regex(COVER_PATH_PATTERN, 'cover must be a relative ./assets/... image path')
      .optional(),
    locales: localesSchema,
  })
  .strict()
  .refine(
    ({ status, locales }) => status === 'draft' || LOCALES.every((locale) => locales[locale]),
    {
      path: ['locales'],
      message: 'Published resources require both zh-TW and en. Use draft while translating.',
    },
  );

export type ResourceManifest = z.infer<typeof manifestSchema>;

export const routePageSchema = z
  .object({
    path: z
      .string()
      .min(1, 'route path must be a nested path, not the resource root')
      .regex(
        ROUTE_PATH_PATTERN,
        'route path must be slash-separated lowercase kebab-case segments',
      ),
    locales: localesSchema,
  })
  .strict();

export type RoutePage = z.infer<typeof routePageSchema>;

export const routePagesSchema = z
  .array(routePageSchema)
  .refine(
    (pages) => new Set(pages.map((page) => page.path)).size === pages.length,
    'routes.ts pages must not repeat a path',
  );

/** Kebab-case folder names matching the manifest id. */
export function isValidResourceFolder(folder: string): boolean {
  return SLUG_PATTERN.test(folder);
}

export function isReservedResourceId(id: string): boolean {
  return (RESERVED_RESOURCE_IDS as readonly string[]).includes(id);
}
