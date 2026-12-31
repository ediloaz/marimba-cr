import { describe, expect, test } from "vitest";
import {
  NOTES,
  frequencyOf,
  isNoteIndex,
  noteForKey,
  noteLabel,
  notesBetween,
} from "./notes";

describe("notes", () => {
  test("one diatonic octave from Do4 to Do5 on the home row", () => {
    expect(NOTES.map((note) => noteLabel(note.index))).toEqual([
      "Do4",
      "Re4",
      "Mi4",
      "Fa4",
      "Sol4",
      "La4",
      "Si4",
      "Do5",
    ]);
    expect(NOTES.map((note) => note.key).join("")).toBe("asdfghjk");
    expect(NOTES.every((note, index) => note.index === index)).toBe(true);
  });

  test("equal temperament tuned to A4 = 440 Hz", () => {
    expect(frequencyOf(69)).toBe(440);
    expect(frequencyOf(60)).toBeCloseTo(261.626, 3);
    expect(frequencyOf(72)).toBeCloseTo(523.251, 3);
    expect(frequencyOf(67)).toBeCloseTo(391.995, 3);
  });

  test("keys map to notes regardless of case", () => {
    expect(noteForKey("a")).toBe(0);
    expect(noteForKey("G")).toBe(4);
    expect(noteForKey("k")).toBe(7);
    expect(noteForKey("l")).toBeNull();
    expect(noteForKey("Enter")).toBeNull();
  });

  test("note indexes are integers 0 to 7", () => {
    expect(isNoteIndex(0)).toBe(true);
    expect(isNoteIndex(7)).toBe(true);
    expect(isNoteIndex(8)).toBe(false);
    expect(isNoteIndex(-1)).toBe(false);
    expect(isNoteIndex(1.5)).toBe(false);
    expect(isNoteIndex("1")).toBe(false);
  });

  test("a glissando crosses the bars in between, in order", () => {
    expect(notesBetween(1, 5)).toEqual([2, 3, 4]);
    expect(notesBetween(6, 3)).toEqual([5, 4]);
    expect(notesBetween(2, 3)).toEqual([]);
    expect(notesBetween(4, 4)).toEqual([]);
  });
});
