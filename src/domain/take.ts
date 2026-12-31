import type { NoteIndex } from "./notes";

/** Hits kept in memory: the last ones played. */
export const MAX_HITS = 16;
/** Gaps are stored to the nearest 10 ms, well under what the ear notices in a rhythm. */
export const GAP_STEP_MS = 10;
/** A longer silence is shortened to this, so a pause to think does not become dead air in the replay. */
export const MAX_GAP_MS = 4000;

/** One hit: which bar, and how long after the previous hit (0 for the first and for simultaneous hits). */
export interface Step {
  readonly note: NoteIndex;
  readonly delay: number;
}

/** A short performance: up to `MAX_HITS` steps. */
export type Take = readonly Step[];

/** The take being recorded and when its last hit happened, on the clock of the caller (milliseconds). */
export interface Recorder {
  readonly take: Take;
  readonly lastAt: number | null;
}

export const EMPTY_RECORDER: Recorder = { take: [], lastAt: null };

/** Rounds a gap to `GAP_STEP_MS` within `0…MAX_GAP_MS`; anything that is not a finite number is 0. */
export function quantizeGap(ms: number): number {
  if (!Number.isFinite(ms) || ms <= 0) return 0;
  const clamped = Math.min(ms, MAX_GAP_MS);
  return Math.round(clamped / GAP_STEP_MS) * GAP_STEP_MS;
}

/**
 * Adds a hit at time `at` and keeps the last `MAX_HITS`. The oldest hit drops out, and the one that becomes first
 * starts the take (its delay turns 0).
 */
export function recordHit(
  recorder: Recorder,
  note: NoteIndex,
  at: number,
): Recorder {
  const { take, lastAt } = recorder;
  const delay =
    take.length === 0 || lastAt === null ? 0 : quantizeGap(at - lastAt);
  const steps = [...take, { note, delay }];
  const kept = steps.slice(-MAX_HITS);
  if (kept.length < steps.length && kept[0]) {
    kept[0] = { note: kept[0].note, delay: 0 };
  }
  return { take: kept, lastAt: at };
}

/** When each step sounds, in milliseconds from the first: `[0, 250, 500…]`. */
export function stepOffsets(take: Take): number[] {
  let elapsed = 0;
  return take.map((step, index) => {
    if (index > 0) elapsed += step.delay;
    return elapsed;
  });
}

/** Time from the first hit to the last, in milliseconds. */
export function takeDuration(take: Take): number {
  return stepOffsets(take).at(-1) ?? 0;
}
