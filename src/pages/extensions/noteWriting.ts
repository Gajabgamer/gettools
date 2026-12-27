import { noteLines } from './noteMarkup';

// Keep the existing textarea as the plain-text save and sync boundary. Only
// visible characters occupy positions in the live editor and on the clipboard.
type Doc = { text: string; styles: number[] };
type Pos = { a: number; b: number };
type Snapshot = Doc & Pos;
const limit = 12000;
export function focusWriting(input: HTMLTextAreaElement, caret?: number) {
  // The extension ships its toolbar and editor in separate JS bundles.
  if (
    !input.dispatchEvent(
      new CustomEvent('note-focus', { detail: caret, cancelable: true })
    )
  )
    return;
  input.focus({ preventScroll: true });
  if (caret != null) input.setSelectionRange(caret, caret);
}

function decode(source: string) {
  const styles: number[] = [],
    offsets: number[] = [];
  const text = noteLines(source)
    .map(({ line, source: positions, flags, at }, i) => {
      if (i) {
        styles.push(0);
        offsets.push(at - 1);
      }
      for (const p of positions) {
        styles.push(flags[p]);
        offsets.push(p);
      }
      return line;
    })
    .join('\n');
  offsets.push(source.length);
  return { text, styles, offsets };
}

function encode({ text, styles }: Doc) {
  let out = '';
  for (let i = 0; i < text.length; ) {
    const style = styles[i],
      start = i++;
    while (i < text.length && styles[i] === style) i++;
    let part = text.slice(start, i);
    if (part.trim()) {
      if (style & 2) part = '**' + part + '**';
      if (style & 1) part = '==' + part + '==';
    }
    out += part;
  }
  return out;
}

function structural(text: string) {
  return text.matchAll(
    /^(?:- )?\[[ xX]\] |\[\[media:(?:[\da-f-]{36}|\d+)\]\]|\n/gim
  );
}

export function mountWriting(
  input: HTMLTextAreaElement,
  box: HTMLElement,
  save: (text: string) => void,
  bold: HTMLButtonElement,
  mark: HTMLButtonElement
) {
  const field = input.ownerDocument.createElement('div');
  field.className = 'ns-write';
  field.hidden = true;
  field.dir = 'auto';
  field.contentEditable = 'plaintext-only';
  field.setAttribute('role', 'textbox');
  field.setAttribute('aria-label', 'Formatted note');
  field.setAttribute('aria-multiline', 'true');
  field.spellcheck = input.spellcheck;
  field.dataset.hint = input.placeholder;
  box.after(field);
  let model: Doc = { text: '', styles: [] },
    source = '',
    enabled = false,
    composing = false;
  let pos: Pos = { a: 0, b: 0 },
    before: Pos | undefined;
  let typing: number | undefined;
  const history: Snapshot[] = [],
    future: Snapshot[] = [];
  const flags = () =>
    typing ??
    (model.styles[pos.a - 1] ||
      (pos.a === 0 || model.text[pos.a - 1] === '\n'
        ? model.styles[pos.a]
        : 0)) ??
    0;
  function pressed(bit: number) {
    if (pos.a === pos.b) return !!(flags() & bit);
    let found = false;
    const skip = new Set<number>();
    for (const token of structural(model.text)) {
      for (let i = 0; i < token[0].length; i++) skip.add(token.index! + i);
    }
    for (let i = pos.a; i < pos.b; i++) {
      if (!skip.has(i) && !/\s/.test(model.text[i])) {
        if (!(model.styles[i] & bit)) return false;
        found = true;
      }
    }
    return found;
  }
  function buttons() {
    bold.setAttribute('aria-pressed', String(enabled && pressed(2)));
    mark.setAttribute('aria-pressed', String(enabled && pressed(1)));
  }
  function selection() {
    const sel = field.ownerDocument.getSelection();
    if (
      !sel?.rangeCount ||
      !field.contains(sel.anchorNode) ||
      !field.contains(sel.focusNode)
    )
      return;
    const range = sel.getRangeAt(0),
      prefix = range.cloneRange();
    prefix.selectNodeContents(field);
    prefix.setEnd(range.startContainer, range.startOffset);
    const a = prefix.toString().length;
    return { a, b: a + range.toString().length };
  }
  function remember() {
    const next = selection();
    if (!next) return;
    if (next.a !== pos.a || next.b !== pos.b) typing = undefined;
    pos = next;
    buttons();
  }
  function restore() {
    const doc = field.ownerDocument;
    field.focus({ preventScroll: true });
    const sel = doc.getSelection();
    if (!sel) return;
    const walker = doc.createTreeWalker(field, 4);
    const range = doc.createRange();
    range.selectNodeContents(field);
    range.collapse(false);
    let n: Node | null,
      at = 0;
    while ((n = walker.nextNode())) {
      const end = at + (n.textContent?.length || 0);
      if (pos.a >= at && pos.a <= end) range.setStart(n, pos.a - at);
      if (pos.b <= end) {
        range.setEnd(n, pos.b - at);
        break;
      }
      at = end;
    }
    sel.removeAllRanges();
    sel.addRange(range);
    if (pos.a === pos.b) {
      const rect = range.getBoundingClientRect(),
        bounds = field.getBoundingClientRect();
      if (rect.height && rect.bottom > bounds.bottom)
        field.scrollTop += rect.bottom - bounds.bottom + 4;
      if (rect.height && rect.top < bounds.top)
        field.scrollTop -= bounds.top - rect.top + 4;
    }
    buttons();
  }
  function paint() {
    const doc = field.ownerDocument,
      frag = doc.createDocumentFragment();
    const boxes = new Map<number, string>();
    for (const row of model.text.matchAll(/^(?:- )?\[[ xX]\] /gm))
      boxes.set(row.index!, row[0]);
    for (let i = 0; i < model.text.length; ) {
      const prefix = boxes.get(i);
      if (prefix) {
        const check = doc.createElement('span');
        check.className = 'ns-edit-check';
        check.contentEditable = 'false';
        check.textContent = prefix;
        const offset = i + prefix.length - 3;
        const checked = model.text[offset] !== ' ';
        check.setAttribute('role', 'checkbox');
        check.setAttribute('aria-checked', String(checked));
        check.setAttribute('aria-label', 'Toggle checklist item');
        check.tabIndex = 0;
        check.onmousedown = (e) => e.preventDefault();
        check.onclick = () => {
          const text =
            model.text.slice(0, offset) +
            (checked ? ' ' : 'x') +
            model.text.slice(offset + 1);
          commit({ text, styles: model.styles.slice() }, pos);
        };
        check.onkeydown = (e) => {
          if (e.key === ' ' || e.key === 'Enter') {
            e.preventDefault();
            check.click();
          }
        };
        frag.append(check);
        i += prefix.length;
        continue;
      }
      const style = model.styles[i],
        first = i++;
      while (
        i < model.text.length &&
        !boxes.has(i) &&
        style === model.styles[i]
      )
        i++;
      let part: Node = doc.createTextNode(model.text.slice(first, i));
      for (const tag of ['strong', 'mark'] as const) {
        if (!(style & (tag === 'strong' ? 2 : 1))) continue;
        const el = doc.createElement(tag);
        el.append(part);
        part = el;
      }
      frag.append(part);
    }
    if (model.text.endsWith('\n')) frag.append(doc.createElement('br'));
    field.replaceChildren(frag);
    buttons();
  }
  function load() {
    const next = decode(input.value);
    const index = (raw: number) =>
      next.offsets.findIndex((offset) => offset >= raw);
    pos = { a: index(input.selectionStart), b: index(input.selectionEnd) };
    model = { text: next.text, styles: next.styles };
    source = input.value;
    typing = undefined;
    history.length = future.length = 0;
    paint();
  }
  function commit(next: Doc, caret: Pos, record = true) {
    for (const token of structural(next.text))
      next.styles.fill(0, token.index!, token.index! + token[0].length);
    const raw = encode(next);
    if (raw.length <= limit) {
      if (record) {
        history.push({ ...model, ...pos });
        if (history.length > 80) history.shift();
        future.length = 0;
      }
      model = next;
      pos = caret;
      source = raw;
      save(raw);
    }
    paint();
    restore();
  }
  function replace(value: string, range = pos) {
    const { a, b } = range;
    const text = model.text.slice(0, a) + value + model.text.slice(b);
    if (text.length > limit) {
      paint();
      restore();
      return;
    }
    const styles = model.styles
      .slice(0, a)
      .concat(Array(value.length).fill(flags()), model.styles.slice(b));
    const end = a + value.length;
    commit({ text, styles }, { a: end, b: end });
  }
  function undo(redo: boolean) {
    const next = (redo ? future : history).pop();
    if (!next) return;
    (redo ? history : future).push({ ...model, ...pos });
    typing = undefined;
    commit(
      { text: next.text, styles: next.styles },
      { a: next.a, b: next.b },
      false
    );
  }
  function changed() {
    if (composing) return;
    // Chromium may create BRs or block rows for a multiline paste.
    const text = field.querySelector('div, p, br:not(:last-child)')
        ? field.innerText
        : field.textContent || '',
      old = model.text;
    let a = 0,
      b = old.length,
      end = text.length;
    while (a < (before?.a ?? b) && a < end && old[a] === text[a]) a++;
    while (
      b > Math.max(a, before?.b ?? 0) &&
      end > a &&
      old[b - 1] === text[end - 1]
    ) {
      b--;
      end--;
    }
    before = undefined;
    if (text === old) return;
    replace(text.slice(a, end), { a, b });
  }
  field.addEventListener('beforeinput', (e) => {
    if (composing || e.isComposing) return;
    remember();
    before = pos;
    if (
      e.inputType === 'insertLineBreak' ||
      e.inputType === 'insertParagraph'
    ) {
      e.preventDefault();
      replace('\n');
    } else if (e.inputType === 'historyUndo' || e.inputType === 'historyRedo') {
      e.preventDefault();
      undo(e.inputType === 'historyRedo');
    }
  });
  field.addEventListener('compositionstart', () => {
    before = selection() || pos;
    composing = true;
  });
  field.addEventListener('compositionend', () => {
    composing = false;
    changed();
  });
  field.addEventListener('input', changed);
  field.addEventListener('keyup', remember);
  field.addEventListener('pointerup', remember);
  function show() {
    enabled = true;
    box.classList.add('ns-source');
    field.hidden = false;
    load();
    const css = getComputedStyle(input);
    Object.assign(field.style, {
      fontFamily: css.fontFamily,
      fontSize: css.fontSize,
      lineHeight: css.lineHeight,
      background: input.style.background,
      textAlign: input.style.textAlign
    });
  }
  function focus(e: Event) {
    if (!enabled) return;
    e.preventDefault();
    const at = (e as CustomEvent<number>).detail;
    if (at != null) {
      const index = decode(source).offsets.findIndex(
        (i) => i >= Math.min(at, source.length)
      );
      pos = { a: index, b: index };
    }
    restore();
  }
  input.addEventListener('note-focus', focus);
  function format(bit: number) {
    if (input.readOnly) return;
    if (!enabled) show();
    else remember();
    const remove = pressed(bit);
    if (pos.a === pos.b) {
      typing = flags() ^ bit;
      restore();
      return;
    }
    const styles = model.styles.slice();
    for (let i = pos.a; i < pos.b; i++)
      styles[i] = remove ? styles[i] & ~bit : styles[i] | bit;
    typing = undefined;
    commit({ text: model.text, styles }, pos);
  }
  // Preserve the text selection on pointer activation of a toolbar button.
  for (const button of [bold, mark])
    button.onmousedown = (e) => e.preventDefault();
  function key(e: KeyboardEvent) {
    if (
      e.defaultPrevented ||
      e.isComposing ||
      !(e.ctrlKey || e.metaKey) ||
      e.altKey
    )
      return;
    const k = e.key.toLowerCase();
    if (k === 'b') {
      e.preventDefault();
      format(2);
    } else if (enabled && (k === 'z' || k === 'y')) {
      e.preventDefault();
      undo(k === 'y' || e.shiftKey);
    }
  }
  field.addEventListener('keydown', key);
  input.addEventListener('keydown', key);
  function hide() {
    enabled = false;
    field.hidden = true;
    box.classList.remove('ns-source');
    buttons();
  }
  return {
    field,
    format,
    update(reading: boolean) {
      if (reading || input.readOnly) {
        hide();
        return;
      }
      if (!enabled && /==[\s\S]+?==|\*\*[\s\S]+?\*\*/.test(input.value)) show();
      if (enabled && input.value !== source) load();
      if (enabled) {
        const css = getComputedStyle(input);
        field.style.fontFamily = css.fontFamily;
        field.style.fontSize = css.fontSize;
        field.style.lineHeight = css.lineHeight;
      }
    },
    active() {
      return enabled;
    },
    insert(value: string) {
      if (!enabled) return false;
      remember();
      replace(
        value === '[ ] ' && pos.a && model.text[pos.a - 1] !== '\n'
          ? '\n' + value
          : value
      );
      return true;
    },
    dispose() {
      hide();
      field.remove();
      input.removeEventListener('note-focus', focus);
      input.removeEventListener('keydown', key);
    }
  };
}
