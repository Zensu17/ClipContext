import { describe, expect, it } from "vitest";
import { DEFAULT_EDIT_PLAN } from "../types/clip";
import {
  BACKDROP_PRESETS,
  buildCssVideoFilter,
  buildCssVideoTransform,
  getBackdropPreset,
  resolveBackdropBackground,
  resolveEffectiveEq,
} from "./videoFilters";

describe("videoFilters", () => {
  it("returns neutral CSS filter and transform for defaults", () => {
    expect(buildCssVideoFilter(DEFAULT_EDIT_PLAN)).toBe("none");
    expect(buildCssVideoTransform(DEFAULT_EDIT_PLAN)).toBe("none");
  });

  it("computes effective EQ and CSS filter for B&W + brightness tweak", () => {
    const plan = {
      ...DEFAULT_EDIT_PLAN,
      filter_preset: "bw" as const,
      brightness: 0.08,
    };
    const eq = resolveEffectiveEq(plan);
    expect(eq.saturation).toBe(0);
    expect(eq.brightness).toBeCloseTo(0.1, 2);
    expect(buildCssVideoFilter(plan)).toContain("saturate(0.00)");
  });

  it("builds flip and rotation CSS transform", () => {
    const t = buildCssVideoTransform({
      ...DEFAULT_EDIT_PLAN,
      flip_h: true,
      rotate_deg: 90,
    });
    expect(t).toBe("scaleX(-1) rotate(90deg)");
  });

  it("exposes Screen Studio backdrop presets with fallback to none", () => {
    expect(BACKDROP_PRESETS).toHaveLength(8);
    expect(getBackdropPreset("ocean_slate").cssGradient).toContain("linear-gradient");
    expect(getBackdropPreset(undefined).id).toBe("none");
    expect(resolveBackdropBackground("solid", "#1e293b")).toBe("#1e293b");
    expect(resolveBackdropBackground("solid", "invalid")).toBe("#0f172a");
  });
});
