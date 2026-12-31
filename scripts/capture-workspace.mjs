import { chromium } from '@playwright/test';
const b = await chromium.launch({ channel: 'chromium' });
try {
  const p = await b.newPage({
    viewport: { width: 1200, height: 630 },
    deviceScaleFactor: 1
  });
  for (const slug of ['online-whiteboard', 'desk']) {
    await p.goto(
      'http://localhost:' + (process.env.STICKY_TEST_PORT || 8799) + '/' + slug,
      { waitUntil: 'domcontentloaded' }
    );
    await p.locator('.ws-hero').waitFor({ timeout: 9000 });
    await p.evaluate(() => {
      const hero = document.querySelector('.ws-hero');
      const card = document.createElement('div');
      card.className = 'ws ws-page';
      document.body.replaceChildren(card);
      card.appendChild(hero);
      document.querySelector('.ws-actions').remove();
      document.querySelector('.ws-name').prepend('Toolso.me');
    });
    await p.addStyleTag({
      content:
        '.ws-page{width:1200px;max-width:none;padding:48px;height:630px;display:grid;background:linear-gradient(120deg,#eaeeff,#f4f6ff);margin:0;font-family:Inter,Arial,sans-serif}.ws-hero{margin:0;padding:50px;grid-template-columns:42% 58%;gap:16px;border-radius:32px;box-shadow:0 18px 44px #28355b12}.ws-page h1{font-size:52px}.ws-page p{font-size:19px}.ws-name{font-size:24px}.ws-stage{padding:18px}.ws-name svg{width:28px;height:28px}'
    });
    await p.evaluate(() => document.fonts.ready);
    await p.screenshot({
      path: 'public/images/desk/' + slug + '.png',
      animations: 'disabled'
    });
  }
} finally {
  await b.close();
}
