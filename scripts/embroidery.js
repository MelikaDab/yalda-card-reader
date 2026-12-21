// Rebuild the transparent embroidery pieces from the original, unmodified scans.
import sharp from 'sharp';
import { fileURLToPath } from 'node:url';

const asset = name => fileURLToPath(new URL(`../public/${name}`, import.meta.url));

async function cutout(name, box, paper) {
  const [left, top, width, height] = box;
  const rgba = await sharp(asset(`${name}.jpg`)).extract({ left, top, width, height })
    .ensureAlpha().raw().toBuffer();
  // Fade just the backing cloth. Keep dark stitches and the original thread texture.
  for (let i = 0; i < rgba.length; i += 4) {
    const difference = Math.max(paper[0] - rgba[i], paper[1] - rgba[i + 1], paper[2] - rgba[i + 2]);
    const alpha = Math.max(0, Math.min(1, (difference - 12) / 47));
    rgba[i + 3] = Math.round(255 * alpha);
  }
  return sharp(rgba, { raw: { width, height, channels: 4 } });
}

const cloth = [235, 227, 214];
const fruit = await cutout('pomegranate', [90, 0, 560, 920], [225, 221, 199]);
const bird = await cutout('style', [4, 503, 191, 224], cloth);
// The tip of a leaf from the row above extends into the top right of the bird crop.
const cleanBird = await bird.composite([{
  input: { create: { width: 30, height: 15, channels: 4, background: '#fff' } },
  top: 0, left: 161, blend: 'dest-out',
}]).png().toBuffer();
const logo = await cutout('pomegranate1', [39, 0, 636, 921], [204, 186, 163]);
const trim = await cutout('style', [252, 631, 122, 94], cloth);

await sharp({ create: { width: 1020, height: 548, channels: 4, background: '#0000' } })
  .composite([
    { input: await fruit.resize(330).png().toBuffer(), left: 345, top: 2 },
    { input: await sharp(cleanBird).resize(300).png().toBuffer(), left: 18, top: 133 },
    { input: await sharp(cleanBird).flop().resize(300).png().toBuffer(), left: 702, top: 133 },
  ]).webp({ quality: 94 }).toFile(asset('nightingales.webp'));
for (const size of [180, 192, 512]) {
  const name = size === 180 ? 'apple-touch-icon.png' : `icon-${size}.png`;
  const mark = await logo.clone().resize({ height: Math.round(size * .76) }).png().toBuffer();
  await sharp({ create: { width: size, height: size, channels: 3, background: '#F8F1DF' } })
    .composite([{ input: mark, gravity: 'center' }]).png().toFile(asset(name));
}
await logo.resize(128).webp({ quality: 92 }).toFile(asset('fruit.webp'));
await trim.webp({ lossless: true }).toFile(asset('trim.webp'));

// Mirror a blank patch from the first scan into a seamless paper texture.
const strip = sharp(asset('pomegranate.jpg')).extract({ left: 4, top: 174, width: 76, height: 270 });
const tile = await strip.png().toBuffer();
const mirror = await sharp(tile).flop().png().toBuffer();
await sharp({ create: { width: 152, height: 540, channels: 3, background: '#fff' } })
  .composite([
    { input: tile, left: 0, top: 0 }, { input: mirror, left: 76, top: 0 },
    { input: await sharp(tile).flip().png().toBuffer(), left: 0, top: 270 },
    { input: await sharp(mirror).flip().png().toBuffer(), left: 76, top: 270 },
  ]).webp({ lossless: true }).toFile(asset('paper.webp'));
