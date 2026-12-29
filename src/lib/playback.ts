import type { KeepRange } from "../types/clip";

export type PlaybackSkipDecision =
  | { action: "continue" }
  | { action: "jump"; targetMs: number }
  | { action: "stop"; targetMs: number };

export function sortKeepRanges(ranges: KeepRange[]): KeepRange[] {
  if (ranges.length <= 1) return ranges;
  return [...ranges].sort((a, b) => a.start_ms - b.start_ms);
}

/**
 * Determine whether playback at `ms` is inside a kept range, in a deleted gap
 * (jump to next kept range), or past the final kept range (stop).
 */
export function resolvePlaybackSkip(
  ms: number,
  sortedRanges: KeepRange[],
  toleranceMs = 25,
): PlaybackSkipDecision {
  if (sortedRanges.length === 0) return { action: "continue" };

  for (let i = 0; i < sortedRanges.length; i += 1) {
    const r = sortedRanges[i];
    if (ms >= r.start_ms - toleranceMs && ms <= r.end_ms + toleranceMs) {
      return { action: "continue" };
    }
    if (ms < r.start_ms) {
      return { action: "jump", targetMs: r.start_ms };
    }
  }

  return { action: "stop", targetMs: sortedRanges[sortedRanges.length - 1].end_ms };
}
