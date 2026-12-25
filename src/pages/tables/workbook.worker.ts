import { read, utils } from 'xlsx';
self.onmessage = ({ data }) => {
  try {
    const book = read(data.buffer, {
      type: 'array',
      cellFormula: true,
      cellText: true,
      bookVBA: false,
      sheets: data.index ?? 0
    });
    const names = book.SheetNames;
    const sheet = book.Sheets[names[data.index ?? 0]];
    if (!sheet || !sheet['!ref']) {
      self.postMessage({
        names,
        error: 'Empty sheet. Select another worksheet.'
      });
      return;
    }
    const range = utils.decode_range(sheet['!ref']);
    const rows = range.e.r - range.s.r + 1,
      cols = range.e.c - range.s.c + 1;
    if (rows > 20001 || cols > 100 || rows * cols > 250100)
      throw Error('The worksheet exceeds the table size limits.');
    const grid = utils.sheet_to_json<string[]>(sheet, {
      header: 1,
      raw: false,
      defval: '',
      blankrows: true
    });
    const formulas = Object.keys(sheet).filter((k) => sheet[k]?.f).length;
    self.postMessage({ names, grid, formulas });
  } catch (e) {
    self.postMessage({
      error: e instanceof Error ? e.message : 'Unable to open workbook.'
    });
  }
};
