import { describe, expect, it } from "vitest";
import { DEFAULT_EDIT_PLAN } from "../types/clip";
import { BUILTIN_RECIPES, buildExportPreflight } from "./studioRecipes";

describe("studioRecipes", () => {
  it("provides 3 built-in studio recipes", () => {
    expect(BUILTIN_RECIPES).toHaveLength(3);
    expect(BUILTIN_RECIPES.every((r) => r.builtin)).toBe(true);
  });

  it("computes Export Pre-Flight duration, size, and active effects accurately", () => {
    const pre = buildExportPreflight(
      20_000,
      {
        ...DEFAULT_EDIT_PLAN,
        keep_ranges: [{ start_ms: 0, end_ms: 10_000 }],
        speed: 2.0,
        backdrop_preset: "ocean_slate",
        voice_enhance: true,
        watermark_text: "@clipcontext",
        zoom_keyframes: [
          { id: "z1", start_ms: 1000, end_ms: 3000, scale: 1.5, x_pct: 50, y_pct: 50 },
        ],
      },
      true,
      true,
      "studio",
    );

    expect(pre.finalDurationMs).toBe(5000);
    expect(pre.estimatedSizeMb).toBeCloseTo(4.4, 1);
    expect(pre.activeEffects).toContain("Backdrop");
    expect(pre.activeEffects).toContain("Auto-Zoom (1)");
    expect(pre.activeEffects).toContain("Voice Polish");
    expect(pre.activeEffects).toContain("Watermark");
    expect(pre.activeEffects).toContain("Burned Captions");
  });
});
