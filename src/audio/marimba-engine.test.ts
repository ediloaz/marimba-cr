import { afterEach, describe, expect, test, vi } from "vitest";
import { MarimbaEngine } from "./marimba-engine";

class FakeParam {
  value = 0;
  setValueAtTime = vi.fn((value: number) => {
    this.value = value;
    return this;
  });
  linearRampToValueAtTime = vi.fn(() => this);
  exponentialRampToValueAtTime = vi.fn(() => this);
  setTargetAtTime = vi.fn((value: number) => {
    this.value = value;
    return this;
  });
  cancelScheduledValues = vi.fn(() => this);
}

class FakeNode {
  connect = vi.fn();
  disconnect = vi.fn();
}

class FakeSource extends FakeNode {
  frequency = new FakeParam();
  detune = new FakeParam();
  type = "sine";
  buffer: unknown = null;
  onended: (() => void) | null = null;
  start = vi.fn();
  stop = vi.fn();
}

class FakeContext {
  state: AudioContextState = "running";
  currentTime = 1;
  sampleRate = 8000;
  outputLatency = 0.02;
  baseLatency = 0.01;
  destination = new FakeNode();
  sources: FakeSource[] = [];
  gains: (FakeNode & { gain: FakeParam })[] = [];
  listeners: (() => void)[] = [];
  resume = vi.fn(() => {
    this.state = "running";
    return Promise.resolve();
  });
  close = vi.fn(() => {
    this.state = "closed";
    return Promise.resolve();
  });
  addEventListener(_: string, listener: () => void) {
    this.listeners.push(listener);
  }
  createGain() {
    const node = Object.assign(new FakeNode(), { gain: new FakeParam() });
    this.gains.push(node);
    return node;
  }
  createDynamicsCompressor() {
    return Object.assign(new FakeNode(), {
      threshold: new FakeParam(),
      knee: new FakeParam(),
      ratio: new FakeParam(),
      attack: new FakeParam(),
      release: new FakeParam(),
    });
  }
  createConvolver() {
    return Object.assign(new FakeNode(), { buffer: null });
  }
  createBiquadFilter() {
    return Object.assign(new FakeNode(), {
      type: "lowpass",
      Q: new FakeParam(),
      frequency: new FakeParam(),
    });
  }
  createBuffer(channels: number, length: number) {
    const data = Array.from(
      { length: channels },
      () => new Float32Array(length),
    );
    return { getChannelData: (channel: number) => data[channel] };
  }
  createOscillator() {
    const source = new FakeSource();
    this.sources.push(source);
    return source;
  }
  createBufferSource() {
    const source = new FakeSource();
    this.sources.push(source);
    return source;
  }
}

function setup(state: AudioContextState = "running") {
  const context = new FakeContext();
  context.state = state;
  const factory = vi.fn(() => context as unknown as AudioContext);
  return { context, factory, engine: new MarimbaEngine(factory) };
}

const oscillators = (context: FakeContext) =>
  context.sources.filter((source) => source.buffer === null);

afterEach(() => {
  vi.useRealTimers();
});

describe("MarimbaEngine", () => {
  test("creates nothing until the first hit, then a single context", () => {
    const { factory, engine } = setup();
    expect(factory).not.toHaveBeenCalled();
    expect(engine.currentTime).toBe(0);
    expect(engine.latency).toBe(0);
    engine.strike(0);
    engine.strike(4);
    expect(factory).toHaveBeenCalledTimes(1);
    expect(engine.currentTime).toBe(1);
    expect(engine.latency).toBe(0.02);
  });

  test("a hit is four tuned sine partials and a mallet noise", () => {
    const { context, engine } = setup();
    engine.strike(5);
    const sines = oscillators(context);
    expect(sines).toHaveLength(4);
    expect(sines.map((source) => source.frequency.value)).toEqual([
      440,
      440,
      expect.closeTo(1751.2, 1),
      expect.closeTo(4338.4, 1),
    ]);
    expect(sines[1]?.detune.value).toBe(4);
    expect(context.sources.filter((source) => source.buffer)).toHaveLength(1);
    expect(
      context.sources.every((source) => source.start.mock.calls[0]?.[0] === 1),
    ).toBe(true);
  });

  test("a hit before audio is unlocked plays once, when it is", async () => {
    const { context, engine } = setup("suspended");
    let resolveResume: () => void = () => undefined;
    context.resume.mockImplementation(
      () =>
        new Promise<void>((resolve) => {
          resolveResume = () => {
            context.state = "running";
            resolve();
          };
        }),
    );
    engine.strike(2);
    expect(context.sources).toHaveLength(0);
    expect(engine.running).toBe(false);

    resolveResume();
    await vi.waitFor(() => expect(oscillators(context)).toHaveLength(4));
    for (const listener of context.listeners) listener();
    engine.resumeIfSuspended();
    await Promise.resolve();
    expect(oscillators(context)).toHaveLength(4);
  });

  test("a queued hit that waited too long is dropped", async () => {
    const { context, engine } = setup("suspended");
    context.resume.mockImplementation(() => Promise.resolve());
    const now = vi.spyOn(performance, "now").mockReturnValue(0);
    engine.strike(1);
    now.mockReturnValue(5000);
    context.state = "running";
    for (const listener of context.listeners) listener();
    expect(context.sources).toHaveLength(0);
    now.mockRestore();
  });

  test("unlock reports whether audio could start", async () => {
    const blocked = setup("suspended");
    blocked.context.resume.mockImplementation(() =>
      Promise.reject(new Error("no")),
    );
    await expect(blocked.engine.unlock()).resolves.toBe(false);

    const ok = setup("suspended");
    await expect(ok.engine.unlock()).resolves.toBe(true);
    await expect(ok.engine.unlock()).resolves.toBe(true);
    expect(ok.context.resume).toHaveBeenCalledTimes(1);
  });

  test("without Web Audio nothing breaks", async () => {
    const engine = new MarimbaEngine(() => null);
    engine.strike(0);
    engine.strikeAt(0, 2);
    engine.silence();
    engine.setVolume(0.5);
    engine.resumeIfSuspended();
    engine.dispose();
    await expect(engine.unlock()).resolves.toBe(false);
    expect(engine.running).toBe(false);
  });

  test("scheduled hits wait for a running context and never land in the past", () => {
    const { context, engine } = setup("suspended");
    context.resume.mockImplementation(() => new Promise(() => undefined));
    engine.strike(0);
    engine.strikeAt(1, 3);
    expect(context.sources).toHaveLength(0);

    context.state = "running";
    engine.strikeAt(1, 3);
    engine.strikeAt(2, 0.2);
    const starts = context.sources.map(
      (source) => source.start.mock.calls[0]?.[0],
    );
    expect(starts.slice(0, 5).every((time) => time === 3)).toBe(true);
    expect(starts.slice(5).every((time) => time === 1)).toBe(true);
  });

  test("silence cancels what is scheduled and fades what sounds", () => {
    const { context, engine } = setup();
    engine.strike(0);
    engine.strikeAt(3, 5);
    engine.silence();
    const [now, later] = [
      context.sources.slice(0, 5),
      context.sources.slice(5),
    ];
    expect(
      later.every((source) => source.stop.mock.calls.at(-1)?.[0] === 1),
    ).toBe(true);
    expect(
      now.every((source) => (source.stop.mock.calls.at(-1)?.[0] ?? 0) > 1),
    ).toBe(true);
  });

  test("volume and mute move the master gain", () => {
    const { context, engine } = setup();
    engine.setMuted(true);
    engine.strike(0);
    const master = context.gains[0];
    expect(master?.gain.value).toBe(0);
    engine.setMuted(false);
    expect(master?.gain.value).toBe(0.8);
    engine.setVolume(3);
    expect(master?.gain.value).toBe(1);
    engine.setVolume(-1);
    expect(master?.gain.value).toBe(0);
  });

  test("a finished voice disconnects, and the oldest fades past the limit", () => {
    const { context, engine } = setup();
    for (let i = 0; i < 33; i += 1) engine.strike(0);
    const first = context.sources[0];
    expect(first?.stop.mock.calls.length).toBeGreaterThan(1);
    for (const source of context.sources) source.onended?.();
    // Master, bus and room come first; then each voice starts with its output.
    expect(context.gains[3]?.disconnect).toHaveBeenCalled();
  });

  test("dispose closes the context and the next hit opens a new one", async () => {
    const { context, factory, engine } = setup();
    engine.strike(0);
    engine.dispose();
    expect(context.close).toHaveBeenCalledTimes(1);
    engine.dispose();
    engine.strike(0);
    expect(factory).toHaveBeenCalledTimes(2);
  });
});
