// A small trap machine on Web Audio: 808, drums, a saw lead and a two-bar loop. No samples.

/**
 * A real beat instead of the built-in one: put the file into `public/` and write its path
 * here, for example '/beat.mp3'. It plays in a loop, the pads keep working on top.
 */
const BEAT_FILE: string | null = null;

export type Voice = 'lead' | 'bass' | 'kick' | 'clap' | 'hat' | 'open';

const BPM = 146;
const STEP = 60 / BPM / 4; // one sixteenth
const STEPS = 32;
const LOOKAHEAD = 0.12;

// F minor
const F1 = 43.65;
const AB1 = 51.91;
const DB1 = 34.65;
const C2 = 65.41;
const EB1 = 38.89;

/** step -> [frequency, length in steps] */
const BASS: Record<number, [number, number]> = {
  0: [F1, 5], 6: [F1, 3], 11: [AB1, 4], 16: [DB1, 5], 22: [DB1, 3], 26: [EB1, 3], 29: [C2, 3],
};
const KICKS = new Set([0, 6, 11, 16, 22, 29]);
const CLAPS = new Set([8, 24]);
/** step -> how many hits fit in this step (hat rolls) */
const ROLLS: Record<number, number> = { 7: 2, 14: 3, 15: 3, 23: 2, 28: 2, 30: 4, 31: 4 };
const LEAD: Record<number, number> = {
  0: 698.46, 3: 523.25, 6: 830.61, 8: 698.46, 11: 523.25, 14: 622.25,
  16: 698.46, 19: 554.37, 22: 830.61, 24: 698.46, 27: 622.25, 30: 523.25,
};

export class BeatMachine {
  private ctx = new AudioContext();
  private out: GainNode;
  private drive: WaveShaperNode;
  private noise: AudioBuffer;
  private lastBass: GainNode | null = null;
  private timer = 0;
  private flashes = new Set<number>();
  private step = 0;
  private nextTime = 0;
  private onHit: (voice: Voice) => void;
  private track: HTMLAudioElement | null = null;
  private analyser: AnalyserNode | null = null;

  constructor(onHit: (voice: Voice) => void) {
    this.onHit = onHit;
    const { ctx } = this;
    const limiter = ctx.createDynamicsCompressor();
    limiter.threshold.value = -10;
    limiter.ratio.value = 12;
    limiter.attack.value = 0.002;
    limiter.release.value = 0.12;
    this.out = ctx.createGain();
    this.out.gain.value = 0.55;
    // The limiter raises the level by itself, so the final volume is set after it
    const volume = ctx.createGain();
    volume.gain.value = 0.6;
    this.out.connect(limiter).connect(volume).connect(ctx.destination);

    // Soft clipping adds overtones, so the 808 is audible on laptop speakers too
    this.drive = ctx.createWaveShaper();
    this.drive.curve = Float32Array.from({ length: 1025 }, (_, i) => Math.tanh((i / 512 - 1) * 3.2));
    this.drive.oversample = '2x';
    this.drive.connect(this.out);

    this.noise = ctx.createBuffer(1, ctx.sampleRate * 0.4, ctx.sampleRate);
    const data = this.noise.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;

    if (BEAT_FILE) {
      this.track = new Audio(BEAT_FILE);
      this.track.loop = true;
      this.analyser = ctx.createAnalyser();
      this.analyser.fftSize = 512;
      this.analyser.smoothingTimeConstant = 0.3;
      ctx.createMediaElementSource(this.track).connect(this.analyser).connect(this.out);
    }
  }

  get playing() {
    return this.timer !== 0;
  }

  start() {
    if (this.playing) return;
    void this.ctx.resume();
    if (this.track) {
      this.track.play().catch(() => {
        // The file is missing or broken: go back to the built-in beat
        this.track = null;
        if (this.playing) {
          this.stop();
          this.start();
        }
      });
      this.timer = window.setInterval(() => this.followTrack(), 25);
      return;
    }
    this.step = 0;
    this.nextTime = this.ctx.currentTime + 0.06;
    this.timer = window.setInterval(() => this.schedule(), 25);
  }

  stop() {
    window.clearInterval(this.timer);
    this.timer = 0;
    this.track?.pause();
    this.flashes.forEach((id) => window.clearTimeout(id));
    this.flashes.clear();
  }

  dispose() {
    this.stop();
    void this.ctx.close();
  }

  /** Plays one sound now. `freq` matters only for the bass and the lead. */
  hit(voice: Voice, freq = F1) {
    void this.ctx.resume();
    this.play(voice, this.ctx.currentTime, freq);
  }

  private lowBefore = 0;

  /** For a file nobody tells us where the kicks are, so a jump in the lows counts as one. */
  private followTrack() {
    if (!this.analyser) return;
    const bins = new Uint8Array(4); // roughly 0 to 350 Hz
    this.analyser.getByteFrequencyData(bins);
    const low = bins.reduce((a, b) => a + b, 0) / bins.length;
    if (low > 120 && low - this.lowBefore > 18) this.onHit('kick');
    this.lowBefore = low;
  }

  // Sounds are queued slightly ahead on the audio clock, so the timer's jitter is not heard
  private schedule() {
    while (this.nextTime < this.ctx.currentTime + LOOKAHEAD) {
      const { step: s, nextTime: t } = this;
      if (KICKS.has(s)) this.queue('kick', t);
      if (BASS[s]) this.queue('bass', t, BASS[s][0], BASS[s][1] * STEP);
      if (CLAPS.has(s)) this.queue('clap', t);
      if (LEAD[s]) this.queue('lead', t, LEAD[s]);
      if (s === 20) this.queue('open', t);
      const hats = ROLLS[s] ?? (s % 2 === 0 ? 1 : 0);
      for (let i = 0; i < hats; i++) this.queue('hat', t + (i * STEP) / hats);
      this.nextTime += STEP;
      this.step = (s + 1) % STEPS;
    }
  }

  private queue(voice: Voice, time: number, freq?: number, length?: number) {
    this.play(voice, time, freq, length);
    const id = window.setTimeout(() => {
      this.flashes.delete(id);
      this.onHit(voice);
    }, Math.max(0, (time - this.ctx.currentTime) * 1000));
    this.flashes.add(id);
  }

  private play(voice: Voice, t: number, freq = F1, length = 0.5) {
    if (voice === 'bass') this.bass(t, freq, length);
    else if (voice === 'lead') this.lead(t, freq);
    else if (voice === 'kick') this.kick(t);
    else if (voice === 'clap') this.clap(t);
    else this.hat(t, voice === 'open' ? 0.24 : 0.045);
  }

  private envelope(t: number, peak: number, decay: number, to: AudioNode = this.out) {
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(peak, t);
    g.gain.exponentialRampToValueAtTime(0.0008, t + decay);
    g.connect(to);
    return g;
  }

  private bass(t: number, freq: number, length: number) {
    // One 808 at a time: the new note cuts the old one
    this.lastBass?.gain.setTargetAtTime(0, t, 0.006);
    const cut = this.ctx.createGain();
    cut.connect(this.drive);
    this.lastBass = cut;
    const osc = this.ctx.createOscillator();
    osc.frequency.setValueAtTime(freq * 2.4, t);
    osc.frequency.exponentialRampToValueAtTime(freq, t + 0.05);
    osc.connect(this.envelope(t, 0.8, length + 0.35, cut));
    osc.start(t);
    osc.stop(t + length + 0.4);
  }

  private kick(t: number) {
    const osc = this.ctx.createOscillator();
    osc.frequency.setValueAtTime(190, t);
    osc.frequency.exponentialRampToValueAtTime(46, t + 0.09);
    osc.connect(this.envelope(t, 1, 0.2));
    osc.start(t);
    osc.stop(t + 0.22);
  }

  private burst(t: number, type: BiquadFilterType, freq: number, peak: number, decay: number) {
    const src = this.ctx.createBufferSource();
    src.buffer = this.noise;
    const filter = this.ctx.createBiquadFilter();
    filter.type = type;
    filter.frequency.value = freq;
    src.connect(filter).connect(this.envelope(t, peak, decay));
    src.start(t, Math.random() * 0.1);
    src.stop(t + decay);
  }

  private clap(t: number) {
    // Several hands never land at the same moment
    this.burst(t, 'bandpass', 1500, 0.7, 0.03);
    this.burst(t + 0.012, 'bandpass', 1700, 0.7, 0.03);
    this.burst(t + 0.024, 'bandpass', 1600, 0.9, 0.2);
  }

  private hat(t: number, decay: number) {
    this.burst(t, 'highpass', 8200, 0.24, decay);
  }

  private lead(t: number, freq: number) {
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.Q.value = 6;
    filter.frequency.setValueAtTime(5200, t);
    filter.frequency.exponentialRampToValueAtTime(700, t + 0.28);
    filter.connect(this.envelope(t, 0.1, 0.34));
    for (const cents of [-14, 0, 14]) {
      const osc = this.ctx.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.value = freq;
      osc.detune.value = cents;
      osc.connect(filter);
      osc.start(t);
      osc.stop(t + 0.36);
    }
  }
}
