// Run against a local production build. Only the three isolated product demos are captured.
import { chromium } from '@playwright/test';
import fs from 'node:fs/promises';
const cards = JSON.parse(await fs.readFile('src/data/deskShares.json', 'utf8'));
const base = 'http://localhost:' + (Number(process.env.DESK_PORT) || 8794);
const dir = 'public/images/extensions/share';
await fs.mkdir(dir, { recursive: true });
const font = (
  await fs.readFile('src/pages/extensions/todo/dm-sans.woff2')
).toString('base64');
const browser = await chromium.launch({ channel: 'chromium' });
try {
  for (const [slug, product] of Object.entries(cards)) {
    const [selector, background, accent] = {
      'sticky-notes': ['.demo-window', '#fff3d2', '#ffbf39'],
      'to-do': ['.td-board', '#ddf8ef', '#18b89e'],
      timer: ['.tm', '#ffead6', '#ff782b']
    }[slug];
    const p = await browser.newPage({
      colorScheme: 'light',
      reducedMotion: 'reduce',
      viewport: { width: slug === 'sticky-notes' ? 610 : 520, height: 1050 },
      deviceScaleFactor: 2
    });
    await p.goto(base + '/extensions/' + slug, {
      waitUntil: 'domcontentloaded'
    });
    const preview = p.locator('.demo-stage ' + selector);
    await preview.waitFor();
    if (slug === 'to-do')
      await p.getByText('Plan the weekend hike', { exact: true }).click();
    if (slug === 'timer')
      await p.getByRole('button', { name: 'Focus', exact: true }).click();
    await p.mouse.move(0, 0);
    await p.evaluate(() => document.fonts.ready);
    const shot = await preview.screenshot({ animations: 'disabled' });
    const icon = (
      await fs.readFile('public/images/extensions/icons/' + slug + '.svg')
    ).toString('base64');
    const card = await browser.newPage({
      viewport: { width: 1200, height: 630 }
    });
    await card.setContent(`<style>
 @font-face{font-family:DM;src:url(data:font/woff2;base64,${font})}
 *{box-sizing:border-box}
 body{font:500 30px DM;margin:0;color:#192139;display:grid;grid-template-columns:480px 1fr;gap:34px;padding:53px 66px;height:630px;align-items:center;background:radial-gradient(ellipse at 100% 125%,${accent}80,transparent 65%),${background}}
 header{font-size:36px;font-weight:850;letter-spacing:-2px}
 header span{color:#495be9}
 h1{font-size:70px;letter-spacing:-4px;line-height:1.07;margin:19px 0}
 p{font-size:36px;line-height:1.19;letter-spacing:-1.1px;margin:0;max-width:422px;color:#37415a;text-wrap:balance}
 .mark{display:block;width:82px;margin-top:57px}
 section{justify-self:center;background:white;box-shadow:0 20px 48px #34210b21,0 2px 4px #441c0d0a;border-radius:32px;padding:22px}
 section img{display:block;width:auto;height:auto;max-width:510px;max-height:468px;border-radius:16px}
 </style><main><header>Tool<span>so.me</span></header><img class=mark src="data:image/svg+xml;base64,${icon}"><h1></h1><p></p></main><section><img src="data:image/png;base64,${shot.toString(
   'base64'
 )}"></section>`);
    await card
      .locator('h1')
      .evaluate((el, v) => (el.textContent = v), product.name);
    await card
      .locator('p')
      .evaluate((el, v) => (el.textContent = v), product.headline);
    await card.evaluate(() => document.fonts.ready);
    await card.screenshot({ path: dir + '/' + slug + '.png' });
    await p.close();
    await card.close();
  }
} finally {
  await browser.close();
}
