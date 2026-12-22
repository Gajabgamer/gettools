const el = (id) => document.getElementById(id);
let fontSize = 18;

el('t-light').addEventListener('click', () => {
  document.body.classList.remove('sepia', 'dark');
});
el('t-sepia').addEventListener('click', () => {
  document.body.classList.remove('dark');
  document.body.classList.add('sepia');
});
el('t-dark').addEventListener('click', () => {
  document.body.classList.remove('sepia');
  document.body.classList.add('dark');
});
el('t-font').addEventListener('click', () => {
  document.body.classList.toggle('sans');
});
el('t-smaller').addEventListener('click', () => {
  fontSize = Math.max(14, fontSize - 2);
  document.body.style.fontSize = `${fontSize}px`;
});
el('t-larger').addEventListener('click', () => {
  fontSize = Math.min(26, fontSize + 2);
  document.body.style.fontSize = `${fontSize}px`;
});
el('t-print').addEventListener('click', () => window.print());

async function load() {
  const data = await chrome.storage.session.get(['cleanReadArticle']);
  const art = data.cleanReadArticle;
  if (!art) {
    el('r-title').textContent = 'No article loaded.';
    return;
  }
  document.title = `${art.title} — CleanRead`;
  el('r-title').textContent = art.title;

  const meta = el('r-meta');
  meta.replaceChildren();
  const srcLink = document.createElement('a');
  srcLink.href = art.url;
  srcLink.target = '_blank';
  srcLink.rel = 'noopener noreferrer';
  srcLink.textContent = art.site || art.url;
  meta.appendChild(srcLink);
  const tail = document.createTextNode(
    ` · ${art.wordCount.toLocaleString()} words · ${art.readMinutes} min read`
  );
  meta.appendChild(tail);

  const body = el('r-body');
  body.replaceChildren();
  let listEl = null;

  for (const b of art.blocks) {
    if (b.tag === 'li') {
      if (!listEl) {
        listEl = document.createElement('ul');
        body.appendChild(listEl);
      }
      const li = document.createElement('li');
      li.textContent = b.text;
      listEl.appendChild(li);
      continue;
    }
    listEl = null;
    const tag = ['h1', 'h2', 'h3', 'h4', 'blockquote', 'pre', 'p'].includes(
      b.tag
    )
      ? b.tag
      : 'p';
    const node = document.createElement(tag === 'h1' ? 'h2' : tag);
    node.textContent = b.text;
    body.appendChild(node);
  }
}

void load();
