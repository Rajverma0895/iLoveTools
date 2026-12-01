export function encodeAudioBufferToWavBlob(buffer: AudioBuffer): Blob {
  const numChannels = Math.min(2, buffer.numberOfChannels);
  const sampleRate = buffer.sampleRate;
  const length = buffer.length;
  const bytesPerSample = 2; // 16-bit PCM
  const blockAlign = numChannels * bytesPerSample;
  const dataSize = length * blockAlign;
  const arrayBuf = new ArrayBuffer(44 + dataSize);
  const view = new DataView(arrayBuf);

  const writeStr = (offset: number, s: string) => {
    for (let i = 0; i < s.length; i += 1) {
      view.setUint8(offset + i, s.charCodeAt(i));
    }
  };

  writeStr(0, "RIFF");
  view.setUint32(4, 36 + dataSize, true);
  writeStr(8, "WAVE");
  writeStr(12, "fmt ");
  view.setUint32(16, 16, true); // PCM chunk size
  view.setUint16(20, 1, true); // PCM format
  view.setUint16(22, numChannels, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * blockAlign, true);
  view.setUint16(32, blockAlign, true);
  view.setUint16(34, 16, true);
  writeStr(36, "data");
  view.setUint32(40, dataSize, true);

  const channels = Array.from({ length: numChannels }, (_, ch) => buffer.getChannelData(ch));
  let offset = 44;
  for (let i = 0; i < length; i += 1) {
    for (let ch = 0; ch < numChannels; ch += 1) {
      const sample = Math.max(-1, Math.min(1, channels[ch]?.[i] ?? 0));
      view.setInt16(offset, sample < 0 ? sample * 0x8000 : sample * 0x7fff, true);
      offset += 2;
    }
  }

  return new Blob([arrayBuf], { type: "audio/wav" });
}

export function computeAudioPeakAndRms(buffer: AudioBuffer): {
  peakLinear: number;
  peakDbfs: number;
  rmsDbfs: number;
} {
  let peak = 0;
  let sumSq = 0;
  let totalSamples = 0;

  for (let ch = 0; ch < buffer.numberOfChannels; ch += 1) {
    const data = buffer.getChannelData(ch);
    for (let i = 0; i < data.length; i += 1) {
      const v = Math.abs(data[i] ?? 0);
      if (v > peak) peak = v;
      sumSq += v * v;
    }
    totalSamples += data.length;
  }

  const rms = totalSamples > 0 ? Math.sqrt(sumSq / totalSamples) : 0;
  const toDb = (lin: number) => (lin > 1e-8 ? Math.round(20 * Math.log10(lin) * 10) / 10 : -120);

  return {
    peakLinear: peak,
    peakDbfs: toDb(peak),
    rmsDbfs: toDb(rms),
  };
}

export function sampleWaveformPeaks(buffer: AudioBuffer, bucketCount = 160): number[] {
  const data = buffer.getChannelData(0);
  const step = Math.max(1, Math.floor(data.length / bucketCount));
  const peaks: number[] = [];
  for (let i = 0; i < bucketCount; i += 1) {
    const start = i * step;
    const end = Math.min(data.length, start + step);
    let maxVal = 0;
    for (let j = start; j < end; j += 1) {
      const abs = Math.abs(data[j] ?? 0);
      if (abs > maxVal) maxVal = abs;
    }
    peaks.push(maxVal);
  }
  return peaks;
}

export async function renderProcessedAudioBuffer(
  source: AudioBuffer,
  options: {
    startSec: number;
    endSec: number;
    normalizePeakDb?: number;
    gainLinear?: number;
    playbackRate: number;
  },
): Promise<AudioBuffer> {
  const start = Math.max(0, Math.min(source.duration, options.startSec));
  const end = Math.max(start + 0.05, Math.min(source.duration, options.endSec));
  const trimDur = end - start;
  const rate = Math.max(0.25, Math.min(3, options.playbackRate));
  const outputDur = trimDur / rate;

  const sampleRate = source.sampleRate;
  const frameCount = Math.max(1, Math.ceil(outputDur * sampleRate));
  const offline = new OfflineAudioContext(source.numberOfChannels, frameCount, sampleRate);

  const srcNode = offline.createBufferSource();
  srcNode.buffer = source;
  srcNode.playbackRate.value = rate;

  const gainNode = offline.createGain();
  let gain = options.gainLinear ?? 1;
  if (options.normalizePeakDb !== undefined) {
    const stats = computeAudioPeakAndRms(source);
    if (stats.peakLinear > 1e-5) {
      const targetLinear = Math.pow(10, options.normalizePeakDb / 20);
      gain = Math.min(10, targetLinear / stats.peakLinear);
    }
  }
  gainNode.gain.value = gain;

  srcNode.connect(gainNode);
  gainNode.connect(offline.destination);
  srcNode.start(0, start, trimDur);

  return offline.startRendering();
}

export function parseDurationList(input: string): {
  entries: Array<{ label: string; seconds: number }>;
  totalSeconds: number;
} {
  const lines = input
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  const entries: Array<{ label: string; seconds: number }> = [];
  let totalSeconds = 0;

  for (const line of lines) {
    const parts = line.split(":").map((p) => Number(p.trim()));
    if (parts.some((n) => Number.isNaN(n) || n < 0)) continue;
    let secs = 0;
    if (parts.length === 1) secs = parts[0] ?? 0;
    else if (parts.length === 2) secs = (parts[0] ?? 0) * 60 + (parts[1] ?? 0);
    else if (parts.length === 3) secs = (parts[0] ?? 0) * 3600 + (parts[1] ?? 0) * 60 + (parts[2] ?? 0);
    else continue;

    entries.push({ label: line, seconds: secs });
    totalSeconds += secs;
  }

  return { entries, totalSeconds };
}

export async function convertVideoElementToGif(
  video: HTMLVideoElement,
  options: {
    startSec: number;
    durationSec: number;
    fps: number;
    width: number;
    onProgress?: (pct: number) => void;
    signal?: AbortSignal;
  },
): Promise<Blob> {
  const { GIFEncoder, quantize, applyPalette } = await import("gifenc");
  const safeWidth = Math.max(120, Math.min(720, Math.round(options.width)));
  const ratio = video.videoHeight > 0 && video.videoWidth > 0 ? video.videoHeight / video.videoWidth : 9 / 16;
  const height = Math.max(80, Math.round(safeWidth * ratio));
  const fps = Math.max(2, Math.min(20, Math.round(options.fps)));
  const clipDuration = Math.max(0.2, Math.min(15, options.durationSec));
  const totalFrames = Math.max(1, Math.round(clipDuration * fps));
  const delayMs = Math.round(1000 / fps);

  const canvas = document.createElement("canvas");
  canvas.width = safeWidth;
  canvas.height = height;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) throw new Error("Canvas context unavailable.");

  const gif = GIFEncoder();

  for (let i = 0; i < totalFrames; i += 1) {
    if (options.signal?.aborted) {
      throw new Error("GIF conversion cancelled.");
    }
    const targetTime = Math.min(video.duration, options.startSec + i / fps);
    await new Promise<void>((resolve) => {
      const onSeeked = () => {
        video.removeEventListener("seeked", onSeeked);
        resolve();
      };
      video.addEventListener("seeked", onSeeked);
      video.currentTime = targetTime;
    });

    ctx.drawImage(video, 0, 0, safeWidth, height);
    const { data } = ctx.getImageData(0, 0, safeWidth, height);
    const palette = quantize(data, 256);
    const index = applyPalette(data, palette);
    gif.writeFrame(index, safeWidth, height, { palette, delay: delayMs });
    options.onProgress?.(Math.round(((i + 1) / totalFrames) * 100));
  }

  gif.finish();
  const bytes = gif.bytes();
  return new Blob([bytes.buffer as ArrayBuffer], { type: "image/gif" });
}
