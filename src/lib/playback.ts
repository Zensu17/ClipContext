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

/**
 * True when less than half of `[startMs, endMs]` is covered by `keepRanges`.
 */
export function isRangeCut(
  startMs: number,
  endMs: number,
  keepRanges: KeepRange[],
): boolean {
  if (keepRanges.length === 0 || endMs <= startMs) return false;
  const total = endMs - startMs;
  let covered = 0;
  for (let i = 0; i < keepRanges.length; i += 1) {
    const r = keepRanges[i];
    const ovStart = Math.max(startMs, r.start_ms);
    const ovEnd = Math.min(endMs, r.end_ms);
    if (ovEnd > ovStart) covered += ovEnd - ovStart;
  }
  return covered / total < 0.5;
}

/**
 * Subtract `[cutStartMs, cutEndMs]` from `keepRanges`, keeping fragments >= 150ms.
 * Refuses to erase the entire clip (returns original normalized ranges if empty).
 */
export function cutTimeRange(
  keepRanges: KeepRange[],
  cutStartMs: number,
  cutEndMs: number,
  durationMs: number,
): KeepRange[] {
  const base =
    keepRanges.length > 0
      ? sortKeepRanges(keepRanges)
      : durationMs > 0
        ? [{ start_ms: 0, end_ms: Math.round(durationMs) }]
        : [];
  if (base.length === 0 || cutEndMs <= cutStartMs) return base;

  const cs = Math.max(0, Math.round(cutStartMs));
  const ce = Math.round(cutEndMs);
  const next: KeepRange[] = [];

  for (let i = 0; i < base.length; i += 1) {
    const r = base[i];
    if (ce <= r.start_ms || cs >= r.end_ms) {
      next.push(r);
      continue;
    }
    if (cs - r.start_ms >= 150) {
      next.push({ start_ms: r.start_ms, end_ms: cs });
    }
    if (r.end_ms - ce >= 150) {
      next.push({ start_ms: ce, end_ms: r.end_ms });
    }
  }

  return next.length > 0 ? next : base;
}

/**
 * Restore `[addStartMs, addEndMs]` into `keepRanges`, merging overlapping or
 * adjacent spans separated by <= 150ms.
 */
export function restoreTimeRange(
  keepRanges: KeepRange[],
  addStartMs: number,
  addEndMs: number,
): KeepRange[] {
  const s = Math.max(0, Math.round(addStartMs));
  const e = Math.round(addEndMs);
  if (e <= s) return keepRanges;

  const combined = sortKeepRanges([...keepRanges, { start_ms: s, end_ms: e }]);
  const merged: KeepRange[] = [];

  for (let i = 0; i < combined.length; i += 1) {
    const r = combined[i];
    const last = merged[merged.length - 1];
    if (last && r.start_ms <= last.end_ms + 150) {
      last.end_ms = Math.max(last.end_ms, r.end_ms);
    } else {
      merged.push({ start_ms: r.start_ms, end_ms: r.end_ms });
    }
  }

  return merged;
}

/**
 * Trim everything before `cutMs` from `keepRanges` (keeping fragments >= 150ms).
 * Refuses to erase the entire clip.
 */
export function trimBeforeMs(
  keepRanges: KeepRange[],
  cutMs: number,
  durationMs: number,
): KeepRange[] {
  const base =
    keepRanges.length > 0
      ? sortKeepRanges(keepRanges)
      : durationMs > 0
        ? [{ start_ms: 0, end_ms: Math.round(durationMs) }]
        : [];
  const c = Math.max(0, Math.round(cutMs));
  const next: KeepRange[] = [];
  for (let i = 0; i < base.length; i += 1) {
    const r = base[i];
    if (r.end_ms <= c) continue;
    const start = Math.max(r.start_ms, c);
    if (r.end_ms - start >= 150) {
      next.push({ start_ms: start, end_ms: r.end_ms });
    }
  }
  return next.length > 0 ? next : base;
}

/**
 * Trim everything after `cutMs` from `keepRanges` (keeping fragments >= 150ms).
 * Refuses to erase the entire clip.
 */
export function trimAfterMs(
  keepRanges: KeepRange[],
  cutMs: number,
  durationMs: number,
): KeepRange[] {
  const base =
    keepRanges.length > 0
      ? sortKeepRanges(keepRanges)
      : durationMs > 0
        ? [{ start_ms: 0, end_ms: Math.round(durationMs) }]
        : [];
  const c = Math.max(0, Math.round(cutMs));
  const next: KeepRange[] = [];
  for (let i = 0; i < base.length; i += 1) {
    const r = base[i];
    if (r.start_ms >= c) continue;
    const end = Math.min(r.end_ms, c);
    if (end - r.start_ms >= 150) {
      next.push({ start_ms: r.start_ms, end_ms: end });
    }
  }
  return next.length > 0 ? next : base;
}
