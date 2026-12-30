import { describe, expect, it } from "vitest";
import { useEditorStore } from "../store/useEditorStore";
import {
  cutTimeRange,
  isRangeCut,
  resolvePlaybackSkip,
  restoreTimeRange,
  sortKeepRanges,
  trimAfterMs,
  trimBeforeMs,
} from "./playback";

describe("playback cut-skip helper", () => {
  it("continues inside kept ranges or when ranges are empty", () => {
    expect(resolvePlaybackSkip(500, [])).toEqual({ action: "continue" });

    const ranges = sortKeepRanges([
      { start_ms: 5000, end_ms: 8000 },
      { start_ms: 0, end_ms: 2000 },
    ]);
    expect(resolvePlaybackSkip(0, ranges)).toEqual({ action: "continue" });
    expect(resolvePlaybackSkip(1200, ranges)).toEqual({ action: "continue" });
    expect(resolvePlaybackSkip(6000, ranges)).toEqual({ action: "continue" });
  });

  it("jumps over deleted gaps and stops past the last kept range", () => {
    const ranges = [
      { start_ms: 0, end_ms: 2000 },
      { start_ms: 4500, end_ms: 7000 },
    ];
    expect(resolvePlaybackSkip(2500, ranges)).toEqual({ action: "jump", targetMs: 4500 });
    expect(resolvePlaybackSkip(7500, ranges)).toEqual({ action: "stop", targetMs: 7000 });
  });
});

describe("useEditorStore playback and timeline actions", () => {
  it("hydrates, seeks, splits, removes, undoes, redoes, and manages markers", () => {
    const store = useEditorStore.getState();
    store.hydrate("clip-1", undefined, 10000);

    expect(useEditorStore.getState().playheadMs).toBe(0);
    expect(useEditorStore.getState().dirty).toBe(false);
    expect(useEditorStore.getState().edits.keep_ranges).toEqual([
      { start_ms: 0, end_ms: 10000 },
    ]);

    useEditorStore.getState().setPlayheadMs(4000);
    expect(useEditorStore.getState().playheadMs).toBe(4000);
    expect(useEditorStore.getState().dirty).toBe(false);

    expect(useEditorStore.getState().splitAt(4000, 10000)).toBe(true);
    expect(useEditorStore.getState().dirty).toBe(true);
    expect(useEditorStore.getState().edits.keep_ranges).toEqual([
      { start_ms: 0, end_ms: 4000 },
      { start_ms: 4000, end_ms: 10000 },
    ]);

    useEditorStore.getState().markSaved();
    expect(useEditorStore.getState().dirty).toBe(false);

    expect(useEditorStore.getState().removeRange(0)).toBe(true);
    expect(useEditorStore.getState().dirty).toBe(true);
    expect(useEditorStore.getState().edits.keep_ranges).toEqual([
      { start_ms: 4000, end_ms: 10000 },
    ]);

    useEditorStore.getState().markSaved();
    useEditorStore.getState().undo();
    expect(useEditorStore.getState().dirty).toBe(true);
    expect(useEditorStore.getState().edits.keep_ranges).toHaveLength(2);
    useEditorStore.getState().markSaved();
    useEditorStore.getState().redo();
    expect(useEditorStore.getState().dirty).toBe(true);
    expect(useEditorStore.getState().edits.keep_ranges).toHaveLength(1);

    useEditorStore.getState().addMarker(5500, "Intro");
    const markers = useEditorStore.getState().edits.markers ?? [];
    expect(markers).toHaveLength(1);
    expect(markers[0].label).toBe("Intro");

    useEditorStore.getState().removeMarker(markers[0].id);
    expect(useEditorStore.getState().edits.markers ?? []).toHaveLength(0);
  });
});

describe("text-based editing range helpers", () => {
  it("cuts, detects, and restores ranges while protecting against empty clips", () => {
    const base = [{ start_ms: 0, end_ms: 10000 }];
    const cut = cutTimeRange(base, 2000, 5000, 10000);
    expect(cut).toEqual([
      { start_ms: 0, end_ms: 2000 },
      { start_ms: 5000, end_ms: 10000 },
    ]);
    expect(isRangeCut(2000, 5000, cut)).toBe(true);
    expect(isRangeCut(0, 2000, cut)).toBe(false);

    // Refuses to cut the entire clip.
    expect(cutTimeRange(base, 0, 10000, 10000)).toEqual(base);

    const restored = restoreTimeRange(cut, 2000, 5000);
    expect(restored).toEqual([{ start_ms: 0, end_ms: 10000 }]);
  });

  it("wires cutRange and restoreRange through useEditorStore with undo/redo", () => {
    useEditorStore.getState().hydrate("clip-2", undefined, 10000);
    expect(useEditorStore.getState().cutRange(3000, 6000, 10000)).toBe(true);
    expect(useEditorStore.getState().dirty).toBe(true);
    expect(useEditorStore.getState().edits.keep_ranges).toEqual([
      { start_ms: 0, end_ms: 3000 },
      { start_ms: 6000, end_ms: 10000 },
    ]);

    expect(useEditorStore.getState().restoreRange(3000, 6000)).toBe(true);
    expect(useEditorStore.getState().edits.keep_ranges).toEqual([
      { start_ms: 0, end_ms: 10000 },
    ]);

    useEditorStore.getState().undo();
    expect(useEditorStore.getState().edits.keep_ranges).toHaveLength(2);
  });

  it("adds and removes zoom keyframes via useEditorStore", () => {
    useEditorStore.getState().hydrate("clip-3", undefined, 10000);
    useEditorStore.getState().addZoomKeyframe({
      id: "z-1",
      start_ms: 2000,
      end_ms: 5000,
      scale: 1.5,
      x_pct: 50,
      y_pct: 50,
    });
    expect(useEditorStore.getState().edits.zoom_keyframes).toHaveLength(1);
    expect(useEditorStore.getState().dirty).toBe(true);

    useEditorStore.getState().removeZoomKeyframe("z-1");
    expect(useEditorStore.getState().edits.zoom_keyframes).toHaveLength(0);
  });

  it("trims start (I) and end (O) safely via helpers and store", () => {
    const base = [{ start_ms: 0, end_ms: 10000 }];
    expect(trimBeforeMs(base, 2500, 10000)).toEqual([{ start_ms: 2500, end_ms: 10000 }]);
    expect(trimAfterMs(base, 7000, 10000)).toEqual([{ start_ms: 0, end_ms: 7000 }]);
    // Never erases the entire clip.
    expect(trimBeforeMs(base, 10000, 10000)).toEqual(base);
    expect(trimAfterMs(base, 0, 10000)).toEqual(base);

    useEditorStore.getState().hydrate("clip-4", undefined, 10000);
    expect(useEditorStore.getState().trimStartAt(2000, 10000)).toBe(true);
    expect(useEditorStore.getState().trimEndAt(8000, 10000)).toBe(true);
    expect(useEditorStore.getState().edits.keep_ranges).toEqual([
      { start_ms: 2000, end_ms: 8000 },
    ]);
  });
});
