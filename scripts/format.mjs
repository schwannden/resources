#!/usr/bin/env node
import { readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { join, relative, resolve, sep } from 'node:path';
import prettier from 'prettier';

const root = resolve(import.meta.dirname, '..');
const write = process.argv.includes('--write');

const ROOT_FILES = [
  'README.md',
  'README.zh-TW.md',
  'AGENTS.md',
  'CONTRIBUTING.md',
  'CODE_OF_CONDUCT.md',
  'SECURITY.md',
  'CONTENT-LICENSE.md',
  '.github/PULL_REQUEST_TEMPLATE.md',
  'package.json',
  'checks.json',
  'brand/guide.html',
  'brand/guide.css',
  'tsconfig.json',
  'astro.config.ts',
  'eslint.config.mjs',
  'vitest.config.ts',
  'playwright.config.ts',
  'playwright.fixtures.config.ts',
  '.prettierrc.json',
];

const DIRECTORIES = [
  'src',
  'test',
  'e2e',
  'scripts',
  'docs',
  '.agents/skills',
  '.github/ISSUE_TEMPLATE',
];

// Literal content data, third-party assets and generated output are not formatted.
const EXCLUDED_DIRS = [
  'src/resources/poetry/content',
  'public/assets/poetry',
  'test-results',
  'playwright-report',
  'dist',
  '.astro',
  '.local',
  'node_modules',
  'coverage',
];

const EXTENSIONS = new Set([
  '.astro',
  '.ts',
  '.tsx',
  '.mjs',
  '.js',
  '.css',
  '.json',
  '.md',
  '.yaml',
  '.yml',
]);

function excludedPath(absPath) {
  const rel = relative(root, absPath).split(sep).join('/');
  return EXCLUDED_DIRS.some((dir) => rel === dir || rel.startsWith(`${dir}/`));
}

function collectFiles(absDir, files) {
  if (excludedPath(absDir)) return;
  for (const entry of readdirSync(absDir, { withFileTypes: true })) {
    const abs = join(absDir, entry.name);
    if (entry.isDirectory()) {
      if (entry.name === 'node_modules' || entry.name === '.git') continue;
      collectFiles(abs, files);
      continue;
    }
    if (!entry.isFile()) continue;
    const dot = entry.name.lastIndexOf('.');
    if (dot < 0) continue;
    if (EXTENSIONS.has(entry.name.slice(dot))) files.push(abs);
  }
}

const files = [];
for (const file of ROOT_FILES) {
  const abs = join(root, file);
  try {
    if (statSync(abs).isFile()) files.push(abs);
  } catch {
    // Optional config files may not exist yet.
  }
}
for (const dir of DIRECTORIES) {
  const abs = join(root, dir);
  try {
    if (statSync(abs).isDirectory()) collectFiles(abs, files);
  } catch {
    // Optional directories may not exist yet.
  }
}

const pending = [];
const unformatted = [];

for (const file of files.sort()) {
  const source = readFileSync(file, 'utf8');
  const config = (await prettier.resolveConfig(file)) ?? {};
  const options = { ...config, filepath: file };
  if (write) {
    const formatted = await prettier.format(source, options);
    if (formatted !== source) {
      writeFileSync(file, formatted);
      pending.push(relative(root, file));
    }
  } else {
    const formatted = await prettier.check(source, options);
    if (!formatted) unformatted.push(relative(root, file));
  }
}

if (write) {
  console.log(
    pending.length === 0
      ? `Prettier: ${files.length} files already formatted.`
      : `Prettier: formatted ${pending.length} file(s):\n${pending.join('\n')}`,
  );
} else if (unformatted.length > 0) {
  console.error(
    `Prettier: ${unformatted.length} file(s) need formatting:\n${unformatted.join('\n')}`,
  );
  process.exitCode = 1;
} else {
  console.log(`Prettier: ${files.length} files formatted correctly.`);
}
