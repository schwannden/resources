import { cpSync, rmSync } from 'node:fs';
import { basename, dirname, join } from 'node:path';
import { LOCALES, socialFile } from '../src/lib/site.ts';

// Each isolated build needs the shared document head's files but only its own
// resource media. Stage them beside that fixture's dist under .local/fixtures.
export function fixturePublic(source: string, outDir: string): string {
  const target = join('.local/fixtures', basename(dirname(outDir)), 'public');
  rmSync(target, { recursive: true, force: true });
  cpSync(source, target, { recursive: true });
  for (const file of [
    'favicon.ico',
    'favicon.svg',
    'apple-touch-icon.png',
    'site.webmanifest',
    'brand',
    ...LOCALES.map(socialFile),
  ]) {
    cpSync(join('public', file), join(target, file), { recursive: true });
  }
  return target;
}
