import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { parse, stringify } from 'yaml';
import {
  isReservedResourceId,
  isValidResourceFolder,
  manifestSchema,
} from '../src/lib/manifest.ts';

const starter = join(import.meta.dirname, '../test/fixtures/html-widget/resources/word-counter');

/** Create an unpublished copy of the same HTML entry used in the browser tests. */
export function newResource(base: string, id: string, source?: string) {
  if (!isValidResourceFolder(id) || isReservedResourceId(id)) {
    throw new Error('Choose a lowercase, hyphenated ID that is not a reserved route.');
  }
  const folder = join(base, id);
  if (existsSync(folder)) throw new Error(`Resource "${id}" already exists.`);
  if (source && !/\.html?$/i.test(source)) throw new Error('Expected an HTML file.');
  const html = readFileSync(source ?? join(starter, 'widget.html'));
  const entry = readFileSync(join(starter, 'index.astro'));
  const template = parse(readFileSync(join(starter, 'resource.yaml'), 'utf8'));
  const manifest = manifestSchema.parse({
    ...template,
    id,
    status: 'draft',
    locales: source
      ? {
          'zh-TW': { title: '新作品', description: '用一兩句話介紹這份作品。' },
          en: { title: 'New project', description: 'Describe what visitors can explore here.' },
        }
      : template.locales,
  });

  // A non-recursive mkdir also prevents a second invocation from replacing existing work.
  mkdirSync(folder);
  writeFileSync(join(folder, 'widget.html'), html, { flag: 'wx' });
  writeFileSync(join(folder, 'index.astro'), entry, { flag: 'wx' });
  writeFileSync(join(folder, 'resource.yaml'), stringify(manifest, { lineWidth: 0 }), {
    flag: 'wx',
  });
}

if (import.meta.main) {
  const [id, source, ...extra] = process.argv.slice(2);
  try {
    if (!id || extra.length) throw new Error('Usage: npm run new:resource -- <id> [file.html]');
    newResource(join(import.meta.dirname, '../src/resources'), id, source);
    console.log(
      `Created src/resources/${id}/ as a draft. Edit resource.yaml and widget.html in zh-TW and en.\n` +
        `Set status to published locally and restart Astro to preview /${id}/ and /en/${id}/.\n` +
        'See docs/adding-a-resource.md for language options and release checks.',
    );
  } catch (error) {
    console.error(error instanceof Error ? error.message : error);
    process.exitCode = 1;
  }
}
