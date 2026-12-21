import { createServer } from 'node:http';
import { randomInt } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { cardInput, createReader } from './reading.js';
import { findGhazals } from './ganjoor.js';
import { assets } from './assets.js';

async function parseBody(req, limit) {
  if (req.headers['content-type']?.split(';')[0] !== 'application/json') return;
  if (Number(req.headers['content-length']) > limit) return;
  // Vercel's Node runtime can parse JSON before invoking the function.
  if (req.body !== undefined) {
    if (Buffer.byteLength(JSON.stringify(req.body)) > limit) return;
    return req.body;
  }
  let size = 0;
  const chunks = [];
  for await (const chunk of req) {
    size += chunk.length;
    if (size > limit) return;
    chunks.push(chunk);
  }
  return JSON.parse(Buffer.concat(chunks).toString());
}

export function createHandler({ code, read }) {
  if (read && !/^\d{8,12}$/.test(code)) throw new Error('Use 8–12 digits for ACCESS_CODE.');
  let failures = 0;
  let resetAt = 0;
  let busy = false;

  return async (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('Referrer-Policy', 'no-referrer');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Content-Security-Policy', "default-src 'self'; img-src 'self' data: blob:; media-src 'self' blob:; frame-ancestors 'none'; base-uri 'none'; form-action 'self'");
    const json = (status, value) => {
      res.writeHead(status, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify(value));
    };
    const error = (status, message) => json(status, { error: message });
    const path = req.url.split('?')[0];
    const asset = assets.get(path);
    if (req.method === 'GET' && asset) {
      try {
        const bytes = await readFile(new URL(asset[0], import.meta.url));
        res.writeHead(200, { 'Content-Type': asset[1] });
        res.end(bytes);
      } catch {
        error(404, 'Asset not found.');
      }
      return;
    }
    if (req.method === 'GET' && path === '/api/status') return json(200, { ready: Boolean(read) });
    if (req.method === 'POST' && path === '/api/search') {
      const body = await parseBody(req, 2048).catch(() => null);
      if (typeof body?.phrase !== 'string' || body.phrase.length > 100) {
        return error(400, 'Enter a short Persian phrase.');
      }
      return json(200, { matches: findGhazals([body.phrase]) });
    }
    if (req.method !== 'POST' || path !== '/api/read') return error(404, 'Not found.');
    if (!read) return error(503, 'Live readings are not configured on this server.');

    if (Date.now() >= resetAt) {
      failures = 0;
      resetAt = Date.now() + 60_000;
    }
    if (failures >= 10) return error(429, 'Too many attempts. Wait a minute and try again.');
    if (req.headers['x-yalda-code'] !== code) {
      failures++;
      return error(401, 'Check your private reading code and try again.');
    }
    const body = await parseBody(req, 4_400_000).catch(() => null);
    const card = cardInput.safeParse(body).data;
    if (!card) return error(400, 'Choose a smaller photo or enter the Persian verse.');
    if (busy) return error(429, 'A reading is already in progress. Please try again shortly.');
    busy = true;
    try {
      const result = await read(card);
      json(200, result.reviewNote
        ? { poem: result.poem, printed: result.printed, reviewNote: result.reviewNote }
        : result);
    } catch (err) {
      const message = {
        401: 'The server’s OpenAI API key needs to be checked.',
        404: 'Check that your OpenAI account has access to the configured model.',
        429: 'OpenAI is at its limit. Wait a moment or check API billing.',
      }[err.status];
      error(502, message || 'The reading didn’t come through. Try again or enter the verse by hand.');
    } finally {
      busy = false;
    }
  };
}

export function makeServer(options) {
  return createServer(createHandler(options));
}

if (import.meta.main) {
  const code = process.env.ACCESS_CODE || String(randomInt(10_000_000, 100_000_000));
  const key = process.env.OPENAI_API_KEY?.trim();
  const server = makeServer({ code, read: key && createReader(key, process.env.OPENAI_MODEL) });
  const phone = process.argv.includes('--phone');
  server.listen(phone ? 0 : 3000, '127.0.0.1', async () => {
    const localUrl = `http://127.0.0.1:${server.address().port}`;
    console.log(`Yalda • ${localUrl}`);
    if (key) console.log(`Private reading code: ${code}`);
    else console.log('Preview only. Set OPENAI_API_KEY in .env and restart for live readings.');
    if (phone) {
      try {
        const { startTunnel } = await import('./phone.js');
        await startTunnel(localUrl);
      } catch {
        console.error('Phone link unavailable. Check your network and try npm run phone again.');
        server.close();
        process.exitCode = 1;
      }
    }
  });
}
