"use client";

import { Play, Square, Trash2, Volume2, VolumeX, X } from "lucide-react";
import {
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import { MarimbaEngine } from "@/audio/marimba-engine";
import { startPlayback } from "@/audio/playback";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { IconButton } from "@/components/ui/icon-button";
import type { NoteIndex } from "@/domain/notes";
import { takeFromHash } from "@/domain/share-code";
import { EMPTY_RECORDER, recordHit, type Take } from "@/domain/take";
import { MarimbaInstrument, type InstrumentHandle } from "./marimba-instrument";
import { ShareActions } from "./share-actions";
import { TakeTimeline } from "./take-timeline";

/** The take the person is recording, and the shared link it replaced, if any. */
interface OwnTake {
  readonly recorder: typeof EMPTY_RECORDER;
  readonly replaced: string | null;
}

interface Replay {
  readonly take: Take;
  readonly index: number | null;
}

const subscribeToHash = (onChange: () => void) => {
  window.addEventListener("hashchange", onChange);
  return () => window.removeEventListener("hashchange", onChange);
};
const readHash = () => window.location.hash;
/** The prerender has no fragment: it shows the empty marimba, and the client reads the link once hydrated. */
const noHash = () => "";

/** Drops a shared take from the address bar, without a history entry, and lets the page know. */
function clearHash() {
  const { pathname, search } = window.location;
  window.history.replaceState(null, "", `${pathname}${search}`);
  window.dispatchEvent(new HashChangeEvent("hashchange"));
}

/** Gestures that can start audio: a press only creates the context on phones, the release starts it. */
const UNLOCK_EVENTS = ["pointerup", "touchend", "keydown", "click"] as const;

/**
 * The instrument and its memory: what is played is heard at once and recorded (the last 16 hits); a replay or a
 * shared link only plays, it never records.
 */
export function MarimbaApp() {
  const [engine] = useState(() => new MarimbaEngine());
  const instrument = useRef<InstrumentHandle>(null);
  const replayHandle = useRef<{ stop(): void } | null>(null);

  const hash = useSyncExternalStore(subscribeToHash, readHash, noHash);
  const link = useMemo(() => takeFromHash(hash), [hash]);
  const [own, setOwn] = useState<OwnTake | null>(null);
  const [replay, setReplay] = useState<Replay | null>(null);
  const [volume, setVolume] = useState(0.8);
  const [muted, setMuted] = useState(false);

  const received = link.status === "ok" && own?.replaced !== hash;
  const take: Take = received ? link.take : (own?.recorder.take ?? []);
  const empty = take.length === 0;

  useEffect(() => {
    const resume = () => engine.resumeIfSuspended();
    for (const type of UNLOCK_EVENTS) {
      window.addEventListener(type, resume, { capture: true, passive: true });
    }
    return () => {
      for (const type of UNLOCK_EVENTS) {
        window.removeEventListener(type, resume, { capture: true });
      }
      replayHandle.current?.stop();
      engine.dispose();
    };
  }, [engine]);

  const stopReplay = () => {
    replayHandle.current?.stop();
    replayHandle.current = null;
    setReplay(null);
  };

  const strike = (note: NoteIndex) => {
    engine.strike(note);
    const at = performance.now();
    const shared = link.status === "ok" ? hash : null;
    setOwn((current) => {
      // Playing over a received take starts the answer from scratch.
      const fresh =
        current === null || (shared !== null && current.replaced !== shared);
      return {
        recorder: recordHit(
          fresh ? EMPTY_RECORDER : current.recorder,
          note,
          at,
        ),
        replaced: shared ?? current?.replaced ?? null,
      };
    });
    if (link.status !== "none") clearHash();
  };

  const play = () => {
    replayHandle.current?.stop();
    const snapshot = take;
    setReplay({ take: snapshot, index: null });
    replayHandle.current = startPlayback(engine, snapshot, {
      onStep: (index, note) => {
        instrument.current?.flash(note);
        setReplay({ take: snapshot, index });
      },
      onEnd: () => {
        replayHandle.current = null;
        setReplay(null);
      },
    });
  };

  const clear = () => {
    stopReplay();
    setOwn((current) => ({
      recorder: EMPTY_RECORDER,
      replaced: link.status === "ok" ? hash : (current?.replaced ?? null),
    }));
    if (link.status !== "none") clearHash();
  };

  const changeVolume = (value: number) => {
    setVolume(value);
    engine.setVolume(value);
    if (muted && value > 0) {
      setMuted(false);
      engine.setMuted(false);
    }
  };

  const toggleMute = () => {
    setMuted(!muted);
    engine.setMuted(!muted);
  };

  const playing = replay !== null;
  const activeIndex = replay?.take === take ? replay.index : null;

  return (
    <div className="marimba-app">
      <div className="marimba-stage">
        <MarimbaInstrument ref={instrument} onStrike={strike} />
      </div>

      <div className="mx-auto mt-8 grid w-full max-w-3xl gap-5 sm:mt-10">
        {link.status === "invalid" ? (
          <Alert tone="warning" title="Ese enlace no trae un ritmo válido">
            <p>La marimba igual está lista: tocá y creá el tuyo.</p>
            <Button
              variant="ghost"
              className="mt-1 -ml-3 min-h-9 px-3 text-sm"
              onClick={clearHash}
            >
              <X aria-hidden />
              Cerrar aviso
            </Button>
          </Alert>
        ) : null}
        {received ? (
          <p className="received-note" role="status">
            Te mandaron un ritmo de {take.length}{" "}
            {take.length === 1 ? "golpe" : "golpes"}. Escuchalo y respondé con
            el tuyo.
          </p>
        ) : null}

        <TakeTimeline
          take={take}
          activeIndex={activeIndex}
          source={received ? "received" : "own"}
        />

        <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-3">
          <div
            role="group"
            aria-label="Reproducción"
            className="flex flex-wrap gap-2"
          >
            <Button onClick={play} disabled={empty}>
              <Play aria-hidden />
              {received ? "Escuchar" : "Repetir"}
            </Button>
            <Button
              variant="secondary"
              onClick={stopReplay}
              disabled={!playing}
            >
              <Square aria-hidden />
              Detener
            </Button>
            <Button variant="ghost" onClick={clear} disabled={empty}>
              <Trash2 aria-hidden />
              Borrar
            </Button>
          </div>
          <div className="flex items-center gap-1">
            <IconButton
              label={muted ? "Activar el sonido" : "Silenciar"}
              aria-pressed={muted}
              onClick={toggleMute}
            >
              {muted || volume === 0 ? <VolumeX /> : <Volume2 />}
            </IconButton>
            <input
              type="range"
              min={0}
              max={100}
              step={5}
              value={muted ? 0 : Math.round(volume * 100)}
              onChange={(event) =>
                changeVolume(Number(event.currentTarget.value) / 100)
              }
              aria-label="Volumen"
              className="marimba-volume"
            />
          </div>
        </div>

        <ShareActions take={take} />
      </div>
    </div>
  );
}
