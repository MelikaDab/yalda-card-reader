import { bin, install, Tunnel } from 'cloudflared';
import qr from 'qrcode-terminal';

export async function startTunnel(localUrl) {
  console.log('Creating a temporary Cloudflare link. Keep this terminal open.');
  await install(bin, {});
  const tunnel = Tunnel.quick(localUrl);
  tunnel.once('url', url => {
    console.log(`Open on your phone: ${url}`);
    qr.generate(url, { small: true });
    console.log('Keep the Mac awake. Press Ctrl+C to close the phone link.');
  });
  tunnel.once('connected', () => console.log('Phone link connected.'));
  tunnel.once('exit', () => {
    console.log('Phone link closed. Run npm run phone to start a new session.');
    process.exit();
  });
  process.once('SIGINT', () => tunnel.stop());
  process.once('SIGTERM', () => tunnel.stop());
}
