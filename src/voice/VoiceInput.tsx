import React, { useState } from 'react';
import { createPortal } from 'react-dom';
import { Studio } from './Studio';
export default function VoiceInput({
  value,
  limit,
  change
}: {
  value: string;
  limit: number;
  change: (s: string) => void;
}) {
  const [open, set] = useState(false),
    [error, warn] = useState('');
  if (location.protocol === 'chrome-extension:') return null;
  return (
    <>
      <button
        type="button"
        className="td-icon"
        title="Dictate"
        aria-label="Dictate"
        onClick={() => {
          warn('');
          set(true);
        }}
      >
        <svg
          width="18"
          height="18"
          viewBox="0 0 24 24"
          stroke="currentColor"
          fill="none"
          strokeWidth="1.8"
          strokeLinecap="round"
        >
          <path d="M9 5a3 3 0 0 1 6 0v7a3 3 0 0 1-6 0zM5 11v1a7 7 0 0 0 14 0v-1m-7 8v3" />
        </svg>
      </button>
      {open &&
        createPortal(
          <dialog
            ref={(d) => {
              if (d && !d.open) d.showModal();
            }}
            onCancel={() => set(false)}
            style={{
              width: 'min(600px,94vw)',
              border: 0,
              borderRadius: 18,
              padding: 8
            }}
          >
            <button
              type="button"
              style={{
                float: 'right',
                padding: 10,
                background: 'transparent',
                border: 0,
                color: 'inherit',
                cursor: 'pointer'
              }}
              onClick={() => set(false)}
            >
              Close
            </button>
            {error && <p role="alert">{error}</p>}
            <Studio
              mode="speech-to-text"
              insert="Use text"
              onText={(text) => {
                const next = [value, text]
                  .filter(Boolean)
                  .join(' ')
                  .replace(/\s+/g, ' ');
                if (next.length > limit) {
                  warn(
                    'Shorten the transcript to fit ' + limit + ' characters.'
                  );
                  return;
                }
                change(next);
                set(false);
              }}
            />
          </dialog>,
          document.body
        )}
    </>
  );
}
