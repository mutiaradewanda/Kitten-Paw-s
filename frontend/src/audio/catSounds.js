/**
 * Web Audio API synthesizer for cute cat meow, kibble pour, and eating purr.
 */

let sharedCtx = null;

function getAudioContext() {
  const AudioCtx = window.AudioContext || window.webkitAudioContext;
  if (!AudioCtx) return null;
  if (!sharedCtx || sharedCtx.state === 'closed') {
    sharedCtx = new AudioCtx();
  }
  if (sharedCtx.state === 'suspended') {
    sharedCtx.resume().catch(() => {});
  }
  return sharedCtx;
}

export function playMeowSound(isMuted) {
  if (isMuted) return;
  try {
    const ctx = getAudioContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const oscHarmonic = ctx.createOscillator();
    const filter = ctx.createBiquadFilter();
    const gain = ctx.createGain();

    // Formant-like meow pitch contour: "mi-a-ow~"
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(510, now);
    osc.frequency.exponentialRampToValueAtTime(840, now + 0.14);
    osc.frequency.exponentialRampToValueAtTime(620, now + 0.34);
    osc.frequency.exponentialRampToValueAtTime(430, now + 0.52);

    oscHarmonic.type = 'sine';
    oscHarmonic.frequency.setValueAtTime(1020, now);
    oscHarmonic.frequency.exponentialRampToValueAtTime(1640, now + 0.14);
    oscHarmonic.frequency.exponentialRampToValueAtTime(860, now + 0.52);

    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(1150, now);
    filter.Q.setValueAtTime(1.6, now);

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.16, now + 0.07);
    gain.gain.setValueAtTime(0.14, now + 0.25);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.55);

    const harmGain = ctx.createGain();
    harmGain.gain.setValueAtTime(0.05, now);

    osc.connect(filter);
    oscHarmonic.connect(harmGain);
    harmGain.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);

    osc.start(now);
    oscHarmonic.start(now);
    osc.stop(now + 0.56);
    oscHarmonic.stop(now + 0.56);
  } catch {
    // Ignore audio errors if blocked by browser policy
  }
}

export function playPourAndEatSound(isMuted) {
  if (isMuted) return;
  try {
    const ctx = getAudioContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    // Gentle kibble rattle ticks (pouring)
    [0.05, 0.14, 0.24, 0.34].forEach((offset, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(420 + idx * 65, now + offset);
      osc.frequency.exponentialRampToValueAtTime(220, now + offset + 0.05);
      gain.gain.setValueAtTime(0.06, now + offset);
      gain.gain.exponentialRampToValueAtTime(0.001, now + offset + 0.06);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + offset);
      osc.stop(now + offset + 0.07);
    });

    // Happy chirp after pouring
    setTimeout(() => playMeowSound(isMuted), 650);
  } catch {
    // Ignore audio errors
  }
}
