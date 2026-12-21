// Regenerate the local text snapshot. No network access is needed at search time.
import { writeFile } from 'node:fs/promises';
import { setTimeout as delay } from 'node:timers/promises';

const poems = Array(495);
let next = 0;
async function download(number) {
  const path = `/hafez/ghazal/sh${number}`;
  const url = new URL('https://api.ganjoor.net/api/ganjoor/poem');
  url.searchParams.set('url', path);
  for (const field of ['catInfo', 'rhymes', 'recitations', 'images', 'songs', 'comments', 'navigation']) {
    url.searchParams.set(field, 'false');
  }
  for (let attempt = 0; ; attempt++) {
    try {
      const response = await fetch(url, { signal: AbortSignal.timeout(20000) });
      if (!response.ok) throw new Error(`${path}: HTTP ${response.status}`);
      const poem = await response.json();
      if (poem.fullUrl !== path || !poem.verses?.length || poem.verses.some(v => !v.text.trim())) {
        throw new Error(`Unexpected poem data for ${path}: ${poem.fullUrl}`);
      }
      return poem.verses.sort((a, b) => a.vOrder - b.vOrder).map(v => v.text.trim()).join('\n');
    } catch (error) {
      if (attempt >= 3) throw error;
      await delay(2000 * 2 ** attempt);
    }
  }
}

async function worker() {
  while (next < poems.length) {
    const i = next++;
    poems[i] = await download(i + 1);
    if ((i + 1) % 50 === 0) console.log(`Fetched ghazal ${i + 1}`);
  }
}

await Promise.all([worker(), worker(), worker()]);
if (new Set(poems).size !== poems.length) throw new Error('Duplicate ghazal in export');
await writeFile(new URL('../ghazals.json', import.meta.url), JSON.stringify(poems, null, 2) + '\n');
console.log(`Saved ${poems.length} distinct ghazals.`);
