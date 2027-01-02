import { createEditor } from './subtitle-editor.js';
import { parseSubtitles } from './captions.js';
import { controls } from './controls.js';
import {
  languages,
  packFor,
  detector,
  vad,
  stored,
  remove,
  download,
  size,
  name,
  decode,
  wav,
  stamp,
  wordsText,
  segment,
  subtitles
} from './engine.js';
// Both the website tools and offline editor use the same recognition and storage logic.
export function mountVoice(root, pageMode) {
  const website = root !== document;
  const body = website ? root : document.body;
  const surface = website ? root : document.querySelector('main');
  surface.innerHTML = controls;
  const $ = (id) => root.querySelector('#' + id);
  const lifetime = new AbortController();
  let observer;
  const query = new URLSearchParams(location.search),
    mode = pageMode || query.get('mode') || 'voice',
    embedded = !website && window.parent !== window;
  const toHost = (type, data = {}) => {
    if (embedded)
      window.parent.postMessage({ voice: type, ...data }, location.origin);
  };
  const paths = {
    back: 'M20 12H4m7-7-7 7 7 7',
    folder:
      'M3 6a2 2 0 0 1 2-2h5l2 3h7a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2zM4 10h16',
    upload: 'M12 16V3m-5 5 5-5 5 5M4 15v4a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-4',
    settings:
      'M3 7h4m4 0h10M3 17h10m4 0h4M11 7a2 2 0 1 1-4 0 2 2 0 1 1 4 0M17 17a2 2 0 1 1-4 0 2 2 0 1 1 4 0',
    bookmark: 'M6 4a1 1 0 0 1 1-1h10a1 1 0 0 1 1 1v17l-6-4-6 4z',
    voice: 'M2 10v4m4-8v12m4-15v18m4-14v10m4-12v14m4-9v4',
    box: 'M12 2 3 7v10l9 5 9-5V7zM3 7l9 5 9-5m-9 5v10M7.5 4.5l9 5',
    file: 'M5 2h9l5 5v15H5zM14 2v6h5M8 14h8m-8 4h5',
    mic: 'M9 5a3 3 0 0 1 6 0v7a3 3 0 0 1-6 0zM5 11v1a7 7 0 0 0 14 0v-1m-7 8v3',
    captions: 'M2 4h20v16H2zM10 10a3 3 0 1 0 0 4m8-4a3 3 0 1 0 0 4',
    plus: 'M4 12h16M12 4v16',
    copy: 'M8 8h13v13H8zM16 5V3H3v13h2',
    down: 'M12 3v13m-5-5 5 5 5-5M4 17v4h16v-4',
    text: 'M4 5h16M12 5v14m-4 0h8',
    edit: 'M3 21l5-1L21 7l-4-4L4 16zM14 6l4 4',
    x: 'M6 6l12 12M6 18 18 6',
    stop: 'M5 5h14v14H5z',
    shield: 'M12 2 4 5v6q0 7 8 11 8-4 8-11V5zM8 12l3 3 5-6'
  };
  function icon(el) {
    const path = paths[el.dataset.icon];
    if (path)
      el.insertAdjacentHTML(
        'afterbegin',
        '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="' +
          path +
          '"/></svg>'
      );
  }
  function label(id, text) {
    $(id).textContent = text;
    icon($(id));
  }
  function tag(type, text) {
    const el = document.createElement(type);
    el.textContent = text;
    return el;
  }
  function action(title, fn) {
    const el = tag('button', title);
    el.onclick = fn;
    return el;
  }
  if (website) {
    body.classList.toggle('standalone-tool', mode !== 'voice');
    const footer = root.querySelector('footer');
    const utilities = document.createElement('div');
    utilities.className = 'voice-links';
    if (mode === 'voice') {
      // Keep the workspace controls in the top bar and use the site's wordmark.
      root.querySelector('header .brand').remove();
      const title = tag('h1', 'Voice');
      title.id = 'heading';
      $('heading').replaceWith(title);
    } else {
      // The single-purpose tools already have a standard tool heading.
      $('vault').textContent = 'Saved recordings';
      $('vault').removeAttribute('aria-label');
      $('vault').removeAttribute('title');
      utilities.append($('vault'), $('manage'));
      root.querySelector('header').remove();
      if (mode === 'indian-transliterator') footer.hidden = true;
    }
    const offline = tag('a', 'Offline mode');
    offline.href = '/voice/studio.html?mode=' + encodeURIComponent(mode);
    offline.target = '_blank';
    offline.rel = 'noopener';
    utilities.append(offline);
    footer.append(utilities);
  }
  root.querySelectorAll('[data-icon]').forEach(icon);
  if (!website)
    body.classList.toggle(
      'dark',
      query.has('dark')
        ? query.get('dark') === '1'
        : matchMedia('(prefers-color-scheme:dark)').matches
    );
  if (embedded) {
    body.classList.add('embedded');
    observer = new ResizeObserver(() =>
      toHost('height', {
        height: document.querySelector('main').offsetHeight + 2
      })
    );
    observer.observe(document.querySelector('main'));
  }
  for (const wave of root.querySelectorAll('.wave')) {
    for (let i = 0; i < 34; i++) {
      const b = tag('i', '');
      b.style.height =
        4 + Math.pow(i / 34, 0.86) * (14 + 61 * Math.sin(i * 1.94) ** 2) + 'px';
      b.style.opacity = 0.18 + i * 0.022;
      wave.append(b);
    }
  }
  const tell = (text = '', bad = false) => {
    $('status').textContent = text;
    $('status').classList.toggle('error', bad);
  };
  function save(blob, filename) {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = filename;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 30000);
  }
  async function copy(value) {
    try {
      await navigator.clipboard.writeText(value);
      tell('Copied to clipboard.');
    } catch {
      tell('Allow clipboard access or select and copy the text.', true);
    }
  }
  let lib;
  async function script() {
    if (!lib)
      lib = new Promise((resolve, reject) => {
        const s = document.createElement('script');
        s.src = new URL('./sanscript.js', import.meta.url).href;
        s.onload = () => resolve(window.Sanscript);
        s.onerror = () => reject(Error('Could not load the script converter.'));
        document.head.append(s);
      });
    return lib;
  }
  const common = {
    जाना: 'jaana',
    है: 'hai',
    मैं: 'main',
    हैं: 'hain',
    हूँ: 'hoon',
    में: 'mein',
    नहीं: 'nahi',
    और: 'aur',
    आप: 'aap',
    ऑफिस: 'office',
    मुझे: 'mujhe',
    अच्छा: 'achha',
    कल: 'kal',
    भारत: 'bharat',
    नमस्ते: 'namaste',
    करना: 'karna',
    करने: 'karne',
    घर: 'ghar',
    मेरा: 'mera',
    नाम: 'naam',
    हिंदी: 'hindi',
    हिन्दी: 'hindi',
    अंग्रेजी: 'angrezi',
    स्कूल: 'school',
    जाएंगे: 'jaayenge',
    फोन: 'phone',
    आज: 'aaj'
  };
  function transliterate(input, scheme = 'devanagari', reverse = false) {
    const s = window.Sanscript;
    if (reverse)
      return input.replace(/https?:\/\/\S+|\b[\w.]+@\S+|[A-Za-z]+/g, (w) =>
        /^[A-Za-z]+$/.test(w) ? s.t(w, 'itrans', scheme, { syncope: true }) : w
      );
    const blocks = {
      devanagari: /[\u0900-\u0963\u0970-\u097f]+/gu,
      bengali: /[\u0980-\u09e5]+/gu,
      gujarati: /[\u0a80-\u0ae5]+/gu,
      gurmukhi: /[\u0a00-\u0a65]+/gu
    };
    return input
      .replace(blocks[scheme], (w) => {
        if (common[w]) return common[w];
        let t = s
          .t(w.replaceAll('ऑ', 'ओ'), scheme, 'iast')
          .replaceAll('ā', 'aa')
          .replaceAll('ī', 'ee')
          .replaceAll('ū', 'oo')
          .replace(/[śṣ]/g, 'sh')
          .replace(/[ñṅṃṁ]/g, 'n')
          .replaceAll('ṛ', 'ri')
          .replaceAll('ḥ', 'h')
          .replaceAll('ch', 'chh')
          .replace(/c(?!h)/g, 'ch')
          .normalize('NFD')
          .replace(/[\u0300-\u036f]/g, '');
        return t.length > 2 ? t.replace(/([^a])a$/, '$1') : t;
      })
      .replace(/।/g, '.');
  }
  const convert = mode === 'indian-transliterator';
  if (convert) {
    body.classList.add('converter');
    $('voice').hidden = $('manage').hidden = $('vault').hidden = true;
    $('convert').hidden = false;
    if (!website) $('heading').textContent = 'Transliterate';
    if (!website)
      document.querySelector('footer span').textContent = 'Converted locally';
    const change = async () => {
      try {
        await script();
        const reverse = $('direction').value === 'write';
        $('romanHelp').textContent = reverse
          ? 'ITRANS converts Latin words, including English. Use aa for आ and sh for श in Hindi.'
          : 'Phonetic spelling can vary. Edit the result before copying.';
        $('roman').value = transliterate(
          $('original').value,
          $('script').value,
          reverse
        );
        tell();
      } catch (e) {
        tell(e.message, true);
      }
    };
    for (const k of ['original', 'direction', 'script']) $(k).oninput = change;
    $('sample').onclick = () => {
      $('script').value = 'devanagari';
      $('original').value =
        $('direction').value === 'write'
          ? 'mujhe kal jaanaa hai'
          : 'मुझे कल office जाना है।';
      change();
    };
    $('copyRoman').onclick = () => copy($('roman').value);
  }
  let canAttach = false,
    sessionID = null,
    sessionTitle = '';
  let cached = [],
    run,
    modelAbort,
    tab,
    recording,
    source,
    pcm,
    worker,
    ctx,
    stream,
    capture,
    clock,
    started,
    words = [],
    rows = [],
    editing = false,
    roman = false,
    chosenLang = 'en';
  const isDetect = mode === 'language-detector',
    player = $('player'),
    sel = $('language');
  const options = languages
    .flatMap((p) => p.languages)
    .sort((a, b) => name(a).localeCompare(name(b)));
  for (const lang of options) sel.add(new Option(name(lang), lang));
  sel.add(new Option('Detect from recording', 'auto'));
  sel.add(new Option('Record without transcription', 'none'));
  sel.value = isDetect ? 'auto' : mode === 'voice-recorder' ? 'none' : 'en';
  function needs(lang) {
    if (lang === 'none') return [];
    if (lang === 'auto') return [detector];
    return [packFor(lang), vad];
  }
  // SPA navigation can retain a non-recording page's Permissions-Policy.
  // A full navigation applies the recorder's own policy without granting
  // microphone access to unrelated tools.
  const micBlocked = () =>
    document.featurePolicy &&
    !document.featurePolicy.allowsFeature('microphone');
  function prepareRecording() {
    if (source) {
      switchTo('upload');
      tell(
        'Save this recording and clear it before switching to the microphone.',
        true
      );
      return;
    }
    if (query.get('input') === 'microphone') {
      tell(
        'This browser blocks microphone access. Check site permissions and try again.',
        true
      );
      return;
    }
    const url = new URL(location.href);
    url.searchParams.set('input', 'microphone');
    if (sel.value !== 'auto') url.searchParams.set('lang', sel.value);
    location.replace(url.href);
  }
  function details() {
    const blocked = tab === 'record' && micBlocked();
    const missing = needs(sel.value).filter((p) => !cached.includes(p));
    $('info').textContent = blocked
      ? 'Open the recorder to allow microphone access.'
      : missing.length
        ? 'Model download · ' + size(missing.reduce((s, v) => s + v.bytes, 0))
        : sel.value === 'none'
          ? 'Local recorder'
          : 'Model saved on device';
    $('go').disabled = !!run || (!source && tab !== 'record');
    label(
      'go',
      tab === 'record'
        ? blocked
          ? 'Open recorder'
          : 'Start recording'
        : sel.value === 'auto'
          ? 'Detect language'
          : tab === 'captions'
            ? 'Generate subtitles'
            : 'Transcribe'
    );
  }
  async function refresh() {
    cached = await stored();
    details();
  }
  sel.onchange = () => {
    tell();
    details();
  };
  function switchTo(id) {
    if (!tab || (tab !== id && (tab === 'captions' || id === 'captions')))
      $('format').value = id === 'captions' ? 'SRT' : 'TXT';
    if (tab !== id) tell();
    tab = id;
    $('output').hidden = id === 'record' || !rows.length;
    $('extras').hidden = id === 'record';
    if (id === 'record') $('prediction').hidden = true;
    body.dataset.tab = id;
    $('sessionTitle').textContent =
      website && mode !== 'voice'
        ? sessionTitle
        : id === 'record'
          ? 'Record audio'
          : sessionTitle ||
            (id === 'captions'
              ? 'Create subtitles'
              : isDetect
                ? 'Detect language'
                : 'Transcribe a file');
    $('recordInstead').hidden =
      id === 'record' || isDetect || (website && mode !== 'voice');
    $('badge').dataset.icon =
      id === 'record' ? 'mic' : id === 'captions' ? 'captions' : 'upload';
    label('badge', '');
    $('store').hidden = !!run || !source || id === 'record';
    $('new').disabled = !!run;
    $('cut').hidden = !pcm;

    for (const x of ['upload', 'record', 'captions'])
      $(x).setAttribute('aria-pressed', x === id);
    for (const o of sel.options)
      o.disabled =
        (o.value === 'auto' && id === 'record') ||
        (o.value === 'none' && id !== 'record');
    if (!sel.selectedOptions[0] || sel.selectedOptions[0].disabled)
      sel.value = 'en';
    $('blank').hidden = !!source && id !== 'record';
    $('track').hidden = !source || id === 'record';
    $('browse').hidden = id === 'record';
    $('prompt').textContent =
      id === 'record'
        ? 'Ready when you are'
        : id === 'captions'
          ? 'Create timed subtitles'
          : isDetect
            ? 'Identify the spoken language'
            : 'Drop audio or video here';
    if (website && id === 'upload' && !isDetect) {
      if (mode === 'audio-to-text')
        $('prompt').textContent = 'Drop your audio file here';
      if (mode === 'video-to-text')
        $('prompt').textContent = 'Drop your video here';
    }
    $('hint').textContent =
      id === 'record'
        ? 'Select Start recording to use your microphone.'
        : 'MP3, WAV, M4A, WebM or MP4';

    if (importing) {
      $('prompt').textContent = 'Drop your subtitle file here';
      $('hint').textContent = 'SRT or WebVTT · Video optional';
    } else if (generating) $('prompt').textContent = 'Drop audio or video here';
    updateActions();
    $('results').textContent = id === 'captions' ? 'Subtitles' : 'Transcript';
    details();
  }
  for (const id of ['upload', 'record', 'captions'])
    $(id).onclick = () => {
      if (!run) {
        player.pause();
        if (website && id === 'record' && micBlocked())
          return prepareRecording();
        switchTo(id);
      }
    };
  if (isDetect) {
    $('tabs').hidden = true;
    if (!website) $('heading').textContent = 'Language detector';
  }
  const importing = mode === 'subtitle-editor';
  const generating = mode === 'subtitle-generator';
  let subtitleEditor;
  if (importing || generating) {
    const nav = tag('nav', '');
    nav.className = 'cue-nav';
    nav.setAttribute('aria-label', 'Subtitle Studio');
    for (const [slug, title, glyph] of [
      ['subtitle-generator', 'Generate subtitles', 'voice'],
      ['subtitle-editor', 'Edit existing subtitles', 'edit']
    ]) {
      const link = tag('a', title);
      link.href = website
        ? location.pathname.replace(/subtitle-(generator|editor)\/?$/, slug)
        : '?mode=' + slug;
      link.dataset.icon = glyph;
      icon(link);
      if (mode === slug) link.setAttribute('aria-current', 'page');
      nav.append(link);
    }
    $('voice').before(nav);
    subtitleEditor = createEditor({
      $,
      label,
      icon,
      save,
      exit(updated) {
        if (updated) {
          rows = updated;
          $('output').hidden = !rows.length;
          draw();
        } else tell();
        (updated && rows.length ? $('edit') : $('browse')).focus();
      }
    });
    if (!website) {
      body.classList.add('standalone-tool');
      $('tabs').hidden = true;
      $('heading').textContent = 'Subtitle Studio';
    }
    if (importing) {
      root.querySelector('footer [data-icon=shield]').lastChild.textContent =
        'Files stay in this browser';
      $('file').accept = '.srt,.vtt';
      $('controls').hidden = true;
      $('manage').hidden = $('vault').hidden = true;
      label('browse', 'Choose subtitles');
    }
  }
  function editGenerated() {
    player.pause();
    roman = false;
    subtitleEditor.open(
      source.name,
      { rows, kind: $('format').value === 'VTT' ? 'vtt' : 'srt' },
      source
    );
  }
  const initialTab = mode.startsWith('subtitle')
    ? 'captions'
    : ['speech-to-text', 'voice-recorder'].includes(mode)
      ? 'record'
      : 'upload';
  if (website && mode !== 'voice') $('tabs').hidden = true;
  if (
    website &&
    query.get('input') === 'microphone' &&
    (mode === 'voice' || initialTab === 'record')
  ) {
    const lang = query.get('lang');
    if (lang === 'none' || options.includes(lang)) sel.value = lang;
    switchTo('record');
  } else switchTo(initialTab);
  function paint(samples, frac = 0) {
    const canvas = $('peaks'),
      g = canvas.getContext('2d');
    g.clearRect(0, 0, canvas.width, 96);
    for (let i = 0; i < 260; i++) {
      const pos = Math.floor((i * samples.length) / 260);
      let h = 2;
      for (
        let k = pos;
        k < pos + samples.length / 260 && k < samples.length;
        k += Math.max(1, Math.floor(samples.length / 150000))
      )
        h = Math.max(h, Math.abs(samples[k]) * 90);
      g.fillStyle = i / 260 <= frac ? '#715cf4' : '#9a9ddf';
      g.fillRect(i * 5, 48 - h, 3, 2 * h);
    }
  }
  function reset() {
    player.pause();
    if (player.src) URL.revokeObjectURL(player.src);
    player.removeAttribute('src');
    player.load();
    sessionID = null;
    sessionTitle = '';
    source = pcm = undefined;
    words = [];
    rows = [];
    editing = roman = false;
    $('attachAudio').hidden = true;
    $('output').hidden = $('prediction').hidden = $('saveAudio').hidden = true;
    $('rows').replaceChildren();
    $('search').value = '';
    $('peaks').hidden = true;
    tell();
  }
  let opening = false;
  async function openSubtitles(file) {
    if (opening) return;
    if (!/\.(srt|vtt)$/i.test(file.name))
      return tell(
        'Choose an SRT or VTT file. For audio or video, use Generate subtitles.',
        true
      );
    if (file.size > 10 * 1024 * 1024)
      return tell('Choose a subtitle file smaller than 10 MB.', true);
    opening = $('browse').disabled = true;
    tell();
    try {
      const data = parseSubtitles(await file.text());
      if (!lifetime.signal.aborted) subtitleEditor.open(file.name, data);
    } catch (error) {
      tell(error.message || 'Could not read this subtitle file.', true);
    } finally {
      opening = $('browse').disabled = false;
    }
  }
  function load(file) {
    if (!file || run || lifetime.signal.aborted) return;
    if (!file.size) return tell('Choose a non-empty file.', true);
    if (importing) return openSubtitles(file);
    if (generating && /\.(srt|vtt)$/i.test(file.name))
      return tell(
        'Choose Edit existing subtitles to open SRT or VTT files.',
        true
      );
    reset();
    source = file;
    player.src = URL.createObjectURL(file);
    player.classList.toggle('film', file.type.startsWith('video/'));
    $('filename').textContent = file.name;
    switchTo(tab === 'record' ? 'upload' : tab);
  }
  $('clear').onclick = () => {
    reset();
    switchTo(website && mode !== 'voice' ? initialTab : tab);
  };
  $('browse').onclick = () => $('file').click();
  if (website)
    $('blank').onclick = (e) => {
      if (tab !== 'record' && !e.target.closest('button') && !run)
        $('browse').click();
    };
  $('file').onchange = (e) => {
    load(e.target.files[0]);
    e.target.value = '';
  };
  $('drop').ondragover = (e) => {
    e.preventDefault();
    $('drop').classList.add('over');
  };
  $('drop').ondragleave = () => $('drop').classList.remove('over');
  $('drop').ondrop = (e) => {
    e.preventDefault();
    $('drop').classList.remove('over');
    load(e.dataTransfer.files[0]);
  };
  function busy(active) {
    $('store').hidden = active || !source;
    $('new').disabled = active;
    $('vault').disabled = active;
    body.classList.toggle('busy', active);
    $('controls').hidden = active;
    $('working').hidden = !active;
    for (const id of [
      'manage',
      'clear',
      'browse',
      'record',
      'upload',
      'captions'
    ])
      $(id).disabled = active;
    for (const id of ['output', 'exportPanel', 'phoneSessions', 'extras'])
      $(id).inert = active;
    if (!active) {
      delete $('voice').dataset.capture;
      $('listening').hidden = true;
      switchTo(tab);
    }
  }
  function progress(msg, fraction) {
    $('task').textContent = msg;
    if (fraction === undefined) $('meter').removeAttribute('value');
    else $('meter').value = fraction;
  }
  function release() {
    clearInterval(clock);
    capture?.disconnect();
    stream?.getTracks().forEach((t) => t.stop());
    ctx?.close().catch(() => {});
    worker?.terminate();
    run?.abort();
    worker = capture = stream = ctx = recording = run = null;
  }
  function finish() {
    release();
    busy(false);
    refresh();
  }
  function fail(e) {
    finish();
    tell(
      e.name === 'AbortError'
        ? 'Cancelled.'
        : e.message || 'Could not process the audio. Try another file.',
      true
    );
  }
  $('cancel').onclick = () => {
    finish();
    tell('Cancelled.');
  };
  window.addEventListener('pagehide', release, { signal: lifetime.signal });
  function display(open = []) {
    $('partial').textContent = wordsText(
      [...words.slice(-20), ...open].slice(-26)
    );
  }
  function transcribed() {
    rows = segment(words);
    editing = false;
    roman = false;
    $('output').hidden = !rows.length;
    updateActions();
    if (!rows.length) {
      tell(
        'No speech detected. Check the language or try clearer audio.',
        true
      );
      return;
    }
    $('flip').hidden = !['hi', 'hi-Deva', 'mr', 'mr-Deva'].includes(chosenLang);
    $('from').value = 0;
    $('to').value = (pcm.length / 16000).toFixed(2);
    $('search').value = '';
    draw();
    if (generating) editGenerated();
  }

  async function listen(token) {
    if (!navigator.mediaDevices?.getUserMedia)
      throw Error('Recording needs HTTPS or localhost.');
    const mic = await navigator.mediaDevices.getUserMedia({ audio: true });
    if (token !== run) {
      mic.getTracks().forEach((t) => t.stop());
      return;
    }
    stream = mic;
    ctx = new AudioContext();
    const ac = ctx;
    await ac.audioWorklet.addModule(new URL('./input.js', import.meta.url));
    if (run !== token) return;
    await ac.resume();
    if (token !== run) return;
    reset();
    recording = [];
    started = performance.now();
    $('listening').hidden = false;
    $('blank').hidden = $('track').hidden = $('working').hidden = true;
    $('partial').textContent = worker ? 'Listening…' : 'Recording audio';
    $('timer').textContent = '00:00';
    $('stop').disabled = false;
    clock = setInterval(
      () =>
        ($('timer').textContent = stamp(
          (performance.now() - started) / 1000
        ).slice(3, 8)),
      250
    );
    capture = new AudioWorkletNode(ac, 'voice-input');
    const node = capture;
    $('voice').dataset.capture = '';
    $('listening').scrollIntoView({ block: 'nearest' });
    $('options').dataset.language = sel.selectedOptions[0].text;
    const canvas = $('levels'),
      g = canvas.getContext('2d');
    const history = new Float32Array(75);
    function meter(samples) {
      const rms = Math.sqrt(
        samples.reduce((n, x) => n + x * x, 0) / samples.length
      );
      history.copyWithin(0, 1);
      history[history.length - 1] = Math.min(38, Math.sqrt(rms) * 89);
      g.clearRect(0, 0, 600, 80);
      g.fillStyle = '#e94b70';
      history.forEach((value, i) => {
        const h = Math.max(value, 1.5);
        g.fillRect(8 * i, 40 - h, 5, h * 2);
      });
    }
    node.port.onmessage = ({ data }) => {
      if (run !== token) return;
      if (data !== null) {
        if (data.length) {
          meter(data);
          recording.push(data);
          worker?.postMessage({ type: 'live', samples: data });
        }
        return;
      }
      clearInterval(clock);
      stream.getTracks().forEach((t) => t.stop());
      pcm = new Float32Array(recording.reduce((n, a) => n + a.length, 0));
      let off = 0;
      for (const a of recording) {
        pcm.set(a, off);
        off += a.length;
      }
      recording = [];
      source = new File([wav(pcm)], 'Voice recording.wav', {
        type: 'audio/wav'
      });
      player.src = URL.createObjectURL(source);
      player.classList.remove('film');
      $('filename').textContent = source.name;
      if (!website) $('attachAudio').hidden = !canAttach;
      $('saveAudio').hidden = $('peaks').hidden = false;
      paint(pcm);
      tab = 'upload';
      if (worker) worker.postMessage({ type: 'stop' });
      else finish();
    };
    ac.createMediaStreamSource(mic).connect(node);
    node.connect(ac.destination);
    $('stop').onclick = () => {
      $('stop').disabled = true;
      node.port.postMessage('stop');
    };
    mic.getAudioTracks()[0].onended = () => {
      if (run === token && !$('stop').disabled) $('stop').click();
    };
  }
  $('saveAudio').onclick = () => save(source, source.name);

  async function start(live) {
    if (run || (!live && !source)) return;
    if (
      live &&
      document.featurePolicy &&
      !document.featurePolicy.allowsFeature('microphone')
    ) {
      if (website) return prepareRecording();
      const destination =
        sel.value === 'none' ? 'voice-recorder' : 'speech-to-text';
      window.open('/audio/' + destination, '_blank', 'noopener');
      return;
    }
    if (
      live &&
      source &&
      !confirm(
        'Replace the current session with a new recording? Save it first to keep any unsaved changes.'
      )
    )
      return;
    const token = (run = new AbortController()),
      lang = sel.value;
    const detect = lang === 'auto';
    tell();
    player.pause();
    busy(true);
    $('prediction').hidden = true;
    let offset = 0;
    try {
      if (!live) {
        progress('Reading audio…');
        const samples = pcm || (await decode(source));
        if (token !== run) return;
        if (!samples.length) throw Error('The audio track is empty.');
        pcm = samples;
        paint(pcm);
        $('peaks').hidden = false;
      }
      if (lang === 'none') {
        await listen(token);
        return;
      }
      const assets = [];
      for (const pack of needs(lang)) {
        progress('Preparing ' + name(pack.languages[0]) + '…');
        assets.push(
          await download(pack, token.signal, (n, bytes) =>
            progress(
              'Downloading ' +
                name(pack.languages[0]) +
                ' · ' +
                size(n) +
                ' / ' +
                size(bytes),
              n / bytes
            )
          )
        );
        if (run !== token) return;
      }
      progress('Starting recognition…');
      words = [];
      const w = (worker = new Worker(
        new URL('./recognize.js', import.meta.url)
      ));
      w.onerror = () => {
        if (token === run)
          fail(
            Error(
              'Could not start the speech engine. Try an up-to-date browser.'
            )
          );
      };
      const next = () => {
        if (offset >= pcm.length) {
          w.postMessage({ type: 'finish' });
          return;
        }
        progress(
          'Transcribing · ' + Math.round((100 * offset) / pcm.length) + '%',
          offset / pcm.length
        );
        const samples = pcm.slice(offset, offset + 80000);
        offset += samples.length;
        w.postMessage({ type: 'chunk', samples }, [samples.buffer]);
      };
      w.onmessage = async ({ data: m }) => {
        if (run !== token) return;
        try {
          if (m.error) throw Error(m.error);
          if (m.ready) {
            if (detect) {
              let start = 0;
              while (start < pcm.length && Math.abs(pcm[start]) < 0.012)
                start++;
              if (start === pcm.length)
                throw Error('No speech detected. Try another recording.');
              w.postMessage({
                type: 'detect',
                samples: pcm.slice(Math.max(0, start - 1600), start + 320000)
              });
            } else if (live) {
              await listen(token);
            } else next();
          }
          if (m.next) next();
          if (m.ranked) {
            const box = $('prediction');
            box.replaceChildren(tag('strong', 'Language suggestions'));
            for (const { lang: code, p } of m.ranked) {
              const lang =
                options.find((k) => k === code) ||
                options.find((k) => k.split('-')[0] === code);
              if (lang)
                box.append(
                  action(name(lang) + ' · ' + Math.round(100 * p) + '%', () => {
                    sel.value = lang;
                    details();
                    box.hidden = true;
                    tell(
                      'Language selected. Review the download size before transcribing.'
                    );
                  })
                );
            }
            if (!box.querySelector('button'))
              tell('No matching pack. Choose a language manually.', true);
            box.hidden = false;
            finish();
            return;
          }
          for (const event of m.events || []) {
            if (event.type === 'commit') words.push(...event.words);
            if (event.type === 'replace') words = event.words;
            if (live) display([...(event.open || []), ...(event.tail || [])]);
          }
          if (m.done) {
            chosenLang = lang;
            finish();
            transcribed();
          }
        } catch (e) {
          if (token === run) fail(e);
        }
      };
      w.postMessage(
        { type: 'init', assets, language: lang, detect, live },
        assets
      );
    } catch (e) {
      if (token === run) fail(e);
    }
  }
  $('go').onclick = () => start(tab === 'record');
  function seek(t, end) {
    player.currentTime = t;
    $('from').value = t;
    $('to').value = end;
    player
      .play()
      .catch(() => tell('Playback unavailable for this file.', true));
  }
  $('peaks').onclick = (e) => {
    if (pcm)
      seek(
        ((e.offsetX / $('peaks').clientWidth) * pcm.length) / 16000,
        pcm.length / 16000
      );
  };
  player.ontimeupdate = () => {
    if (!pcm) return;
    paint(pcm, (player.currentTime * 16000) / pcm.length);
    for (const el of $('rows').children) {
      const row = rows[Number(el.dataset.i)];
      if (row)
        el.classList.toggle(
          'active',
          row.start <= player.currentTime && row.end > player.currentTime
        );
    }
  };
  const shown = (s) => (roman ? transliterate(s) : s);
  const selected = () =>
    rows
      .filter((r) => r.text.trim())
      .map((r) => ({ ...r, text: shown(r.text) }));
  const transcript = () =>
    selected()
      .map((r) => r.text)
      .join('\n');
  function draw() {
    updateActions();
    label('edit', editing ? 'Done' : 'Edit');
    label('flip', roman ? 'Original' : 'Hinglish');
    $('flip').disabled = editing;
    $('search').hidden = editing;
    const term = editing ? '' : $('search').value.trim().toLowerCase();
    const container = $('rows');
    container.replaceChildren();
    rows.forEach((r, i) => {
      if (term && !shown(r.text).toLowerCase().includes(term)) return;
      const el = tag('div', '');
      el.dataset.i = i;
      el.append(
        action(stamp(r.start).slice(r.start >= 3600 ? 0 : 3, 8), () =>
          seek(r.start, r.end)
        )
      );
      if (editing) {
        el.className = 'editing';
        for (const field of ['start', 'end']) {
          const input = tag('input', '');
          input.type = 'number';
          input.step = '.01';
          input.min = '0';
          input.value = r[field];
          input.setAttribute('aria-label', field + ' time ' + (i + 1));
          input.oninput = () => {
            r[field] = input.valueAsNumber;
          };
          el.append(input);
        }
        const area = tag('textarea', '');
        area.value = r.text;
        area.dir = 'auto';
        area.setAttribute('aria-label', 'Caption ' + (i + 1));
        area.oninput = () => {
          r.text = area.value;
          r.words = [];
        };
        el.append(area);
      } else {
        const p = tag('p', '');
        p.dir = 'auto';
        if (!roman && r.words.length) {
          for (const [j, w] of r.words.entries()) {
            const item = tag('span', w.text);
            item.onclick = () => seek(w.start, w.end);
            if (j && !w.join) p.append(' ');
            p.append(item);
          }
        } else p.textContent = shown(r.text);
        el.append(p);
      }
      container.append(el);
    });
    if (!container.children.length)
      container.append(tag('p', 'No matching words. Try another search.'));
  }
  function valid() {
    const good = rows.every(
      (r, i) =>
        Number.isFinite(r.start) &&
        Number.isFinite(r.end) &&
        r.start >= 0 &&
        r.end > r.start &&
        (!i || r.start >= rows[i - 1].end)
    );
    if (!good)
      tell(
        'Check caption times. Each end must follow its start and captions cannot overlap.',
        true
      );
    return good;
  }
  $('search').oninput = draw;
  $('edit').onclick = () => {
    if (generating) return editGenerated();
    if (editing && !valid()) return;
    tell();
    editing = !editing;
    if (editing) roman = false;
    draw();
  };
  $('flip').onclick = async () => {
    try {
      await script();
      roman = !roman;
      draw();
    } catch (e) {
      tell(e.message, true);
    }
  };
  $('copy').onclick = () => copy(transcript());
  $('save').onclick = () => {
    const fmt = $('format').value.toLowerCase();
    if (fmt !== 'txt' && !valid()) return;
    const output =
      fmt === 'txt'
        ? transcript()
        : fmt === 'json'
          ? JSON.stringify(
              selected().map((r) => (roman ? { ...r, words: [] } : r)),
              null,
              2
            )
          : subtitles(selected(), fmt);
    save(
      new Blob([output], { type: 'text/plain;charset=utf-8' }),
      source.name.replace(/\.[^.]+$/, '') + '.' + fmt
    );
  };
  $('render').onclick = () => {
    const a = Math.round($('from').valueAsNumber * 16000),
      b = Math.min(pcm.length, Math.round($('to').valueAsNumber * 16000)),
      op = $('operation').value;
    if (op !== 'shorten' && !(a >= 0 && b > a))
      return tell('Choose a valid audio range.', true);
    let out = pcm.slice();
    if (op === 'mute') out.fill(0, a, b);
    if (op === 'keep') out = pcm.slice(a, b);
    if (op === 'delete') {
      out.set(pcm.subarray(b), a);
      out = out.subarray(0, pcm.length - b + a);
    }
    if (op === 'shorten') {
      let pos = 0,
        silent = 0;
      for (let i = 0; i < pcm.length; i += 320) {
        const block = pcm.subarray(i, i + 320);
        silent = block.some((x) => Math.abs(x) > 0.009) ? 0 : silent + 1;
        if (silent <= 18) {
          out.set(block, pos);
          pos += block.length;
        }
      }
      out = out.subarray(0, pos);
    }
    save(wav(out), 'Edited audio.wav');
  };
  async function list() {
    await refresh();
    const box = $('packs');
    box.replaceChildren();
    for (const p of [detector, ...languages, vad]) {
      const langs = p.languages.map(name).join(', ');
      if (!langs.toLowerCase().includes($('filter').value.trim().toLowerCase()))
        continue;
      const div = tag('div', '');
      div.className = 'pack';
      const desc = tag('div', langs);
      desc.append(
        tag('small', size(p.bytes) + (cached.includes(p) ? ' · Saved' : ''))
      );
      const btn = action(
        cached.includes(p) ? 'Remove' : 'Download',
        async () => {
          if (modelAbort) return;
          const op = (modelAbort = new AbortController());
          $('packProgress').hidden = false;
          $('packStatus').textContent = '';
          try {
            if (cached.includes(p)) {
              await remove(p);
              $('packStatus').textContent = 'Removed ' + langs;
            } else {
              for (const item of p === detector || p === vad ? [p] : [p, vad]) {
                $('packStatus').textContent =
                  'Downloading ' + name(item.languages[0]);
                await download(
                  item,
                  op.signal,
                  (n, total) => ($('bar').value = n / total)
                );
              }
              $('packStatus').textContent = 'Saved for offline use.';
            }
          } catch (e) {
            $('packStatus').textContent =
              e.name === 'AbortError' ? 'Cancelled.' : e.message;
          } finally {
            modelAbort = null;
            $('packProgress').hidden = true;
            await list();
          }
        }
      );
      div.append(desc, btn);
      box.append(div);
    }
    if (!box.children.length)
      box.append(tag('p', 'No languages match your search.'));
  }
  $('abort').onclick = () => modelAbort?.abort();
  $('manager').onclose = () => modelAbort?.abort();
  $('filter').oninput = list;
  $('close').onclick = () => $('manager').close();
  $('manage').onclick = () => {
    $('manager').showModal();
    list();
  };
  if (embedded)
    window.addEventListener(
      'message',
      (e) => {
        if (!embedded || e.origin !== location.origin || e.source !== parent)
          return;
        const msg = e.data;
        if (msg?.voice === 'theme') body.classList.toggle('dark', msg.dark);
        if (msg?.voice === 'load' && msg.file instanceof Blob)
          load(
            msg.file instanceof File
              ? msg.file
              : new File([msg.file], 'Voice recording', { type: msg.file.type })
          );
        if (msg?.voice === 'insert') {
          canAttach = msg.audio === true;
          $('attachAudio').onclick = () => toHost('audio', { blob: source });
          $('insert').hidden = false;
          label('insert', msg.label || 'Insert text');
          $('insert').onclick = () => toHost('text', { text: transcript() });
        }
      },
      { signal: lifetime.signal }
    );
  toHost('ready');
  refresh();
  if (location.protocol !== 'chrome-extension:' && 'serviceWorker' in navigator)
    navigator.serviceWorker
      .register(new URL('./sw.js', import.meta.url))
      .catch(() => tell('Offline launch is unavailable in this browser.'));

  function updateActions() {
    const available = !$('output').hidden;
    $('insert').disabled = !available;
    $('copy').disabled = $('save').disabled = !available;
    if (website && mode !== 'voice') $('exportPanel').hidden = !available;
    $('cut').hidden = !available || !pcm;
    $('formats').replaceChildren(
      ...Array.from($('format').options, (o) => {
        const b = action(o.value, () => {
          $('format').value = o.value;
          updateActions();
        });
        b.setAttribute('aria-pressed', String(o.selected));
        return b;
      })
    );
  }
  $('format').onchange = updateActions;
  $('recordInstead').onclick = () => $('record').click();
  $('new').onclick = () => {
    if (
      !run &&
      (!source || confirm('Start a new session? Unsaved edits will be lost.'))
    ) {
      reset();
      switchTo(website && mode !== 'voice' ? initialTab : tab);
    }
  };
  $('dismiss').onclick = () => $('librarySheet').close();
  $('vault').onclick = () => $('librarySheet').showModal();
  $('store').onclick = () => {
    $('sessionName').value = (sessionTitle || source?.name || 'Voice session')
      .replace(/\.[a-z0-9]{2,5}$/i, '')
      .slice(0, 100);
    $('saveSheet').showModal();
  };
  $('noSave').onclick = () => $('saveSheet').close();
  // Explicit saves only. Keep metadata separate so listing sessions never reads recordings.
  function database() {
    return new Promise((resolve, reject) => {
      const req = indexedDB.open('toolsome-voice', 1);
      req.onupgradeneeded = () => {
        for (const key of ['titles', 'media'])
          req.result.createObjectStore(key);
      };
      req.onerror = () => reject(req.error);
      req.onsuccess = () => resolve(req.result);
    });
  }
  async function transaction(store, write, execute) {
    const db = await database();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(store, write ? 'readwrite' : 'readonly');
      const result = execute(tx);
      tx.oncomplete = () => resolve(result?.result);
      tx.onabort = () => reject(tx.error);
      db.close();
    });
  }
  $('storeForm').onsubmit = async (e) => {
    e.preventDefault();
    const title = $('sessionName').value.trim();
    if (!title || !source) return;
    const id = sessionID || crypto.randomUUID();
    $('yesSave').disabled = true;
    try {
      if (!valid()) return;
      await transaction(['titles', 'media'], true, (tx) => {
        tx.objectStore('titles').put({ id, title, at: Date.now() }, id);
        tx.objectStore('media').put({ file: source, rows, chosenLang }, id);
      });
      sessionID = id;
      sessionTitle = title;
      $('sessionTitle').textContent = title;
      tell('Saved in this browser.');
      await library();
    } catch {
      tell(
        'Could not save locally. Check available space or export your work.',
        true
      );
    } finally {
      $('yesSave').disabled = false;
      $('saveSheet').close();
    }
  };
  async function library() {
    if (convert || importing) return;
    const containers = [$('sessions'), $('phoneSessions')].filter(Boolean);
    try {
      const list = await transaction('titles', false, (tx) =>
        tx.objectStore('titles').getAll()
      );
      $('storageInfo').textContent = list.length
        ? list.length + ' saved session' + (list.length > 1 ? 's' : '')
        : '';
      for (const box of containers) {
        box.replaceChildren();
        if (!list.length)
          box.append(
            tag('p', 'Saved recordings and transcripts will appear here.')
          );
        for (const { id, title, at } of list.sort((a, b) => b.at - a.at)) {
          const item = tag('div', '');
          item.className = 'entry';
          const open = action(title, async () => {
            if (
              run ||
              (source &&
                !confirm('Open this session? Unsaved edits will be lost.'))
            )
              return;
            try {
              const data = await transaction('media', false, (tx) =>
                tx.objectStore('media').get(id)
              );
              if (!data || run || lifetime.signal.aborted) return;
              $('librarySheet').close();
              load(data.file);
              sessionID = id;
              sessionTitle = title;
              chosenLang = data.chosenLang;
              sel.value = chosenLang;
              rows = data.rows;
              $('output').hidden = !rows.length;
              $('flip').hidden = !['hi', 'hi-Deva', 'mr', 'mr-Deva'].includes(
                chosenLang
              );
              switchTo(mode.startsWith('subtitle') ? 'captions' : 'upload');
              draw();
              const samples = await decode(data.file);
              if (sessionID === id) {
                pcm = samples;
                paint(pcm);
                $('peaks').hidden = false;
                $('from').value = 0;
                $('to').value = pcm.length / 16000;
                updateActions();
              }
            } catch {
              tell('Could not open this saved session.', true);
            }
          });
          open.title = title;
          const day = tag(
            'small',
            new Date(at).toLocaleDateString(undefined, {
              day: 'numeric',
              month: 'short'
            })
          );
          open.append(day);
          const del = action('', async () => {
            if (run || !confirm('Remove “' + title + '” from this browser?'))
              return;
            try {
              await transaction(['titles', 'media'], true, (tx) => {
                for (const store of ['titles', 'media'])
                  tx.objectStore(store).delete(id);
              });
              if (sessionID === id) sessionID = null;
              await library();
            } catch {
              tell('Could not remove this session.', true);
            }
          });
          del.dataset.icon = 'x';
          del.setAttribute('aria-label', 'Remove ' + title);
          icon(del);
          item.append(open, del);
          box.append(item);
        }
      }
    } catch {
      for (const box of containers)
        box.textContent = 'Device storage unavailable.';
    }
  }
  library();

  return {
    load,
    dispose() {
      lifetime.abort();
      subtitleEditor?.release();
      observer?.disconnect();
      modelAbort?.abort();
      release();
      player.pause();
      if (player.src) URL.revokeObjectURL(player.src);
    }
  };
}
