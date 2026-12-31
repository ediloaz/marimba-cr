import type { NoteIndex } from "@/domain/notes";

/** Each note has its own hue, from amber (Do4) to tropical green (Do5): the bars and the timeline share it. */
export function noteHue(note: NoteIndex): number {
  return 62 + note * 12.5;
}
