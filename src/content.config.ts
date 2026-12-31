import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { manifestSchema } from './lib/manifest';

const resourcesBase = process.env.RESOURCES_DIR ?? './src/resources';

const resources = defineCollection({
  loader: glob({
    pattern: '*/resource.yaml',
    base: resourcesBase,
    generateId: ({ entry }) => entry.replace(/\/resource\.yaml$/, ''),
  }),
  schema: manifestSchema,
});

export const collections = { resources };
