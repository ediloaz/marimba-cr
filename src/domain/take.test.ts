import { describe, expect, test } from "vitest";
import type { NoteIndex } from "./notes";
import {
  EMPTY_RECORDER,
  MAX_GAP_MS,
  MAX_HITS,
  quantizeGap,
  recordHit,
  stepOffsets,
  takeDuration,
  type Recorder,
} from "./take";

function play(hits: readonly (readonly [NoteIndex, number])[]): Recorder {
  return hits.reduce<Recorder>(
    (recorder, [note, at]) => recordHit(recorder, note, at),
    EMPTY_RECORDER,
  );
}

describe("quantizeGap", () => {
  test("rounds to 10 ms", () => {
    expect(quantizeGap(244)).toBe(240);
    expect(quantizeGap(245)).toBe(250);
    expect(quantizeGap(3)).toBe(0);
  });

  test("caps long silences and ignores nonsense", () => {
    expect(quantizeGap(60_000)).toBe(MAX_GAP_MS);
    expect(quantizeGap(-20)).toBe(0);
    expect(quantizeGap(Number.NaN)).toBe(0);
    expect(quantizeGap(Number.POSITIVE_INFINITY)).toBe(0);
  });
});

describe("recordHit", () => {
  test("the first hit starts at 0 and the next ones keep their gaps", () => {
    const { take, lastAt } = play([
      [0, 1000],
      [2, 1250],
      [4, 1500],
      [7, 2003],
    ]);
    expect(take).toEqual([
      { note: 0, delay: 0 },
      { note: 2, delay: 250 },
      { note: 4, delay: 250 },
      { note: 7, delay: 500 },
    ]);
    expect(lastAt).toBe(2003);
  });

  test("two fingers at once are a gap of 0", () => {
    const { take } = play([
      [0, 100],
      [4, 100],
    ]);
    expect(take).toEqual([
      { note: 0, delay: 0 },
      { note: 4, delay: 0 },
    ]);
  });

  test("after 17 hits it keeps the last 16, and the new first one starts the take", () => {
    const hits = Array.from(
      { length: 17 },
      (_, index) => [(index % 8) as NoteIndex, index * 200] as const,
    );
    const { take } = play(hits);
    expect(take).toHaveLength(MAX_HITS);
    expect(take[0]).toEqual({ note: 1, delay: 0 });
    expect(take.slice(1).every((step) => step.delay === 200)).toBe(true);
    expect(take.at(-1)).toEqual({ note: 0, delay: 200 });
  });

  test("never mutates the recorder it gets", () => {
    const first = play([[0, 0]]);
    const snapshot = structuredClone(first);
    recordHit(first, 3, 300);
    expect(first).toEqual(snapshot);
  });

  test("a clock that goes backwards counts as simultaneous", () => {
    const { take } = play([
      [0, 500],
      [1, 400],
    ]);
    expect(take[1]?.delay).toBe(0);
  });
});

describe("offsets and duration", () => {
  test("offsets accumulate the gaps from the first hit", () => {
    const take = [
      { note: 0, delay: 0 },
      { note: 1, delay: 300 },
      { note: 2, delay: 0 },
      { note: 3, delay: 120 },
    ] as const;
    expect(stepOffsets(take)).toEqual([0, 300, 300, 420]);
    expect(takeDuration(take)).toBe(420);
  });

  test("a stray delay on the first step is ignored", () => {
    expect(stepOffsets([{ note: 0, delay: 900 }])).toEqual([0]);
  });

  test("an empty take lasts nothing", () => {
    expect(stepOffsets([])).toEqual([]);
    expect(takeDuration([])).toBe(0);
  });
});
