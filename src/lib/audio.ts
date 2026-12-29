export function base64ToBlob(base64: string, mimeType = "audio/wav"): Blob {
  const binary = atob(base64);
  const length = binary.length;
  const bytes = new Uint8Array(length);
  for (let i = 0; i < length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new Blob([bytes], { type: mimeType });
}

export function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      const result = typeof reader.result === "string" ? reader.result : "";
      const commaIdx = result.indexOf(",");
      resolve(commaIdx >= 0 ? result.slice(commaIdx + 1) : result);
    };
    reader.onerror = () => reject(reader.error || new Error("Blob conversion failed"));
    reader.readAsDataURL(blob);
  });
}

export function sanitizeFilename(input: string, fallback = "smiling-kuro-audio"): string {
  const cleaned = input
    .trim()
    .replace(/[\\/:*?"<>|]+/g, "")
    .replace(/\s+/g, "-")
    .slice(0, 48);
  return cleaned || fallback;
}

export function downloadBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  window.setTimeout(() => URL.revokeObjectURL(url), 3000);
}

export function formatDuration(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return "00:00";
  const mins = Math.floor(seconds / 60);
  const secs = Math.floor(seconds % 60);
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

export function formatBanglaDate(timestamp: number): string {
  try {
    return new Intl.DateTimeFormat("bn-BD", {
      day: "numeric",
      month: "short",
      hour: "2-digit",
      minute: "2-digit",
    }).format(new Date(timestamp));
  } catch {
    return new Date(timestamp).toLocaleString();
  }
}

export async function shareMediaFile(
  blob: Blob,
  filename: string,
  title: string,
  text: string
): Promise<"shared" | "downloaded" | "cancelled"> {
  try {
    const file = new File([blob], filename, { type: blob.type || "audio/wav" });
    const nav = navigator as Navigator & {
      canShare?: (data: ShareData) => boolean;
    };
    if (typeof nav.share === "function" && (!nav.canShare || nav.canShare({ files: [file] }))) {
      await nav.share({
        title,
        text: text.slice(0, 180),
        files: [file],
      });
      return "shared";
    }
    if (typeof nav.share === "function") {
      await nav.share({
        title,
        text: text.slice(0, 240),
      });
      downloadBlob(blob, filename);
      return "shared";
    }
  } catch (err) {
    if (err instanceof DOMException && err.name === "AbortError") {
      return "cancelled";
    }
  }
  downloadBlob(blob, filename);
  return "downloaded";
}

export function makeId(prefix = "kuro"): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return `${prefix}_${crypto.randomUUID().slice(0, 10)}`;
  }
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
}

// Parse WAV RIFF header duration quickly and accurately with zero decoding overhead
export async function getWavDuration(blob: Blob): Promise<number> {
  try {
    const buf = await blob.arrayBuffer();
    if (buf.byteLength >= 44) {
      const view = new DataView(buf);
      const riff = String.fromCharCode(
        view.getUint8(0),
        view.getUint8(1),
        view.getUint8(2),
        view.getUint8(3)
      );
      if (riff === "RIFF") {
        // Walk chunks to find fmt and data
        let offset = 12;
        let byteRate = 0;
        let dataSize = 0;
        while (offset + 8 <= buf.byteLength) {
          const chunkId = String.fromCharCode(
            view.getUint8(offset),
            view.getUint8(offset + 1),
            view.getUint8(offset + 2),
            view.getUint8(offset + 3)
          );
          const chunkSize = view.getUint32(offset + 4, true);
          if (chunkId === "fmt " && offset + 20 <= buf.byteLength) {
            byteRate = view.getUint32(offset + 16, true);
          } else if (chunkId === "data") {
            dataSize = Math.min(chunkSize, buf.byteLength - (offset + 8));
            break;
          }
          offset += 8 + chunkSize + (chunkSize % 2);
        }
        if (byteRate > 0 && dataSize > 0) {
          return dataSize / byteRate;
        }
      }
    }
  } catch {
    // Fallback below
  }

  // Fallback via AudioContext decoding
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    const ctx = new AudioCtx();
    const buf = await blob.arrayBuffer();
    const decoded = await ctx.decodeAudioData(buf.slice(0));
    await ctx.close().catch(() => {});
    if (Number.isFinite(decoded.duration) && decoded.duration > 0) {
      return decoded.duration;
    }
  } catch {
    // Ignore
  }
  return 0;
}

// Compute a smooth 30Hz normalized RMS amplitude envelope (0..1) from any audio Blob for accurate lip-sync!
export async function extractAudioEnvelope(
  blob: Blob,
  samplesPerSec = 30
): Promise<{ duration: number; envelope: number[] }> {
  const AudioCtx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
  const ctx = new AudioCtx();
  try {
    const arr = await blob.arrayBuffer();
    const decoded = await ctx.decodeAudioData(arr.slice(0));
    const channel = decoded.getChannelData(0);
    const totalFrames = Math.max(1, Math.ceil(decoded.duration * samplesPerSec));
    const windowSize = Math.max(1, Math.floor(decoded.sampleRate / samplesPerSec));
    const raw: number[] = new Array(totalFrames).fill(0);
    let maxRms = 0.01;

    for (let i = 0; i < totalFrames; i++) {
      const start = i * windowSize;
      const end = Math.min(channel.length, start + windowSize);
      let sum = 0;
      for (let j = start; j < end; j++) {
        sum += channel[j] * channel[j];
      }
      const rms = Math.sqrt(sum / Math.max(1, end - start));
      raw[i] = rms;
      if (rms > maxRms) maxRms = rms;
    }

    // Normalize nicely so quiet syllables still animate mouths naturally and silence stays closed
    const envelope = raw.map((v) => {
      const norm = v / maxRms;
      return norm < 0.08 ? 0 : Math.min(1, Math.pow(norm, 0.72));
    });

    return { duration: decoded.duration, envelope };
  } finally {
    await ctx.close().catch(() => {});
  }
}

function writeString(view: DataView, offset: number, str: string) {
  for (let i = 0; i < str.length; i++) {
    view.setUint8(offset + i, str.charCodeAt(i));
  }
}

// Concatenate multiple audio blobs with optional small silence gap into ONE crisp 24kHz mono 16-bit WAV blob!
export async function concatAudioBlobsToWav(
  blobs: Blob[],
  gapSec = 0.25
): Promise<{
  blob: Blob;
  totalDuration: number;
  segments: Array<{ startSec: number; endSec: number; durationSec: number }>;
  envelope: number[];
}> {
  const sampleRate = 24000;
  const AudioCtx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
  const ctx = new AudioCtx({ sampleRate });

  try {
    const decodedBuffers: AudioBuffer[] = [];
    for (const b of blobs) {
      const ab = await b.arrayBuffer();
      const dec = await ctx.decodeAudioData(ab.slice(0));
      decodedBuffers.push(dec);
    }

    const gapSamples = Math.round(sampleRate * gapSec);
    const segments: Array<{ startSec: number; endSec: number; durationSec: number }> = [];
    let totalSamples = 0;

    decodedBuffers.forEach((buf, idx) => {
      const resampledLen = Math.round((buf.duration) * sampleRate);
      const startSec = totalSamples / sampleRate;
      const segSamples = resampledLen + (idx < decodedBuffers.length - 1 ? gapSamples : 0);
      totalSamples += segSamples;
      const endSec = totalSamples / sampleRate;
      segments.push({
        startSec,
        endSec,
        durationSec: endSec - startSec,
      });
    });

    // Mix down & resample cleanly into a single Float32Array
    const mixed = new Float32Array(Math.max(1, totalSamples));
    let cursor = 0;
    decodedBuffers.forEach((buf, idx) => {
      const src = buf.getChannelData(0);
      const outLen = Math.round(buf.duration * sampleRate);
      const ratio = src.length / Math.max(1, outLen);
      for (let i = 0; i < outLen; i++) {
        const sIdx = Math.min(src.length - 1, Math.floor(i * ratio));
        mixed[cursor + i] = src[sIdx];
      }
      cursor += outLen + (idx < decodedBuffers.length - 1 ? gapSamples : 0);
    });

    // Build real 30Hz lip-sync envelope directly from the master samples
    const samplesPerSec = 30;
    const win = Math.floor(sampleRate / samplesPerSec);
    const totalEnvFrames = Math.max(1, Math.ceil((totalSamples / sampleRate) * samplesPerSec));
    const rawEnv: number[] = new Array(totalEnvFrames).fill(0);
    let maxRms = 0.01;
    for (let i = 0; i < totalEnvFrames; i++) {
      const start = i * win;
      const end = Math.min(mixed.length, start + win);
      let sum = 0;
      for (let j = start; j < end; j++) sum += mixed[j] * mixed[j];
      const rms = Math.sqrt(sum / Math.max(1, end - start));
      rawEnv[i] = rms;
      if (rms > maxRms) maxRms = rms;
    }
    const envelope = rawEnv.map((v) => {
      const norm = v / maxRms;
      return norm < 0.08 ? 0 : Math.min(1, Math.pow(norm, 0.72));
    });

    // Encode 16-bit PCM RIFF WAV
    const dataLength = mixed.length * 2;
    const buffer = new ArrayBuffer(44 + dataLength);
    const view = new DataView(buffer);
    writeString(view, 0, "RIFF");
    view.setUint32(4, 36 + dataLength, true);
    writeString(view, 8, "WAVE");
    writeString(view, 12, "fmt ");
    view.setUint32(16, 16, true);
    view.setUint16(20, 1, true); // PCM
    view.setUint16(22, 1, true); // Mono
    view.setUint32(24, sampleRate, true);
    view.setUint32(28, sampleRate * 2, true);
    view.setUint16(32, 2, true);
    view.setUint16(34, 16, true);
    writeString(view, 36, "data");
    view.setUint32(40, dataLength, true);

    let offset = 44;
    for (let i = 0; i < mixed.length; i++) {
      const s = Math.max(-1, Math.min(1, mixed[i]));
      view.setInt16(offset, s < 0 ? s * 0x8000 : s * 0x7fff, true);
      offset += 2;
    }

    return {
      blob: new Blob([buffer], { type: "audio/wav" }),
      totalDuration: totalSamples / sampleRate,
      segments,
      envelope,
    };
  } finally {
    await ctx.close().catch(() => {});
  }
}
