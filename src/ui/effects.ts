// Ljud (Web Audio), vibration och rörelseläge enligt design.md avsnitt 4.
import type { UiSettings } from './settings.tsx';

export type EffectName =
  | 'dart'
  | 'shanghai'
  | 'stegeOk'
  | 'stegeStop'
  | 'stegeFail'
  | 'newLeader'
  | 'win';

let ctx: AudioContext | null = null;
let current: UiSettings | null = null;

export function setEffectSettings(s: UiSettings): void {
  current = s;
}

export function unlockAudio(): void {
  try {
    const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AC) return;
    ctx ??= new AC();
    if (ctx.state === 'suspended') void ctx.resume();
  } catch {
    ctx = null;
  }
}

export function installAudioUnlock(): void {
  document.addEventListener('pointerdown', unlockAudio, { once: true });
}

export function prefersReducedMotion(): boolean {
  return typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

/** Sant om rörelseeffekter ska visas (Effekter på och inte reduced motion). */
export function motionEnabled(s: UiSettings | null = current): boolean {
  return !!s?.effects && !prefersReducedMotion();
}

function tone(freq: number, start: number, dur: number, type: OscillatorType = 'triangle', peak = 0.2): void {
  if (!ctx || !current?.sound) return;
  const t0 = ctx.currentTime + start;
  const osc = ctx.createOscillator();
  const g = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(peak, t0 + 0.005);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(g).connect(ctx.destination);
  osc.start(t0);
  osc.stop(t0 + dur + 0.02);
}

function slide(from: number, to: number, dur: number, peak: number): void {
  if (!ctx || !current?.sound) return;
  const t0 = ctx.currentTime;
  const osc = ctx.createOscillator();
  const filter = ctx.createBiquadFilter();
  const g = ctx.createGain();
  osc.type = 'sawtooth';
  osc.frequency.setValueAtTime(from, t0);
  osc.frequency.exponentialRampToValueAtTime(to, t0 + dur);
  filter.type = 'lowpass';
  filter.frequency.setValueAtTime(1200, t0);
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(peak, t0 + 0.01);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(filter).connect(g).connect(ctx.destination);
  osc.start(t0);
  osc.stop(t0 + dur + 0.02);
}

function fanfare(): void {
  tone(523, 0, 0.14, 'triangle', 0.25);
  tone(659, 0.14, 0.14, 'triangle', 0.25);
  tone(784, 0.28, 0.14, 'triangle', 0.25);
  if (!ctx || !current?.sound) return;
  const t0 = ctx.currentTime + 0.42;
  const osc = ctx.createOscillator();
  const lfo = ctx.createOscillator();
  const lfoGain = ctx.createGain();
  const g = ctx.createGain();
  osc.type = 'triangle';
  osc.frequency.setValueAtTime(1047, t0);
  lfo.frequency.setValueAtTime(6, t0);
  lfoGain.gain.setValueAtTime(8, t0);
  lfo.connect(lfoGain).connect(osc.frequency);
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(0.25, t0 + 0.005);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.6);
  osc.connect(g).connect(ctx.destination);
  osc.start(t0);
  lfo.start(t0);
  osc.stop(t0 + 0.62);
  lfo.stop(t0 + 0.62);
}

const MAJOR = [392, 440, 494, 523, 587, 659, 740];

function vibrate(pattern: number | number[]): void {
  if (current?.vibration && typeof navigator !== 'undefined' && 'vibrate' in navigator) {
    try {
      navigator.vibrate(pattern);
    } catch {
      /* ignorera */
    }
  }
}

/** Kör ljud och vibration för en effekt. Det visuella sköts av komponenterna. */
export function playEffect(name: EffectName, arg = 1): void {
  try {
    switch (name) {
      case 'dart':
        vibrate(10);
        break;
      case 'shanghai':
        [523, 659, 784].forEach((f, i) => tone(f, i * 0.11, 0.09, 'triangle', 0.25));
        [523, 659, 784].forEach((f) => tone(f, 0.33, 0.4, 'triangle', 0.25 / 3));
        vibrate([40, 40, 40, 40, 120]);
        break;
      case 'stegeOk':
        MAJOR.slice(0, Math.min(7, Math.max(1, arg))).forEach((f, i) => tone(f, i * 0.07, 0.07, 'triangle', 0.2));
        vibrate([30, 30, 30]);
        break;
      case 'stegeStop':
        tone(880, 0, 0.12, 'sine', 0.15);
        break;
      case 'stegeFail':
        slide(300, 110, 0.45, 0.15);
        vibrate([200]);
        break;
      case 'newLeader':
        tone(660, 0, 0.1, 'sine', 0.15);
        tone(880, 0.1, 0.1, 'sine', 0.15);
        vibrate([50]);
        break;
      case 'win':
        fanfare();
        vibrate([100, 50, 100, 50, 300]);
        break;
    }
  } catch {
    /* ljud/vibration får aldrig störa spelet */
  }
}

/** Screen Wake Lock. Returnerar en funktion som släpper låset. */
export function keepScreenAwake(): () => void {
  const nav = navigator as Navigator & { wakeLock?: { request(type: 'screen'): Promise<{ release(): Promise<void> }> } };
  if (!nav.wakeLock) return () => undefined;
  let lock: { release(): Promise<void> } | null = null;
  let active = true;
  const request = () => {
    if (!active || document.visibilityState !== 'visible') return;
    nav.wakeLock!
      .request('screen')
      .then((l) => {
        if (active) lock = l;
        else void l.release();
      })
      .catch(() => undefined);
  };
  request();
  document.addEventListener('visibilitychange', request);
  return () => {
    active = false;
    document.removeEventListener('visibilitychange', request);
    void lock?.release().catch(() => undefined);
    lock = null;
  };
}

export function wakeLockSupported(): boolean {
  return typeof navigator !== 'undefined' && 'wakeLock' in navigator;
}
