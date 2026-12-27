// The stored note is plain text. Pair markers before splitting lines so older
// selections across headings, blank lines and checklist items still render.
export function noteLines(text: string) {
  const flags = new Uint8Array(text.length);
  for (const [pattern, style] of [
    [/==([\s\S]+?)==/g, 1],
    [/\*\*([\s\S]+?)\*\*/g, 2]
  ] as const) {
    for (const pair of text.matchAll(pattern)) {
      const from = pair.index!,
        end = from + pair[0].length;
      if (!pair[1].trim()) continue;
      flags.fill(4, from, from + 2);
      flags.fill(4, end - 2, end);
      for (let i = from + 2; i < end - 2; i++) flags[i] |= style;
    }
  }
  let offset = 0;
  return text.split('\n').map((raw) => {
    const at = offset;
    offset += raw.length + 1;
    let line = '';
    const source: number[] = [];
    for (let i = at; i < offset - 1; i++) {
      if (flags[i] & 4) continue;
      source.push(i);
      line += text[i];
    }
    return { at, line, source, flags };
  });
}
