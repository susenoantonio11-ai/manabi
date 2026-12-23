"use client";

/**
 * Perbaiki kalimat yang salah di video avatar tanpa render ulang di HeyGen (docs/70). Guru memilih kalimatnya, lalu suaranya
 * diganti suara MANABI atau kalimatnya dipotong. Server membuat versi baru, video lama tetap ada sampai versi baru disetujui.
 */
import { useEffect, useRef, useState, type RefObject } from "react";
import { AlertTriangle, Loader2, Play, Volume2, Wrench } from "lucide-react";
import type { VideoControl } from "@/components/class/explainer-video-player";
import { parseTime, partOf, timeText, type ExplainerVideoAdmin, type VideoFix } from "@/lib/explainer-videos";

type Tx = (key: string, vars?: Record<string, string | number>) => string;

export function ExplainerVideoFix({ x, vx, busy, dirty, control, onFix, onClosing }: { x: ExplainerVideoAdmin; vx: Tx; busy: string | null; /** Editor papan punya perubahan yang belum disimpan. */ dirty: boolean; control: RefObject<VideoControl | null>; onFix: (fixes: VideoFix[]) => void; onClosing: () => void }) {
  const fx = (key: string, vars?: Record<string, string | number>) => vx(`fix.${key}`, vars);
  const [fixes, setFixes] = useState<Record<number, VideoFix>>({});
  const [voice, setVoice] = useState<{ line: number; state: "loading" | "failed"; text?: string } | null>(null);
  const audio = useRef<HTMLAudioElement | null>(null);
  useEffect(() => () => audio.current?.pause(), []);
  const list = Object.values(fixes);
  const fixed = (i: number) => ["opening", "closing"].includes(x.scenes[partOf(x.scenes, x.captions[i])]?.kind);
  const make = (i: number): VideoFix => ({ line: i, action: "voice", text: x.captions[i].text, speak: "", start: x.captions[i].start, end: Math.min(x.captions[i].end, x.duration ?? Infinity), exact: false });
  const toggle = (i: number) =>
    setFixes((f) => {
      if (!f[i]) return { ...f, [i]: make(i) };
      const rest = { ...f };
      delete rest[i];
      return rest;
    });
  const patch = (i: number, p: Partial<VideoFix>) => setFixes((f) => ({ ...f, [i]: { ...f[i], ...p } }));
  // Catatan materi tidak diucapkan, jadi tidak ada suaranya yang diganti
  const spoken = x.captions.flatMap((c, i) => (c.note ? [] : [i]));
  const all = list.length === spoken.length;
  const empty = list.some((f) => f.action === "voice" && !f.text.trim());

  const listen = async (f: VideoFix) => {
    audio.current?.pause();
    control.current?.pause();
    setVoice({ line: f.line, state: "loading" });
    try {
      const r = await fetch("/api/v1/admin/explainer-videos/voice", { method: "POST", credentials: "same-origin", headers: { "content-type": "application/json" }, body: JSON.stringify({ text: f.speak.trim() || f.text.trim(), lang: x.lang }) });
      if (!r.ok) throw new Error((await r.json().catch(() => null))?.error?.message ?? "");
      const url = URL.createObjectURL(await r.blob());
      const a = new Audio(url);
      a.onended = () => URL.revokeObjectURL(url);
      audio.current = a;
      await a.play();
      setVoice(null);
    } catch (e) {
      setVoice({ line: f.line, state: "failed", text: e instanceof Error && e.message ? e.message : undefined });
    }
  };
  const time = (f: VideoFix, side: "start" | "end") => (
    <input
      key={`${side}-${f[side]}`}
      className="exv-time"
      inputMode="decimal"
      defaultValue={timeText(f[side])}
      aria-label={fx(side, { n: f.line + 1 })}
      onBlur={(e) => {
        const t = parseTime(e.target.value);
        if (t === null) e.target.value = timeText(f[side]);
        else if (Math.abs(t - f[side]) > 0.04) patch(f.line, { [side]: t, exact: true });
      }}
      data-testid={`exf-${side}-${f.line}`}
    />
  );

  return (
    <section className="mam-card exs-wide" aria-labelledby="exf-title" data-testid="exv-fix">
      <header className="mam-card-head">
        <h3 id="exf-title">
          <Wrench className="size-4" aria-hidden /> {fx("title")}
        </h3>
        {list.length > 0 && <span className="mam-chip">{fx("picked", { n: list.length })}</span>}
      </header>
      <p className="mam-hint">{fx("hint")}</p>
      <ol className="exs-scenes exf-lines">
        {spoken.map((i) => {
          const c = x.captions[i];
          const f = fixes[i];
          return (
            <li key={i} className={f ? "is-on" : ""}>
              <div className="exf-row">
                <button type="button" className="mam-btn" onClick={() => control.current?.play(c.start, c.end)} aria-label={fx("hear", { n: i + 1 })} data-testid={`exf-hear-${i}`}>
                  <Play className="size-4" aria-hidden /> {timeText(c.start)}
                </button>
                <p lang={x.lang}>{c.text}</p>
                <button type="button" className={`mam-btn${f ? " is-primary" : ""}`} aria-pressed={!!f} onClick={(e) => {
                    const row = e.currentTarget.closest("li");
                    toggle(i);
                    if (!f) requestAnimationFrame(() => row?.scrollIntoView({ block: "nearest" }));
                  }} data-testid={`exf-pick-${i}`}>
                  <Wrench className="size-4" aria-hidden /> {fx(f ? "unpick" : "pick")}
                </button>
              </div>
              {f && (
                <div className="exf-form">
                  <div className="mam-mode">
                    {(["voice", "cut"] as const).map((a) => (
                      <label key={a}>
                        <input type="radio" name={`exf-${i}`} checked={f.action === a} disabled={a === "cut" && fixed(i)} onChange={() => patch(i, { action: a })} data-testid={`exf-${a}-${i}`} /> {fx(a)}
                      </label>
                    ))}
                  </div>
                  {f.action === "voice" && (
                    <>
                      <label className="mam-field">
                        <span>{fx("text")}</span>
                        <textarea rows={2} maxLength={600} lang={x.lang} value={f.text} onChange={(e) => patch(i, { text: e.target.value })} data-testid={`exf-text-${i}`} />
                      </label>
                      <label className="mam-field">
                        <span>{fx("speak")}</span>
                        <input maxLength={600} lang={x.lang} value={f.speak} placeholder={fx("speakPlaceholder")} onChange={(e) => patch(i, { speak: e.target.value })} data-testid={`exf-speak-${i}`} />
                      </label>
                    </>
                  )}
                  <div className="exf-time">
                    <span>{fx("range")}</span>
                    {time(f, "start")}
                    <span aria-hidden>-</span>
                    {time(f, "end")}
                    <button type="button" className="mam-btn" onClick={() => control.current?.play(f.start, f.end)}>
                      <Play className="size-4" aria-hidden /> {fx("hearOld")}
                    </button>
                    {f.action === "voice" && (
                      <button type="button" className="mam-btn" onClick={() => void listen(f)} disabled={!f.text.trim() || voice?.state === "loading"} data-testid={`exf-try-${i}`}>
                        {voice?.line === i && voice.state === "loading" ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <Volume2 className="size-4" aria-hidden />} {fx("hearNew")}
                      </button>
                    )}
                  </div>
                  {voice?.line === i && voice.state === "failed" && (
                    <p className="mam-error" role="alert">
                      {voice.text ?? fx("voiceFailed")}
                    </p>
                  )}
                </div>
              )}
            </li>
          );
        })}
      </ol>
      <p className="mam-hint">{fx("note")}</p>
      {x.scenes.some((s) => s.kind === "closing") && <p className="mam-hint">{fx("closingHint")}</p>}
      {dirty && list.length > 0 && (
        <p className="mam-hint is-warn">
          <AlertTriangle className="inline size-4" aria-hidden /> {fx("saveFirst")}
        </p>
      )}
      <div className="exs-actions">
        <button type="button" className="dk-btn" onClick={() => onFix(list)} disabled={!list.length || empty || dirty || !!busy} data-testid="exf-apply">
          {busy === "fix" ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <Wrench className="size-4" aria-hidden />} {fx("apply")}
        </button>
        <button type="button" className="mam-btn" onClick={() => setFixes(all ? {} : (f) => Object.fromEntries(spoken.map((i) => [i, f[i] ?? make(i)])))} disabled={!!busy} data-testid="exf-all">
          {fx(all ? "none" : "all")}
        </button>
        {x.scenes.some((s) => s.kind === "closing") && (
          <button type="button" className="mam-btn" onClick={onClosing} disabled={dirty || !!busy} title={dirty ? fx("saveFirst") : undefined} data-testid="exf-closing">
            <Wrench className="size-4" aria-hidden /> {fx("closing")}
          </button>
        )}
      </div>
    </section>
  );
}
