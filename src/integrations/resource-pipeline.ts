import {
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  rmSync,
  statSync,
  writeFileSync,
} from 'node:fs';
import { rm } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import type { AstroIntegration } from 'astro';
import { parse } from 'yaml';
import { manifestSchema, type ResourceManifest } from '../lib/manifest';
import { LOCALES, type Locale } from '../lib/site';

const VIRTUAL_MODULES = 'virtual:resource-modules';
const RESOLVED_MODULES = `\0${VIRTUAL_MODULES}`;

interface ScannedResource {
  folder: string;
  manifest: ResourceManifest;
  pageFile?: string;
  routesFile?: string;
}

function resourcesBase(root: URL): string {
  return path.resolve(fileURLToPath(root), process.env.RESOURCES_DIR ?? './src/resources');
}

function scanResources(base: string): ScannedResource[] {
  if (!existsSync(base)) return [];
  const found: ScannedResource[] = [];
  for (const entry of readdirSync(base, { withFileTypes: true }).sort((a, b) =>
    a.name < b.name ? -1 : a.name > b.name ? 1 : 0,
  )) {
    if (!entry.isDirectory()) continue;
    const folderDir = path.join(base, entry.name);
    const manifestPath = path.join(folderDir, 'resource.yaml');
    if (!existsSync(manifestPath)) continue;
    let raw: unknown;
    try {
      raw = parse(readFileSync(manifestPath, 'utf8'));
    } catch {
      // The content collection reports malformed YAML with file context.
      continue;
    }
    const parsed = manifestSchema.safeParse(raw);
    if (!parsed.success) continue;
    const pageFile = path.join(folderDir, 'index.astro');
    const routesFile = path.join(folderDir, 'routes.ts');
    found.push({
      folder: entry.name,
      manifest: parsed.data,
      pageFile: existsSync(pageFile) ? pageFile : undefined,
      routesFile: existsSync(routesFile) ? routesFile : undefined,
    });
  }
  return found;
}

/**
 * Generates one build-time route entrypoint per resource page family so each
 * resource's components, scripts and styles stay in its own module graph.
 * The same scan builds the static allowlist for routes.ts and published covers.
 */
export default function resourcePipeline(): AstroIntegration {
  let draftIds: string[] = [];

  return {
    name: 'resources-pipeline',
    hooks: {
      'astro:config:setup': ({ config, injectRoute, updateConfig }) => {
        const base = resourcesBase(config.root);
        const rootDir = fileURLToPath(config.root);
        const scanned = scanResources(base);
        draftIds = [];

        const toModuleUrl = (file: string): string => {
          const relative = path.relative(rootDir, file).split(path.sep).join('/');
          if (relative.startsWith('..')) {
            throw new Error('Resource modules and covers must live inside the project root.');
          }
          return `/${relative}`;
        };

        const generatedDir = path.join(rootDir, '.local', 'generated', `routes-${process.pid}`);
        rmSync(generatedDir, { recursive: true, force: true });
        mkdirSync(generatedDir, { recursive: true });

        const imports: string[] = [];
        const routeEntries: string[] = [];
        const coverEntries: string[] = [];
        const pageEntries: string[] = [];

        scanned.forEach((resource, index) => {
          const { folder, manifest } = resource;
          if (manifest.status === 'draft') {
            draftIds.push(manifest.id);
          }
          if (resource.pageFile) pageEntries.push(`${JSON.stringify(folder)}: true`);
          if (resource.routesFile) {
            routeEntries.push(
              `${JSON.stringify(folder)}: () => import(${JSON.stringify(toModuleUrl(resource.routesFile))})`,
            );
          }
          if (manifest.status === 'published' && manifest.cover) {
            const folderDir = path.resolve(base, folder);
            const coverFile = path.resolve(folderDir, manifest.cover);
            if (
              !coverFile.startsWith(folderDir + path.sep) ||
              !existsSync(coverFile) ||
              !statSync(coverFile).isFile()
            ) {
              throw new Error(
                `Resource "${folder}" cover file "${manifest.cover}" was not found under its assets directory.`,
              );
            }
            imports.push(`import cover_${index} from ${JSON.stringify(toModuleUrl(coverFile))};`);
            coverEntries.push(`${JSON.stringify(manifest.id)}: cover_${index}`);
          }

          if (manifest.status !== 'published' || !resource.pageFile) return;

          const wrapper =
            manifest.layout === 'immersive' ? 'ImmersiveResourcePage' : 'GenericResourcePage';
          const wrapperImport = `/src/components/${wrapper}.astro`;
          const componentImport = toModuleUrl(resource.pageFile);

          for (const locale of LOCALES satisfies readonly Locale[]) {
            if (!manifest.locales[locale]) continue;
            const prefix = locale === 'zh-TW' ? '' : `/${locale}`;
            const rootFile = path.join(generatedDir, `${folder}-${locale}-root.astro`);
            writeFileSync(
              rootFile,
              [
                '---',
                `import ResourcePage from ${JSON.stringify(wrapperImport)};`,
                `import ResourceComponent from ${JSON.stringify(componentImport)};`,
                '---',
                `<ResourcePage resourceId=${JSON.stringify(folder)} locale=${JSON.stringify(locale)} relativePath="" Component={ResourceComponent} />`,
                '',
              ].join('\n'),
            );
            injectRoute({
              pattern: `${prefix}/${folder}`,
              entrypoint: rootFile,
              prerender: true,
            });

            if (!resource.routesFile) continue;
            const nestedFile = path.join(generatedDir, `${folder}-${locale}-nested.astro`);
            writeFileSync(
              nestedFile,
              [
                '---',
                `import ResourcePage from ${JSON.stringify(wrapperImport)};`,
                `import ResourceComponent from ${JSON.stringify(componentImport)};`,
                `import { resourceStaticPaths } from "/src/lib/resource-pages";`,
                '',
                `export const getStaticPaths = () => resourceStaticPaths(${JSON.stringify(folder)}, ${JSON.stringify(locale)});`,
                'const { subpath } = Astro.params;',
                '---',
                `<ResourcePage resourceId=${JSON.stringify(folder)} locale=${JSON.stringify(locale)} relativePath={subpath ?? ""} Component={ResourceComponent} />`,
                '',
              ].join('\n'),
            );
            injectRoute({
              pattern: `${prefix}/${folder}/[...subpath]`,
              entrypoint: nestedFile,
              prerender: true,
            });
          }
        });

        const code = [
          ...imports,
          `export const pages = {${pageEntries.join(', ')}};`,
          `export const routes = {${routeEntries.join(', ')}};`,
          `export const covers = {${coverEntries.join(', ')}};`,
          '',
        ].join('\n');

        updateConfig({
          vite: {
            plugins: [
              {
                name: 'resources-modules',
                resolveId(id) {
                  return id === VIRTUAL_MODULES ? RESOLVED_MODULES : undefined;
                },
                load(id) {
                  return id === RESOLVED_MODULES ? code : undefined;
                },
              },
            ],
          },
        });
      },

      'astro:build:done': async ({ dir, logger }) => {
        const outDir = fileURLToPath(dir);
        for (const id of draftIds) {
          const draftAssets = path.join(outDir, 'assets', id);
          if (!existsSync(draftAssets)) continue;
          await rm(draftAssets, { recursive: true, force: true });
          logger.info(`Removed static assets for draft resource "${id}".`);
        }
      },
    },
  };
}
