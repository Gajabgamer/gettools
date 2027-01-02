import { parseTime, timecode, subtitles } from './captions.js';

const markup = `
<div class="cue-bar">
  <button id="cueExit" data-icon="x">Close</button>
  <strong id="cueName"></strong>
  <select id="cueFormat" aria-label="Subtitle format"><option value="srt">SRT</option><option value="vtt">VTT</option></select>
  <button id="cueDownload" class="primary" data-icon="down">Download</button>
</div>
<div class="cue-body">
  <section class="cue-preview">
    <div class="cue-stage">
      <video id="cuePlayer" controls playsinline hidden controlslist="nofullscreen" disablepictureinpicture></video>
      <div id="cueOverlay" dir="auto"></div>
    </div>
    <div class="cue-tools">
      <input type="file" hidden id="cueMedia" accept="audio/*,video/*">
      <button id="cueAttach" data-icon="folder">Add audio or video</button>
      <button id="cueStyle" aria-expanded="false" aria-controls="cueDisplay" data-icon="text">Preview style</button>
    </div>
    <div id="cueDisplay" hidden>
      <select id="cueSize" aria-label="Text size"><option value="16">Small</option><option value="21" selected>Medium</option><option value="27">Large</option></select>
      <select id="cueColor" aria-label="Text color"><option value="white">White</option><option value="#ffe052">Yellow</option><option value="#80ebff">Cyan</option></select>
      <select id="cuePosition" aria-label="Text position"><option value="bottom">Bottom</option><option value="top">Top</option></select>
      <label><input type="checkbox" id="cueBox" checked> Background</label>
      <small>Style applies to the preview only.</small>
    </div>
    <div class="cue-shift">
      <label for="cueDelta">Shift all captions</label>
      <div><input type="number" id="cueDelta" aria-label="Shift in seconds" step="0.1" value="0"><span>sec</span></div>
      <button id="cueApply">Apply</button>
    </div>
    <div id="cueMessage" role="status"></div>
  </section>
  <section class="cue-timeline">
    <div class="cue-tools">
      <input type="search" id="cueSearch" aria-label="Search captions" placeholder="Search captions">
      <button id="cueAdd" data-icon="plus">Add caption</button>
    </div>
    <div id="cueList"></div>
    <div id="cueCount" role="status"></div>
  </section>
</div>`;

export function createEditor({ $, icon, label, save, exit }) {
  const panel = document.createElement('section');
  panel.id = 'cueEditor';
  panel.setAttribute('aria-label', 'Subtitle Studio');
  panel.hidden = true;
  panel.innerHTML = markup;
  $('voice').before(panel);
  panel.querySelectorAll('[data-icon]').forEach(icon);
  const media = $('cuePlayer'),
    overlay = $('cueOverlay'),
    list = $('cueList');
  let rows = [],
    header = [],
    current,
    dirty = false,
    generated = false;
  function message(text = '', error = false) {
    $('cueMessage').textContent = text;
    $('cueMessage').classList.toggle('error', error);
  }
  function release() {
    media.pause();
    if (media.src) URL.revokeObjectURL(media.src);
    media.removeAttribute('src');
    media.load();
    media.hidden = true;
    label('cueAttach', 'Add audio or video');
  }
  function attach(file) {
    release();
    media.src = URL.createObjectURL(file);
    media.hidden = false;
    label('cueAttach', 'Change media');
    message();
    show(rows[0], true);
    validate();
  }
  media.onerror = () => {
    if (!media.src) return;
    release();
    message('This media cannot play here. Try an MP4 or WAV file.', true);
    show(current || rows[0]);
  };
  $('cueAttach').onclick = () => $('cueMedia').click();
  $('cueMedia').onchange = (e) => {
    const file = e.target.files[0];
    if (file) attach(file);
    e.target.value = '';
  };
  $('cueStyle').onclick = () => {
    $('cueDisplay').hidden = !$('cueDisplay').hidden;
    $('cueStyle').setAttribute(
      'aria-expanded',
      String(!$('cueDisplay').hidden)
    );
  };
  $('cueDisplay').onchange = () => {
    overlay.style.fontSize = $('cueSize').value + 'px';
    overlay.style.color = $('cueColor').value;
    overlay.classList.toggle('top-caption', $('cuePosition').value === 'top');
    overlay.classList.toggle('no-box', !$('cueBox').checked);
  };
  function show(row, seek = false) {
    if (current !== row) {
      list.querySelector('.playing')?.classList.remove('playing');
      current = row;
      const el = row && list.children[rows.indexOf(row)];
      if (el) {
        el.classList.add('playing');
        if (
          !media.paused &&
          !list.contains(document.activeElement) &&
          !el.hidden
        ) {
          const gap =
            el.getBoundingClientRect().top - list.getBoundingClientRect().top;
          if (gap < 0 || gap + el.offsetHeight > list.clientHeight)
            list.scrollTop += gap;
        }
      }
    }
    overlay.textContent = (row?.text || '')
      .replace(/<\/?(?:b|i|u|ruby|rt|c|v|lang)(?:[ .][^>]*)?>/gi, '')
      .replace(/&lt;/g, '<')
      .replace(/&gt;/g, '>')
      .replace(/&amp;/g, '&');
    if (seek && media.src && Number.isFinite(row?.start))
      media.currentTime = row.start;
  }
  media.ontimeupdate = () => {
    if (media.src)
      show(
        rows.find(
          (r) => r.start <= media.currentTime && media.currentTime < r.end
        )
      );
  };
  // A changed timestamp can affect the next caption as well.
  function validate(changed) {
    const start = changed ?? 0;
    const end =
      changed === undefined ? rows.length : Math.min(rows.length, changed + 2);
    for (let i = start; i < end; i++) {
      const r = rows[i];
      const issue =
        !Number.isFinite(r.start + r.end) || r.end <= r.start
          ? 'Use hh:mm:ss.mmm with the end after the start.'
          : i && r.start < rows[i - 1].end
            ? 'Overlaps the previous caption.'
            : !r.text.trim() || /\n[ \t]*\n|-->/.test(r.text)
              ? 'Enter text without blank lines or timing arrows.'
              : '';
      const el = list.children[i];
      el.classList.toggle('invalid', !!issue);
      el.querySelector('small').textContent = issue;
    }
    const invalid = list.querySelector('.invalid');
    const problem = invalid
      ? 'Caption ' +
        invalid.firstElementChild.textContent +
        ' · ' +
        invalid.querySelector('small').textContent
      : '';
    $('cueDownload').disabled = !!problem || !rows.length;
    message(problem, !!problem);
    return !problem;
  }
  function filter() {
    const term = $('cueSearch').value.trim().toLowerCase();
    let matches = 0;
    rows.forEach((row, i) => {
      const hidden = !row.text.toLowerCase().includes(term);
      list.children[i].hidden = hidden;
      if (!hidden) matches++;
    });
    $('cueCount').textContent = matches
      ? (term ? matches + ' of ' : '') +
        rows.length +
        ' caption' +
        (rows.length === 1 ? '' : 's')
      : rows.length
        ? 'No matches. Clear the search to see all captions.'
        : 'Add a caption to begin.';
  }
  $('cueSearch').oninput = filter;
  function draw(selected) {
    const scroll = list.scrollTop;
    current = undefined;
    const fragment = document.createDocumentFragment();
    rows.forEach((row, i) => {
      const el = document.createElement('div');
      el.className = 'cue-row';
      el.innerHTML =
        '<button class="cue-index"></button><input aria-label="Start time"><span aria-hidden="true">–</span><input aria-label="End time"><button data-icon="x"></button><textarea dir="auto" rows="2"></textarea><small></small>';
      const [jump, remove] = el.querySelectorAll('button');
      jump.textContent = i + 1;
      jump.title = 'Preview caption ' + (i + 1);
      jump.setAttribute('aria-label', jump.title);
      jump.onclick = () => show(row, true);
      remove.title = 'Remove caption ' + (i + 1);
      remove.setAttribute('aria-label', remove.title);
      icon(remove);
      remove.onclick = () => {
        rows.splice(i, 1);
        dirty = true;
        draw(rows[i] || rows[i - 1]);
      };
      const text = el.querySelector('textarea');
      text.value = row.text;
      text.setAttribute('aria-label', 'Caption ' + (i + 1));
      text.oninput = () => {
        row.text = text.value;
        show(row);
      };
      el.querySelectorAll('input').forEach((input, k) => {
        const key = k ? 'end' : 'start';
        input.value = Number.isFinite(row[key]) ? timecode(row[key]) : '';
        input.oninput = () => {
          row[key] = parseTime(input.value);
        };
        input.onblur = () => {
          if (Number.isFinite(row[key])) input.value = timecode(row[key]);
        };
      });
      el.onfocusin = (e) => {
        if (!e.target.closest('button')) show(row, media.paused);
      };
      el.oninput = () => {
        dirty = true;
        row.words = [];
        validate(i);
      };
      fragment.append(el);
    });
    list.replaceChildren(fragment);
    filter();
    list.scrollTop = scroll;
    show(selected);
    validate();
  }
  $('cueApply').onclick = () => {
    const delta = Math.round($('cueDelta').valueAsNumber * 1000);
    if (!validate()) return;
    if (!Number.isFinite(delta) || !delta || !rows.length)
      return message('Enter a positive or negative shift in seconds.', true);
    if (rows.some((r) => Math.round(r.start * 1000) + delta < 0))
      return message('The first caption cannot start before zero.', true);
    for (const row of rows) {
      for (const key of ['start', 'end'])
        row[key] = (Math.round(row[key] * 1000) + delta) / 1000;
      row.words = [];
    }
    dirty = true;
    draw(current || rows[0]);
    show(current, true);
    message('Shifted all captions by ' + delta / 1000 + ' s.');
    $('cueDelta').value = '0';
  };
  $('cueAdd').onclick = () => {
    if (!validate()) return;
    $('cueSearch').value = '';
    const start = Math.max(rows.at(-1)?.end || 0, media.currentTime || 0);
    const row = { start, end: start + 2, text: '', words: [] };
    rows.push(row);
    dirty = true;
    draw(row);
    list.lastElementChild.querySelector('textarea').focus();
  };
  $('cueDownload').onclick = () => {
    if (!validate() || !rows.length) return;
    const kind = $('cueFormat').value;
    const name =
      $('cueName').textContent.replace(/\.[^.]+$/, '') || 'subtitles';
    save(
      new Blob([subtitles(rows, kind, header)], {
        type: kind === 'vtt' ? 'text/vtt' : 'application/x-subrip'
      }),
      name + '.' + kind
    );
    dirty = false;
  };
  $('cueExit').onclick = () => {
    if (generated && !validate()) return;
    if (
      !generated &&
      dirty &&
      !confirm('Close without downloading your edits?')
    )
      return;
    release();
    panel.hidden = true;
    $('voice').hidden = false;
    exit(generated ? rows : null);
    list.replaceChildren();
    rows = [];
    header = [];
    show();
  };
  return {
    open(name, data, file) {
      rows = data.rows;
      header = data.header || [];
      generated = !!file;
      dirty = false;
      $('cueName').textContent = name;
      $('cueExit').dataset.icon = generated ? 'back' : 'x';
      label('cueExit', generated ? 'Back to recording' : 'Close');
      $('cueFormat').value = data.kind || 'srt';
      $('cueSearch').value = '';
      $('cueDelta').value = '0';
      $('voice').hidden = true;
      panel.hidden = false;
      draw(rows[0]);
      if (file) attach(file);
    },
    release
  };
}
