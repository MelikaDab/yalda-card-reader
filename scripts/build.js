import { copyFile, mkdir } from 'node:fs/promises';
import { assets } from '../assets.js';

const output = new URL('../dist/', import.meta.url);
await mkdir(output, { recursive: true });
for (const [route, [source]] of assets) {
  const name = route === '/' ? 'index.html' : route.slice(1);
  await copyFile(new URL(`../${source}`, import.meta.url), new URL(name, output));
}
console.log(`Built ${assets.size} public files for Yalda.`);
