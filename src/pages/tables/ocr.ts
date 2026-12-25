import { createWorker, PSM } from 'tesseract.js';
import workerPath from 'tesseract.js/dist/worker.min.js?url';
import corePath from 'tesseract.js-core/tesseract-core-lstm.wasm.js?url';
import language from '@tesseract.js-data/eng/4.0.0_best_int/eng.traineddata.gz?url';

type Word = {
  text: string;
  confidence: number;
  bbox: { x0: number; x1: number; y0: number; y1: number };
};
export function reconstruct(words: Word[]) {
  if (words.length < 4 || words.length > 5000)
    throw Error('Crop the screenshot to one readable table with a header.');
  const center = (w: Word) => (w.bbox.y0 + w.bbox.y1) / 2;
  const height = words.map((w) => w.bbox.y1 - w.bbox.y0).sort((a, b) => a - b)[
    Math.floor(words.length / 2)
  ];
  const rows: Word[][] = [];
  for (const w of words.sort((a, b) => center(a) - center(b))) {
    const row = rows[rows.length - 1];
    if (!row || center(w) - center(row[0]) > height * 0.62) rows.push([w]);
    else row.push(w);
  }
  for (const row of rows) row.sort((a, b) => a.bbox.x0 - b.bbox.x0);
  // Find repeated whitespace gutters instead of splitting multi-word cell values.
  const gaps = rows.flatMap((row) =>
    row
      .slice(1)
      .map((w, i) => [row[i].bbox.x1, w.bbox.x0])
      .filter(([a, b]) => b - a > height * 1.2)
  );
  const cuts: number[] = [];
  for (const [left, right] of gaps.sort(
    (a, b) => a[1] - a[0] - (b[1] - b[0])
  )) {
    if (cuts.some((x) => left < x && x < right)) continue;
    const mid = (left + right) / 2;
    if (
      gaps.filter(([a, b]) => a < mid && mid < b).length >=
        Math.ceil(rows.length * 0.55) &&
      !words.some((w) => w.bbox.x0 < mid && mid < w.bbox.x1)
    )
      cuts.push(mid);
  }
  cuts.sort((a, b) => a - b);
  if (!cuts.length || cuts.length > 99)
    throw Error(
      'No clear columns detected. Crop to the table and leave space between columns.'
    );
  const uncertain: string[] = [];
  const grid = rows.map((row, i) => {
    const cells = Array<string>(cuts.length + 1).fill('');
    for (const w of row) {
      const c = cuts.filter((x) => x < w.bbox.x0).length;
      cells[c] += (cells[c] ? ' ' : '') + w.text;
      if (w.confidence < 75) uncertain.push(i + 1 + '/' + (c + 1));
    }
    return cells;
  });
  return { grid, uncertain };
}
export async function scan(file: File, signal: AbortSignal) {
  const bitmap = await createImageBitmap(file);
  const pixels = bitmap.width * bitmap.height;
  bitmap.close();
  if (pixels > 12000000)
    throw Error('Crop to the table first (maximum 12 megapixels).');
  const langPath = new URL('.', new URL(language, location.href)).href;
  const worker = await createWorker('eng', 1, {
    langPath,
    errorHandler: () => {},
    workerPath,
    corePath,
    cacheMethod: 'none',
    workerBlobURL: false
  });
  const cancel = () => void worker.terminate();
  signal.addEventListener('abort', cancel);
  try {
    signal.throwIfAborted();
    await worker.setParameters({ tessedit_pageseg_mode: PSM.SPARSE_TEXT });
    const result = await worker.recognize(file, {}, { blocks: true });
    return reconstruct(
      (result.data.blocks || []).flatMap((b) =>
        b.paragraphs.flatMap((p) => p.lines.flatMap((l) => l.words))
      )
    );
  } finally {
    signal.removeEventListener('abort', cancel);
    await worker.terminate();
  }
}
