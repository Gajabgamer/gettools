import { play } from '../../src/pages/extensions/timer/tones';
chrome.runtime.onMessage.addListener((m, s, reply) => {
  if (m.type !== 'play-cue' || s.id !== chrome.runtime.id) return;
  play(m.prefs).then(
    () => reply({ ok: true }),
    () => reply({ ok: false })
  );
  return true;
});
