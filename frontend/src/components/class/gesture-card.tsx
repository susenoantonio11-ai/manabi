"use client";

/** Kode gestur dan ekspresi Sensei per detik, dibaca AI Worker dari videonya (docs/83). Hanya di Add Material. */
import type { RefObject } from "react";
import { Hand, Loader2, Play, RefreshCw } from "lucide-react";
import type { VideoControl } from "@/components/class/explainer-video-player";
import { EXPRESSION_CODES, GESTURE_CODES, timeText, type SenseiGestures } from "@/lib/explainer-videos";

type Tx = (key: string, vars?: Record<string, string | number>) => string;
type Span = { start: number; end: number };

/** Ekspresi yang paling lama terlihat selama rentang itu. */
function faceOf(g: SenseiGestures, s: Span) {
  const long = new Map<(typeof EXPRESSION_CODES)[number], number>();
  for (const e of g.expressions) {
    const t = Math.min(e.end, s.end) - Math.max(e.start, s.start);
    if (t > 0) long.set(e.code, (long.get(e.code) ?? 0) + t);
  }
  return [...long].sort((a, b) => b[1] - a[1])[0]?.[0] ?? null;
}

export function GestureCard({ g, vx, control, busy, onRepair }: { g: SenseiGestures | null; vx: Tx; control: RefObject<VideoControl | null>; busy: string | null; /** Siapkan versi baru dengan gerakan dari video lain (docs/95). */ onRepair: () => void }) {
  const stiff = g?.gestures.filter((s) => s.quality === "stiff") ?? [];
  const name = (code: string) => vx(`gesture.codes.${code}`);
  const Code = ({ code }: { code: string }) => (
    <span className="exs-code" title={name(code)}>
      {code}
    </span>
  );
  const Time = ({ s }: { s: Span }) => (
    <button type="button" className="mam-btn exg-time" onClick={() => control.current?.play(s.start, s.end)} aria-label={vx("gesture.play", { from: timeText(s.start), to: timeText(s.end) })}>
      <Play className="size-3.5" aria-hidden /> {timeText(s.start)} - {timeText(s.end)}
    </button>
  );
  return (
    <section className="mam-card exs-wide" aria-labelledby="exg-title" data-testid="exg" data-status={g?.status ?? "none"}>
      <header className="mam-card-head">
        <h3 id="exg-title">
          <Hand className="size-4" aria-hidden /> {vx("gesture.title")}
        </h3>
      </header>
      <div className="exg-repair" data-testid="exg-repair-box">
        <p>
          <b>{vx("gesture.repairTitle")}</b>
          {g?.status === "done" && <span data-testid="exg-stiff">{stiff.length ? vx("gesture.stiff", { n: stiff.length, t: stiff.reduce((t, s) => t + s.end - s.start, 0).toFixed(1) }) : vx("gesture.noStiff")}</span>}
          <span>{vx("gesture.repairHint")}</span>
        </p>
        <button type="button" className={stiff.length ? "dk-btn" : "mam-btn"} onClick={onRepair} disabled={!!busy} data-testid="exg-repair">
          {busy === "repair" ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <RefreshCw className="size-4" aria-hidden />} {vx("gesture.repair")}
        </button>
      </div>
      {g?.status !== "done" ? (
        <p className="mam-hint" role="status">
          {g?.status === "wait" && <Loader2 className="inline size-4 animate-spin" aria-hidden />} {vx(g?.status === "wait" ? "gesture.wait" : g ? "gesture.failed" : "gesture.none")}
        </p>
      ) : (
        <>
          <p className="mam-hint">{vx("gesture.intro")}</p>
          <h4 className="exg-sub">{vx("gesture.bases")}</h4>
          {g.bases.length ? (
            <ul className="exg-list" data-testid="exg-bases">
              {g.bases.map((b) => (
                <li key={b.start}>
                  <Time s={b} />
                  <span className="exg-codes">
                    {b.gestures.map((c) => (
                      <Code key={c} code={c} />
                    ))}
                    <Code code={b.expression} />
                  </span>
                  <span>{vx("gesture.long", { n: (b.end - b.start).toFixed(1) })}</span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="mam-hint">{vx("gesture.noBase")}</p>
          )}
          <h4 className="exg-sub">{vx("gesture.all")}</h4>
          <ul className="exg-list is-long" data-testid="exg-list">
            {g.gestures.map((s) => {
              const face = faceOf(g, s);
              return (
                <li key={s.start} data-code={s.code} data-quality={s.quality}>
                  <Time s={s} />
                  <span className="exg-codes">
                    <Code code={s.code} />
                    {face && <Code code={face} />}
                  </span>
                  <span>
                    {name(s.code)}
                    {face && <small>{name(face)}</small>}
                  </span>
                  <span className={`exs-status exg-q is-${s.quality}`}>{vx(`gesture.quality.${s.quality}`, { n: s.still.toFixed(1) })}</span>
                </li>
              );
            })}
          </ul>
          <details className="exg-key">
            <summary>{vx("gesture.key")}</summary>
            <dl>
              {[...GESTURE_CODES, ...EXPRESSION_CODES].map((c) => (
                <div key={c}>
                  <dt>
                    <Code code={c} />
                  </dt>
                  <dd>{name(c)}</dd>
                </div>
              ))}
            </dl>
          </details>
        </>
      )}
    </section>
  );
}
