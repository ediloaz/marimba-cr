/** Index of a bar, from the lowest (0, C4) to the highest (7, C5). */
export type NoteIndex = 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7;

export interface MarimbaNote {
  readonly index: NoteIndex;
  /** Solfège name, as it is taught in Costa Rica. */
  readonly name: string;
  readonly octave: number;
  /** Computer key that plays it, lowercase. */
  readonly key: string;
  /** MIDI number: 60 is middle C. */
  readonly midi: number;
}

/** One diatonic octave, C4 to C5, played with the home row of the keyboard. */
export const NOTES: readonly MarimbaNote[] = [
  { index: 0, name: "Do", octave: 4, key: "a", midi: 60 },
  { index: 1, name: "Re", octave: 4, key: "s", midi: 62 },
  { index: 2, name: "Mi", octave: 4, key: "d", midi: 64 },
  { index: 3, name: "Fa", octave: 4, key: "f", midi: 65 },
  { index: 4, name: "Sol", octave: 4, key: "g", midi: 67 },
  { index: 5, name: "La", octave: 4, key: "h", midi: 69 },
  { index: 6, name: "Si", octave: 4, key: "j", midi: 71 },
  { index: 7, name: "Do", octave: 5, key: "k", midi: 72 },
];

/** Concert pitch: A4 = 440 Hz. */
const A4_HZ = 440;
const A4_MIDI = 69;

/** Equal-tempered frequency of a MIDI note: `frequencyOf(69)` → 440. */
export function frequencyOf(midi: number): number {
  return A4_HZ * 2 ** ((midi - A4_MIDI) / 12);
}

export function isNoteIndex(value: unknown): value is NoteIndex {
  return (
    typeof value === "number" &&
    Number.isInteger(value) &&
    value >= 0 &&
    value < NOTES.length
  );
}

/** The note a key plays, case-insensitive; `null` for any other key. */
export function noteForKey(key: string): NoteIndex | null {
  const lower = key.toLowerCase();
  return NOTES.find((note) => note.key === lower)?.index ?? null;
}

/** `Do4`, `Sol4`, `Do5`. */
export function noteLabel(index: NoteIndex): string {
  const note = NOTES[index];
  return note ? `${note.name}${note.octave}` : "";
}

/** The bars a glissando crosses between two bars, both excluded, in the order it crosses them. */
export function notesBetween(from: NoteIndex, to: NoteIndex): NoteIndex[] {
  const crossed: NoteIndex[] = [];
  if (from === to) return crossed;
  const direction = to > from ? 1 : -1;
  for (let index = from + direction; index !== to; index += direction) {
    if (isNoteIndex(index)) crossed.push(index);
  }
  return crossed;
}
