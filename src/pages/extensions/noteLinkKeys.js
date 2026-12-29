// A display identifier, never an authorization token. No second copy of the URL in sync.
export function linkKey(url, occurrence = 0) {
  let a = 17,
    b = 31;
  for (let i = 0; i < url.length; ++i) {
    a = Math.imul(a ^ url.charCodeAt(i), 16777619);
    b = Math.imul(b + url.charCodeAt(i), 65599);
  }
  return [a >>> 0, b >>> 0, occurrence].map((v) => v.toString(36)).join('-');
}
export function currentLinks(text, links) {
  const keep = {};
  if (!links) return keep;
  const counts = new Map();
  for (const [url] of text.matchAll(/https?:\/\/[^\s]+/gi)) {
    const index = counts.get(url) || 0;
    counts.set(url, index + 1);
    const id = linkKey(url, index);
    if (Object.hasOwn(links, id)) keep[id] = links[id];
  }
  return keep;
}
