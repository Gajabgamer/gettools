const el = (id) => document.getElementById(id);
let summaryMd = '';

function setPill(id, cls, text) {
  const node = el(id);
  node.className = cls;
  node.textContent = text;
}

async function inspect() {
  try {
    const [tab] = await chrome.tabs.query({
      active: true,
      currentWindow: true
    });
    if (!tab?.id || !/^https?:\/\//i.test(tab.url || '')) {
      el('error-box').textContent =
        'Open a standard http(s) webpage to inspect it.';
      el('error-box').classList.remove('hidden');
      return;
    }

    const [res] = await chrome.scripting.executeScript({
      target: { tabId: tab.id },
      func: () => {
        const meta = (sel) =>
          document.querySelector(sel)?.getAttribute('content')?.trim() || '';
        const schemas = [];
        for (const s of document.querySelectorAll(
          'script[type="application/ld+json"]'
        )) {
          try {
            const parsed = JSON.parse(s.textContent || '{}');
            const items = Array.isArray(parsed['@graph'])
              ? parsed['@graph']
              : Array.isArray(parsed)
                ? parsed
                : [parsed];
            for (const it of items) {
              if (it?.['@type']) schemas.push(String(it['@type']));
            }
          } catch {}
        }
        const imgs = Array.from(document.querySelectorAll('img'));
        const noAlt = imgs.filter(
          (i) => !(i.getAttribute('alt') || '').trim()
        ).length;
        return {
          url: location.href,
          title: document.title || '',
          description: meta('meta[name="description"]'),
          canonical:
            document
              .querySelector('link[rel="canonical"]')
              ?.getAttribute('href') || '',
          robots: meta('meta[name="robots"]') || 'index, follow (default)',
          h1Count: document.querySelectorAll('h1').length,
          noAlt,
          totalImgs: imgs.length,
          schemas: Array.from(new Set(schemas)),
          localKeys: localStorage.length,
          sessionKeys: sessionStorage.length
        };
      }
    });

    const d = res?.result;
    if (!d) throw new Error('Could not read page.');

    el('val-title').textContent = d.title || '(missing)';
    setPill(
      'title-len',
      d.title.length >= 25 && d.title.length <= 65
        ? 'pill-ok'
        : d.title.length === 0
          ? 'pill-danger'
          : 'pill-warn',
      `${d.title.length} chars`
    );

    el('val-desc').textContent = d.description || '(missing)';
    setPill(
      'desc-len',
      d.description.length >= 100 && d.description.length <= 165
        ? 'pill-ok'
        : d.description.length === 0
          ? 'pill-danger'
          : 'pill-warn',
      `${d.description.length} chars`
    );

    el('val-canon').textContent = d.canonical || '(missing)';
    setPill(
      'canon-status',
      d.canonical ? 'pill-ok' : 'pill-warn',
      d.canonical ? 'Present' : 'Missing'
    );

    el('val-robots').textContent = d.robots;
    const isNoIndex = /noindex/i.test(d.robots);
    setPill(
      'robots-status',
      isNoIndex ? 'pill-danger' : 'pill-ok',
      isNoIndex ? 'noindex!' : 'Indexable'
    );

    el('stat-h1').textContent = String(d.h1Count);
    el('stat-img-noalt').textContent = `${d.noAlt}/${d.totalImgs}`;
    el('stat-storage').textContent = `${d.localKeys + d.sessionKeys}`;
    el('val-schema').textContent = d.schemas.length
      ? d.schemas.join(', ')
      : 'None detected';

    summaryMd = [
      `# PageLens Report: ${d.url}`,
      `- **Title (${d.title.length} chars):** ${d.title || '(missing)'}`,
      `- **Description (${d.description.length} chars):** ${
        d.description || '(missing)'
      }`,
      `- **Canonical:** ${d.canonical || '(missing)'}`,
      `- **Robots:** ${d.robots}`,
      `- **H1 Count:** ${d.h1Count}`,
      `- **Images Missing Alt:** ${d.noAlt} / ${d.totalImgs}`,
      `- **JSON-LD Types:** ${
        d.schemas.length ? d.schemas.join(', ') : 'None'
      }`,
      `- **Storage Keys:** localStorage=${d.localKeys}, sessionStorage=${d.sessionKeys}`
    ].join('\n');
  } catch (err) {
    el('error-box').textContent =
      err instanceof Error ? err.message : 'Inspection failed.';
    el('error-box').classList.remove('hidden');
  }
}

el('btn-copy-report').addEventListener('click', async () => {
  if (!summaryMd) return;
  await navigator.clipboard.writeText(summaryMd);
  el('btn-copy-report').textContent = 'Copied Report!';
  setTimeout(() => {
    el('btn-copy-report').textContent = 'Copy SEO Summary (Markdown)';
  }, 1300);
});

void inspect();
