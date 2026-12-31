import { describe, expect, test, vi } from "vitest";
import type { Take } from "@/domain/take";
import {
  startPlayback,
  type FrameScheduler,
  type PlaybackEngine,
} from "./playback";

const take: Take = [
  { note: 0, delay: 0 },
  { note: 2, delay: 250 },
  { note: 4, delay: 0 },
  { note: 7, delay: 500 },
];

function fakeEngine(running = true) {
  const engine = {
    currentTime: 10,
    latency: 0.02,
    unlock: vi.fn(() => Promise.resolve(running)),
    strikeAt: vi.fn(),
    silence: vi.fn(),
  } satisfies PlaybackEngine;
  return engine;
}

function manualFrames() {
  let queued: (() => void) | null = null;
  const frames: FrameScheduler = {
    request: (callback) => {
      queued = callback;
      return 1;
    },
    cancel: vi.fn(() => {
      queued = null;
    }),
  };
  return {
    frames,
    run() {
      const callback = queued;
      queued = null;
      callback?.();
    },
  };
}

describe("startPlayback", () => {
  test("schedules every hit on the audio clock with the original gaps", async () => {
    const engine = fakeEngine();
    const { frames } = manualFrames();
    startPlayback(engine, take, { onStep: vi.fn(), onEnd: vi.fn() }, frames);
    await vi.waitFor(() => expect(engine.strikeAt).toHaveBeenCalledTimes(4));
    const times = engine.strikeAt.mock.calls.map(([, when]) => when);
    expect(times[0]).toBeCloseTo(10.08);
    expect(times.map((when) => when - (times[0] ?? 0))).toEqual([
      0,
      expect.closeTo(0.25),
      expect.closeTo(0.25),
      expect.closeTo(0.75),
    ]);
    expect(engine.strikeAt.mock.calls.map(([note]) => note)).toEqual([
      0, 2, 4, 7,
    ]);
  });

  test("lights each step when it is heard, then ends", async () => {
    const engine = fakeEngine();
    const { frames, run } = manualFrames();
    const onStep = vi.fn();
    const onEnd = vi.fn();
    startPlayback(engine, take, { onStep, onEnd }, frames);
    await vi.waitFor(() => expect(engine.strikeAt).toHaveBeenCalled());

    run();
    expect(onStep).not.toHaveBeenCalled();
    engine.currentTime = 10.11;
    run();
    expect(onStep).toHaveBeenCalledWith(0, 0);
    engine.currentTime = 10.36;
    run();
    expect(onStep.mock.calls.map(([index]) => index)).toEqual([0, 1, 2]);
    engine.currentTime = 11;
    run();
    expect(onStep).toHaveBeenCalledTimes(4);
    expect(onEnd).not.toHaveBeenCalled();
    engine.currentTime = 12;
    run();
    expect(onEnd).toHaveBeenCalledTimes(1);
  });

  test("stop silences the engine and ends nothing else", async () => {
    const engine = fakeEngine();
    const { frames, run } = manualFrames();
    const onEnd = vi.fn();
    const playback = startPlayback(
      engine,
      take,
      { onStep: vi.fn(), onEnd },
      frames,
    );
    await vi.waitFor(() => expect(engine.strikeAt).toHaveBeenCalled());
    playback.stop();
    playback.stop();
    run();
    expect(engine.silence).toHaveBeenCalledTimes(1);
    expect(frames.cancel).toHaveBeenCalledTimes(1);
    expect(onEnd).not.toHaveBeenCalled();
  });

  test("stopping before audio starts schedules nothing", async () => {
    const engine = fakeEngine();
    const playback = startPlayback(engine, take, {
      onStep: vi.fn(),
      onEnd: vi.fn(),
    });
    playback.stop();
    await Promise.resolve();
    await Promise.resolve();
    expect(engine.strikeAt).not.toHaveBeenCalled();
  });

  test("ends at once when audio cannot start or the take is empty", async () => {
    const blocked = fakeEngine(false);
    const onEnd = vi.fn();
    startPlayback(blocked, take, { onStep: vi.fn(), onEnd });
    await vi.waitFor(() => expect(onEnd).toHaveBeenCalledTimes(1));

    const empty = fakeEngine();
    const onEmptyEnd = vi.fn();
    startPlayback(empty, [], { onStep: vi.fn(), onEnd: onEmptyEnd });
    await vi.waitFor(() => expect(onEmptyEnd).toHaveBeenCalledTimes(1));
    expect(empty.strikeAt).not.toHaveBeenCalled();
  });

  test("uses animation frames by default", async () => {
    const request = vi
      .spyOn(window, "requestAnimationFrame")
      .mockReturnValue(7);
    const cancel = vi
      .spyOn(window, "cancelAnimationFrame")
      .mockImplementation(() => undefined);
    const engine = fakeEngine();
    const playback = startPlayback(engine, take, {
      onStep: vi.fn(),
      onEnd: vi.fn(),
    });
    await vi.waitFor(() => expect(request).toHaveBeenCalled());
    playback.stop();
    expect(cancel).toHaveBeenCalledWith(7);
    request.mockRestore();
    cancel.mockRestore();
  });
});
