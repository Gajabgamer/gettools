// Regenerate the 16:10 listing art and the social link preview from one illustration.
import { chromium } from 'playwright';
import { readFileSync } from 'node:fs';

const svg = readFileSync('public/images/extensions/featured/relay.svg', 'utf8');
const font = readFileSync('src/pages/extensions/todo/dm-sans.woff2').toString(
  'base64'
);
const browser = await chromium.launch({ channel: 'chromium', headless: true });
try {
  for (const share of [false, true]) {
    const page = await browser.newPage({
      viewport: share
        ? { width: 1200, height: 630 }
        : { width: 1280, height: 800 }
    });
    await page.setContent(`<style>
      @font-face{font-family:DM;src:url(data:font/woff2;base64,${font})}
      *{margin:0}
      body{font:26px DM,Arial,sans-serif;color:#182654;height:100vh;position:relative;
        background:radial-gradient(ellipse at 89% 10%, #c6f7fc, transparent 52%),radial-gradient(ellipse at 15% 87%,#d8d3ff,transparent 62%),linear-gradient(135deg,#eff4ff,#a7beff);overflow:hidden}
      body:before{content:'';position:absolute;inset:0;background:radial-gradient(#4c62ba38 1.4px,transparent 1.6px) 0 0/25px 25px;mask-image:linear-gradient(110deg,transparent 30%,black)}
      svg{position:absolute;top:0;height:100%;${share ? 'right:0;width:57%' : 'right:14%;width:83%'}}
      main{position:absolute;left:66px;top:94px;width:490px}
      b{font-size:35px;letter-spacing:-1.5px}b span,h1 span{color:#4255d8}
      h1{font-size:74px;line-height:1.01;letter-spacing:-4px;margin:50px 0 26px}
      p{max-width:430px;font-weight:500;line-height:1.38;color:#344674}
    </style>${
      share
        ? '<main><b>Tool<span>so.me</span> &nbsp; / &nbsp; Relay</b><h1>Stop texting<br><span>yourself.</span></h1><p>Pair your phone once. Send screenshots, links and files straight from your browser.</p></main>'
        : ''
    }${svg}`);
    await page.evaluate(() => document.fonts.ready);
    await page.screenshot({
      path:
        'public/images/extensions/' +
        (share ? 'share/online-clipboard.png' : 'relay.png')
    });
    await page.close();
  }
} finally {
  await browser.close();
}
