import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { once } from 'node:events';
import { readFile } from 'node:fs/promises';
import sharp from 'sharp';
import { assets } from '../assets.js';

test('hosted search accepts parsed JSON, but paid calls need both server settings', async (t) => {
  // This test runs in its own node:test process. Never use a real account.
  process.env.OPENAI_API_KEY = 'fake-test-key';
  delete process.env.ACCESS_CODE;
  const { default: handler } = await import('../api/[action].js');
  const server = createServer((req, res) => {
    if (req.method === 'POST') req.body = { phrase: 'دانی که چیست دولت' };
    return handler(req, res);
  });
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(() => server.close());
  const base = `http://127.0.0.1:${server.address().port}/api/`;
  const post = { method: 'POST', headers: { 'Content-Type': 'application/json; charset=utf-8' } };
  assert.deepEqual(await (await fetch(base + 'status')).json(), { ready: false });
  const search = await fetch(base + 'search?example=1', post);
  assert.equal((await search.json()).matches[0].number, 392);
  assert.equal((await fetch(base + 'read', post)).status, 503);
});

test('home screen manifest and install icons are in the public build list', async () => {
  const manifest = JSON.parse(await readFile('public/manifest.webmanifest', 'utf8'));
  assert.equal(manifest.display, 'standalone');
  assert.ok(assets.has(manifest.start_url));
  for (const icon of [...manifest.icons, { src: '/apple-touch-icon.png', sizes: '180x180' }]) {
    const [path, mime] = assets.get(icon.src);
    assert.equal(mime, 'image/png');
    const { width, height } = await sharp(path).metadata();
    assert.equal(`${width}x${height}`, icon.sizes);
  }
  for (const [file] of assets.values()) assert.match(file, /^(public\/|node_modules\/.*\.woff2$)/);
});
