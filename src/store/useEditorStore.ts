import { create } from "zustand";
import {
  cutTimeRange,
  restoreTimeRange,
  trimAfterMs,
  trimBeforeMs,
} from "../lib/playback";
import {
  DEFAULT_EDIT_PLAN,
  type BlurRegion,
  type ClipEditPlan,
  type KeepRange,
  type ZoomKeyframe,
} from "../types/clip";

const MAX_HISTORY = 40;

interface EditorState {
  clipId: string | null;
  edits: ClipEditPlan;
  past: ClipEditPlan[];
  future: ClipEditPlan[];
  dirty: boolean;
  waveform: number[];
  drawingBlur: boolean;
  playheadMs: number;
  isPlaying: boolean;
  previewCuts: boolean;

  hydrate: (clipId: string, edits: ClipEditPlan | undefined, durationMs: number) => void;
  markSaved: () => void;
  setWaveform: (peaks: number[]) => void;
  setDrawingBlur: (active: boolean) => void;
  setPlayheadMs: (ms: number) => void;
  setIsPlaying: (playing: boolean) => void;
  setPreviewCuts: (enabled: boolean) => void;

  commitEdits: (next: ClipEditPlan) => void;
  undo: () => ClipEditPlan | null;
  redo: () => ClipEditPlan | null;

  splitAt: (playheadMs: number, durationMs: number) => boolean;
  removeRange: (index: number) => boolean;
  cutRange: (startMs: number, endMs: number, durationMs: number) => boolean;
  restoreRange: (startMs: number, endMs: number) => boolean;
  trimStartAt: (playheadMs: number, durationMs: number) => boolean;
  trimEndAt: (playheadMs: number, durationMs: number) => boolean;
  resetCuts: (durationMs: number) => void;
  applyKeepRanges: (ranges: KeepRange[]) => void;

  addBlurRegion: (region: BlurRegion) => void;
  updateBlurRegion: (id: string, patch: Partial<BlurRegion>) => void;
  removeBlurRegion: (id: string) => void;
  addMarker: (timeMs: number, label?: string) => void;
  removeMarker: (id: string) => void;
  addZoomKeyframe: (kf: ZoomKeyframe) => void;
  removeZoomKeyframe: (id: string) => void;
}

function normalizeEdits(raw: ClipEditPlan | undefined, durationMs: number): ClipEditPlan {
  const base: ClipEditPlan = {
    ...DEFAULT_EDIT_PLAN,
    ...(raw ?? {}),
    keep_ranges:
      raw?.keep_ranges && raw.keep_ranges.length > 0
        ? raw.keep_ranges
        : durationMs > 0
          ? [{ start_ms: 0, end_ms: Math.round(durationMs) }]
          : [],
    blur_regions: raw?.blur_regions ?? [],
    markers: raw?.markers ?? [],
    zoom_keyframes: raw?.zoom_keyframes ?? [],
  };
  return base;
}

export const useEditorStore = create<EditorState>((set, get) => ({
  clipId: null,
  edits: DEFAULT_EDIT_PLAN,
  past: [],
  future: [],
  dirty: false,
  waveform: [],
  drawingBlur: false,
  playheadMs: 0,
  isPlaying: false,
  previewCuts: true,

  hydrate: (clipId, edits, durationMs) => {
    set({
      clipId,
      edits: normalizeEdits(edits, durationMs),
      past: [],
      future: [],
      dirty: false,
      waveform: [],
      drawingBlur: false,
      playheadMs: 0,
      isPlaying: false,
    });
  },

  markSaved: () => set({ dirty: false }),

  setWaveform: (peaks) => set({ waveform: peaks }),
  setDrawingBlur: (active) => set({ drawingBlur: active }),
  setPlayheadMs: (ms) => set({ playheadMs: ms }),
  setIsPlaying: (playing) => set({ isPlaying: playing }),
  setPreviewCuts: (enabled) => set({ previewCuts: enabled }),

  commitEdits: (next) => {
    const { edits, past } = get();
    set({
      edits: next,
      past: [...past.slice(-(MAX_HISTORY - 1)), edits],
      future: [],
      dirty: true,
    });
  },

  undo: () => {
    const { past, edits, future } = get();
    if (past.length === 0) return null;
    const previous = past[past.length - 1];
    set({
      edits: previous,
      past: past.slice(0, -1),
      future: [edits, ...future.slice(0, MAX_HISTORY - 1)],
      dirty: true,
    });
    return previous;
  },

  redo: () => {
    const { past, edits, future } = get();
    if (future.length === 0) return null;
    const next = future[0];
    set({
      edits: next,
      past: [...past.slice(-(MAX_HISTORY - 1)), edits],
      future: future.slice(1),
      dirty: true,
    });
    return next;
  },

  splitAt: (playheadMs, durationMs) => {
    const { edits, commitEdits } = get();
    const ranges =
      edits.keep_ranges.length > 0
        ? edits.keep_ranges
        : [{ start_ms: 0, end_ms: Math.round(durationMs) }];
    const idx = ranges.findIndex(
      (r) => playheadMs > r.start_ms + 250 && playheadMs < r.end_ms - 250,
    );
    if (idx < 0) return false;
    const target = ranges[idx];
    const nextRanges = [
      ...ranges.slice(0, idx),
      { start_ms: target.start_ms, end_ms: Math.round(playheadMs) },
      { start_ms: Math.round(playheadMs), end_ms: target.end_ms },
      ...ranges.slice(idx + 1),
    ];
    commitEdits({ ...edits, keep_ranges: nextRanges });
    return true;
  },

  removeRange: (index) => {
    const { edits, commitEdits } = get();
    if (edits.keep_ranges.length <= 1) return false;
    const nextRanges = edits.keep_ranges.filter((_, i) => i !== index);
    commitEdits({ ...edits, keep_ranges: nextRanges });
    return true;
  },

  cutRange: (startMs, endMs, durationMs) => {
    const { edits, commitEdits } = get();
    const nextRanges = cutTimeRange(edits.keep_ranges, startMs, endMs, durationMs);
    if (JSON.stringify(nextRanges) === JSON.stringify(edits.keep_ranges)) return false;
    commitEdits({ ...edits, keep_ranges: nextRanges });
    return true;
  },

  restoreRange: (startMs, endMs) => {
    const { edits, commitEdits } = get();
    const nextRanges = restoreTimeRange(edits.keep_ranges, startMs, endMs);
    if (JSON.stringify(nextRanges) === JSON.stringify(edits.keep_ranges)) return false;
    commitEdits({ ...edits, keep_ranges: nextRanges });
    return true;
  },

  trimStartAt: (playheadMs, durationMs) => {
    const { edits, commitEdits } = get();
    const nextRanges = trimBeforeMs(edits.keep_ranges, playheadMs, durationMs);
    if (JSON.stringify(nextRanges) === JSON.stringify(edits.keep_ranges)) return false;
    commitEdits({ ...edits, keep_ranges: nextRanges });
    return true;
  },

  trimEndAt: (playheadMs, durationMs) => {
    const { edits, commitEdits } = get();
    const nextRanges = trimAfterMs(edits.keep_ranges, playheadMs, durationMs);
    if (JSON.stringify(nextRanges) === JSON.stringify(edits.keep_ranges)) return false;
    commitEdits({ ...edits, keep_ranges: nextRanges });
    return true;
  },

  resetCuts: (durationMs) => {
    const { edits, commitEdits } = get();
    commitEdits({
      ...edits,
      keep_ranges: [{ start_ms: 0, end_ms: Math.max(100, Math.round(durationMs)) }],
    });
  },

  applyKeepRanges: (ranges) => {
    const { edits, commitEdits } = get();
    if (ranges.length === 0) return;
    commitEdits({ ...edits, keep_ranges: ranges });
  },

  addBlurRegion: (region) => {
    const { edits, commitEdits } = get();
    commitEdits({ ...edits, blur_regions: [...edits.blur_regions, region] });
  },

  updateBlurRegion: (id, patch) => {
    const { edits, commitEdits } = get();
    commitEdits({
      ...edits,
      blur_regions: edits.blur_regions.map((b) => (b.id === id ? { ...b, ...patch } : b)),
    });
  },

  removeBlurRegion: (id) => {
    const { edits, commitEdits } = get();
    commitEdits({
      ...edits,
      blur_regions: edits.blur_regions.filter((b) => b.id !== id),
    });
  },

  addMarker: (timeMs, label) => {
    const { edits, commitEdits } = get();
    const existing = edits.markers ?? [];
    const nextMarker = {
      id: `mk-${Date.now()}`,
      time_ms: Math.max(0, Math.round(timeMs)),
      label: label?.trim() || `Marker ${existing.length + 1}`,
    };
    const sorted = [...existing, nextMarker].sort((a, b) => a.time_ms - b.time_ms);
    commitEdits({ ...edits, markers: sorted });
  },

  removeMarker: (id) => {
    const { edits, commitEdits } = get();
    commitEdits({
      ...edits,
      markers: (edits.markers ?? []).filter((m) => m.id !== id),
    });
  },

  addZoomKeyframe: (kf) => {
    const { edits, commitEdits } = get();
    const sorted = [...(edits.zoom_keyframes ?? []), kf].sort((a, b) => a.start_ms - b.start_ms);
    commitEdits({ ...edits, zoom_keyframes: sorted });
  },

  removeZoomKeyframe: (id) => {
    const { edits, commitEdits } = get();
    commitEdits({
      ...edits,
      zoom_keyframes: (edits.zoom_keyframes ?? []).filter((z) => z.id !== id),
    });
  },
}));
