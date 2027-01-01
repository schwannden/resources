#!/usr/bin/env node
import { createReadStream, statSync } from 'node:fs';
import { createServer } from 'node:http';
import { extname, join, resolve, sep } from 'node:path';

const args = process.argv.slice(2);

function arg(name, fallback) {
  const index = args.indexOf(`--${name}`);
  if (index >= 0 && args[index + 1]) return args[index + 1];
  return fallback;
}

const host = arg('host', process.env.PREVIEW_HOST ?? '127.0.0.1');
const port = Number(arg('port', process.env.PORT ?? '4321'));
const distDir = resolve(arg('dist', process.env.PREVIEW_DIST ?? 'dist'));

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.xml': 'application/xml; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.avif': 'image/avif',
  '.gif': 'image/gif',
  '.ico': 'image/vnd.microsoft.icon',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.ttf': 'font/ttf',
  '.mp3': 'audio/mpeg',
  '.ogg': 'audio/ogg',
  '.wav': 'audio/wav',
  '.mp4': 'video/mp4',
  '.webm': 'video/webm',
  '.pdf': 'application/pdf',
  '.webmanifest': 'application/manifest+json',
};

function isFile(file) {
  try {
    return statSync(file).isFile();
  } catch {
    return false;
  }
}

function parseByteRange(header, size) {
  const match = /^bytes=(\d*)-(\d*)$/.exec(header.trim());
  if (!match) return null;
  const startText = match[1] ?? '';
  const endText = match[2] ?? '';
  if (startText === '' && endText === '') return null;
  if (startText === '') {
    const suffix = Number(endText);
    if (!Number.isSafeInteger(suffix)) return null;
    if (suffix === 0 || size === 0) return { unsatisfiable: true };
    return { start: Math.max(0, size - suffix), end: size - 1 };
  }
  const start = Number(startText);
  if (!Number.isSafeInteger(start)) return null;
  if (start >= size) return { unsatisfiable: true };
  if (endText === '') return { start, end: size - 1 };
  const end = Number(endText);
  if (!Number.isSafeInteger(end)) return null;
  if (end < start) return null;
  return { start, end: Math.min(end, size - 1) };
}

function sendFile(req, res, file, status) {
  const stat = statSync(file);
  const size = stat.size;
  const baseHeaders = {
    'content-type': MIME_TYPES[extname(file).toLowerCase()] ?? 'application/octet-stream',
    'cache-control': 'no-cache',
    'x-content-type-options': 'nosniff',
    'accept-ranges': 'bytes',
  };

  if (req.method === 'HEAD') {
    res.writeHead(status, { ...baseHeaders, 'content-length': size });
    res.end();
    return;
  }

  const rangeHeader = typeof req.headers.range === 'string' ? req.headers.range : undefined;
  const range =
    status === 200 && req.method === 'GET' && rangeHeader
      ? parseByteRange(rangeHeader, size)
      : null;

  if (range?.unsatisfiable) {
    const body = Buffer.from('Range Not Satisfiable', 'utf8');
    res.writeHead(416, {
      ...baseHeaders,
      'content-type': 'text/plain; charset=utf-8',
      'content-range': `bytes */${size}`,
      'content-length': body.length,
    });
    res.end(body);
    return;
  }

  let start = 0;
  let end = size - 1;
  let responseStatus = status;
  const headers = { ...baseHeaders, 'content-length': size };
  if (range) {
    start = range.start;
    end = range.end;
    responseStatus = 206;
    headers['content-range'] = `bytes ${start}-${end}/${size}`;
    headers['content-length'] = end - start + 1;
  }

  res.writeHead(responseStatus, headers);
  if (size === 0) {
    res.end();
    return;
  }
  const stream = createReadStream(file, { start, end });
  stream.on('error', () => {
    res.destroy();
  });
  stream.pipe(res);
}

if (!isFile(join(distDir, 'index.html'))) {
  console.error(`No built site at ${distDir}. Run "npm run build" first.`);
  process.exit(1);
}

const server = createServer((req, res) => {
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    res.writeHead(405, { allow: 'GET, HEAD', 'content-type': 'text/plain; charset=utf-8' });
    res.end('Method Not Allowed');
    return;
  }

  const requestUrl = new URL(req.url ?? '/', 'http://localhost');

  const sendNotFound = () => {
    const notFound = join(distDir, '404.html');
    if (isFile(notFound)) {
      sendFile(req, res, notFound, 404);
      return;
    }
    res.writeHead(404, { 'content-type': 'text/plain; charset=utf-8' });
    res.end('Not Found');
  };

  let pathname;
  try {
    pathname = decodeURIComponent(requestUrl.pathname);
  } catch {
    sendNotFound();
    return;
  }

  if (pathname.includes('\0') || pathname.includes('\\')) {
    sendNotFound();
    return;
  }
  const segments = pathname.split('/').filter(Boolean);
  if (segments.some((segment) => segment === '..' || segment.startsWith('.'))) {
    sendNotFound();
    return;
  }
  const target = resolve(distDir, ...segments);
  if (target !== distDir && !target.startsWith(distDir + sep)) {
    sendNotFound();
    return;
  }

  if (pathname.endsWith('/')) {
    const indexFile = join(target, 'index.html');
    if (isFile(indexFile)) {
      sendFile(req, res, indexFile, 200);
      return;
    }
    sendNotFound();
    return;
  }

  if (isFile(target)) {
    sendFile(req, res, target, 200);
    return;
  }

  if (isFile(join(target, 'index.html'))) {
    res.writeHead(301, {
      location: `${requestUrl.pathname}/${requestUrl.search}`,
      'content-length': 0,
    });
    res.end();
    return;
  }

  sendNotFound();
});

server.on('error', (error) => {
  console.error(`Preview server error: ${error.message}`);
  process.exit(1);
});

server.listen(port, host, () => {
  console.log(`Previewing ${distDir} at http://${host}:${port}`);
});

for (const signal of ['SIGINT', 'SIGTERM']) {
  process.on(signal, () => {
    server.close(() => process.exit(0));
  });
}
