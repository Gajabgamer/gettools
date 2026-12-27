import { noteLines } from './noteMarkup';
const sensitive =
  /https?:\/\/|www\.|[\w.+-]+@[\w.-]+|\b(?:otp|password|passcode|secret|token|pin code|api key|verification code)\b|\d{6,}/i;
export function shortLabel(value: string, max = 48) {
  const text = value.trim().replace(/\s+/g, ' ');
  if (!text || sensitive.test(text)) return '';
  if (text.length <= max) return text;
  let end = 0;
  for (const part of new Intl.Segmenter(undefined, {
    granularity: 'word'
  }).segment(text)) {
    if (part.index + part.segment.length > max) break;
    end = part.index + part.segment.length;
  }
  return end ? text.slice(0, end).trimEnd() + '…' : '';
}
export function quickTitle(body: string) {
  const bullet = /^(?:(?:[-*•]|\d+[.)])\s+(?:\[[ x]\]\s*)?|\[[ x]\]\s+)/i;
  const lines = noteLines(
    body.replace(/\[\[media:(?:[\da-f-]{36}|\d+)\]\]/gi, ' ')
  )
    .map(({ line }) => line.trim())
    .filter(Boolean);
  let value = '';
  if (lines.length > 1 && lines.slice(0, 2).every((t) => bullet.test(t))) {
    value = lines
      .slice(0, 3)
      .map((t) => t.replace(bullet, ''))
      .join(' · ');
  } else
    for (const line of lines) {
      const phrase = line
        .replace(bullet, '')
        .replace(/^#+\s*/, '')
        .replace(/^(?:hi|hey|hello)(?: there)?(?:[!,.\s]+|$)/i, '')
        .replace(
          /^(?:just )?(?:a reminder to|remember to|remind me to|(?:tomorrow )?i (?:need|have) to|please)\s+/i,
          ''
        )
        .split(/[!?。！？]|\.(?:\s|$)/u)[0]
        .trim();
      if (phrase) {
        value = phrase;
        break;
      }
    }
  value = value
    .replace(
      /\s+(?:before|by)\s+(?:monday|tuesday|wednesday|thursday|friday|saturday|sunday)$/i,
      ''
    )
    .replace(/\s+tomorrow$/i, '');
  const title = shortLabel(value);
  return title
    ? title.charAt(0).toLocaleUpperCase() + title.slice(1)
    : 'Quick note';
}
