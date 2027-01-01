import { describe, expect, it } from "vitest";
import {
  buildDemoWaveform,
  createDemoClip,
  DEMO_CLIP_ID,
  DEMO_VIDEO_PATH,
  filterClipsClient,
} from "./webPlayground";

describe("webPlayground helpers", () => {
  it("creates a valid demo clip with markers and normalized waveform", () => {
    const demo = createDemoClip();
    expect(demo.id).toBe(DEMO_CLIP_ID);
    expect(demo.file_path).toBe(DEMO_VIDEO_PATH);
    expect(demo.transcript_segments).toHaveLength(6);
    expect(demo.edits?.markers).toHaveLength(2);

    const peaks = buildDemoWaveform(240);
    expect(peaks).toHaveLength(240);
    expect(peaks.every((p) => p >= 0 && p <= 1)).toBe(true);
  });

  it("filters clips by search query and tag", () => {
    const demo = createDemoClip();
    const other = {
      ...demo,
      id: "other-1",
      title: "Checkout Regression",
      tags: "bug, payments",
      transcript_text: "Stripe webhook returned 500",
    };

    expect(filterClipsClient([demo, other], "stripe", null).map((c) => c.id)).toEqual(["other-1"]);
    expect(filterClipsClient([demo, other], "", "demo").map((c) => c.id)).toEqual([DEMO_CLIP_ID]);
    expect(filterClipsClient([demo, other], "missing", null)).toEqual([]);
  });
});
