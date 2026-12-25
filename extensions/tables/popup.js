function capture() {
  const result = [];
  for (const table of document.querySelectorAll('table')) {
    if (!table.getClientRects().length || table.closest('table table'))
      continue;
    const rows = Array.from(table.rows).filter(
      (r) => r.getClientRects().length
    );
    if (rows.length < 2) continue;
    if (rows.length > 20001) {
      result.push({ error: 'Over 20,000 rows. Use a smaller selection.' });
      continue;
    }
    const grid = rows.map(() => []);
    let width = 0,
      size = 0,
      invalid = false;
    outer: for (const [i, row] of rows.entries()) {
      let col = 0;
      for (const cell of row.cells) {
        if (!cell.getClientRects().length) continue;
        while (grid[i][col] !== undefined) col++;
        const v = cell.innerText.trim();
        const height = cell.rowSpan || rows.length - i;
        if (col + cell.colSpan > 100 || height * cell.colSpan > 250000) {
          invalid = true;
          break outer;
        }
        for (let y = i; y < Math.min(i + height, rows.length); y++)
          for (let x = col; x < col + cell.colSpan; x++) {
            size += v.length + 3;
            if (size > 2000000 || grid[y][x] !== undefined) {
              invalid = true;
              break outer;
            }
            grid[y][x] = v;
          }
        col += cell.colSpan;
        width = Math.max(width, col);
      }
    }
    if (invalid || width * rows.length > 250000) {
      result.push({
        error: 'Table too large or irregular. Try copying fewer rows.'
      });
      continue;
    }
    if (width < 2) continue;
    const values = grid.map((row) =>
      Array.from({ length: width }, (_, i) => row[i] ?? '')
    );
    result.push({ grid: values });
    if (result.length >= 20) break;
  }
  return result;
}
const statusText = document.querySelector('#status');
async function scan() {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  const [{ result }] = await chrome.scripting.executeScript({
    target: { tabId: tab.id },
    func: capture
  });
  statusText.textContent = result.length
    ? 'Choose a table to open in Toolso.me.'
    : 'No HTML tables found. Copy cells or import a screenshot in the workspace.';
  for (const { grid, error } of result) {
    const button = document.createElement('button');
    if (error) {
      button.disabled = true;
      button.textContent = error;
    } else {
      const title = document.createElement('strong'),
        detail = document.createElement('span');
      title.textContent = grid[0].join(' · ').slice(0, 92);
      detail.textContent =
        grid.length - 1 + ' rows × ' + grid[0].length + ' columns →';
      button.append(title, detail);
      button.onclick = async () => {
        button.disabled = true;
        try {
          await chrome.runtime.sendMessage({ grid });
          window.close();
        } catch {
          statusText.textContent = 'Could not open the table. Please retry.';
          button.disabled = false;
        }
      };
    }
    document.querySelector('#list').append(button);
  }
}
scan().catch(() => {
  statusText.textContent =
    'This page is unavailable. Try an ordinary web page or paste the table manually.';
});
