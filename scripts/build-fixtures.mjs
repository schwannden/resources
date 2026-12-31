#!/usr/bin/env node
import { spawnSync } from 'node:child_process';
import { rmSync } from 'node:fs';
import { resolve } from 'node:path';

const root = resolve(import.meta.dirname, '..');
const astroBin = resolve(root, 'node_modules/astro/bin/astro.mjs');

const builds = [
  {
    name: 'discovery',
    outDir: './.local/fixtures/discovery/dist',
    gaId: '',
  },
  {
    name: 'discovery with GA opt-in',
    outDir: './.local/fixtures/ga/dist',
    gaId: 'G-TESTFIXTURE1',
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
      RESOURCES_DIR: './test/fixtures/discovery/resources',
      ASTRO_PUBLIC_DIR: './test/fixtures/discovery/public',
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
