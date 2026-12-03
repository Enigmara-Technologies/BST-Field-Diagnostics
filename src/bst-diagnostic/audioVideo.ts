/**
 * Audio & Video utilities for Gemini Live API (16kHz PCM input, 24kHz gapless PCM playback,
 * 1 FPS JPEG capture, and lightweight motion-settle detection for proactive Plants mode).
 */

export function float32ToPcm16Base64(float32: Float32Array): string {
  const buffer = new ArrayBuffer(float32.length * 2);
  const view = new DataView(buffer);
  for (let i = 0; i < float32.length; i++) {
    const clamped = Math.max(-1, Math.min(1, float32[i]));
    view.setInt16(i * 2, clamped < 0 ? clamped * 0x8000 : clamped * 0x7fff, true);
  }
  const bytes = new Uint8Array(buffer);
  let binary = "";
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
  }
  return btoa(binary);
}

export function pcm16Base64ToAudioBuffer(
  ctx: AudioContext,
  base64: string,
  sampleRate = 24000
): AudioBuffer {
  const binary = atob(base64);
  const byteLength = binary.length;
  const bytes = new Uint8Array(byteLength);
  for (let i = 0; i < byteLength; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  const sampleCount = Math.floor(bytes.byteLength / 2);
  const audioBuffer = ctx.createBuffer(1, sampleCount, sampleRate);
  const channelData = audioBuffer.getChannelData(0);
  const view = new DataView(bytes.buffer);
  for (let i = 0; i < sampleCount; i++) {
    channelData[i] = view.getInt16(i * 2, true) / 32768;
  }
  return audioBuffer;
}

/**
 * Downsamples Float32 audio from browser native sample rate (e.g. 48kHz on iOS Safari)
 * to 16kHz PCM required by Gemini Live API.
 */
export function downsampleFloat32(
  input: Float32Array,
  inputRate: number,
  targetRate = 16000
): Float32Array {
  if (inputRate === targetRate) return input;
  const ratio = inputRate / targetRate;
  const newLength = Math.max(1, Math.round(input.length / ratio));
  const result = new Float32Array(newLength);
  let offsetResult = 0;
  let offsetBuffer = 0;
  while (offsetResult < result.length) {
    const nextOffsetBuffer = Math.min(input.length, Math.round((offsetResult + 1) * ratio));
    let accum = 0;
    let count = 0;
    for (let i = offsetBuffer; i < nextOffsetBuffer; i++) {
      accum += input[i];
      count++;
    }
    result[offsetResult] = count > 0 ? accum / count : 0;
    offsetResult++;
    offsetBuffer = nextOffsetBuffer;
  }
  return result;
}

/**
 * Gapless 24kHz PCM audio output scheduler with instant barge-in flush.
 */
export class PcmAudioPlayer {
  private ctx: AudioContext;
  private analyser: AnalyserNode;
  private nextStartTime = 0;
  private activeSources = new Set<AudioBufferSourceNode>();
  private onSpeakingChange?: (speaking: boolean) => void;

  constructor(ctx: AudioContext, onSpeakingChange?: (speaking: boolean) => void) {
    this.ctx = ctx;
    this.analyser = ctx.createAnalyser();
    this.analyser.fftSize = 256;
    this.analyser.connect(ctx.destination);
    this.onSpeakingChange = onSpeakingChange;
  }

  getAnalyser(): AnalyserNode {
    return this.analyser;
  }

  enqueue(base64Pcm: string): void {
    if (this.ctx.state === "suspended") {
      void this.ctx.resume();
    }
    const buffer = pcm16Base64ToAudioBuffer(this.ctx, base64Pcm, 24000);
    const source = this.ctx.createBufferSource();
    source.buffer = buffer;
    source.connect(this.analyser);

    const now = this.ctx.currentTime;
    if (this.nextStartTime < now + 0.02) {
      this.nextStartTime = now + 0.04;
    }

    source.start(this.nextStartTime);
    this.nextStartTime += buffer.duration;
    this.activeSources.add(source);
    this.onSpeakingChange?.(true);

    source.onended = () => {
      this.activeSources.delete(source);
      if (this.activeSources.size === 0) {
        this.onSpeakingChange?.(false);
      }
    };
  }

  flush(): void {
    for (const source of this.activeSources) {
      try {
        source.stop();
      } catch {
        // Ignore already stopped sources
      }
    }
    this.activeSources.clear();
    this.nextStartTime = 0;
    this.onSpeakingChange?.(false);
  }
}

/**
 * Captures a JPEG frame (base64 without data URI prefix) from an HTMLVideoElement or HTMLImageElement
 * scaled to maxDimension (default 768px) for crisp foliage/culm detail at 1 FPS.
 */
export function captureFrameJpeg(
  source: HTMLVideoElement | HTMLImageElement,
  canvas: HTMLCanvasElement,
  maxDimension = 768,
  quality = 0.76
): { base64: string; dataUrl: string } | null {
  const srcWidth =
    source instanceof HTMLVideoElement ? source.videoWidth : source.naturalWidth;
  const srcHeight =
    source instanceof HTMLVideoElement ? source.videoHeight : source.naturalHeight;

  if (!srcWidth || !srcHeight) return null;

  const scale = Math.min(1, maxDimension / Math.max(srcWidth, srcHeight));
  const width = Math.max(1, Math.round(srcWidth * scale));
  const height = Math.max(1, Math.round(srcHeight * scale));

  if (canvas.width !== width || canvas.height !== height) {
    canvas.width = width;
    canvas.height = height;
  }
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;
  ctx.drawImage(source, 0, 0, width, height);

  const dataUrl = canvas.toDataURL("image/jpeg", quality);
  const commaIdx = dataUrl.indexOf(",");
  if (commaIdx === -1) return null;
  return {
    base64: dataUrl.slice(commaIdx + 1),
    dataUrl,
  };
}

/**
 * Computes a compact 16x16 RGB fingerprint of the current frame plus a foliage-greenness score
 * to detect when a new plant subject enters the viewfinder and settles steadily.
 */
export interface FrameFingerprint {
  pixels: Uint8ClampedArray;
  greenRatio: number;
}

export function computeFrameFingerprint(
  source: HTMLVideoElement | HTMLImageElement,
  tinyCanvas: HTMLCanvasElement
): FrameFingerprint | null {
  const srcWidth =
    source instanceof HTMLVideoElement ? source.videoWidth : source.naturalWidth;
  const srcHeight =
    source instanceof HTMLVideoElement ? source.videoHeight : source.naturalHeight;
  if (!srcWidth || !srcHeight) return null;

  tinyCanvas.width = 16;
  tinyCanvas.height = 16;
  const ctx = tinyCanvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) return null;

  ctx.drawImage(source, 0, 0, 16, 16);
  const imageData = ctx.getImageData(0, 0, 16, 16);
  const data = imageData.data;

  let greenCount = 0;
  const totalPixels = 256;
  for (let i = 0; i < data.length; i += 4) {
    const r = data[i];
    const g = data[i + 1];
    const b = data[i + 2];
    if (g > r * 1.06 && g > b * 1.08 && g > 38) {
      greenCount++;
    }
  }

  return {
    pixels: data,
    greenRatio: greenCount / totalPixels,
  };
}

export function fingerprintDistance(a: Uint8ClampedArray, b: Uint8ClampedArray): number {
  if (a.length !== b.length || a.length === 0) return 1;
  let sum = 0;
  let count = 0;
  for (let i = 0; i < a.length; i += 4) {
    sum +=
      (Math.abs(a[i] - b[i]) +
        Math.abs(a[i + 1] - b[i + 1]) +
        Math.abs(a[i + 2] - b[i + 2])) /
      (255 * 3);
    count++;
  }
  return count > 0 ? sum / count : 0;
}
