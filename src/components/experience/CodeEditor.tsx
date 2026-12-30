import { useEffect, useState, type ComponentProps } from 'react';
import Editor, { loader } from '@monaco-editor/react';
import { Pending } from './Feedback';

// The editor is an optional enhancement. A failed worker or module download
// must never make the user's text inaccessible.
const loadEditor = () =>
  import('./monaco').then(({ default: monaco }) => loader.config({ monaco }));
export default function CodeEditor(
  props: Omit<ComponentProps<typeof Editor>, 'onChange'> & {
    onChange?: (value: string | undefined) => void;
  }
) {
  const [state, setState] = useState<'starting' | 'ready' | 'text'>('starting');
  useEffect(() => {
    let active = true;
    const showText = () => {
      if (active) {
        setState('text');
        active = false;
      }
    };
    const timeout = setTimeout(showText, 12000);
    const request = loadEditor();
    request.then(() => {
      clearTimeout(timeout);
      if (active) setState('ready');
    }, showText);
    return () => {
      clearTimeout(timeout);
      active = false;
    };
  }, []);
  if (state === 'starting')
    return <Pending kind="result" label="Opening code editor" />;
  if (state === 'text')
    return (
      <div style={{ height: '100%', display: 'flex', flexDirection: 'column' }}>
        <small role="status">
          Code highlighting unavailable. Using plain text.
        </small>
        <textarea
          aria-label={props.options?.readOnly ? 'Code result' : 'Code input'}
          readOnly={props.options?.readOnly}
          value={props.value ?? ''}
          spellCheck={false}
          onChange={(e) => props.onChange?.(e.target.value)}
          style={{
            fontFamily: 'monospace',
            flex: 1,
            padding: 12,
            resize: 'none',
            background: 'transparent',
            color: 'inherit'
          }}
        />
      </div>
    );
  return (
    <Editor
      {...props}
      loading={<Pending kind="result" label="Opening code editor" />}
    />
  );
}
