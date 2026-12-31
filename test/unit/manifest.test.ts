import { describe, expect, it } from 'vitest';
import {
  COVER_PATH_PATTERN,
  isReservedResourceId,
  isValidResourceFolder,
  manifestSchema,
  routePagesSchema,
} from '../../src/lib/manifest';

const validManifest = {
  schema_version: 1,
  id: 'sample-resource',
  type: 'collection',
  layout: 'standalone',
  status: 'published',
  category: 'literature',
  tags: ['poetry', 'notes'],
  cover: './assets/cover.webp',
  locales: {
    'zh-TW': { title: '範例資源', description: '一段簡短的繁體中文描述。' },
    en: { title: 'Sample Resource', description: 'A short English description.' },
  },
};

describe('manifestSchema', () => {
  it('accepts the documented manifest shape', () => {
    const parsed = manifestSchema.parse(validManifest);
    expect(parsed.id).toBe('sample-resource');
    expect(parsed.locales.en?.title).toBe('Sample Resource');
  });

  it('allows a draft to have a single locale without a cover, category or tags', () => {
    const parsed = manifestSchema.parse({
      schema_version: 1,
      id: 'zh-only',
      type: 'application',
      layout: 'immersive',
      status: 'draft',
      locales: { 'zh-TW': { title: '只有中文', description: '只有中文的描述。' } },
    });
    expect(parsed.locales.en).toBeUndefined();
    expect(parsed.cover).toBeUndefined();
    expect(parsed.tags).toBeUndefined();
  });

  it('requires both languages to publish', () => {
    for (const locale of ['zh-TW', 'en'] as const) {
      const locales = { [locale]: validManifest.locales[locale] };
      expect(() => manifestSchema.parse({ ...validManifest, locales })).toThrow(
        /both zh-TW and en/,
      );
      expect(manifestSchema.safeParse({ ...validManifest, status: 'draft', locales }).success).toBe(
        true,
      );
    }
  });

  it('rejects unknown fields, wrong schema_version and invalid enums', () => {
    expect(manifestSchema.safeParse({ ...validManifest, extra: true }).success).toBe(false);
    expect(manifestSchema.safeParse({ ...validManifest, schema_version: 2 }).success).toBe(false);
    expect(manifestSchema.safeParse({ ...validManifest, type: 'game' }).success).toBe(false);
    expect(manifestSchema.safeParse({ ...validManifest, layout: 'full' }).success).toBe(false);
    expect(manifestSchema.safeParse({ ...validManifest, status: 'archived' }).success).toBe(false);
  });

  it('rejects empty locales, missing descriptions and non-kebab ids and tags', () => {
    expect(manifestSchema.safeParse({ ...validManifest, locales: {} }).success).toBe(false);
    expect(
      manifestSchema.safeParse({
        ...validManifest,
        locales: { en: { title: 'Title', description: '' } },
      }).success,
    ).toBe(false);
    expect(manifestSchema.safeParse({ ...validManifest, id: 'Sample_Resource' }).success).toBe(
      false,
    );
    expect(manifestSchema.safeParse({ ...validManifest, tags: ['Poetry'] }).success).toBe(false);
    expect(manifestSchema.safeParse({ ...validManifest, tags: ['poetry', 'poetry'] }).success).toBe(
      false,
    );
    expect(
      manifestSchema.safeParse({
        ...validManifest,
        tags: Array.from({ length: 13 }, (_, index) => `tag-${index}`),
      }).success,
    ).toBe(false);
  });

  it('requires covers to be relative ./assets/ image paths', () => {
    for (const bad of [
      '/assets/cover.png',
      '../cover.png',
      './cover.png',
      './assets/../secret.png',
      './assets/cover.gif',
      'https://example.com/cover.png',
      './assets/cover.svg.exe',
    ]) {
      expect(COVER_PATH_PATTERN.test(bad), bad).toBe(false);
    }
    for (const good of [
      './assets/cover.webp',
      './assets/covers/2026/cover.PNG',
      './assets/cover.jpeg',
      './assets/map.svg',
    ]) {
      expect(COVER_PATH_PATTERN.test(good), good).toBe(true);
    }
  });
});

describe('routePagesSchema', () => {
  const validPage = {
    path: 'chapters/first-light',
    locales: {
      'zh-TW': { title: '第一道晨光', description: '描述' },
      en: { title: 'First Light', description: 'Description' },
    },
  };

  it('parses draft nested paths before checking publication status', () => {
    const parsed = routePagesSchema.parse([
      validPage,
      {
        path: 'chapters/first-light/marginalia',
        locales: { en: { title: 'Marginalia', description: 'Notes' } },
      },
    ]);
    expect(parsed).toHaveLength(2);
  });

  it('rejects the resource root, non-nested paths, duplicate paths and unknown keys', () => {
    expect(routePagesSchema.safeParse([{ ...validPage, path: '' }]).success).toBe(false);
    expect(routePagesSchema.safeParse([{ ...validPage, path: '/chapters' }]).success).toBe(false);
    expect(routePagesSchema.safeParse([{ ...validPage, path: 'Chapters/First' }]).success).toBe(
      false,
    );
    expect(routePagesSchema.safeParse([{ ...validPage, path: 'chapters/' }]).success).toBe(false);
    expect(routePagesSchema.safeParse([validPage, validPage]).success).toBe(false);
    expect(routePagesSchema.safeParse([{ ...validPage, extra: true }]).success).toBe(false);
    expect(routePagesSchema.safeParse([{ ...validPage, locales: {} }]).success).toBe(false);
  });
});

describe('folder helpers', () => {
  it('identifies valid and reserved resource folders', () => {
    expect(isValidResourceFolder('poetry')).toBe(true);
    expect(isValidResourceFolder('field-notes-2')).toBe(true);
    expect(isValidResourceFolder('Bad_Slug')).toBe(false);
    expect(isValidResourceFolder('Upper')).toBe(false);
    expect(isValidResourceFolder('-leading')).toBe(false);
    expect(isReservedResourceId('en')).toBe(true);
    expect(isReservedResourceId('search')).toBe(true);
    expect(isReservedResourceId('index')).toBe(true);
    expect(isValidResourceFolder('3d-viewer')).toBe(true);
    expect(isReservedResourceId('poetry')).toBe(false);
  });
});
