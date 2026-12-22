const el = (id) => document.getElementById(id);
const box = el('text-box');
const undoStack = [];

function updateStats() {
  const txt = box.value;
  const words = txt.trim() ? txt.trim().split(/\s+/).length : 0;
  const mins = Math.max(words ? 1 : 0, Math.ceil(words / 220));
  el('stats').children[0].textContent = `${words} word${
    words === 1 ? '' : 's'
  } · ${txt.length} chars`;
  el('stats').children[1].textContent = `${mins} min read`;
}

function applyTransform(fn) {
  undoStack.push(box.value);
  if (undoStack.length > 20) undoStack.shift();
  el('btn-undo').disabled = false;
  box.value = fn(box.value);
  updateStats();
}

box.addEventListener('input', updateStats);

el('btn-fix-pdf').addEventListener('click', () =>
  applyTransform((s) =>
    s
      .replace(/-\r?\n(?=[a-z])/g, '')
      .replace(/\r?\n{2,}/g, '\n\n')
      .replace(/(?<!\n)\r?\n(?!\n)/g, ' ')
      .replace(/[ \t]{2,}/g, ' ')
      .trim()
  )
);

el('btn-spaces').addEventListener('click', () =>
  applyTransform((s) =>
    s
      .split(/\r?\n/)
      .map((l) => l.trim().replace(/[ \t]{2,}/g, ' '))
      .join('\n')
      .replace(/\n{3,}/g, '\n\n')
      .trim()
  )
);

el('btn-quotes').addEventListener('click', () =>
  applyTransform((s) =>
    s
      .replace(/[\u2018\u2019]/g, "'")
      .replace(/[\u201C\u201D]/g, '"')
      .replace(/[\u2013\u2014]/g, '-')
      .replace(/\u2026/g, '...')
      .replace(/\u00A0/g, ' ')
  )
);

el('btn-strip-html').addEventListener('click', () =>
  applyTransform((s) => {
    const doc = new DOMParser().parseFromString(s, 'text/html');
    return (doc.body.textContent || '').trim();
  })
);

el('btn-strip-md').addEventListener('click', () =>
  applyTransform((s) =>
    s
      .replace(/```[\s\S]*?```/g, (m) => m.replace(/```\w*\r?\n?|```/g, ''))
      .replace(/^#{1,6}\s+/gm, '')
      .replace(/\*\*(.*?)\*\*/g, '$1')
      .replace(/\*(.*?)\*/g, '$1')
      .replace(/__(.*?)__/g, '$1')
      .replace(/`([^`]+)`/g, '$1')
      .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
      .replace(/^\s*[-*+]\s+/gm, '')
  )
);

el('btn-dedupe').addEventListener('click', () =>
  applyTransform((s) => {
    const seen = new Set();
    return s
      .split(/\r?\n/)
      .filter((l) => {
        const k = l.trim();
        if (seen.has(k)) return false;
        seen.add(k);
        return true;
      })
      .join('\n');
  })
);

function splitWords(s) {
  return s
    .replace(/([a-z])([A-Z])/g, '$1 $2')
    .replace(/[_\-]+/g, ' ')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
}

document.querySelectorAll('[data-case]').forEach((btn) => {
  btn.addEventListener('click', () => {
    const mode = btn.dataset.case;
    applyTransform((s) => {
      if (mode === 'upper') return s.toUpperCase();
      if (mode === 'lower') return s.toLowerCase();
      if (mode === 'title') {
        return s.toLowerCase().replace(/\b\w/g, (c) => c.toUpperCase());
      }
      if (mode === 'sentence') {
        return s
          .toLowerCase()
          .replace(/(^\s*\w|[.!?]\s+\w)/g, (c) => c.toUpperCase());
      }
      if (mode === 'camel') {
        const words = splitWords(s);
        return words
          .map((w, i) =>
            i === 0
              ? w.toLowerCase()
              : w.charAt(0).toUpperCase() + w.slice(1).toLowerCase()
          )
          .join('');
      }
      if (mode === 'snake') {
        return splitWords(s)
          .map((w) => w.toLowerCase())
          .join('_');
      }
      return s;
    });
  });
});

el('btn-undo').addEventListener('click', () => {
  if (undoStack.length === 0) return;
  box.value = undoStack.pop();
  el('btn-undo').disabled = undoStack.length === 0;
  updateStats();
});

el('btn-clear').addEventListener('click', () => applyTransform(() => ''));

el('btn-copy').addEventListener('click', async () => {
  await navigator.clipboard.writeText(box.value);
  const btn = el('btn-copy');
  btn.textContent = 'Copied!';
  setTimeout(() => {
    btn.textContent = 'Copy Clean Text';
  }, 1300);
});
