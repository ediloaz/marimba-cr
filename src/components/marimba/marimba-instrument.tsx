"use client";

import {
  useCallback,
  useEffect,
  useEffectEvent,
  useImperativeHandle,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent as ReactKeyboardEvent,
  type PointerEvent as ReactPointerEvent,
  type Ref,
} from "react";
import {
  NOTES,
  isNoteIndex,
  noteForKey,
  notesBetween,
  type NoteIndex,
} from "@/domain/notes";
import { noteHue } from "./note-colors";

export interface InstrumentHandle {
  /** Lights a bar as if it had been struck, for replays. */
  flash(note: NoteIndex): void;
}

export interface MarimbaInstrumentProps {
  /** A person struck a bar: with a finger, the mouse or a key. */
  onStrike(note: NoteIndex): void;
  ref?: Ref<InstrumentHandle>;
}

interface Point {
  readonly x: number;
  readonly y: number;
}

/** The highest bar is this much shorter than the lowest, and its tube this much shorter than the lowest tube. */
const BAR_TAPER = 0.3;
const TUBE_TAPER = 0.5;
const LAST = NOTES.length - 1;

const barLength = (index: number) => 1 - (BAR_TAPER * index) / LAST;
const tubeLength = (index: number) => 1 - (TUBE_TAPER * index) / LAST;

/**
 * The cords run through the nodes of every bar, at 22 % and 78 % of its length. With centered bars that taper
 * evenly they are two straight lines; these are their heights at the left and right edges, in % of the bar area.
 */
function cordLine(position: "top" | "bottom") {
  const edge = (index: number) => {
    const length = barLength(index);
    return position === "top" ? 50 - 28 * length : 50 + 28 * length;
  };
  return { y1: edge(-0.5), y2: edge(LAST + 0.5) };
}

const TOP_CORD = cordLine("top");
const BOTTOM_CORD = cordLine("bottom");

function isEditable(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  return (
    target.isContentEditable ||
    ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName)
  );
}

function reducedMotion(): boolean {
  return window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
}

function noteOf(element: Element | null | undefined): NoteIndex | null {
  const bar = element?.closest<HTMLElement>("[data-note]");
  const note = bar ? Number(bar.dataset.note) : null;
  return isNoteIndex(note) ? note : null;
}

/**
 * Eight bars on a frame with their resonators. Every finger is tracked on its own, so two fingers sound two notes,
 * and sliding a finger (or the pressed mouse) across the bars strikes each one it enters.
 */
export function MarimbaInstrument({ onStrike, ref }: MarimbaInstrumentProps) {
  const barsRef = useRef<HTMLDivElement>(null);
  const tubesRef = useRef<HTMLDivElement>(null);
  /** The bar under each pointer that is down, or `null` between bars. */
  const pointers = useRef(new Map<number, NoteIndex | null>());
  const [focusable, setFocusable] = useState<NoteIndex>(0);

  const animate = useCallback((note: NoteIndex, point?: Point) => {
    const area = barsRef.current;
    const bar = area?.querySelector<HTMLElement>(`[data-note="${note}"]`);
    if (!area || !bar || typeof bar.animate !== "function") return;

    const box = bar.getBoundingClientRect();
    const x = point ? point.x - box.left : box.width / 2;
    const y = point ? point.y - box.top : box.height * 0.45;
    const flash = bar.querySelector<HTMLElement>("[data-flash]");
    flash?.style.setProperty("--x", `${x}px`);
    flash?.style.setProperty("--y", `${y}px`);
    flash?.animate([{ opacity: 0.95 }, { opacity: 0 }], {
      duration: 560,
      easing: "cubic-bezier(0.2, 0.7, 0.3, 1)",
    });
    tubesRef.current
      ?.querySelector<HTMLElement>(`[data-tube="${note}"]`)
      ?.animate([{ filter: "brightness(1.4)" }, { filter: "brightness(1)" }], {
        duration: 700,
        easing: "ease-out",
      });
    if (reducedMotion()) return;

    // Pushed down by the mallet, then a few fading wobbles.
    bar.animate(
      [
        { transform: "translate(0, 0)" },
        { transform: "translate(0.7px, 3px) scaleY(0.994)" },
        { transform: "translate(-0.6px, 0.6px)" },
        { transform: "translate(0.35px, -0.3px)" },
        { transform: "translate(-0.15px, 0)" },
        { transform: "translate(0, 0)" },
      ],
      { duration: 360, easing: "cubic-bezier(0.2, 0.6, 0.3, 1)" },
    );

    const areaBox = area.getBoundingClientRect();
    const ring = document.createElement("span");
    ring.className = "marimba-ripple";
    ring.setAttribute("aria-hidden", "true");
    ring.style.left = `${box.left - areaBox.left + x}px`;
    ring.style.top = `${box.top - areaBox.top + y}px`;
    ring.style.width = `${Math.max(box.width * 2.8, 96)}px`;
    area.append(ring);
    const wave = ring.animate(
      [
        { transform: "translate(-50%, -50%) scale(0.12)", opacity: 0.9 },
        { transform: "translate(-50%, -50%) scale(1)", opacity: 0 },
      ],
      { duration: 760, easing: "cubic-bezier(0.15, 0.6, 0.3, 1)" },
    );
    wave.onfinish = () => ring.remove();
  }, []);

  useImperativeHandle(ref, () => ({ flash: (note) => animate(note) }), [
    animate,
  ]);

  const strike = (note: NoteIndex, point?: Point) => {
    onStrike(note);
    animate(note, point);
  };

  const onKey = useEffectEvent((note: NoteIndex) => strike(note));

  // The home row plays anywhere on the page, except while typing in a field. A held key sounds once.
  useEffect(() => {
    const held = new Set<string>();
    const down = (event: KeyboardEvent) => {
      if (event.repeat || event.ctrlKey || event.metaKey || event.altKey) {
        return;
      }
      if (isEditable(event.target)) return;
      const note = noteForKey(event.key);
      const key = event.key.toLowerCase();
      if (note === null || held.has(key)) return;
      held.add(key);
      event.preventDefault();
      onKey(note);
    };
    const up = (event: KeyboardEvent) => held.delete(event.key.toLowerCase());
    const reset = () => held.clear();
    window.addEventListener("keydown", down);
    window.addEventListener("keyup", up);
    window.addEventListener("blur", reset);
    return () => {
      window.removeEventListener("keydown", down);
      window.removeEventListener("keyup", up);
      window.removeEventListener("blur", reset);
    };
  }, []);

  const barAt = (x: number, y: number): NoteIndex | null => {
    const element = document.elementFromPoint?.(x, y);
    if (!element || !barsRef.current?.contains(element)) return null;
    return noteOf(element);
  };

  const onPointerDown = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (event.pointerType === "mouse" && event.button !== 0) return;
    // No text selection, no focus ring jumping around, no emulated mouse events after a touch.
    event.preventDefault();
    try {
      // Every move of this pointer comes here, even off the bars, and its release always ends the gesture.
      event.currentTarget.setPointerCapture(event.pointerId);
    } catch {
      // A pointer that is no longer active cannot be captured; elementFromPoint still follows it.
    }
    const note = noteOf(event.target as Element);
    pointers.current.set(event.pointerId, note);
    if (note !== null) strike(note, { x: event.clientX, y: event.clientY });
  };

  const onPointerMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    const active = pointers.current;
    if (!active.has(event.pointerId)) return;
    if (event.pointerType === "mouse" && event.buttons === 0) {
      active.delete(event.pointerId);
      return;
    }
    const note = barAt(event.clientX, event.clientY);
    const previous = active.get(event.pointerId) ?? null;
    if (note === previous) return;
    active.set(event.pointerId, note);
    if (note === null) return;
    // A fast swipe can skip a bar between two events: a real glissando sounds every bar it crosses.
    if (previous !== null) {
      for (const crossed of notesBetween(previous, note)) strike(crossed);
    }
    strike(note, { x: event.clientX, y: event.clientY });
  };

  const onPointerEnd = (event: ReactPointerEvent<HTMLDivElement>) => {
    pointers.current.delete(event.pointerId);
  };

  // Taking the capture from the bar fires this on the bar too: only the area losing it ends the gesture.
  const onLostCapture = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (event.target === event.currentTarget) onPointerEnd(event);
  };

  const focusBar = (note: NoteIndex) => {
    barsRef.current
      ?.querySelector<HTMLButtonElement>(`[data-note="${note}"]`)
      ?.focus();
  };

  const onBarKeyDown = (
    event: ReactKeyboardEvent<HTMLButtonElement>,
    note: NoteIndex,
  ) => {
    const moves: Record<string, number> = {
      ArrowRight: note + 1,
      ArrowUp: note + 1,
      ArrowLeft: note - 1,
      ArrowDown: note - 1,
      Home: 0,
      End: LAST,
    };
    const target = moves[event.key];
    if (target === undefined) return;
    event.preventDefault();
    if (isNoteIndex(target)) focusBar(target);
  };

  return (
    <div className="marimba">
      <div
        ref={barsRef}
        role="group"
        aria-label="Láminas de la marimba"
        className="marimba-bars"
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerEnd}
        onPointerCancel={onPointerEnd}
        onLostPointerCapture={onLostCapture}
        onContextMenu={(event) => event.preventDefault()}
      >
        <svg
          aria-hidden
          className="marimba-cords"
          viewBox="0 0 100 100"
          preserveAspectRatio="none"
        >
          <line x1="0" x2="100" y1={TOP_CORD.y1} y2={TOP_CORD.y2} />
          <line x1="0" x2="100" y1={BOTTOM_CORD.y1} y2={BOTTOM_CORD.y2} />
        </svg>
        {NOTES.map((note) => {
          const key = note.key.toUpperCase();
          return (
            <button
              key={note.index}
              type="button"
              data-note={note.index}
              className="marimba-bar"
              style={
                {
                  "--length": barLength(note.index),
                  "--hue": noteHue(note.index),
                  "--grain-x": `${note.index * 37}px`,
                } as CSSProperties
              }
              tabIndex={focusable === note.index ? 0 : -1}
              aria-label={`${note.name} ${note.octave}, tecla ${key}`}
              aria-keyshortcuts={key}
              onFocus={() => setFocusable(note.index)}
              onKeyDown={(event) => onBarKeyDown(event, note.index)}
              // Enter and Space click without a pointer (`detail` 0); pointers already sounded on press.
              onClick={(event) => {
                if (event.detail === 0) strike(note.index);
              }}
            >
              <span aria-hidden data-flash className="marimba-flash" />
              <span aria-hidden className="marimba-node marimba-node-top" />
              <span aria-hidden className="marimba-node marimba-node-bottom" />
              <span aria-hidden className="marimba-label">
                <span className="marimba-dot" />
                {note.name}
                <span className="marimba-octave">{note.octave}</span>
              </span>
              <kbd aria-hidden className="marimba-key">
                {key}
              </kbd>
            </button>
          );
        })}
      </div>
      <div aria-hidden className="marimba-rail" />
      <div aria-hidden ref={tubesRef} className="marimba-tubes">
        {NOTES.map((note) => (
          <span
            key={note.index}
            data-tube={note.index}
            className="marimba-tube"
            style={{ "--tube": tubeLength(note.index) } as CSSProperties}
          />
        ))}
      </div>
    </div>
  );
}
