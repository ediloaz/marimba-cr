import type { CSSProperties } from "react";
import { NOTES, noteLabel } from "@/domain/notes";
import { MAX_HITS, stepOffsets, takeDuration, type Take } from "@/domain/take";
import { noteHue } from "./note-colors";

export interface TakeTimelineProps {
  take: Take;
  /** The step being heard during a replay. */
  activeIndex?: number | null;
  source: "own" | "received";
}

const seconds = new Intl.NumberFormat("es-CR", {
  minimumFractionDigits: 1,
  maximumFractionDigits: 1,
});

/** Spoken summary of the take, since the dots are only drawn. */
function describe(take: Take): string {
  if (take.length === 0) return "Todavía no hay golpes.";
  const notes = take.map((step) => noteLabel(step.note)).join(", ");
  return `${take.length} ${take.length === 1 ? "golpe" : "golpes"}: ${notes}.`;
}

/**
 * The last hits as a tiny piano roll: time runs to the right and each note has its own row and color, so the
 * rhythm and the melody can be read at a glance.
 */
export function TakeTimeline({
  take,
  activeIndex = null,
  source,
}: TakeTimelineProps) {
  const offsets = stepOffsets(take);
  const total = takeDuration(take);
  const title = source === "received" ? "Ritmo recibido" : "Tu ritmo";

  return (
    <figure className="take">
      <figcaption className="flex items-baseline justify-between gap-3 text-sm">
        <span className="font-semibold text-ink">{title}</span>
        <span className="text-ink-muted tabular-nums">
          {take.length} de {MAX_HITS} golpes
          {take.length > 1 ? ` · ${seconds.format(total / 1000)} s` : ""}
        </span>
      </figcaption>
      <div
        className="take-roll"
        role="img"
        aria-label={`${title}. ${describe(take)}`}
        style={{ "--rows": NOTES.length } as CSSProperties}
      >
        {take.length === 0 ? (
          <p className="take-empty">
            Tocá una lámina: acá va apareciendo tu ritmo.
          </p>
        ) : (
          take.map((step, index) => (
            <span
              // Steps have no identity of their own: the position in the take is the key.
              key={index}
              className="take-dot"
              data-active={index === activeIndex ? "" : undefined}
              style={
                {
                  "--x": total > 0 ? (offsets[index] ?? 0) / total : 0,
                  "--row": step.note,
                  "--hue": noteHue(step.note),
                } as CSSProperties
              }
            />
          ))
        )}
      </div>
    </figure>
  );
}
