// Takes Lampmoth's screenshots in a real browser: serves game/ with serve.ts, starts headless
// Chrome at 1280x800, opens each scene listed in shots.json, waits for the page to set
// window.__shotReady, and saves what Chrome drew as a JPEG in screenshots/.
//   node tools/shoot.ts [--port 8132] [--chrome <path>]
import { spawn } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const args = process.argv.slice(2);
const flag = (name: string, fallback: string) => (args.includes(name) ? args[args.indexOf(name) + 1] : fallback);
const port = flag('--port', '8132');
const chrome = flag('--chrome', 'C:/Program Files/Google/Chrome/Application/chrome.exe');
const debugPort = 9352;
const scenes: { name: string; query: string }[] = JSON.parse(readFileSync(join(root, 'shots.json'), 'utf8'));
const wait = (ms: number) => new Promise((done) => setTimeout(done, ms));

const server = spawn(process.execPath, [join(root, 'serve.ts'), '--port', port], { stdio: 'ignore' });
const profile = mkdtempSync(join(tmpdir(), 'lampmoth-shoot-'));
const browser = spawn(chrome, ['--headless=new', `--remote-debugging-port=${debugPort}`, `--user-data-dir=${profile}`, '--hide-scrollbars', '--window-size=1280,800', 'about:blank'], { stdio: 'ignore' });

async function pageSocketUrl(): Promise<string> {
  for (let tries = 0; tries < 80; tries += 1) {
    try {
      const targets = await (await fetch(`http://127.0.0.1:${debugPort}/json/list`)).json();
      const page = targets.find((t: { type: string }) => t.type === 'page');
      if (page) return page.webSocketDebuggerUrl;
    } catch {
      // Chrome is still starting.
    }
    await wait(250);
  }
  throw new Error('Chrome never opened its debugging port');
}

try {
  const socket = new WebSocket(await pageSocketUrl());
  await new Promise((done) => socket.addEventListener('open', done, { once: true }));
  let id = 0;
  const pending = new Map<number, (value: any) => void>();
  socket.addEventListener('message', (event) => {
    const reply = JSON.parse(String(event.data));
    if (reply.id && pending.has(reply.id)) pending.get(reply.id)!(reply.result ?? reply.error);
  });
  const call = (method: string, params: object = {}) =>
    new Promise<any>((done) => {
      id += 1;
      pending.set(id, done);
      socket.send(JSON.stringify({ id, method, params }));
    });

  await call('Emulation.setDeviceMetricsOverride', { width: 1280, height: 800, deviceScaleFactor: 1, mobile: false });
  for (const scene of scenes) {
    await call('Page.navigate', { url: `http://localhost:${port}/${scene.query}` });
    let ready = false;
    for (let tries = 0; tries < 300 && !ready; tries += 1) {
      await wait(100);
      ready = (await call('Runtime.evaluate', { expression: 'window.__shotReady === true' })).result?.value === true;
    }
    if (!ready) throw new Error(`${scene.name}: the page never set __shotReady`);
    await wait(300);
    const { data } = await call('Page.captureScreenshot', { format: 'jpeg', quality: 85 });
    const bytes = Buffer.from(data, 'base64');
    writeFileSync(join(root, 'screenshots', scene.name), bytes);
    console.log(`${scene.name}: ${bytes.length} bytes`);
  }
  socket.close();
} finally {
  browser.kill();
  server.kill();
  await wait(500);
  try {
    rmSync(profile, { recursive: true, force: true, maxRetries: 5 });
  } catch {
    // Chrome may still hold its profile on Windows; the OS clears the temp folder later.
  }
}
