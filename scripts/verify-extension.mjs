import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { mkdir, rm } from 'node:fs/promises';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { dirname, join, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from '@playwright/test';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const extensionPath = join(root, '.output', 'chrome-mv3');
const screenshotDirectory = join(root, 'docs', 'screenshots');
const edgePath =
  process.env.POTG_BROWSER_PATH ??
  'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe';

assert(existsSync(extensionPath), 'Run npm run build before npm run test:e2e');
assert(existsSync(edgePath), 'Set POTG_BROWSER_PATH to a Chromium executable');

const tempRoot = resolve(tmpdir(), 'put-on-the-glasses-e2e');
const profilePath = join(tempRoot, String(process.pid) + '-' + Date.now());
assert(
  resolve(profilePath).startsWith(tempRoot + sep),
  'Temporary profile must stay inside the dedicated E2E directory',
);

await mkdir(profilePath, { recursive: true });
await mkdir(screenshotDirectory, { recursive: true });

const fixture = [
  '<!doctype html><html lang="zh-CN"><head><meta charset="utf-8">',
  '<title>真话眼镜测试页</title>',
  '<style>',
  'body{margin:0;padding:48px;font:16px system-ui;background:#f4f7f6;color:#202223}',
  'main{max-width:720px;margin:auto}h1{font-size:32px}',
  '.actions{display:flex;flex-wrap:wrap;gap:12px;margin:28px 0}',
  'button{min-height:44px;padding:0 18px;border:1px solid #202223;border-radius:6px;background:#fff}',
  '.reward{padding:18px;border-left:4px solid #d84632;background:#fff}',
  '</style></head><body><main>',
  '<h1>真话眼镜测试页</h1>',
  '<div class="actions">',
  '<button id="uninstall">残忍卸载</button>',
  '<button id="leave">狠心离开</button>',
  '<button id="pay">立即支付</button>',
  '<button id="custom">马上续费</button>',
  '</div>',
  '<p class="reward">大额补贴 · 开心领取</p>',
  '<div id="dynamic"></div>',
  '<script>setTimeout(()=>{document.querySelector("#dynamic").textContent="免密支付"},100)</script>',
  '</main></body></html>',
].join('');

const server = createServer((request, response) => {
  response.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
  response.end(fixture);
});

await new Promise((resolveListen) => server.listen(0, '127.0.0.1', resolveListen));
const address = server.address();
assert(address && typeof address === 'object');
const fixtureUrl = 'http://127.0.0.1:' + address.port;

const context = await chromium.launchPersistentContext(profilePath, {
  executablePath: edgePath,
  headless: false,
  viewport: { width: 1280, height: 800 },
  args: [
    '--disable-extensions-except=' + extensionPath,
    '--load-extension=' + extensionPath,
    '--no-first-run',
  ],
});

try {
  const page = context.pages()[0] ?? (await context.newPage());
  await page.goto(fixtureUrl);
  await page.waitForFunction(() => document.querySelector('#uninstall')?.textContent === '立即卸载');

  await assertText(page, '#leave', '开心离开');
  await assertText(page, '#pay', '残忍支付');
  await assertText(page, '.reward', '小额补贴 · 谨慎领取');
  await assertText(page, '#dynamic', '狠心支付');
  await assertHorizontalFit(page);

  await page.screenshot({
    path: join(screenshotDirectory, 'translated-page.png'),
    fullPage: true,
  });

  const worker =
    context.serviceWorkers()[0] ??
    (await context.waitForEvent('serviceworker', { timeout: 10_000 }));
  const extensionId = new URL(worker.url()).hostname;

  const options = await context.newPage();
  await options.setViewportSize({ width: 1200, height: 820 });
  await options.goto('chrome-extension://' + extensionId + '/options.html');
  await options.locator('#custom-source').fill('马上续费');
  await options.locator('#custom-replacement').fill('确认续费');
  await options.locator('#custom-form button[type="submit"]').click();
  await options.locator('#custom-list .rule-row').waitFor();
  await assertHorizontalFit(options);
  await options.screenshot({
    path: join(screenshotDirectory, 'options.png'),
    fullPage: true,
  });
  await options.setViewportSize({ width: 390, height: 844 });
  await assertHorizontalFit(options);
  await options.screenshot({
    path: join(screenshotDirectory, 'options-mobile.png'),
    fullPage: true,
  });

  await page.bringToFront();
  await page.reload();
  await assertText(page, '#custom', '确认续费');

  const popup = await context.newPage();
  await popup.setViewportSize({ width: 360, height: 380 });
  await popup.goto('chrome-extension://' + extensionId + '/popup.html');
  await popup.locator('h1').waitFor();
  await assertHorizontalFit(popup);
  await popup.screenshot({
    path: join(screenshotDirectory, 'popup.png'),
  });
  await popup.locator('input[value="satire"]').check();
  await page.bringToFront();
  await assertText(page, '#pay', '家破人亡支付');

  process.stdout.write(
    'Verified content translation, dynamic DOM, custom rules, popup controls, and options.\n',
  );
  process.stdout.write('Screenshots: ' + relative(root, screenshotDirectory) + '\n');
} finally {
  await context.close();
  await new Promise((resolveClose) => server.close(resolveClose));
  await rm(profilePath, { recursive: true, force: true });
}

async function assertText(page, selector, expected) {
  await page.waitForFunction(
    ({ target, text }) => document.querySelector(target)?.textContent === text,
    { target: selector, text: expected },
  );
  assert.equal(await page.locator(selector).textContent(), expected);
}

async function assertHorizontalFit(page) {
  const metrics = await page.evaluate(() => ({
    bodyText: document.body.innerText.trim(),
    clientWidth: document.documentElement.clientWidth,
    scrollWidth: document.documentElement.scrollWidth,
  }));
  assert(metrics.bodyText.length > 0, 'Page must not be blank');
  assert(
    metrics.scrollWidth <= metrics.clientWidth + 1,
    'Page has horizontal overflow: ' + JSON.stringify(metrics),
  );
}
