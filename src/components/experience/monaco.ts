import * as monaco from 'monaco-editor/esm/vs/editor/editor.api';
import 'monaco-editor/esm/vs/editor/editor.all.js';
import 'monaco-editor/esm/vs/language/json/monaco.contribution.js';
import 'monaco-editor/esm/vs/basic-languages/xml/xml.contribution.js';
import EditorWorker from 'monaco-editor/esm/vs/editor/editor.worker.js?worker';
import JsonWorker from 'monaco-editor/esm/vs/language/json/json.worker.js?worker';

const environment: monaco.Environment = {
  getWorker(_id, language) {
    return language === 'json' ? new JsonWorker() : new EditorWorker();
  }
};
Object.assign(self, { MonacoEnvironment: environment });
export default monaco;
