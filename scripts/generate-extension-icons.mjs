import fs from 'node:fs';
import path from 'node:path';
import { chromium } from 'playwright';

const ROOT = process.cwd();
const EXT_ROOT = path.join(ROOT, 'extensions');
const PUBLIC_ICONS = path.join(ROOT, 'public', 'images', 'extensions', 'icons');

const CHROME_CANDIDATES = [
  'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
  'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
  'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
  'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe'
];
const EXECUTABLE_PATH = CHROME_CANDIDATES.find((p) => fs.existsSync(p));
if (!EXECUTABLE_PATH) {
  throw new Error('Could not find local Chrome or Edge executable.');
}

function makeSvg(bgTop, bgBot, glyph) {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="128" height="128" viewBox="0 0 128 128" fill="none">
  <defs>
    <linearGradient id="g" x1="0" y1="0" x2="128" y2="128" gradientUnits="userSpaceOnUse">
      <stop stop-color="${bgTop}"/>
      <stop offset="1" stop-color="${bgBot}"/>
    </linearGradient>
  </defs>
  <rect width="128" height="128" rx="28" fill="url(#g)"/>
  ${glyph}
</svg>`;
}

// Crisp, bold, single-silhouette symbols designed to stay readable down to 16x16px
const ICON_SPECS = {
  'online-clipboard': makeSvg(
    '#5B6FE6',
    '#3E50C2',
    `<rect x="30" y="30" width="68" height="76" rx="12" fill="none" stroke="#FFFFFF" stroke-width="9"/>
     <rect x="48" y="20" width="32" height="18" rx="6" fill="#FFFFFF"/>
     <path d="M64 52 V86 M50 66 L64 52 L78 66" stroke="#FFFFFF" stroke-width="8.5" stroke-linecap="round" stroke-linejoin="round"/>`
  ),

  'smart-tab': makeSvg(
    '#1E293B',
    '#0F172A',
    `<path d="M51 77 L77 51" stroke="#34D399" stroke-width="10" stroke-linecap="round"/>
     <path d="M63 39 L72 30 A18 18 0 0 1 98 56 L89 65" stroke="#10B981" stroke-width="10" stroke-linecap="round"/>
     <path d="M65 89 L56 98 A18 18 0 0 1 30 72 L39 63" stroke="#6EE7B7" stroke-width="10" stroke-linecap="round"/>
     <circle cx="96" cy="28" r="7" fill="#FBBF24"/>`
  ),

  'quick-snap': makeSvg(
    '#0EA5E9',
    '#0369A1',
    `<path d="M24 52 A12 12 0 0 1 36 40 H46 L53 28 H75 L82 40 H92 A12 12 0 0 1 104 52 V88 A12 12 0 0 1 92 100 H36 A12 12 0 0 1 24 88 Z" fill="#FFFFFF"/>
     <circle cx="64" cy="69" r="18" fill="#0284C7"/>
     <circle cx="64" cy="69" r="9" fill="#BAE6FD"/>`
  ),

  'quick-resize': makeSvg(
    '#10B981',
    '#047857',
    `<rect x="24" y="24" width="80" height="80" rx="14" fill="none" stroke="#FFFFFF" stroke-width="8" stroke-opacity="0.45"/>
     <path d="M52 28 V52 H28 M76 100 V76 H100" stroke="#FFFFFF" stroke-width="9.5" stroke-linecap="round" stroke-linejoin="round"/>
     <path d="M26 26 L51 51 M102 102 L77 77" stroke="#FFFFFF" stroke-width="9.5" stroke-linecap="round"/>`
  ),

  'plain-paste': makeSvg(
    '#EA580C',
    '#B43C08',
    `<rect x="28" y="34" width="72" height="12" rx="6" fill="#FFFFFF"/>
     <rect x="28" y="58" width="56" height="12" rx="6" fill="#FFFFFF"/>
     <rect x="28" y="82" width="66" height="12" rx="6" fill="#FFFFFF"/>
     <circle cx="96" cy="64" r="9" fill="#FDE68A"/>`
  ),

  'clean-read': makeSvg(
    '#4F46E5',
    '#312E81',
    `<rect x="30" y="24" width="68" height="80" rx="12" fill="#FDFBF7"/>
     <path d="M68 24 H86 V56 L77 48 L68 56 Z" fill="#F59E0B"/>
     <rect x="44" y="64" width="40" height="8" rx="4" fill="#94A3B8"/>
     <rect x="44" y="80" width="32" height="8" rx="4" fill="#CBD5E1"/>`
  ),

  'quick-cite': makeSvg(
    '#E11D48',
    '#9F1239',
    `<path d="M32 68 C32 46 42 34 58 28 L62 40 C52 44 47 51 47 60 H59 V90 H32 Z" fill="#FFFFFF"/>
     <path d="M70 68 C70 46 80 34 96 28 L100 40 C90 44 85 51 85 60 H97 V90 H70 Z" fill="#FFFFFF"/>`
  ),

  'secret-scrub': makeSvg(
    '#1F2937',
    '#0B0F17',
    `<path d="M64 20 L100 34 V64 C100 86 84 102 64 110 C44 102 28 86 28 64 V34 Z" fill="#F59E0B"/>
     <path d="M64 34 L88 44 V63 C88 79 77 90 64 96 Z" fill="#FBBF24" fill-opacity="0.45"/>
     <rect x="55" y="56" width="18" height="22" rx="5" fill="#111827"/>
     <path d="M58 56 V50 A6 6 0 0 1 70 50 V56" fill="none" stroke="#111827" stroke-width="5.5"/>`
  ),

  'dev-lens': makeSvg(
    '#6366F1',
    '#3730A3',
    `<path d="M48 30 C36 30 34 38 34 48 C34 58 28 64 22 64 C28 64 34 70 34 80 C34 90 36 98 48 98" fill="none" stroke="#FFFFFF" stroke-width="10" stroke-linecap="round" stroke-linejoin="round"/>
     <path d="M80 30 C92 30 94 38 94 48 C94 58 100 64 106 64 C100 64 94 70 94 80 C94 90 92 98 80 98" fill="none" stroke="#FFFFFF" stroke-width="10" stroke-linecap="round" stroke-linejoin="round"/>
     <circle cx="64" cy="64" r="9" fill="#34D399"/>`
  ),

  'page-lens': makeSvg(
    '#14B8A6',
    '#0F766E',
    `<circle cx="56" cy="56" r="26" fill="none" stroke="#FFFFFF" stroke-width="11"/>
     <path d="M76 76 L100 100" stroke="#FFFFFF" stroke-width="12" stroke-linecap="round"/>
     <path d="M45 56 L53 64 L68 48" fill="none" stroke="#CCFBF1" stroke-width="8" stroke-linecap="round" stroke-linejoin="round"/>`
  ),

  'mock-gen': makeSvg(
    '#7C3AED',
    '#5B21B6',
    `<rect x="24" y="24" width="80" height="80" rx="20" fill="#FFFFFF"/>
     <circle cx="46" cy="46" r="8.5" fill="#6D28D9"/>
     <circle cx="82" cy="46" r="8.5" fill="#6D28D9"/>
     <circle cx="64" cy="64" r="8.5" fill="#6D28D9"/>
     <circle cx="46" cy="82" r="8.5" fill="#6D28D9"/>
     <circle cx="82" cy="82" r="8.5" fill="#6D28D9"/>`
  )
};

const SIZES = [16, 32, 48, 128];

async function main() {
  fs.mkdirSync(PUBLIC_ICONS, { recursive: true });
  const browser = await chromium.launch({
    executablePath: EXECUTABLE_PATH,
    args: ['--no-sandbox', '--disable-gpu-sandbox']
  });
  try {
    const context = await browser.newContext({ deviceScaleFactor: 1 });
    const page = await context.newPage();

    for (const [slug, svg] of Object.entries(ICON_SPECS)) {
      const iconDir = path.join(EXT_ROOT, slug, 'icons');
      fs.mkdirSync(iconDir, { recursive: true });
      fs.writeFileSync(path.join(iconDir, 'icon.svg'), svg, 'utf8');

      for (const size of SIZES) {
        await page.setViewportSize({ width: size, height: size });
        const scaled = svg
          .replace(`width="128"`, `width="${size}"`)
          .replace(`height="128"`, `height="${size}"`);
        await page.setContent(
          `<!doctype html><html><body style="margin:0;padding:0;background:transparent;overflow:hidden;">${scaled}</body></html>`
        );
        const outFile = path.join(iconDir, `icon-${size}.png`);
        await page.screenshot({ path: outFile, omitBackground: true });
      }

      // Copy crisp 128px icon for web hub dialog
      fs.copyFileSync(
        path.join(iconDir, 'icon-128.png'),
        path.join(PUBLIC_ICONS, `${slug}.png`)
      );
      console.log(`Icons generated: ${slug} (16, 32, 48, 128 px)`);
    }
  } finally {
    await browser.close();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
