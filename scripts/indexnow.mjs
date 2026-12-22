import fs from 'node:fs';
import path from 'node:path';

/**
 * Submits URLs from public/sitemap.xml (or explicit CLI paths) to IndexNow
 * (feeds Bing, Microsoft Copilot, Yandex, DuckDuckGo, Seznam, Naver).
 *
 * Usage:
 *   npm run indexnow                              # submit all sitemap URLs
 *   npm run indexnow -- /blog/my-new-post /       # submit specific paths
 */

const SITE_URL = (process.env.SITE_URL || 'https://gettools.tech').replace(
  /\/+$/,
  ''
);
const KEY = process.env.INDEXNOW_KEY || '903d7385e1739c4ef741636fa53c75ca';
const HOST = new URL(SITE_URL).host;
const KEY_LOCATION = `${SITE_URL}/${KEY}.txt`;
const SITEMAP_PATH = path.join(process.cwd(), 'public', 'sitemap.xml');

function getUrlsFromArgsOrSitemap() {
  const cliArgs = process.argv.slice(2).filter((a) => !a.startsWith('--'));
  if (cliArgs.length > 0) {
    return cliArgs.map((arg) => {
      if (/^https?:\/\//i.test(arg)) return arg;
      return `${SITE_URL}${arg.startsWith('/') ? arg : `/${arg}`}`;
    });
  }
  if (!fs.existsSync(SITEMAP_PATH)) {
    throw new Error('public/sitemap.xml not found. Run npm run sitemap first.');
  }
  const xml = fs.readFileSync(SITEMAP_PATH, 'utf8');
  return Array.from(xml.matchAll(/<loc>([^<]+)<\/loc>/g)).map((m) =>
    m[1].trim()
  );
}

async function main() {
  const urlList = getUrlsFromArgsOrSitemap();
  if (urlList.length === 0) {
    console.log('No URLs to submit.');
    return;
  }

  // Verify the live key file is reachable first so IndexNow won't reject with 403
  const keyCheck = await fetch(KEY_LOCATION);
  const keyBody = (await keyCheck.text()).trim();
  if (!keyCheck.ok || keyBody !== KEY) {
    throw new Error(
      `Key file check failed at ${KEY_LOCATION} (HTTP ${keyCheck.status}). Deploy first so the key file is live.`
    );
  }

  const payload = {
    host: HOST,
    key: KEY,
    keyLocation: KEY_LOCATION,
    urlList
  };

  const res = await fetch('https://api.indexnow.org/indexnow', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json; charset=utf-8' },
    body: JSON.stringify(payload)
  });

  if (res.status === 200 || res.status === 202) {
    console.log(
      `IndexNow submitted ${urlList.length} URL(s) for ${HOST} (HTTP ${res.status}).`
    );
    return;
  }

  const errText = await res.text().catch(() => '');
  throw new Error(
    `IndexNow returned HTTP ${res.status}: ${errText.slice(0, 300)}`
  );
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : String(err));
  process.exit(1);
});
