// Both the Mac server and the production build serve only these public assets.
export const assets = new Map([
  ['/', ['public/index.html', 'text/html; charset=utf-8']],
  ['/styles.css', ['public/styles.css', 'text/css']],
  ['/app.js', ['public/app.js', 'text/javascript']],
  ['/nightingales.webp', ['public/nightingales.webp', 'image/webp']],
  ['/fruit.webp', ['public/fruit.webp', 'image/webp']],
  ['/trim.webp', ['public/trim.webp', 'image/webp']],
  ['/paper.webp', ['public/paper.webp', 'image/webp']],
  ['/serif.woff2', ['node_modules/@fontsource-variable/libre-baskerville/files/libre-baskerville-latin-wght-normal.woff2', 'font/woff2']],
  ['/serif-ext.woff2', ['node_modules/@fontsource-variable/libre-baskerville/files/libre-baskerville-latin-ext-wght-normal.woff2', 'font/woff2']],
  ['/persian.woff2', ['node_modules/parastoo-font/dist/Without-Latin/Parastoo-WOL.woff2', 'font/woff2']],
  ['/manifest.webmanifest', ['public/manifest.webmanifest', 'application/manifest+json']],
  ['/apple-touch-icon.png', ['public/apple-touch-icon.png', 'image/png']],
  ['/icon-192.png', ['public/icon-192.png', 'image/png']],
  ['/icon-512.png', ['public/icon-512.png', 'image/png']],
]);
