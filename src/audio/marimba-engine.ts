import { NOTES, frequencyOf, type NoteIndex } from "@/domain/notes";

/**
 * A marimba voice synthesized with the Web Audio API, no samples. A struck marimba bar rings mostly at its
 * fundamental; makers tune the first overtone two octaves up (4:1) and the next one near 10:1, and both die out much
 * faster than the fundamental, which the tube below reinforces. Each hit is that: three sine partials with their own
 * decay, a short filtered noise burst for the mallet, a slightly detuned copy of the fundamental for the resonator,
 * and a small synthetic room shared by every voice.
 */

interface Partial {
  readonly ratio: number;
  readonly gain: number;
  /** Seconds to fade out. */
  readonly decay: number;
  readonly attack: number;
  /** Cents, for the slow beating of the resonator against the bar. */
  readonly detune?: number;
}

const ATTACK_S = 0.002;
/** Seconds the first gesture has to unlock audio for its note to still be worth playing. */
const PENDING_TTL_MS = 1500;
/** Older voices fade out past this many, to bound the work on slow phones. */
const MAX_VOICES = 32;
const STOP_FADE_S = 0.04;
const ROOM_SECONDS = 1.4;
const ROOM_WET = 0.16;
const VOICE_GAIN = 0.3;

/** Partials of one hit: lower bars ring longer and keep more of their overtone. */
function partialsFor(midi: number): Partial[] {
  const low = Math.min(Math.max((72 - midi) / 12, 0), 1);
  const ring = 1.5 + 0.9 * low;
  return [
    { ratio: 1, gain: 1, decay: ring, attack: ATTACK_S },
    {
      ratio: 1,
      gain: 0.32,
      decay: ring * 1.15,
      attack: 0.014,
      detune: 4,
    },
    {
      ratio: 3.98,
      gain: 0.2 + 0.12 * low,
      decay: 0.42,
      attack: ATTACK_S,
    },
    { ratio: 9.86, gain: 0.05, decay: 0.11, attack: ATTACK_S },
  ];
}

interface Voice {
  readonly sources: AudioScheduledSourceNode[];
  readonly output: GainNode;
  readonly start: number;
}

interface Chain {
  readonly context: AudioContext;
  /** Every voice goes here. */
  readonly bus: GainNode;
  /** Volume and mute. */
  readonly master: GainNode;
  readonly noise: AudioBuffer;
}

interface Pending {
  readonly note: NoteIndex;
  readonly velocity: number;
  readonly at: number;
}

type ContextFactory = () => AudioContext | null;

interface AudioSessionNavigator {
  audioSession?: { type: string };
}

interface WebkitWindow {
  webkitAudioContext?: typeof AudioContext;
}

/** The browser's context, or `null` where there is none. Plays through the iPhone's silent switch, as an app would. */
function browserContext(): AudioContext | null {
  if (typeof window === "undefined") return null;
  const Context =
    window.AudioContext ?? (window as WebkitWindow).webkitAudioContext;
  if (!Context) return null;
  const session = (navigator as AudioSessionNavigator).audioSession;
  if (session) session.type = "playback";
  return new Context({ latencyHint: "interactive" });
}

/** Decaying stereo noise: the impulse response of a small wooden room. */
function roomImpulse(context: AudioContext): AudioBuffer {
  const length = Math.round(context.sampleRate * ROOM_SECONDS);
  const impulse = context.createBuffer(2, length, context.sampleRate);
  for (let channel = 0; channel < 2; channel += 1) {
    const data = impulse.getChannelData(channel);
    for (let i = 0; i < length; i += 1) {
      data[i] = (Math.random() * 2 - 1) * (1 - i / length) ** 3.2;
    }
  }
  return impulse;
}

function noiseBurst(context: AudioContext): AudioBuffer {
  const length = Math.round(context.sampleRate * 0.04);
  const buffer = context.createBuffer(1, length, context.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < length; i += 1) data[i] = Math.random() * 2 - 1;
  return buffer;
}

export class MarimbaEngine {
  #chain: Chain | null = null;
  #voices = new Set<Voice>();
  #pending: Pending[] = [];
  #volume = 0.8;
  #muted = false;
  readonly #createContext: ContextFactory;

  constructor(createContext: ContextFactory = browserContext) {
    this.#createContext = createContext;
  }

  /** Seconds on the audio clock; 0 before the first gesture. */
  get currentTime(): number {
    return this.#chain?.context.currentTime ?? 0;
  }

  /** Seconds between scheduling a sound and hearing it. */
  get latency(): number {
    const context = this.#chain?.context;
    if (!context) return 0;
    return context.outputLatency || context.baseLatency || 0;
  }

  get running(): boolean {
    return this.#chain?.context.state === "running";
  }

  /**
   * Creates or resumes the single audio context. Call it from a user gesture: browsers only let a page start sound
   * there. Resolves `true` once audio runs.
   */
  unlock(): Promise<boolean> {
    const chain = this.#ensureChain();
    if (!chain) return Promise.resolve(false);
    const { context } = chain;
    if (context.state === "running") return Promise.resolve(true);
    return context.resume().then(
      () => {
        const running = this.running;
        if (running) this.#flushPending();
        return running;
      },
      () => false,
    );
  }

  /** Resumes a context that a gesture created but could not start (touch starts audio on release, not on press). */
  resumeIfSuspended(): void {
    if (this.#chain && !this.running) void this.unlock();
  }

  /**
   * A hit now. Before audio is unlocked the hit waits and plays once, as soon as the browser allows it, so the
   * first touch always sounds exactly one note.
   */
  strike(note: NoteIndex, velocity = 1): void {
    const chain = this.#ensureChain();
    if (!chain) return;
    if (chain.context.state === "running") {
      this.#voice(chain, note, chain.context.currentTime, velocity);
      return;
    }
    this.#pending.push({ note, velocity, at: performance.now() });
    void this.unlock();
  }

  /** A hit at a time of the audio clock, for replays. Ignored until audio runs. */
  strikeAt(note: NoteIndex, when: number, velocity = 1): void {
    const chain = this.#chain;
    if (!chain || chain.context.state !== "running") return;
    this.#voice(
      chain,
      note,
      Math.max(when, chain.context.currentTime),
      velocity,
    );
  }

  /** Fades out what sounds and cancels what was scheduled. */
  silence(): void {
    const chain = this.#chain;
    this.#pending = [];
    if (!chain) return;
    const now = chain.context.currentTime;
    for (const voice of this.#voices) {
      if (voice.start > now) {
        for (const source of voice.sources) source.stop(now);
        voice.output.disconnect();
        this.#voices.delete(voice);
      } else {
        this.#fade(voice, now);
      }
    }
  }

  /** 0 to 1. */
  setVolume(volume: number): void {
    this.#volume = Math.min(Math.max(volume, 0), 1);
    this.#applyVolume();
  }

  setMuted(muted: boolean): void {
    this.#muted = muted;
    this.#applyVolume();
  }

  /** Releases the audio context; the next gesture creates a new one. */
  dispose(): void {
    const chain = this.#chain;
    this.#chain = null;
    this.#voices.clear();
    this.#pending = [];
    if (chain && chain.context.state !== "closed") {
      void chain.context.close().catch(() => undefined);
    }
  }

  #ensureChain(): Chain | null {
    if (this.#chain) return this.#chain;
    const context = this.#createContext();
    if (!context) return null;

    const master = context.createGain();
    master.gain.value = this.#muted ? 0 : this.#volume;
    const limiter = context.createDynamicsCompressor();
    limiter.threshold.value = -10;
    limiter.knee.value = 8;
    limiter.ratio.value = 6;
    limiter.attack.value = 0.003;
    limiter.release.value = 0.2;

    const bus = context.createGain();
    const room = context.createConvolver();
    room.buffer = roomImpulse(context);
    const wet = context.createGain();
    wet.gain.value = ROOM_WET;

    bus.connect(limiter);
    bus.connect(room);
    room.connect(wet);
    wet.connect(limiter);
    limiter.connect(master);
    master.connect(context.destination);

    context.addEventListener("statechange", () => {
      if (context.state === "running") this.#flushPending();
    });

    this.#chain = { context, bus, master, noise: noiseBurst(context) };
    return this.#chain;
  }

  #flushPending(): void {
    const chain = this.#chain;
    const pending = this.#pending;
    this.#pending = [];
    if (!chain) return;
    const now = performance.now();
    for (const hit of pending) {
      if (now - hit.at <= PENDING_TTL_MS) {
        this.#voice(chain, hit.note, chain.context.currentTime, hit.velocity);
      }
    }
  }

  #applyVolume(): void {
    const chain = this.#chain;
    if (!chain) return;
    chain.master.gain.setTargetAtTime(
      this.#muted ? 0 : this.#volume,
      chain.context.currentTime,
      0.015,
    );
  }

  #voice(chain: Chain, note: NoteIndex, when: number, velocity: number): void {
    const { context, bus, noise } = chain;
    const midi = NOTES[note]?.midi;
    if (midi === undefined) return;
    const frequency = frequencyOf(midi);
    // A real hand never strikes twice with the same force.
    const level = VOICE_GAIN * velocity * (0.94 + Math.random() * 0.06);

    const output = context.createGain();
    output.gain.value = level;
    // The mallet brightens the attack; the bar mellows as it rings.
    const tone = context.createBiquadFilter();
    tone.type = "lowpass";
    tone.Q.value = 0.4;
    tone.frequency.setValueAtTime(Math.min(frequency * 14, 9000), when);
    tone.frequency.exponentialRampToValueAtTime(
      Math.min(frequency * 4, 4000),
      when + 0.35,
    );
    tone.connect(output);
    output.connect(bus);

    const sources: AudioScheduledSourceNode[] = [];
    let longest: { source: AudioScheduledSourceNode; stop: number } | null =
      null;
    for (const partial of partialsFor(midi)) {
      const oscillator = context.createOscillator();
      oscillator.type = "sine";
      oscillator.frequency.value = frequency * partial.ratio;
      if (partial.detune) oscillator.detune.value = partial.detune;
      const envelope = context.createGain();
      envelope.gain.setValueAtTime(0.0001, when);
      envelope.gain.linearRampToValueAtTime(
        partial.gain,
        when + partial.attack,
      );
      envelope.gain.exponentialRampToValueAtTime(
        0.0001,
        when + partial.attack + partial.decay,
      );
      oscillator.connect(envelope);
      envelope.connect(tone);
      const stop = when + partial.attack + partial.decay + 0.05;
      oscillator.start(when);
      oscillator.stop(stop);
      if (!longest || stop > longest.stop) {
        longest = { source: oscillator, stop };
      }
      sources.push(oscillator);
    }

    const mallet = context.createBufferSource();
    mallet.buffer = noise;
    const malletTone = context.createBiquadFilter();
    malletTone.type = "bandpass";
    malletTone.frequency.value = Math.min(frequency * 3, 2400);
    malletTone.Q.value = 0.9;
    const malletEnvelope = context.createGain();
    malletEnvelope.gain.setValueAtTime(0.18, when);
    malletEnvelope.gain.exponentialRampToValueAtTime(0.0001, when + 0.03);
    mallet.connect(malletTone);
    malletTone.connect(malletEnvelope);
    malletEnvelope.connect(output);
    mallet.start(when);
    mallet.stop(when + 0.04);
    sources.push(mallet);

    const voice: Voice = { sources, output, start: when };
    this.#voices.add(voice);
    // The longest partial ends last: then the whole voice can go.
    if (longest) {
      longest.source.onended = () => {
        output.disconnect();
        this.#voices.delete(voice);
      };
    }
    this.#limitVoices(context.currentTime);
  }

  #limitVoices(now: number): void {
    if (this.#voices.size <= MAX_VOICES) return;
    const oldest = this.#voices.values().next().value;
    if (oldest) {
      this.#fade(oldest, now);
      this.#voices.delete(oldest);
    }
  }

  #fade(voice: Voice, now: number): void {
    const { gain } = voice.output;
    gain.cancelScheduledValues(now);
    gain.setTargetAtTime(0, now, STOP_FADE_S / 3);
    for (const source of voice.sources) source.stop(now + STOP_FADE_S * 2);
  }
}
