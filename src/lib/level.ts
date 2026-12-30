// Loudness of the pedal's sound, for levelling presets. In the Android app the pedal's own USB audio is measured
// (AndroidAudio); in a browser, the audio input the browser offers (the pedal when it is chosen as input).

declare global {
  interface Window {
    AndroidAudio?: { start(): string; stop(): string };
  }
}

export interface Meter {
  /** Starts measuring; resolves with what is measured ("usb:…" or "mic:…"). */
  start(): Promise<string>;
  /** Stops; one dBFS value per 100 ms. */
  stop(): Promise<number[]>;
}

export class PermissionNeeded extends Error {}

function androidMeter(a: NonNullable<Window['AndroidAudio']>): Meter {
  return {
    async start() {
      const r = a.start();
      if (r === 'permission') throw new PermissionNeeded('Acepta el permiso de audio y vuelve a tocar Medir.');
      if (r.startsWith('error:')) throw new Error(r.slice(6));
      return r;
    },
    async stop() {
      return JSON.parse(a.stop()) as number[];
    },
  };
}

function browserMeter(): Meter {
  let stream: MediaStream | null = null;
  let ctx: AudioContext | null = null;
  let timer = 0;
  let levels: number[] = [];
  return {
    async start() {
      stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false } });
      ctx = new AudioContext();
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 4096;
      ctx.createMediaStreamSource(stream).connect(analyser);
      const buf = new Float32Array(analyser.fftSize);
      levels = [];
      timer = window.setInterval(() => {
        analyser.getFloatTimeDomainData(buf);
        let sum = 0;
        for (const v of buf) sum += v * v;
        const rms = Math.sqrt(sum / buf.length);
        levels.push(rms > 0 ? 20 * Math.log10(rms) : -120);
      }, 100);
      const label = stream.getAudioTracks()[0]?.label ?? '';
      return (/ge150|mooer|usb/i.test(label) ? 'usb:' : 'mic:') + (label || 'entrada de audio');
    },
    async stop() {
      clearInterval(timer);
      stream?.getTracks().forEach((t) => t.stop());
      await ctx?.close();
      stream = null;
      ctx = null;
      return levels;
    },
  };
}

export function audioMeter(): Meter | null {
  if (typeof window === 'undefined') return null;
  if (window.AndroidAudio) return androidMeter(window.AndroidAudio);
  if (typeof navigator.mediaDevices?.getUserMedia === 'function') return browserMeter();
  return null;
}

/**
 * The level of what was played, in dB: the energy average of the 100 ms blocks that were played (within 20 dB of the
 * loudest block), so pauses and string noise between strums do not count. Null when almost nothing was heard.
 */
export function loudness(levels: number[]): number | null {
  const heard = levels.filter((v) => v > -60);
  if (heard.length < 5) return null;
  const top = Math.max(...heard);
  const played = heard.filter((v) => v > top - 20);
  const energy = played.reduce((s, v) => s + 10 ** (v / 10), 0) / played.length;
  return 10 * Math.log10(energy);
}

/** The level all presets are brought to: the median of the measured ones. */
export function median(values: number[]): number {
  const v = [...values].sort((a, b) => a - b);
  const m = Math.floor(v.length / 2);
  return v.length % 2 ? v[m] : (v[m - 1] + v[m]) / 2;
}

/**
 * How far to turn the amp's MST for a change of `db` decibels. The pedal's MST curve is not published: this is an
 * estimate (about 2 steps per dB), so the dialog measures again after a change.
 */
export const MST_STEPS_PER_DB = 2;

export function suggestMst(current: number, db: number, max = 100): number {
  return Math.max(0, Math.min(max, Math.round(current + db * MST_STEPS_PER_DB)));
}
