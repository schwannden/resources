import { mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { parse } from 'yaml';
import { expect, it } from 'vitest';
import { newResource } from '../../scripts/new-resource';
import { manifestSchema } from '../../src/lib/manifest';

it('prepares a bilingual draft from a file or the working example without replacing work', () => {
  const base = mkdtempSync(join(tmpdir(), 'resource-'));
  try {
    for (const id of ['../bad', 'en', 'a/b', 'search', 'Bad_Name']) {
      expect(() => newResource(base, id)).toThrow(/ID/);
    }
    expect(() => newResource(base, 'missing', join(base, 'missing.html'))).toThrow();
    expect(readdirSync(base)).toEqual([]);

    const source = join(base, 'chart.html');
    const original = '<html data-resource-locale><body>📊</body></html>';
    writeFileSync(source, original);
    newResource(base, 'chart', source);
    newResource(base, 'try-it');
    expect(() => newResource(base, 'chart')).toThrow(/already exists/);
    expect(readFileSync(join(base, 'chart/widget.html'), 'utf8')).toBe(original);
    expect(readFileSync(source, 'utf8')).toBe(original);
    expect(readFileSync(join(base, 'try-it/widget.html'), 'utf8')).toContain('data-locale="zh-TW"');
    for (const id of ['chart', 'try-it']) {
      const manifest = manifestSchema.parse(
        parse(readFileSync(join(base, id, 'resource.yaml'), 'utf8')),
      );
      expect(manifest).toMatchObject({ id, status: 'draft', layout: 'embedded' });
      expect(manifest.locales.en?.title).toBeTruthy();
      expect(manifest.locales['zh-TW']?.title).toBeTruthy();
      expect(readFileSync(join(base, id, 'index.astro'), 'utf8')).toContain('<HtmlWidget');
    }
  } finally {
    rmSync(base, { recursive: true, force: true });
  }
});
