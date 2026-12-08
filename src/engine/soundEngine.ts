// Web Audio API synthesizer for tactile switches & keyboard sound profiles

import type { SoundProfile } from '../types';

let audioCtx: AudioContext | null = null;
let noiseBuffer: AudioBuffer | null = null;

function resolveProfile(profileOrEnabled: SoundProfile | boolean): SoundProfile {
  if (typeof profileOrEnabled === 'boolean') {
    return profileOrEnabled ? 'thock' : 'off';
  }
  return profileOrEnabled;
}

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const Ctor =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctor) return null;
  if (!audioCtx) {
    try {
      audioCtx = new Ctor();
    } catch {
      return null;
    }
  }
  if (audioCtx.state === 'suspended') {
    void audioCtx.resume().catch(() => undefined);
  }
  return audioCtx;
}

function getNoiseBuffer(ctx: AudioContext): AudioBuffer {
  if (noiseBuffer && noiseBuffer.sampleRate === ctx.sampleRate) {
    return noiseBuffer;
  }
  const length = Math.max(1, Math.floor(ctx.sampleRate * 0.014));
  const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < length; i++) {
    data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (length * 0.35));
  }
  noiseBuffer = buffer;
  return buffer;
}

export function playKeyClick(profileOrEnabled: SoundProfile | boolean): void {
  const profile = resolveProfile(profileOrEnabled);
  if (profile === 'off') return;

  const ctx = getAudioContext();
  if (!ctx) return;

  const now = ctx.currentTime;
  const pitchJitter = 0.93 + Math.random() * 0.14;

  if (profile === 'laptop') {
    // Ultra-soft quiet scissor switch tap
    const noise = ctx.createBufferSource();
    noise.buffer = getNoiseBuffer(ctx);
    const filter = ctx.createBiquadFilter();
    filter.type = 'highpass';
    filter.frequency.setValueAtTime(3200 * pitchJitter, now);

    const noiseGain = ctx.createGain();
    noiseGain.gain.setValueAtTime(0.028, now);
    noiseGain.gain.exponentialRampToValueAtTime(0.001, now + 0.009);

    noise.connect(filter);
    filter.connect(noiseGain);
    noiseGain.connect(ctx.destination);
    noise.start(now);

    const osc = ctx.createOscillator();
    const bodyGain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(460 * pitchJitter, now);
    osc.frequency.exponentialRampToValueAtTime(230 * pitchJitter, now + 0.016);

    bodyGain.gain.setValueAtTime(0.018, now);
    bodyGain.gain.exponentialRampToValueAtTime(0.001, now + 0.018);

    osc.connect(bodyGain);
    bodyGain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.02);
    return;
  }

  if (profile === 'clicky') {
    // Crisp mechanical blue-switch click
    const noise = ctx.createBufferSource();
    noise.buffer = getNoiseBuffer(ctx);
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(3900 * pitchJitter, now);
    filter.Q.setValueAtTime(2.2, now);

    const noiseGain = ctx.createGain();
    noiseGain.gain.setValueAtTime(0.06, now);
    noiseGain.gain.exponentialRampToValueAtTime(0.001, now + 0.012);

    noise.connect(filter);
    filter.connect(noiseGain);
    noiseGain.connect(ctx.destination);
    noise.start(now);

    const clickOsc = ctx.createOscillator();
    const clickGain = ctx.createGain();
    clickOsc.type = 'triangle';
    clickOsc.frequency.setValueAtTime(1750 * pitchJitter, now);
    clickOsc.frequency.exponentialRampToValueAtTime(680 * pitchJitter, now + 0.018);

    clickGain.gain.setValueAtTime(0.028, now);
    clickGain.gain.exponentialRampToValueAtTime(0.001, now + 0.02);

    clickOsc.connect(clickGain);
    clickGain.connect(ctx.destination);
    clickOsc.start(now);
    clickOsc.stop(now + 0.022);
    return;
  }

  // Default 'thock': warm mechanical switch housing + tactile snap
  const noise = ctx.createBufferSource();
  noise.buffer = getNoiseBuffer(ctx);
  const filter = ctx.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.setValueAtTime(1950 * pitchJitter, now);
  filter.Q.setValueAtTime(1.4, now);

  const noiseGain = ctx.createGain();
  noiseGain.gain.setValueAtTime(0.055, now);
  noiseGain.gain.exponentialRampToValueAtTime(0.001, now + 0.011);

  noise.connect(filter);
  filter.connect(noiseGain);
  noiseGain.connect(ctx.destination);
  noise.start(now);

  const osc = ctx.createOscillator();
  const bodyGain = ctx.createGain();
  osc.type = 'triangle';
  osc.frequency.setValueAtTime(280 * pitchJitter, now);
  osc.frequency.exponentialRampToValueAtTime(105 * pitchJitter, now + 0.028);

  bodyGain.gain.setValueAtTime(0.036, now);
  bodyGain.gain.exponentialRampToValueAtTime(0.001, now + 0.032);

  osc.connect(bodyGain);
  bodyGain.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + 0.035);
}

export function playErrorThud(profileOrEnabled: SoundProfile | boolean): void {
  if (resolveProfile(profileOrEnabled) === 'off') return;
  const ctx = getAudioContext();
  if (!ctx) return;

  const now = ctx.currentTime;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();

  osc.type = 'sine';
  osc.frequency.setValueAtTime(128, now);
  osc.frequency.exponentialRampToValueAtTime(68, now + 0.068);

  gain.gain.setValueAtTime(0.065, now);
  gain.gain.exponentialRampToValueAtTime(0.001, now + 0.072);

  osc.connect(gain);
  gain.connect(ctx.destination);

  osc.start(now);
  osc.stop(now + 0.076);
}

export function playCompleteChime(profileOrEnabled: SoundProfile | boolean): void {
  if (resolveProfile(profileOrEnabled) === 'off') return;
  const ctx = getAudioContext();
  if (!ctx) return;

  const notes = [523.25, 659.25, 783.99]; // C5, E5, G5
  notes.forEach((freq, idx) => {
    const start = ctx.currentTime + idx * 0.065;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, start);

    gain.gain.setValueAtTime(0.04, start);
    gain.gain.exponentialRampToValueAtTime(0.001, start + 0.24);

    osc.connect(gain);
    gain.connect(ctx.destination);

    osc.start(start);
    osc.stop(start + 0.25);
  });
}
