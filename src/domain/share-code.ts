import { NOTES, noteForKey } from "./notes";
import {
  GAP_STEP_MS,
  MAX_GAP_MS,
  MAX_HITS,
  type Step,
  type Take,
} from "./take";

/**
 * A take in a URL fragment: `#r=as25d25f50`. Each hit is the key of its bar followed by the gap since the previous
 * hit in tens of milliseconds (no digits = 0), so a full take fits in about 60 characters. The fragment never
 * reaches a server, and every shared take shares the canonical page.
 */
export const TAKE_PARAM = "r";

const MAX_UNITS = MAX_GAP_MS / GAP_STEP_MS;
const KEYS = NOTES.map((note) => note.key).join("");
const CODE_PATTERN = new RegExp(`^(?:[${KEYS}]\\d{0,3}){1,${MAX_HITS}}$`);
const TOKEN_PATTERN = new RegExp(`([${KEYS}])(\\d{0,3})`, "g");

/** `as25d25`: the first hit carries no gap. */
export function encodeTake(take: Take): string {
  return take
    .map((step, index) => {
      const key = NOTES[step.note]?.key ?? "";
      const units = Math.round(step.delay / GAP_STEP_MS);
      return index === 0 || units === 0 ? key : `${key}${units}`;
    })
    .join("");
}

/** The take of a code, or `null` when it is not one this site wrote (unknown keys, too long, gaps out of range). */
export function decodeTake(code: string): Take | null {
  const normalized = code.trim().toLowerCase();
  if (!CODE_PATTERN.test(normalized)) return null;

  const steps: Step[] = [];
  for (const [, key = "", digits = ""] of normalized.matchAll(TOKEN_PATTERN)) {
    const note = noteForKey(key);
    const units = digits === "" ? 0 : Number(digits);
    if (note === null || units > MAX_UNITS) return null;
    steps.push({ note, delay: steps.length === 0 ? 0 : units * GAP_STEP_MS });
  }
  return steps;
}

export type HashTake =
  | { readonly status: "none" }
  | { readonly status: "invalid" }
  | { readonly status: "ok"; readonly take: Take };

/**
 * What a URL fragment carries. A fragment without the take parameter (such as the skip link's `#contenido`) is
 * `none`; a take parameter that does not decode is `invalid`.
 */
export function takeFromHash(hash: string): HashTake {
  const fragment = hash.startsWith("#") ? hash.slice(1) : hash;
  if (fragment === "") return { status: "none" };
  const params = new URLSearchParams(fragment);
  const code = params.get(TAKE_PARAM);
  if (code === null) return { status: "none" };
  const take = decodeTake(code);
  return take ? { status: "ok", take } : { status: "invalid" };
}

/** Absolute address that replays a take: `https://site/#r=as25`. */
export function takeUrl(origin: string, take: Take): string {
  const url = new URL("/", origin);
  url.hash = `${TAKE_PARAM}=${encodeTake(take)}`;
  return url.href;
}

/** What goes with the link: an invitation to answer with another rhythm. */
export const SHARE_TEXT = [
  "🎶 ¡Te mando un ritmo que hice en esta marimba virtual!",
  "",
  "Escuchalo y respondeme con el tuyo. 🇨🇷",
].join("\n");

/** The WhatsApp message, with the link on its own line so the chat turns it into a preview. */
export function shareMessage(url: string): string {
  return `${SHARE_TEXT}\n\n${url}`;
}
