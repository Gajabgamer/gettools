import type { Preferences } from './clock';
let ctx: AudioContext | undefined;
export const customTone = (p: Preferences) =>
  p.tone !== 'Silent' && p.tone !== 'System default' && p.volume > 0;
export function unlock() {
  ctx ??= new AudioContext();
  return ctx.resume();
}
// Short synthesized alert cues. The gain envelope avoids a click on start or stop.
export async function play(p: Preferences) {
  if (!customTone(p)) return;
  let timeout: number | undefined;
  try {
    await Promise.race([
      unlock(),
      new Promise<never>((_, reject) => {
        timeout = window.setTimeout(() => reject(Error('Audio blocked')), 1500);
      })
    ]);
  } finally {
    clearTimeout(timeout);
  }
  const audio = ctx!;
  const [base, decay, partials] =
    p.tone === 'Bell'
      ? ([660, 1.8, [1, 2.02, 3.96, 5.42]] as const)
      : p.tone === 'Chime'
        ? ([880, 1.15, [1, 1.5, 2, 3]] as const)
        : ([520, 0.34, [1]] as const);
  const start = audio.currentTime + 0.02;
  await Promise.all(
    partials.map(
      (multiple, i) =>
        new Promise<void>((resolve) => {
          const wave = audio.createOscillator(),
            amp = audio.createGain();
          wave.frequency.value = base * multiple;
          const end = start + decay / (1 + i * 0.35);
          amp.gain.setValueAtTime(0, start);
          amp.gain.linearRampToValueAtTime(
            (0.25 * p.volume) / 100 / (1 + i * 2),
            start + 0.018
          );
          amp.gain.exponentialRampToValueAtTime(0.0001, end);
          wave.connect(amp).connect(audio.destination);
          wave.onended = () => {
            amp.disconnect();
            wave.disconnect();
            resolve();
          };
          wave.start(start);
          wave.stop(end + 0.01);
        })
    )
  );
}
