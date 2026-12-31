import { existsSync, globSync, readFileSync, realpathSync } from 'node:fs';
import { basename, dirname, join, resolve } from 'node:path';
import { parse } from 'yaml';
import { expect, it } from 'vitest';

const skills = globSync('.agents/skills/*/SKILL.md');

it('keeps one discoverable copy of the project guidance and each skill', () => {
  expect(realpathSync('CLAUDE.md')).toBe(realpathSync('AGENTS.md'));
  expect(skills.length).toBeGreaterThan(0);
  for (const file of skills) {
    const id = basename(dirname(file));
    const header = readFileSync(file, 'utf8').match(/^---\r?\n([\s\S]+?)\r?\n---/);
    expect(header, file).toBeTruthy();
    const metadata = parse(header![1]!);
    expect(metadata.name, file).toBe(id);
    expect(metadata.description, file).toMatch(/\S/);
    expect(realpathSync(join('.claude/skills', id, 'SKILL.md'))).toBe(realpathSync(file));
  }
});

it('resolves local links from the public guides and project skills', () => {
  const guides = [...globSync(['*.md', 'docs/**/*.md', '.github/*.md']), ...skills];
  const broken: string[] = [];
  for (const file of guides) {
    const text = readFileSync(file, 'utf8');
    for (const [, target] of text.matchAll(/\]\(([^)\s]+)\)/g)) {
      if (!target || /^(?:https?:|mailto:|#)/i.test(target)) continue;
      const path = decodeURIComponent(target.split('#')[0]!);
      if (!existsSync(resolve(dirname(file), path))) broken.push(`${file} → ${target}`);
    }
  }
  expect(broken).toEqual([]);
});
