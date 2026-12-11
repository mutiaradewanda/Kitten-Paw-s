/**
 * Cat audio playback using real kitten meow clips extracted from user video,
 * with Web Audio API kibble pour sound and synthesizer fallback.
 */
import meowDoubleUrl from '../assets/cat-meow.mp3';
import meowSingleUrl from '../assets/cat-meow-single.mp3';

let sharedCtx = null;
let activeBufferSource = null;
let activeHtmlAudio = null;

const rawArrayBuffers = new Map();
const decodedBuffers = new Map();
const pendingDecodes = new Map();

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

async function loadRawAudio(url) {
  if (rawArrayBuffers.has(url)) return rawArrayBuffers.get(url);
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Failed to fetch audio (${res.status})`);
  const arr = await res.arrayBuffer();
  rawArrayBuffers.set(url, arr);
  return arr;
}

async function getDecodedBuffer(url, ctx) {
  if (decodedBuffers.has(url)) return decodedBuffers.get(url);
  if (pendingDecodes.has(url)) return pendingDecodes.get(url);

  const task = (async () => {
    const raw = await loadRawAudio(url);
    const decoded = await ctx.decodeAudioData(raw.slice(0));
    decodedBuffers.set(url, decoded);
    return decoded;
  })();

  pendingDecodes.set(url, task);
  try {
    return await task;
  } finally {
    pendingDecodes.delete(url);
  }
}

// Preload raw MP3 bytes early so the first click has minimal latency
if (typeof window !== 'undefined' && typeof fetch === 'function') {
  loadRawAudio(meowDoubleUrl).catch(() => {});
  loadRawAudio(meowSingleUrl).catch(() => {});
}

function stopCurrentMeow() {
  if (activeBufferSource) {
    try {
      activeBufferSource.stop();
    } catch {
      // Ignore already stopped source
    }
    activeBufferSource = null;
  }
  if (activeHtmlAudio) {
    try {
      activeHtmlAudio.pause();
      activeHtmlAudio.currentTime = 0;
    } catch {
      // Ignore audio element stop errors
    }
    activeHtmlAudio = null;
  }
}

function playSynthesizedFallback(ctx) {
  const now = ctx.currentTime;
  const osc = ctx.createOscillator();
  const filter = ctx.createBiquadFilter();
  const gain = ctx.createGain();

  osc.type = 'triangle';
  osc.frequency.setValueAtTime(540, now);
  osc.frequency.exponentialRampToValueAtTime(860, now + 0.14);
  osc.frequency.exponentialRampToValueAtTime(460, now + 0.48);

  filter.type = 'bandpass';
  filter.frequency.setValueAtTime(1200, now);
  filter.Q.setValueAtTime(1.5, now);

  gain.gain.setValueAtTime(0.001, now);
  gain.gain.linearRampToValueAtTime(0.18, now + 0.06);
  gain.gain.exponentialRampToValueAtTime(0.001, now + 0.5);

  osc.connect(filter);
  filter.connect(gain);
  gain.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + 0.52);
}

function playAudioClip(url, isMuted, volume = 0.9) {
  if (isMuted) return;
  try {
    stopCurrentMeow();
    const ctx = getAudioContext();

    if (ctx && decodedBuffers.has(url)) {
      const source = ctx.createBufferSource();
      const gain = ctx.createGain();
      source.buffer = decodedBuffers.get(url);
      gain.gain.setValueAtTime(volume, ctx.currentTime);
      source.connect(gain);
      gain.connect(ctx.destination);
      source.onended = () => {
        if (activeBufferSource === source) activeBufferSource = null;
      };
      activeBufferSource = source;
      source.start(0);
      return;
    }

    // Play immediately via HTMLAudioElement while priming Web Audio cache for next clicks
    const audio = new Audio(url);
    audio.volume = volume;
    activeHtmlAudio = audio;
    audio.play().catch(() => {
      if (ctx) playSynthesizedFallback(ctx);
    });

    if (ctx) {
      getDecodedBuffer(url, ctx).catch(() => {});
    }
  } catch {
    // Ignore audio errors if blocked by browser policy
  }
}

export function playMeowSound(isMuted) {
  playAudioClip(meowDoubleUrl, isMuted, 0.92);
}

export function playPourAndEatSound(isMuted) {
  if (isMuted) return;
  try {
    const ctx = getAudioContext();
    if (ctx) {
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
    }

    // Happy kitten meow after pouring
    setTimeout(() => playAudioClip(meowSingleUrl, isMuted, 0.88), 650);
  } catch {
    // Ignore audio errors
  }
}
