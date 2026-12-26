import React, { useState } from 'react';
import ExtensionDemo from './ExtensionDemo';
import Timer from './timer/Timer';
export default function TimerPage() {
  const [key, reset] = useState(0);
  return (
    <ExtensionDemo slug="timer" onReset={() => reset((i) => i + 1)}>
      <Timer demo key={key} />
    </ExtensionDemo>
  );
}
