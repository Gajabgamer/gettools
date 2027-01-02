// Cue times are stored in seconds, matching media.currentTime and the speech engine.
export function parseTime(value) {
  const match = /^(?:(\d{1,6}):)?([0-5]?\d):([0-5]?\d)(?:[.,](\d{1,3}))?$/.exec(
    value.trim()
  );
  if (!match) return NaN;
  return (
    Number(match[1] || 0) * 3600 +
    Number(match[2]) * 60 +
    Number(match[3]) +
    Number((match[4] || '').padEnd(3, '0')) / 1000
  );
}
export function timecode(seconds) {
  const ms = Math.round(seconds * 1000);
  const pad = (n) => String(Math.floor(n)).padStart(2, '0');
  return (
    pad(ms / 3600000) +
    ':' +
    pad((ms / 60000) % 60) +
    ':' +
    pad((ms / 1000) % 60) +
    '.' +
    String(ms % 1000).padStart(3, '0')
  );
}

export function parseSubtitles(text) {
  const blocks = text
    .replace(/^\uFEFF/, '')
    .replace(/\r\n?/g, '\n')
    .trim()
    .split(/\n(?:[ \t]*\n)+/);
  const vtt = /^WEBVTT(?:\s|$)/.test(blocks[0]);
  const header = vtt ? [blocks.shift()] : [];
  if (header[0]?.includes('-->'))
    throw Error('Leave a blank line after the WEBVTT header.');
  const rows = [];
  for (const block of blocks) {
    if (vtt && /^(NOTE|STYLE|REGION)(?:\s|$)/.test(block)) {
      header.push(block);
      continue;
    }
    const lines = block.split('\n');
    const id = lines[0].includes('-->') ? '' : lines.shift().trim();
    const timing = lines
      .shift()
      ?.trim()
      .match(/^(\S+)\s*-->\s*(\S+)(.*)$/);
    const start = parseTime(timing?.[1] || ''),
      end = parseTime(timing?.[2] || '');
    if (
      !Number.isFinite(start + end) ||
      lines.some((l) => l.includes('-->')) ||
      !lines.length
    )
      throw Error(
        'Check caption ' +
          (rows.length + 1) +
          '. Use start and end times, text and a blank line between captions.'
      );
    rows.push({
      start,
      end,
      text: lines.join('\n'),
      id: vtt ? id : '',
      settings: vtt ? timing[3] : '',
      words: []
    });
  }
  if (!rows.length)
    throw Error(
      'No captions found. Choose an SRT or VTT file with timed text.'
    );
  return { rows, header, kind: vtt ? 'vtt' : 'srt' };
}

export function subtitles(rows, kind, header = []) {
  const vtt = kind === 'vtt';
  const format = (n) => (vtt ? timecode(n) : timecode(n).replace('.', ','));
  return (
    (vtt ? (header.length ? header.join('\n\n') : 'WEBVTT') + '\n\n' : '') +
    rows
      .map(
        (row, i) =>
          (vtt ? (row.id ? row.id + '\n' : '') : i + 1 + '\n') +
          format(row.start) +
          ' --> ' +
          format(row.end) +
          (vtt ? row.settings || '' : '') +
          '\n' +
          row.text.trim()
      )
      .join('\n\n') +
    '\n'
  );
}
