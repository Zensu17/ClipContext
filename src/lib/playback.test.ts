import { describe, expect, it } from "vitest";
import { useEditorStore } from "../store/useEditorStore";
import { resolvePlaybackSkip, sortKeepRanges } from "./playback";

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
