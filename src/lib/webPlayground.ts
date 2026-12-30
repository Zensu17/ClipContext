import {
  DEFAULT_EDIT_PLAN,
  type ClipRecord,
  type ClipSummary,
  type TranscriptSegment,
} from "../types/clip";
import { resolveSegmentWords } from "./subtitlePresets";

export const WEB_DEMO_URL = "web-demo://studio";
export const DEMO_CLIP_ID = "demo-clip-1";
const MAX_WAVEFORM_DECODE_BYTES = 80 * 1024 * 1024;

const webWaveformMap = new Map<string, number[]>();

const DEMO_SEGMENTS_RAW: Array<{ start_ms: number; end_ms: number; text: string }> = [
  {
    start_ms: 150,
    end_ms: 2650,
    text: "Welcome to ClipContext interactive web playground.",
  },
  {
    start_ms: 2850,
    end_ms: 5350,
    text: "Try switching between 18 animated subtitle presets.",
  },
  {
    start_ms: 5550,
    end_ms: 8100,
    text: "Press S on the timeline to split and skip dead pauses.",
  },
  {
    start_ms: 8300,
    end_ms: 10850,
    text: "Switch aspect ratio to 9:16 for Reels, Shorts, or TikTok.",
  },
  {
    start_ms: 11050,
    end_ms: 13450,
    text: "Draw privacy blur boxes to hide API keys and tokens.",
  },
  {
    start_ms: 13650,
    end_ms: 15800,
    text: "Export styled .ass or .srt files, or copy context for AI.",
  },
];

export function buildDemoWaveform(bins = 240): number[] {
  const safeBins = Math.max(40, Math.min(800, Math.round(bins)));
  const durationMs = 16_000;
  const peaks: number[] = [];

  for (let i = 0; i < safeBins; i += 1) {
    const tMs = (i / safeBins) * durationMs;
    const active = DEMO_SEGMENTS_RAW.some((seg) => tMs >= seg.start_ms && tMs <= seg.end_ms);
    if (!active) {
      peaks.push(0.08 + 0.04 * Math.abs(Math.sin(i * 1.7)));
    } else {
      const wave =
        0.52 +
        0.25 * Math.sin(i * 0.45) +
        0.16 * Math.cos(i * 1.13) +
        0.07 * Math.sin(i * 2.7);
      peaks.push(Number(Math.max(0.18, Math.min(0.95, wave)).toFixed(3)));
    }
  }
  return peaks;
}

export function createDemoClip(): ClipRecord {
  const now = new Date().toISOString();
  const segments: TranscriptSegment[] = DEMO_SEGMENTS_RAW.map((seg) => ({
    ...seg,
    words: resolveSegmentWords(seg),
  }));
  webWaveformMap.set(DEMO_CLIP_ID, buildDemoWaveform(240));

  return {
    id: DEMO_CLIP_ID,
    title: "ClipContext Studio Walkthrough (Demo)",
    tags: "demo, tutorial, captions",
    thumb_path: null,
    duration_ms: 16_000,
    file_size_bytes: 4_820_000,
    transcript_status: "ready",
    created_at: now,
    updated_at: now,
    notes:
      "Interactive browser demo clip.\n\n- Test live caption animations & drag vertical subtitle position.\n- Split the timeline (S) and remove a section to see live cut-skipping.\n- Import your own .mp4/.webm video or .srt file directly in the browser.\n- Copy this structured context for AI coding agents via Copy for AI.",
    file_path: WEB_DEMO_URL,
    markdown_path: null,
    transcript_text: segments.map((s) => s.text).join(" "),
    transcript_segments: segments,
    edits: {
      ...DEFAULT_EDIT_PLAN,
      keep_ranges: [{ start_ms: 0, end_ms: 16_000 }],
      markers: [
        { id: "mk-demo-1", time_ms: 3500, label: "Caption Styles" },
        { id: "mk-demo-2", time_ms: 10500, label: "Privacy Blur" },
      ],
    },
  };
}

export function getWebClipWaveform(clipId: string): number[] {
  return webWaveformMap.get(clipId) ?? buildDemoWaveform(240);
}

export function clipRecordToSummary(clip: ClipRecord): ClipSummary {
  return {
    id: clip.id,
    title: clip.title,
    tags: clip.tags,
    thumb_path: clip.thumb_path,
    duration_ms: clip.duration_ms,
    file_size_bytes: clip.file_size_bytes,
    transcript_status: clip.transcript_status,
    created_at: clip.created_at,
    updated_at: clip.updated_at,
  };
}

export function filterClipsClient(
  clips: ClipRecord[],
  query: string,
  tag: string | null,
): ClipSummary[] {
  const q = query.trim().toLowerCase();
  const activeTag = tag?.trim().toLowerCase() ?? "";

  return clips
    .filter((clip) => {
      if (activeTag) {
        const clipTags = clip.tags
          .split(",")
          .map((t) => t.trim().toLowerCase())
          .filter(Boolean);
        if (!clipTags.includes(activeTag)) return false;
      }
      if (!q) return true;
      return (
        clip.title.toLowerCase().includes(q) ||
        clip.tags.toLowerCase().includes(q) ||
        clip.notes.toLowerCase().includes(q) ||
        clip.transcript_text.toLowerCase().includes(q)
      );
    })
    .map(clipRecordToSummary);
}

async function probeBrowserVideo(
  blobUrl: string,
): Promise<{ durationMs: number; thumbDataUrl: string | null }> {
  return new Promise((resolve) => {
    const video = document.createElement("video");
    video.muted = true;
    video.playsInline = true;
    video.preload = "metadata";
    video.src = blobUrl;

    let settled = false;
    const finish = (durationMs: number, thumbDataUrl: string | null) => {
      if (settled) return;
      settled = true;
      window.clearTimeout(timer);
      video.removeAttribute("src");
      video.load();
      resolve({ durationMs, thumbDataUrl });
    };

    const timer = window.setTimeout(() => finish(10_000, null), 6000);

    video.onloadedmetadata = () => {
      const durMs =
        Number.isFinite(video.duration) && video.duration > 0
          ? Math.max(500, Math.round(video.duration * 1000))
          : 10_000;
      const seekAt = Math.min(0.5, Math.max(0, (video.duration || 0) * 0.1));
      try {
        video.currentTime = seekAt;
      } catch {
        finish(durMs, null);
      }
    };

    video.onseeked = () => {
      const durMs =
        Number.isFinite(video.duration) && video.duration > 0
          ? Math.max(500, Math.round(video.duration * 1000))
          : 10_000;
      try {
        const vw = video.videoWidth || 0;
        const vh = video.videoHeight || 0;
        if (vw > 0 && vh > 0) {
          const maxW = 480;
          const scale = Math.min(1, maxW / vw);
          const canvas = document.createElement("canvas");
          canvas.width = Math.max(2, Math.round(vw * scale));
          canvas.height = Math.max(2, Math.round(vh * scale));
          const ctx = canvas.getContext("2d");
          if (ctx) {
            ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
            finish(durMs, canvas.toDataURL("image/jpeg", 0.72));
            return;
          }
        }
      } catch {
        // Fallback without thumbnail if canvas export is unavailable.
      }
      finish(durMs, null);
    };

    video.onerror = () => finish(10_000, null);
  });
}

async function extractBrowserWaveform(file: File, bins = 240): Promise<number[]> {
  if (file.size > MAX_WAVEFORM_DECODE_BYTES) {
    return buildDemoWaveform(bins);
  }
  const AudioCtx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AudioCtx) return buildDemoWaveform(bins);

  let ctx: AudioContext | null = null;
  try {
    ctx = new AudioCtx();
    const buf = await file.arrayBuffer();
    const decoded = await ctx.decodeAudioData(buf);
    const channel = decoded.getChannelData(0);
    const blockSize = Math.max(1, Math.floor(channel.length / bins));
    const peaks: number[] = [];
    let maxPeak = 0.01;

    for (let i = 0; i < bins; i += 1) {
      const start = i * blockSize;
      const end = Math.min(channel.length, start + blockSize);
      let peak = 0;
      const stride = Math.max(1, Math.floor((end - start) / 128));
      for (let j = start; j < end; j += stride) {
        const v = Math.abs(channel[j]);
        if (v > peak) peak = v;
      }
      peaks.push(peak);
      if (peak > maxPeak) maxPeak = peak;
    }

    return peaks.map((p) => Number(Math.max(0.04, p / maxPeak).toFixed(3)));
  } catch {
    return buildDemoWaveform(bins);
  } finally {
    if (ctx) {
      await ctx.close().catch(() => undefined);
    }
  }
}

export async function importBrowserVideoFile(
  file: File,
  titleOverride?: string,
  tagsOverride?: string,
): Promise<{ clip: ClipRecord; waveform: number[] }> {
  const blobUrl = URL.createObjectURL(file);
  const { durationMs, thumbDataUrl } = await probeBrowserVideo(blobUrl);
  const waveform = await extractBrowserWaveform(file, 240);
  const id = `web-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
  const now = new Date().toISOString();
  const baseName = file.name.replace(/\.[^.]+$/, "").trim();
  const title = titleOverride?.trim() || baseName || "Imported Web Video";
  const tags = tagsOverride?.trim() || "web-import";

  webWaveformMap.set(id, waveform);

  const clip: ClipRecord = {
    id,
    title,
    tags,
    thumb_path: thumbDataUrl,
    duration_ms: durationMs,
    file_size_bytes: file.size,
    transcript_status: "none",
    created_at: now,
    updated_at: now,
    notes: "",
    file_path: blobUrl,
    markdown_path: null,
    transcript_text: "",
    transcript_segments: [],
    edits: {
      ...DEFAULT_EDIT_PLAN,
      keep_ranges: [{ start_ms: 0, end_ms: durationMs }],
    },
  };

  return { clip, waveform };
}

export function revokeBrowserClipUrls(clip: ClipRecord): void {
  if (clip.file_path.startsWith("blob:")) {
    try {
      URL.revokeObjectURL(clip.file_path);
    } catch {
      // Ignore revoke errors.
    }
  }
  webWaveformMap.delete(clip.id);
}

export function pickBrowserFile(accept: string): Promise<File | null> {
  return new Promise((resolve) => {
    const input = document.createElement("input");
    input.type = "file";
    input.accept = accept;
    input.style.display = "none";

    let done = false;
    const cleanup = (file: File | null) => {
      if (done) return;
      done = true;
      window.removeEventListener("focus", onFocus);
      input.remove();
      resolve(file);
    };

    const onFocus = () => {
      window.setTimeout(() => {
        if (!done) cleanup(input.files?.[0] ?? null);
      }, 300);
    };

    input.onchange = () => cleanup(input.files?.[0] ?? null);
    window.addEventListener("focus", onFocus, { once: true });
    document.body.appendChild(input);
    input.click();
  });
}

export interface BrowserRecordingSession {
  stop: () => Promise<File>;
}

export async function startBrowserScreenRecording(): Promise<BrowserRecordingSession> {
  if (
    typeof navigator === "undefined" ||
    !navigator.mediaDevices?.getDisplayMedia ||
    typeof MediaRecorder === "undefined"
  ) {
    throw new Error(
      "Browser screen recording is not supported here. Try Chrome, Edge, or ClipContext Desktop.",
    );
  }

  const stream = await navigator.mediaDevices.getDisplayMedia({
    video: true,
    audio: true,
  });

  const preferredMime = MediaRecorder.isTypeSupported("video/webm;codecs=vp9,opus")
    ? "video/webm;codecs=vp9,opus"
    : MediaRecorder.isTypeSupported("video/webm")
      ? "video/webm"
      : "";

  const recorder = preferredMime
    ? new MediaRecorder(stream, { mimeType: preferredMime })
    : new MediaRecorder(stream);

  const chunks: BlobPart[] = [];
  recorder.ondataavailable = (evt) => {
    if (evt.data.size > 0) chunks.push(evt.data);
  };

  recorder.start(250);

  return {
    stop: () =>
      new Promise<File>((resolve) => {
        const finalize = () => {
          stream.getTracks().forEach((track) => track.stop());
          const blob = new Blob(chunks, { type: preferredMime || "video/webm" });
          const stamp = new Date().toISOString().replace(/[:.]/g, "-").slice(0, 19);
          resolve(new File([blob], `screen-recording-${stamp}.webm`, { type: blob.type }));
        };

        if (recorder.state === "inactive") {
          finalize();
          return;
        }
        recorder.onstop = finalize;
        recorder.stop();
      }),
  };
}
