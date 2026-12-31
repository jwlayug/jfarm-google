export type SoundType = 'click' | 'toggle' | 'create' | 'update' | 'delete' | 'error';

const SOUND_STORAGE_KEY = 'jfarm_sound_enabled';
export const SOUND_SETTING_EVENT = 'jfarm-sound-setting-changed';

let audioCtx: AudioContext | null = null;
let lastActionSoundAt = 0;

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctx) return null;
  if (!audioCtx) {
    audioCtx = new Ctx();
  }
  if (audioCtx.state === 'suspended') {
    void audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

export function isSoundEnabled(): boolean {
  if (typeof window === 'undefined') return true;
  const raw = localStorage.getItem(SOUND_STORAGE_KEY);
  return raw === null ? true : raw === 'true';
}

export function setSoundEnabled(enabled: boolean): void {
  if (typeof window === 'undefined') return;
  localStorage.setItem(SOUND_STORAGE_KEY, String(enabled));
  window.dispatchEvent(new CustomEvent(SOUND_SETTING_EVENT, { detail: enabled }));
  if (enabled) {
    playSound('toggle');
  }
}

function playTone(
  ctx: AudioContext,
  freq: number,
  startOffset: number,
  duration: number,
  gainPeak: number,
  type: OscillatorType = 'sine',
  endFreq?: number
) {
  const now = ctx.currentTime + startOffset;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();

  osc.type = type;
  osc.frequency.setValueAtTime(freq, now);
  if (endFreq !== undefined) {
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), now + duration);
  }

  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.linearRampToValueAtTime(gainPeak, now + 0.012);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

  osc.connect(gain);
  gain.connect(ctx.destination);

  osc.start(now);
  osc.stop(now + duration + 0.02);
}

export function playSound(type: SoundType): void {
  if (!isSoundEnabled()) return;

  const nowMs = Date.now();
  // Avoid overlapping a generic click sound right when a CRUD action sound plays
  if ((type === 'click' || type === 'toggle') && nowMs - lastActionSoundAt < 140) {
    return;
  }
  if (type === 'create' || type === 'update' || type === 'delete' || type === 'error') {
    lastActionSoundAt = nowMs;
  }

  const ctx = getAudioContext();
  if (!ctx) return;

  try {
    switch (type) {
      case 'click':
        playTone(ctx, 520, 0, 0.045, 0.05, 'triangle', 340);
        break;
      case 'toggle':
        playTone(ctx, 640, 0, 0.04, 0.045, 'sine', 780);
        break;
      case 'create':
        playTone(ctx, 523.25, 0, 0.09, 0.08, 'sine');       // C5
        playTone(ctx, 659.25, 0.065, 0.14, 0.09, 'sine');  // E5
        break;
      case 'update':
        playTone(ctx, 440, 0, 0.08, 0.07, 'sine');         // A4
        playTone(ctx, 554.37, 0.055, 0.12, 0.08, 'sine');  // C#5
        break;
      case 'delete':
        playTone(ctx, 349.23, 0, 0.09, 0.08, 'triangle');  // F4
        playTone(ctx, 246.94, 0.07, 0.14, 0.08, 'triangle'); // B3
        break;
      case 'error':
        playTone(ctx, 220, 0, 0.11, 0.08, 'sawtooth');
        playTone(ctx, 185, 0.1, 0.15, 0.07, 'sawtooth');
        break;
    }
  } catch {
    // Ignore audio errors when browser blocks autoplay before user gesture
  }
}
