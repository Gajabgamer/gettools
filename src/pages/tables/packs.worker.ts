import { runPack } from './packs';
self.onmessage = ({ data }) => {
  try {
    self.postMessage({ result: runPack(data) });
  } catch (e) {
    self.postMessage({
      error: e instanceof Error ? e.message : 'Could not prepare workbook.'
    });
  }
};
