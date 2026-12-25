import { executePlan } from './agent';
self.onmessage = ({ data }) => {
  try {
    const result = executePlan(data.source, data.steps, (index) =>
      self.postMessage({ index })
    );
    self.postMessage({ result });
  } catch (error) {
    self.postMessage({ error: (error as Error).message });
  }
};
