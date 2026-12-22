const el = (id) => document.getElementById(id);
let currentFmt = 'apa';

function todayIso() {
  return new Date().toISOString().slice(0, 10);
}

function fmtLongDate(iso) {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'long',
    day: 'numeric'
  });
}

function getFields() {
  return {
    title: el('cite-title').value.trim() || 'Untitled Page',
    author: el('cite-author').value.trim(),
    site: el('cite-site').value.trim() || 'Web',
    date: el('cite-date').value.trim(),
    url: el('cite-url').value.trim() || 'https://example.com'
  };
}

function formatCitation(fmt) {
  const f = getFields();
  const year = (f.date.match(/\d{4}/) || [])[0] || '';
  const accessed = fmtLongDate(todayIso());
  const authorApa = f.author || f.site;

  if (fmt === 'apa') {
    const dt = f.date ? `(${fmtLongDate(f.date)})` : '(n.d.)';
    const sitePart = f.author && f.site ? ` ${f.site}.` : '';
    return `${authorApa}. ${dt}. ${f.title}.${sitePart} ${f.url}`;
  }
  if (fmt === 'mla') {
    const auth = f.author ? `${f.author}. ` : '';
    const dt = f.date ? `${fmtLongDate(f.date)}, ` : '';
    return `${auth}"${f.title}." ${f.site}, ${dt}${f.url}. Accessed ${accessed}.`;
  }
  if (fmt === 'ieee') {
    const auth = f.author ? `${f.author}, ` : '';
    const dt = year ? `${year}. ` : '';
    return `[1] ${auth}"${f.title}," ${f.site}, ${dt}[Online]. Available: ${f.url}. [Accessed: ${accessed}].`;
  }
  if (fmt === 'chicago') {
    const auth = f.author ? `${f.author}. ` : '';
    const dt = f.date ? `${fmtLongDate(f.date)}. ` : '';
    return `${auth}"${f.title}." ${f.site}. ${dt}${f.url}.`;
  }
  // BibTeX
  const key =
    (f.author || f.site)
      .toLowerCase()
      .replace(/[^a-z0-9]/g, '')
      .slice(0, 10) + (year || 'web');
  return [
    `@misc{${key},`,
    `  title = {${f.title}},`,
    f.author ? `  author = {${f.author}},` : null,
    `  howpublished = {\\url{${f.url}}},`,
    year ? `  year = {${year}},` : null,
    `  note = {${f.site}. Accessed: ${todayIso()}}`,
    `}`
  ]
    .filter(Boolean)
    .join('\n');
}

function updateOutput() {
  el('cite-output').textContent = formatCitation(currentFmt);
}

['cite-title', 'cite-author', 'cite-date', 'cite-site', 'cite-url'].forEach(
  (id) => el(id).addEventListener('input', updateOutput)
);

document.querySelectorAll('.fmt-btn').forEach((btn) => {
  btn.addEventListener('click', () => {
    currentFmt = btn.dataset.fmt;
    document
      .querySelectorAll('.fmt-btn')
      .forEach((b) => b.classList.toggle('active', b === btn));
    updateOutput();
  });
});

el('btn-copy').addEventListener('click', async () => {
  await navigator.clipboard.writeText(el('cite-output').textContent);
  el('btn-copy').textContent = 'Copied!';
  setTimeout(() => {
    el('btn-copy').textContent = 'Copy Citation';
  }, 1200);
});

async function renderSaved() {
  const data = await chrome.storage.local.get(['quickCiteSaved']);
  const list = Array.isArray(data.quickCiteSaved) ? data.quickCiteSaved : [];
  el('saved-wrap').classList.toggle('hidden', list.length === 0);
  const wrap = el('saved-list');
  wrap.replaceChildren();
  for (const item of list) {
    const div = document.createElement('div');
    div.className = 'saved-item';
    div.textContent = item;
    wrap.appendChild(div);
  }
}

el('btn-save').addEventListener('click', async () => {
  const text = el('cite-output').textContent;
  if (!text) return;
  const data = await chrome.storage.local.get(['quickCiteSaved']);
  const list = Array.isArray(data.quickCiteSaved) ? data.quickCiteSaved : [];
  const next = [text, ...list.filter((x) => x !== text)].slice(0, 15);
  await chrome.storage.local.set({ quickCiteSaved: next });
  await renderSaved();
  el('btn-save').textContent = 'Saved!';
  setTimeout(() => {
    el('btn-save').textContent = 'Save';
  }, 1000);
});

el('btn-clear-saved').addEventListener('click', async () => {
  await chrome.storage.local.set({ quickCiteSaved: [] });
  await renderSaved();
});

async function boot() {
  try {
    const [tab] = await chrome.tabs.query({
      active: true,
      currentWindow: true
    });
    if (tab?.url) el('cite-url').value = tab.url;
    if (tab?.title) el('cite-title').value = tab.title;
    if (tab?.url) {
      try {
        el('cite-site').value = new URL(tab.url).hostname.replace(/^www\./, '');
      } catch {}
    }
    if (tab?.id && /^https?:\/\//i.test(tab.url || '')) {
      const [res] = await chrome.scripting.executeScript({
        target: { tabId: tab.id },
        func: () => {
          const meta = (sel) =>
            document.querySelector(sel)?.getAttribute('content')?.trim() || '';
          return {
            title: meta('meta[property="og:title"]') || document.title || '',
            author:
              meta('meta[name="author"]') ||
              meta('meta[property="article:author"]') ||
              meta('meta[name="twitter:creator"]') ||
              '',
            date:
              meta('meta[property="article:published_time"]') ||
              meta('meta[name="publish-date"]') ||
              document
                .querySelector('time[datetime]')
                ?.getAttribute('datetime') ||
              '',
            site: meta('meta[property="og:site_name"]') || ''
          };
        }
      });
      if (res?.result) {
        if (res.result.title) el('cite-title').value = res.result.title;
        if (res.result.author) el('cite-author').value = res.result.author;
        if (res.result.date)
          el('cite-date').value = res.result.date.slice(0, 10);
        if (res.result.site) el('cite-site').value = res.result.site;
      }
    }
  } catch {
    // Graceful fallback on restricted chrome:// pages
  }
  updateOutput();
  await renderSaved();
}

void boot();
