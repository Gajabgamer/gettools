const API_BASE = 'https://toolso.me';
const el = (id) => document.getElementById(id);

let extracted = null;

function toMarkdown(article) {
  const lines = [`# ${article.title}`, '', `> Source: ${article.url}`, ''];
  for (const b of article.blocks) {
    if (b.tag === 'h1' || b.tag === 'h2') lines.push(`## ${b.text}`, '');
    else if (b.tag === 'h3' || b.tag === 'h4') lines.push(`### ${b.text}`, '');
    else if (b.tag === 'li') lines.push(`- ${b.text}`);
    else if (b.tag === 'blockquote') lines.push(`> ${b.text}`, '');
    else if (b.tag === 'pre') lines.push('```', b.text, '```', '');
    else lines.push(b.text, '');
  }
  return (
    lines
      .join('\n')
      .replace(/\n{3,}/g, '\n\n')
      .trim() + '\n'
  );
}

function showErr(msg) {
  el('error-box').textContent = msg;
  el('error-box').classList.remove('hidden');
}

async function scanTab() {
  try {
    const [tab] = await chrome.tabs.query({
      active: true,
      currentWindow: true
    });
    if (!tab?.id || !/^https?:\/\//i.test(tab.url || '')) {
      showErr('Open an article or blog post on an http(s) site.');
      return;
    }

    const [res] = await chrome.scripting.executeScript({
      target: { tabId: tab.id },
      func: () => {
        const root =
          document.querySelector('article') ||
          document.querySelector('main') ||
          document.querySelector('[role="main"]') ||
          document.body;
        const nodes = root.querySelectorAll(
          'h1, h2, h3, h4, p, li, blockquote, pre'
        );
        const blocks = [];
        const seen = new Set();
        let wordCount = 0;

        for (const node of nodes) {
          if (
            node.closest('nav, header, footer, aside, script, style, noscript')
          )
            continue;
          const text = (node.innerText || node.textContent || '')
            .replace(/\s+/g, ' ')
            .trim();
          const tag = node.tagName.toLowerCase();
          if (!text || (tag === 'p' && text.length < 24)) continue;
          if (tag === 'pre') {
            const raw = (node.textContent || '').trim();
            if (!raw || seen.has(raw)) continue;
            seen.add(raw);
            blocks.push({ tag: 'pre', text: raw.slice(0, 8000) });
            continue;
          }
          if (seen.has(text)) continue;
          seen.add(text);
          blocks.push({ tag, text });
          wordCount += text.split(/\s+/).length;
          if (blocks.length >= 400) break;
        }

        const title =
          document.querySelector('h1')?.innerText?.trim() ||
          document.title ||
          'Article';
        return {
          title,
          url: location.href,
          site: location.hostname.replace(/^www\./, ''),
          wordCount,
          readMinutes: Math.max(1, Math.ceil(wordCount / 220)),
          blocks
        };
      }
    });

    if (!res?.result || res.result.blocks.length === 0) {
      showErr('Could not find readable article text on this page.');
      return;
    }

    extracted = res.result;
    el('article-title').textContent = extracted.title;
    el('article-meta').textContent = `${
      extracted.site
    } · ${extracted.wordCount.toLocaleString()} words · ${
      extracted.readMinutes
    } min read`;
    ['btn-open-reader', 'btn-copy-md', 'btn-dl-md', 'btn-send-phone'].forEach(
      (id) => (el(id).disabled = false)
    );
  } catch (err) {
    showErr(err instanceof Error ? err.message : 'Failed to extract article.');
  }
}

el('btn-open-reader').addEventListener('click', async () => {
  if (!extracted) return;
  await chrome.storage.session.set({ cleanReadArticle: extracted });
  await chrome.tabs.create({ url: chrome.runtime.getURL('reader.html') });
});

el('btn-copy-md').addEventListener('click', async () => {
  if (!extracted) return;
  await navigator.clipboard.writeText(toMarkdown(extracted));
  el('btn-copy-md').textContent = 'Copied!';
  setTimeout(() => {
    el('btn-copy-md').textContent = 'Copy Markdown';
  }, 1300);
});

el('btn-dl-md').addEventListener('click', () => {
  if (!extracted) return;
  const slug =
    extracted.title
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '')
      .slice(0, 50) || 'article';
  const blob = new Blob([toMarkdown(extracted)], {
    type: 'text/markdown;charset=utf-8'
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${slug}.md`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
});

el('btn-send-phone').addEventListener('click', async () => {
  if (!extracted) return;
  const btn = el('btn-send-phone');
  btn.disabled = true;
  btn.textContent = 'Sending...';
  try {
    const res = await fetch(`${API_BASE}/api/clip`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        kind: 'text',
        text: extracted.url,
        encrypted: false,
        burnAfterRead: false,
        ttl: '1h',
        expectedFiles: 0
      })
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok || !data.code) throw new Error(data.error || 'Failed.');
    el('phone-pin-text').textContent = `PIN: ${data.code.slice(
      0,
      3
    )} ${data.code.slice(3)} (1 hr)`;
    el('phone-pin').classList.remove('hidden');
  } catch (err) {
    showErr(err instanceof Error ? err.message : 'Send failed.');
  } finally {
    btn.disabled = false;
    btn.textContent = 'Send article link to Phone (PIN)';
  }
});

void scanTab();

connectRelay("btn-send-phone",async()=>extracted?.url);
