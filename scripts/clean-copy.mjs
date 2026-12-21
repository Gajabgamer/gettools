import fs from 'node:fs';
import path from 'node:path';

const LOCALES_DIR = path.join(process.cwd(), 'public', 'locales', 'en');

const ACRONYMS = new Set([
  'PDF', 'PNG', 'JPG', 'JPEG', 'GIF', 'CSV', 'JSON', 'XML', 'YAML', 'URL', 'URI',
  'HTML', 'CSS', 'JS', 'TS', 'SQL', 'RGB', 'RGBA', 'HEX', 'HSL', 'HSV', 'OCR',
  'QR', 'UUID', 'ASCII', 'MP3', 'MP4', 'WAV', 'AAC', 'FLAC', 'OGG', 'AVI', 'MOV',
  'MKV', 'WEBM', 'WEBP', 'HEIC', 'SVG', 'EPUB', 'TXT', 'ZIP', 'UTF', 'BOM',
  'UTC', 'ISO', 'GMT', 'IP', 'IPv4', 'IPv6', 'MD5', 'SHA', 'CRC', 'BASE64',
  'API', 'HTTP', 'DNS', 'TSV', 'EXIF', 'DPI', 'ID', 'AI', 'SEO', 'LF', 'CRLF'
]);

const SMALL_WORDS = new Set([
  'a', 'an', 'and', 'as', 'at', 'by', 'for', 'from', 'in', 'into', 'of', 'on',
  'or', 'the', 'to', 'via', 'with'
]);

function toConsistentTitle(raw) {
  let text = String(raw || '')
    .replace(/\s+/g, ' ')
    .replace(/\s+\?$/, '?')
    .replace(/^What is (.+?)\s*\?$/i, 'About $1')
    .replace(/^String To\s+/i, 'Text to ')
    .trim();

  if (!text) return text;
  // Don't transform template strings or sentences with punctuation
  if (text.includes('{{') || text.length > 64) return text;

  const words = text.split(' ');
  return words
    .map((word, idx) => {
      // Preserve parenthetical tokens like (OCR) or (PDF)
      const lead = word.match(/^\(/);
      const trail = word.match(/\)$/);
      const core = word.replace(/^\(|\)$/g, '');
      const upper = core.toUpperCase();
      let formatted = core;

      if (ACRONYMS.has(upper)) {
        formatted = upper === 'IPV4' ? 'IPv4' : upper === 'IPV6' ? 'IPv6' : upper;
      } else if (/^base64$/i.test(core)) {
        formatted = 'Base64';
      } else if (idx > 0 && idx < words.length - 1 && SMALL_WORDS.has(core.toLowerCase())) {
        formatted = core.toLowerCase();
      } else if (/^[a-z]/.test(core)) {
        formatted = core[0].toUpperCase() + core.slice(1);
      } else if (idx > 0 && /^[A-Z][a-z]+$/.test(core) && SMALL_WORDS.has(core.toLowerCase())) {
        formatted = core.toLowerCase();
      }

      return `${lead ? '(' : ''}${formatted}${trail ? ')' : ''}`;
    })
    .join(' ');
}

function cleanDashesAndFluff(str) {
  return String(str)
    .replace(/\s*[—–]\s*/g, ', ')
    .replace(/World's simplest browser-based utility for\s+/gi, 'Browser tool for ')
    .replace(/This is a super simple browser-based application(?:\s+that)?\s+/gi, '')
    .replace(/This is a super simple browser-based application\s+/gi, '')
    .replace(/Powerful, free, and fast\.\s*/gi, '')
    .replace(/Load your text in the input form on the left and you'll instantly get\s+/gi, 'Paste text to get ')
    .replace(/Just upload your CSV file in the form below and this tool will automatically\s+/gi, 'Upload a CSV file to ')
    .replace(/\ba image\b/gi, 'an image')
    .replace(/\s+,/g, ',')
    .replace(/,\s*,/g, ',')
    .replace(/\s{2,}/g, ' ')
    .trim();
}

function toShortDesc(raw) {
  let s = cleanDashesAndFluff(raw);
  s = s.replace(/^(Quickly|Easily|Instantly|Effortlessly)\s+/i, '');
  if (!s) return s;
  s = s[0].toUpperCase() + s.slice(1);
  // Remove trailing period for consistent card subtitles
  if (s.endsWith('.') && !s.endsWith('...')) {
    s = s.slice(0, -1);
  }
  return s;
}

function walkAndClean(node, parentKey = '') {
  if (typeof node === 'string') {
    if (parentKey === 'shortDescription') {
      return toShortDesc(node);
    }
    if (parentKey === 'name' || (parentKey === 'title' && node.length <= 48 && !node.includes(':'))) {
      return toConsistentTitle(cleanDashesAndFluff(node));
    }
    return cleanDashesAndFluff(node);
  }
  if (Array.isArray(node)) {
    return node.map((item) => walkAndClean(item, parentKey));
  }
  if (node && typeof node === 'object') {
    const out = {};
    for (const [k, v] of Object.entries(node)) {
      out[k] = walkAndClean(v, k);
    }
    return out;
  }
  return node;
}

let filesUpdated = 0;
for (const file of fs.readdirSync(LOCALES_DIR)) {
  if (!file.endsWith('.json')) continue;
  const fullPath = path.join(LOCALES_DIR, file);
  const original = fs.readFileSync(fullPath, 'utf8');
  const data = JSON.parse(original);
  const cleaned = walkAndClean(data);
  const formatted = JSON.stringify(cleaned, null, 2) + '\n';
  if (formatted !== original) {
    fs.writeFileSync(fullPath, formatted, 'utf8');
    filesUpdated += 1;
  }
}

console.log(`Cleaned copy in ${filesUpdated} locale files.`);
