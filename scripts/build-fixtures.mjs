#!/usr/bin/env node
import { spawnSync } from 'node:child_process';
import { rmSync } from 'node:fs';
import { resolve } from 'node:path';
import { fixturePublic } from './fixture-public.ts';

const root = resolve(import.meta.dirname, '..');
const astroBin = resolve(root, 'node_modules/astro/bin/astro.mjs');

const builds = [
  {
    name: 'discovery',
    outDir: './.local/fixtures/discovery/dist',
    resourcesDir: './test/fixtures/discovery/resources',
    publicDir: './test/fixtures/discovery/public',
    gaId: '',
  },
  {
    name: 'discovery with GA opt-in',
    outDir: './.local/fixtures/ga/dist',
    resourcesDir: './test/fixtures/discovery/resources',
    publicDir: './test/fixtures/discovery/public',
    gaId: 'G-TESTFIXTURE1',
  },
  {
    name: 'html-widget',
    outDir: './.local/fixtures/html-widget/dist',
    resourcesDir: './test/fixtures/html-widget/resources',
    publicDir: './test/fixtures/empty/public',
    gaId: '',
  },
];

for (const build of builds) {
  const outDir = resolve(root, build.outDir);
  rmSync(outDir, { recursive: true, force: true });
  console.log(`Building fixture: ${build.name}`);
  const result = spawnSync(process.execPath, [astroBin, 'build'], {
    cwd: root,
    stdio: 'inherit',
    env: {
      ...process.env,
      RESOURCES_DIR: build.resourcesDir,
      ASTRO_PUBLIC_DIR: fixturePublic(build.publicDir, outDir),
      ASTRO_OUT_DIR: build.outDir,
      NEXT_PUBLIC_GA_ID: build.gaId,
      ASTRO_TELEMETRY_DISABLED: '1',
    },
  });
  if (result.status !== 0) {
    console.error(`Fixture build failed: ${build.name}`);
    process.exit(result.status ?? 1);
  }
}

console.log('Fixture builds complete.');
