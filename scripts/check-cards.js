// Explicit live test: one billed image request per supplied JPEG, no translations.
import { readFile } from 'node:fs/promises';
import { cardInput, createReader } from '../reading.js';

const pairs = process.argv.slice(2);
if (!pairs.length || pairs.length % 2 || !process.env.OPENAI_API_KEY) {
  throw new Error('Set OPENAI_API_KEY and supply pairs: ghazal-number path-to-card.jpg');
}
const read = createReader(process.env.OPENAI_API_KEY, process.env.OPENAI_MODEL,
  clues => console.log('Recognized fragments:', clues));
while (pairs.length) {
  const expected = Number(pairs.shift());
  const bytes = await readFile(pairs.shift());
  const input = cardInput.parse({ image: `data:image/jpeg;base64,${bytes.toString('base64')}` });
  try {
    const { matches } = await read(input);
    console.log(`Expected ${expected}; ranked matches: ${matches.map(m => m.number).join(', ') || 'none'}`);
    if (matches[0]?.number !== expected) process.exitCode = 1;
  } catch (error) {
    console.error('Card check failed:', error.name, error.status, error.code);
    process.exitCode = 1;
    break;
  }
}
