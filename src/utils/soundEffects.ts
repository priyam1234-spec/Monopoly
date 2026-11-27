import type { SoundCueType } from '../data/boardData.ts';

let ctx: AudioContext | null = null;
let muted = false;

const MUTE_KEY = 'desi-dhandha-muted';

export function isMuted(): boolean {
  return muted;
}

export function loadMutePreference(): void {
  try {
    muted = localStorage.getItem(MUTE_KEY) === '1';
  } catch {
    muted = false;
  }
}

export function setMuted(next: boolean): void {
  muted = next;
  try {
    localStorage.setItem(MUTE_KEY, next ? '1' : '0');
  } catch {
    /* ignore */
  }
}

/** Must be called from a user gesture (click) to satisfy browser autoplay rules. */
export function unlockAudio(): void {
  if (ctx) return;
  try {
    const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    ctx = new Ctor();
  } catch {
    ctx = null;
  }
}

function tone(freq: number, start: number, duration: number, type: OscillatorType, gain = 0.08): void {
  if (!ctx) return;
  const osc = ctx.createOscillator();
  const amp = ctx.createGain();
  osc.type = type;
  osc.frequency.value = freq;
  amp.gain.setValueAtTime(0.0001, start);
  amp.gain.exponentialRampToValueAtTime(gain, start + 0.01);
  amp.gain.exponentialRampToValueAtTime(0.0001, start + duration);
  osc.connect(amp).connect(ctx.destination);
  osc.start(start);
  osc.stop(start + duration + 0.02);
}

const CUES: Record<SoundCueType, (t: number) => void> = {
  UPI_CHIME: (t) => {
    tone(880, t, 0.12, 'sine');
    tone(1320, t + 0.1, 0.18, 'sine');
  },
  CID_JAIL: (t) => {
    tone(392, t, 0.16, 'square', 0.06);
    tone(330, t + 0.18, 0.22, 'square', 0.06);
    tone(262, t + 0.4, 0.3, 'square', 0.06);
  },
  PAISA_HI_PAISA: (t) => {
    [523, 659, 784, 1047].forEach((f, i) => tone(f, t + i * 0.08, 0.14, 'triangle'));
  },
  KHATAM_TATA: (t) => {
    tone(300, t, 0.25, 'sawtooth', 0.05);
    tone(200, t + 0.22, 0.35, 'sawtooth', 0.05);
  },
};

export function playSoundCue(cue: SoundCueType): void {
  if (muted || !ctx) return;
  if (ctx.state === 'suspended') void ctx.resume();
  CUES[cue](ctx.currentTime + 0.01);
}

let lastReaction = 0;
/** Floating emoji reactions are rate-limited to about one per second per client. */
export function canSendReaction(): boolean {
  const now = Date.now();
  if (now - lastReaction < 1000) return false;
  lastReaction = now;
  return true;
}
