import { spawn, type ChildProcess } from 'node:child_process';
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:net';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

const root = resolve(fileURLToPath(new URL('../..', import.meta.url)));
const dist = resolve(root, '.local/preview-test/dist');
const mediaPath = '/assets/sample/tone.mp3';
const payload = Buffer.alloc(1024);
for (let index = 0; index < payload.length; index += 1) payload[index] = index % 251;

let server: ChildProcess | undefined;
let baseUrl = '';

function freePort(): Promise<number> {
  return new Promise((resolvePort, reject) => {
    const probe = createServer();
    probe.once('error', reject);
    probe.listen(0, '127.0.0.1', () => {
      const address = probe.address();
      probe.close(() => {
        if (address && typeof address === 'object') resolvePort(address.port);
        else reject(new Error('Unable to allocate a preview port'));
      });
    });
  });
}

async function waitForServer(url: string): Promise<void> {
  for (let attempt = 0; attempt < 80; attempt += 1) {
    try {
      const response = await fetch(url);
      if (response.ok) return;
    } catch {
      // The preview server has not bound yet.
    }
    await new Promise((resolveDelay) => setTimeout(resolveDelay, 50));
  }
  throw new Error(`Preview server did not start at ${url}`);
}

async function request(path: string, init?: RequestInit) {
  const response = await fetch(`${baseUrl}${path}`, init);
  const body = Buffer.from(await response.arrayBuffer());
  return { response, body };
}

beforeAll(async () => {
  rmSync(dist, { recursive: true, force: true });
  mkdirSync(join(dist, 'assets/sample'), { recursive: true });
  mkdirSync(join(dist, 'en'), { recursive: true });
  writeFileSync(join(dist, 'index.html'), '<!doctype html><title>Preview</title><h1>Preview</h1>');
  writeFileSync(
    join(dist, 'en/index.html'),
    '<!doctype html><title>English</title><h1>English</h1>',
  );
  writeFileSync(join(dist, '404.html'), '<!doctype html><title>Not found</title><h1>404</h1>');
  writeFileSync(join(dist, 'assets/sample/tone.mp3'), payload);

  const port = await freePort();
  baseUrl = `http://127.0.0.1:${port}`;
  server = spawn(
    process.execPath,
    [resolve(root, 'scripts/preview.mjs'), '--dist', dist, '--port', String(port)],
    { cwd: root, stdio: 'ignore' },
  );
  await waitForServer(`${baseUrl}/`);
});

afterAll(async () => {
  if (!server) return;
  const exited = new Promise<void>((resolveExit) => {
    server?.once('exit', () => resolveExit());
  });
  server.kill('SIGTERM');
  await Promise.race([
    exited,
    new Promise<void>((resolveTimeout) => setTimeout(resolveTimeout, 2_000)),
  ]);
});

describe('preview server Range requests', () => {
  it('advertises byte ranges and serves full media files', async () => {
    const { response, body } = await request(mediaPath);
    expect(response.status).toBe(200);
    expect(response.headers.get('accept-ranges')).toBe('bytes');
    expect(response.headers.get('content-type')).toBe('audio/mpeg');
    expect(response.headers.get('content-length')).toBe('1024');
    expect(response.headers.get('content-range')).toBeNull();
    expect(body.equals(payload)).toBe(true);
  });

  it('answers HEAD with full metadata and no body', async () => {
    const { response, body } = await request(mediaPath, { method: 'HEAD' });
    expect(response.status).toBe(200);
    expect(response.headers.get('accept-ranges')).toBe('bytes');
    expect(response.headers.get('content-length')).toBe('1024');
    expect(body.length).toBe(0);
  });

  it.each([
    { range: 'bytes=0-99', start: 0, end: 99, contentRange: 'bytes 0-99/1024' },
    { range: 'bytes=900-', start: 900, end: 1023, contentRange: 'bytes 900-1023/1024' },
    { range: 'bytes=-64', start: 960, end: 1023, contentRange: 'bytes 960-1023/1024' },
    { range: 'bytes=1000-5000', start: 1000, end: 1023, contentRange: 'bytes 1000-1023/1024' },
    { range: 'bytes=0-0', start: 0, end: 0, contentRange: 'bytes 0-0/1024' },
  ])('serves partial content for $range', async ({ range, start, end, contentRange }) => {
    const { response, body } = await request(mediaPath, { headers: { Range: range } });
    expect(response.status).toBe(206);
    expect(response.headers.get('accept-ranges')).toBe('bytes');
    expect(response.headers.get('content-range')).toBe(contentRange);
    expect(response.headers.get('content-length')).toBe(String(end - start + 1));
    expect(body.equals(payload.subarray(start, end + 1))).toBe(true);
  });

  it.each(['bytes=1024-', 'bytes=-0', 'bytes=2000-3000'])(
    'returns 416 with Content-Range for unsatisfiable %s',
    async (range) => {
      const { response, body } = await request(mediaPath, { headers: { Range: range } });
      expect(response.status).toBe(416);
      expect(response.headers.get('accept-ranges')).toBe('bytes');
      expect(response.headers.get('content-range')).toBe('bytes */1024');
      expect(response.headers.get('content-length')).toBe(String(body.length));
    },
  );

  it.each(['bytes=abc', 'bytes=0-1,4-5', 'bytes=10-5', 'items=0-10', 'bytes=-'])(
    'ignores unsupported or invalid Range header %s',
    async (range) => {
      const { response, body } = await request(mediaPath, { headers: { Range: range } });
      expect(response.status).toBe(200);
      expect(response.headers.get('content-range')).toBeNull();
      expect(response.headers.get('content-length')).toBe('1024');
      expect(body.equals(payload)).toBe(true);
    },
  );

  it('ignores Range on HEAD requests', async () => {
    const { response, body } = await request(mediaPath, {
      method: 'HEAD',
      headers: { Range: 'bytes=0-9' },
    });
    expect(response.status).toBe(200);
    expect(response.headers.get('content-range')).toBeNull();
    expect(response.headers.get('content-length')).toBe('1024');
    expect(body.length).toBe(0);
  });

  it('still serves 404 pages and trailing-slash redirects', async () => {
    const missing = await request('/missing/');
    expect(missing.response.status).toBe(404);
    expect(missing.response.headers.get('content-type')).toBe('text/html; charset=utf-8');
    expect(missing.body.toString('utf8')).toContain('<h1>404</h1>');

    const redirect = await fetch(`${baseUrl}/en`, { redirect: 'manual' });
    expect(redirect.status).toBe(301);
    expect(redirect.headers.get('location')).toBe('/en/');
  });
});
