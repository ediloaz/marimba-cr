import type { NoteIndex } from "@/domain/notes";
import { stepOffsets, type Take } from "@/domain/take";

/** What a replay needs from the engine: the audio clock and a way to schedule hits on it. */
export interface PlaybackEngine {
  readonly currentTime: number;
  readonly latency: number;
  unlock(): Promise<boolean>;
  strikeAt(note: NoteIndex, when: number): void;
  silence(): void;
}

export interface PlaybackCallbacks {
  /** When a step is heard, to light its bar and its mark on the timeline. */
  onStep(index: number, note: NoteIndex): void;
  /** After the last note, or at once when audio could not start. Not called after `stop`. */
  onEnd(): void;
}

export interface FrameScheduler {
  request(callback: () => void): number;
  cancel(handle: number): void;
}

/** Room for the scheduler before the first note. */
const LEAD_S = 0.08;
/** The last note keeps ringing a little before the replay counts as over. */
const TAIL_S = 0.35;

const browserFrames: FrameScheduler = {
  request: (callback) => requestAnimationFrame(callback),
  cancel: (handle) => cancelAnimationFrame(handle),
};

/**
 * Replays a take on the audio clock, so its rhythm is exact even when the page is busy: every hit is scheduled up
 * front, and an animation frame loop only follows the clock to light the bars as each note is heard.
 */
export function startPlayback(
  engine: PlaybackEngine,
  take: Take,
  callbacks: PlaybackCallbacks,
  frames: FrameScheduler = browserFrames,
): { stop(): void } {
  let stopped = false;
  let frame: number | null = null;
  const offsets = stepOffsets(take).map((ms) => ms / 1000);

  void engine.unlock().then((running) => {
    if (stopped) return;
    if (!running || take.length === 0) {
      callbacks.onEnd();
      return;
    }
    const base = engine.currentTime + LEAD_S;
    take.forEach((step, index) => {
      engine.strikeAt(step.note, base + (offsets[index] ?? 0));
    });

    let next = 0;
    const end = base + (offsets.at(-1) ?? 0) + TAIL_S;
    const tick = () => {
      if (stopped) return;
      const heard = engine.currentTime - engine.latency;
      while (next < take.length && heard >= base + (offsets[next] ?? 0)) {
        const step = take[next];
        if (step) callbacks.onStep(next, step.note);
        next += 1;
      }
      if (next >= take.length && heard >= end) {
        frame = null;
        callbacks.onEnd();
        return;
      }
      frame = frames.request(tick);
    };
    frame = frames.request(tick);
  });

  return {
    stop() {
      if (stopped) return;
      stopped = true;
      if (frame !== null) frames.cancel(frame);
      engine.silence();
    },
  };
}
