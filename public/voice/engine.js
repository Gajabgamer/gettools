const cacheName = 'toolsome-voice-packs-1';
const base = 'https://huggingface.co/TelegramMessenger/TinyASR/resolve/';
const manifest = await (
  await fetch(new URL('./packs.json', import.meta.url))
).json();
const packs = manifest.packs;
export const detector = packs[0],
  vad = packs[2],
  languages = packs.slice(3);
export const packFor = (lang) =>
  languages.find((p) => p.languages.includes(lang));
export const size = (n) => (n / 1048576).toFixed(1) + ' MiB';
export const name = (code) => {
  const names = {
    hi: 'Hindi · mixed English',
    'hi-Deva': 'Hindi · Devanagari',
    mr: 'Marathi · mixed English',
    'mr-Deva': 'Marathi · Devanagari',
    'ja-Hira': 'Japanese · Hiragana',
    'ja-Kana': 'Japanese · Katakana',
    'no-Bokmål': 'Norwegian · Bokmål',
    'no-Nynorsk': 'Norwegian · Nynorsk',
    tinylid: 'Language detection',
    'silero-vad': 'Speech activity detection'
  };
  if (names[code]) return names[code];
  try {
    return new Intl.DisplayNames(['en'], { type: 'language' }).of(code);
  } catch {
    return code;
  }
};
const url = (p) => base + manifest.revision + '/models/' + p.file;
const local = async () => {
  try {
    return await caches.open(cacheName);
  } catch {
    return null;
  }
};
export async function stored() {
  const c = await local();
  if (!c) return [];
  return (await c.keys())
    .map((r) => packs.find((p) => url(p) === r.url))
    .filter(Boolean);
}
export async function remove(p) {
  const cache = await local();
  await cache?.delete(url(p));
}
export async function download(p, signal, progress) {
  const c = await local(),
    target = url(p);
  const existing = await c?.match(target);
  let data;
  if (existing) data = await existing.arrayBuffer();
  else {
    const response = await fetch(target, {
      signal,
      credentials: 'omit',
      referrerPolicy: 'no-referrer',
      cache: 'no-store'
    });
    if (!response.ok)
      throw Error(
        response.status === 429
          ? 'Model host is busy. Retry in a few minutes.'
          : 'Download failed. Check your connection and retry.'
      );
    const reader = response.body.getReader();
    const result = new Uint8Array(p.bytes);
    let offset = 0;
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      result.set(value, offset);
      offset += value.length;
      progress(offset, p.bytes);
    }
    if (offset !== p.bytes)
      throw Error('Incomplete download. Retry to finish setup.');
    data = result.buffer;
  }
  signal.throwIfAborted();
  const hash = Array.from(
    new Uint8Array(await crypto.subtle.digest('SHA-256', data)),
    (x) => x.toString(16).padStart(2, '0')
  ).join('');
  if (hash !== p.sha) {
    await remove(p);
    throw Error('The language file failed verification. Download it again.');
  }
  if (!existing) {
    try {
      if (!c) throw Error();
      await c.put(target, new Response(data));
    } catch {
      throw Error(
        'Free up browser storage or allow site data to save this model.'
      );
    }
  }
  return data;
}
export async function decode(file) {
  const audio = new OfflineAudioContext(1, 1, 16000);
  let buffer;
  try {
    buffer = await audio.decodeAudioData(await file.arrayBuffer());
  } catch {
    throw Error(
      'This browser could not read the audio track. Try WAV or MP3, or use Extract Audio first.'
    );
  }
  const x = buffer.getChannelData(0);
  const n = buffer.numberOfChannels;
  if (n > 1) {
    for (let i = 0; i < x.length; i++) x[i] /= n;
    for (let k = 1; k < n; k++) {
      const y = buffer.getChannelData(k);
      for (let i = 0; i < x.length; i++) x[i] += y[i] / n;
    }
  }
  return x;
}
export function wav(x) {
  const bytes = new ArrayBuffer(44 + x.length * 2),
    d = new DataView(bytes);
  const label = (i, t) =>
    [...t].forEach((c, j) => d.setUint8(i + j, c.charCodeAt(0)));
  label(0, 'RIFF');
  d.setUint32(4, bytes.byteLength - 8, true);
  label(8, 'WAVEfmt ');
  d.setUint32(16, 16, true);
  d.setUint16(20, 1, true);
  d.setUint16(22, 1, true);
  d.setUint32(24, 16000, true);
  d.setUint32(28, 32000, true);
  d.setUint16(32, 2, true);
  d.setUint16(34, 16, true);
  label(36, 'data');
  d.setUint32(40, x.length * 2, true);
  for (let i = 0; i < x.length; i++)
    d.setInt16(44 + i * 2, 32767 * Math.max(-1, Math.min(1, x[i])), true);
  return new Blob([bytes], { type: 'audio/wav' });
}
export const stamp = (t) =>
  new Date(Math.max(0, Math.round(t * 1000))).toISOString().slice(11, 23);
export function wordsText(words) {
  return words
    .map((w, i) => (i && !w.join ? ' ' : '') + w.text)
    .join('')
    .trim();
}
export function segment(words) {
  const rows = [];
  let group = [];
  for (const word of words) {
    const last = group.at(-1);
    if (
      last &&
      (word.start - last.end > 0.75 ||
        word.end - group[0].start > 6 ||
        wordsText(group).length + word.text.length > 64 ||
        /[.!?।。！？]$/.test(last.text))
    ) {
      rows.push(group);
      group = [];
    }
    group.push(word);
  }
  if (group.length) rows.push(group);
  return rows.map((g) => ({
    start: g[0].start,
    end: Math.max(g[0].start + 0.01, g.at(-1).end),
    text: wordsText(g),
    words: g
  }));
}
export { subtitles } from './captions.js';
