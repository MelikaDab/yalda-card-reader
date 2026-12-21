import { test } from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import sharp from 'sharp';
import { makeServer } from '../server.js';
import { createReader } from '../reading.js';
import { findGhazals, openings } from '../ganjoor.js';

const code = '12345678';
const image = 'data:image/jpeg;base64,/9j/2Q==';
const verse = 'یوسف گمگشته بازآید به کنعان غم مخور';
const result = {
  poem: verse, printed: '', translation: 'Lost Joseph will return to Canaan; do not grieve.',
  printedTranslation: '', reflection: 'A return may be nearer than you think.', reviewNote: '',
};

async function setup(t, read) {
  const server = makeServer({ code, read });
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(() => server.close());
  const base = `http://127.0.0.1:${server.address().port}`;
  const post = (body, pin = code) => fetch(`${base}/api/read`, {
    method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Yalda-Code': pin },
    body: JSON.stringify(body),
  });
  return { base, post };
}

test('preview mode does not serve secrets or pretend to translate', async (t) => {
  const { base, post } = await setup(t);
  assert.equal((await fetch(`${base}/.env`)).status, 404);
  assert.equal((await post({ poem: verse })).status, 503);
});

test('rejects wrong codes, external URLs, oversized and mixed inputs before model calls', async (t) => {
  const read = t.mock.fn();
  const { post } = await setup(t, read);
  assert.equal((await post({ image }, '00000000')).status, 401);
  for (const body of [{ image: 'https://example.org' }, { poem: verse, image }, { poem: 'x' }, { poem: verse.repeat(300) }]) {
    assert.equal((await post(body)).status, 400);
  }
  assert.equal(read.mock.callCount(), 0);
});

test('withholds English for unclear text and accepts a text-only correction and another card', async (t) => {
  const read = t.mock.fn(async () => result);
  read.mock.mockImplementationOnce(async () => ({ ...result, reviewNote: 'Check the last word.' }));
  const { post } = await setup(t, read);
  assert.deepEqual(await (await post({ poem: verse })).json(), {
    poem: verse, printed: '', reviewNote: 'Check the last word.',
  });
  assert.deepEqual(await (await post({ poem: verse })).json(), result);
  assert.deepEqual(read.mock.calls[1].arguments, [{ poem: verse, printed: '' }]);
  assert.equal((await post({ image })).status, 200);
});

test('a provider failure leaks no detail and releases the reader for retry', async (t) => {
  const read = t.mock.fn(async () => result);
  read.mock.mockImplementationOnce(async () => { throw new Error('sensitive'); });
  const { post } = await setup(t, read);
  const response = await post({ image });
  assert.equal(response.status, 502);
  assert.doesNotMatch(await response.text(), /sensitive/);
  assert.equal((await post({ image })).status, 200);
});

test('the three deck examples match by Persian text, without using card numbers', () => {
  assert.equal(openings.split('\n').length, 495);
  for (const [phrase, expected] of [
    ['داني كه چيست دولت', 392], ['دیدار یار', 392], ['آسایش دو گیتی', 5],
    ['دِل میرود ز دستم', 5], ['ساقی به نور باذه برافروز جام ما', 11], ['پیام ما', 11],
  ]) {
    const [match] = findGhazals([phrase]);
    assert.equal(match.number, expected, phrase);
    assert.ok(match.poem.startsWith(match.opening));
  }
  assert.deepEqual(findGhazals(['۵۲', '', '…', '۱۲۳۴۵۶', 'abcdef']), []);
  assert.deepEqual(findGhazals(['گلابی بنفش خیابان']), []);
  assert.equal(findGhazals(['حافظ']).length, 3);
});

test('manual search runs with no billing or access code, even in preview mode', async (t) => {
  const { base } = await setup(t);
  const search = phrase => fetch(`${base}/api/search`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ phrase }),
  });
  const response = await search('هرگز نمیرد آنکه');
  assert.equal(response.status, 200);
  const { matches } = await response.json();
  assert.equal(matches[0].number, 11);
  assert.match(matches[0].excerpt, /هرگز/);
  assert.equal((await search('ا'.repeat(101))).status, 400);
  assert.equal((await search(52)).status, 400);
});

test('SDK identifies a card before translating only the selected reference text', async (t) => {
  const bodies = [];
  const printed = 'روزهای خوب در راه است';
  const scan = {
    title: 'دیدار یار', openingRight: 'دانی که چیست دولت', openingLeft: '',
    phrases: ['از جان طمع بریدن آسان بود لیکن'], printed,
  };
  const output = { translation: 'What is good fortune?', reviewNote: '', reflection: 'A reunion.',
    printedTranslation: 'Good days are ahead.' };
  const bytes = await sharp({ create: { width: 80, height: 110, channels: 3, background: 'white' } })
    .jpeg().toBuffer();
  t.mock.method(globalThis, 'fetch', async (url, init) => {
    bodies.push(JSON.parse(init.body));
    return Response.json({ status: 'completed', output: [{
      type: 'message', role: 'assistant',
      content: [{ type: 'output_text', text: JSON.stringify(bodies.length === 1 ? scan : output) }],
    }] });
  });
  const read = createReader('test-key');
  const found = await read({ image: `data:image/jpeg;base64,${bytes.toString('base64')}` });
  assert.equal(found.matches[0].number, 392);
  assert.equal(found.printed, printed);
  assert.equal(found.translation, undefined);
  assert.equal(bodies.length, 1);
  const selected = { poem: found.matches[0].poem, printed };
  assert.deepEqual(await read(selected), { ...output, ...selected });
  assert.equal(bodies[0].store, false);
  const [photo] = bodies[0].input[0].content;
  assert.equal(photo.type, 'input_image');
  assert.equal(photo.detail, 'high');
  assert.match(photo.image_url, /^data:image\/jpeg;base64,/);
  assert.deepEqual(bodies[1].input[0].content, [{ type: 'input_text', text: JSON.stringify(selected) }]);
});
