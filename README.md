# Yalda · Fāl-e Hāfez

Use a physical Persian poetry deck and a phone browser. Run it on Vercel for a permanent link or on your Mac for a temporary session.

## Deploy from GitHub

1. Sign in to [Vercel](https://vercel.com/new) with GitHub. Import the private `MelikaDab/yalda-card-reader` repository, granting access only to that repo. Use the repository root, **Other** framework, and the default Node.js runtime (22.18+). `vercel.json` configures the build, static files and Node function.
2. Under **Environment Variables**, add `OPENAI_API_KEY` and `ACCESS_CODE` for Production. Use a separate random 8–12 digit code, preferably 12 digits. Mark both sensitive if offered. Never prefix either with `PUBLIC_`, put them in GitHub, or paste the OpenAI key into the phone. `OPENAI_MODEL` is optional.
3. Deploy. If changing variables after deployment, redeploy so the new values take effect. Use the production `.vercel.app` domain, not a preview URL. Future pushes to `main` trigger production builds when Git integration is enabled.
4. Visit `/api/status` on the deployed domain. `{"ready":true}` means both settings are present, not that OpenAI billing was tested. Without both, paid readings stay disabled. Search for `دانی که چیست دولت` (Ghazal 392), then test a card.

The website and poem search are public even though the repository is private. Only paid readings require the code. The request limits in the Node function are per instance, not a global spending cap. Configure an OpenAI budget or hard limit separately.

## Add Yalda to a phone

On iPhone, open the production link in Safari, choose **Share → Add to Home Screen**, enable **Open as Web App** if shown, and tap **Add**. On Android, choose **Install app** or **Add to Home screen** in Chrome. The installed reader uses the pomegranate icon and opens in standalone mode. It needs internet, but not a running Mac.

## Start a temporary Mac session

1. Use Node.js 22.18 or newer. Run `npm ci` for a fresh checkout.
2. Create `.env` locally. Put your [OpenAI API key](https://platform.openai.com/api-keys) after `OPENAI_API_KEY=` and save. API billing is separate from a ChatGPT subscription. Never put the key into the phone or share it. Without a key, **See a sample reading** works, but live readings are disabled.
3. In this folder run `npm run phone`. The first run downloads Cloudflare’s tunnel helper. Scan the QR code in the terminal or open the HTTPS address in Safari or Chrome. The address changes each session.
4. Tap **Open camera**, allow camera access, and tap **Read card**. Enter the private numeric code printed on the Mac when prompted. The code stays in the tab’s memory until refresh. Keep the Mac awake, connected, and the terminal open. To end the session press Ctrl+C. Restart after changing `.env`.

For Mac-only use, run `npm start` and visit http://127.0.0.1:3000. A phone visiting an ordinary `http://` LAN address won’t have live camera access.

## Rehearse before guests arrive

- Try 3–5 cards under the actual lights, including the most ornate. Fill the frame with an upright card. Avoid glare, shadows and fingers over the letters.
- Compare the suggested opening couplets with your card. Tap the matching one to translate the full Ganjoor edition. Card numbers, wording and verse order can differ. A single suggestion can still be wrong.
- If nothing matches, use **Search poems** with three or four words from one line, such as `دانی که چیست دولت`. This searches the reader’s collection without calling OpenAI. Try another phrase or **Enter the full verse instead** for a different edition or a non-Hafez card.
- Check **Original Persian** and use **Edit Persian** to adjust the text and translate again without another photo. Check that printed commentary is separate from the AI reflection. Try **Next card** a few times.
- Live readings need internet. If you need an offline backup, take screenshots of a few verified readings ahead of time.

## Privacy and testing

The temporary Cloudflare URL is public to anyone with the link. The paid endpoint requires a private code. A scan uses one OpenAI call for the contrast-adjusted photo and a list of opening lines. Selecting a poem uses a separate text-only call for translation and reflection. Phrase searches go only to the reader server (Vercel or your Mac via Cloudflare), not to OpenAI. The app does not write card content to disk or log it, and requests `store: false`. Provider [data handling policies](https://developers.openai.com/api/docs/guides/your-data/) still apply.

`npm test` runs local API tests with simulated model replies. No API key or paid calls are needed. These tests don’t establish recognition accuracy on your deck.

`node --env-file=.env scripts/check-cards.js 392 path/to/card.jpg` is an optional **paid** recognition check. It sends the supplied JPEG for identification and prints recognized fragments and ranked ghazal numbers. Supply additional number/path pairs to check more cards.

## Persian source

`ghazals.json` is a snapshot of [Ganjoor’s 495 Hafez ghazals](https://ganjoor.net/hafez/ghazal), in Ganjoor order starting at 1. Only verse text is imported, not explanations, comments or translations. Run `node scripts/import-ganjoor.js` to refresh from the [Ganjoor API](https://api.ganjoor.net/). Restart the server after refreshing.
