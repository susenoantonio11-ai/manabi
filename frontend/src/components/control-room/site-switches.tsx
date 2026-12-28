"use client";

/** Sakelar situs (docs/172): perubahan dikumpulkan dulu, lalu disimpan sekaligus. Yang memakai jatah AI atau saldo menulis biayanya sebelum disimpan. */
import Link from "next/link";
import { useEffect, useState } from "react";
import { fill } from "@/components/course/jlpt-text";
import { api } from "@/lib/api";
import { loadSwitches, loadVoice, ROOMS, SAVE, type Switches } from "@/lib/control-room";
import { FILL_URL, fillSchema } from "@/lib/subtitle-fill";
import type { ControlText } from "./control-room-text";

type Key = keyof Switches;
const KEYS = Object.keys(SAVE) as Key[];
/** Tempat hasil sakelarnya terlihat atau dikerjakan. */
const FROM: Record<Key, string> = {
  background: "/",
  levels: "/exam#analitik",
  public_book: "/about/kurikulum#cu-official",
  download: "/about/kurikulum#unduh",
  subtitles: "/course/add-material?section=explainer#subtitle",
  tips: "/course/add-material?section=all&tips=1",
  voice: "/settings#official-voice",
};
const PLAIN = ["public_book", "download", "subtitles", "tips"] as const;
const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

export function SiteSwitches({ T }: { T: ControlText }) {
  const S = T.sw;
  const [saved, setSaved] = useState<Switches | null>();
  const [draft, setDraft] = useState<Switches>();
  const [state, setState] = useState<"idle" | "busy" | "saved">("idle");
  const [error, setError] = useState<string>();
  const [cost, setCost] = useState<Partial<Record<Key, string>>>({});
  const [turn, setTurn] = useState(0);
  useEffect(() => {
    let alive = true;
    loadSwitches()
      .then((x) => {
        if (!alive) return;
        setSaved(x);
        setDraft(x);
      })
      .catch(() => alive && setSaved(null));
    return () => {
      alive = false;
    };
  }, [turn]);

  const changed = saved && draft ? KEYS.filter((k) => !same(saved[k], draft[k])) : [];
  const set = (o: Partial<Switches>) => {
    setDraft((d) => d && { ...d, ...o });
    setState("idle");
    setError(undefined);
  };
  const note = (k: Key, text?: string) => setCost((c) => ({ ...c, [k]: text }));

  const toggle = async (k: (typeof PLAIN)[number]) => {
    const on = !draft![k];
    set({ [k]: on });
    if (k !== "subtitles") return;
    note(k);
    if (!on || saved!.subtitles) return;
    const x = await api(FILL_URL, fillSchema).catch(() => null);
    note(k, !x ? T.failed : !x.ai ? S.subtitlesOff : fill(S.subtitlesCost, { n: x.calls, t: x.limit }));
  };
  const toggleVoice = async () => {
    note("voice");
    if (draft!.voice) return set({ voice: null });
    if (saved!.voice) return set({ voice: saved!.voice });
    const x = await loadVoice().catch(() => null);
    const mine = x?.items[0];
    if (!mine) return note("voice", x?.note ?? (x ? S.voiceNone : T.failed));
    set({ voice: mine.id });
    note("voice", fill(S.voiceCost, { x: mine.name, n: x.cost.toFixed(2) }));
  };

  const save = async () => {
    setState("busy");
    setError(undefined);
    const now = { ...saved! };
    const lost: Key[] = [];
    // Satu per satu: yang gagal tetap terlihat sebagai perubahan yang belum disimpan
    for (const k of changed) {
      try {
        await (SAVE[k] as (v: unknown) => Promise<unknown>)(draft![k]);
        Object.assign(now, { [k]: draft![k] });
        note(k);
      } catch {
        lost.push(k);
      }
    }
    setSaved(now);
    setState(lost.length ? "idle" : "saved");
    if (lost.length) setError(lost.length === changed.length ? S.failedAll : fill(S.failed, { x: lost.map((k) => S[k][0]).join(", ") }));
  };

  const row = (k: Key) => (
    <span>
      <Link href={FROM[k]} data-testid={`rk-from-${k}`}>
        <b>{S[k][0]}</b>
        <small>{S[k][1]}</small>
      </Link>
      {cost[k] && (
        <small className="rk-cost" role="status" data-testid={`rk-cost-${k}`}>
          {cost[k]}
        </small>
      )}
    </span>
  );
  const flip = (k: Key, on: boolean, run: () => void) => (
    <div key={k} className="rk-row">
      {row(k)}
      <button type="button" className="rk-switch" role="switch" aria-checked={on} aria-label={S[k][0]} disabled={state === "busy"} onClick={run} data-testid={`rk-sw-${k}`} />
    </div>
  );
  return (
    <section aria-labelledby="rk-switches" data-testid="rk-switches">
      <div className="rk-head">
        <h2 id="rk-switches">{S.title}</h2>
        {draft && (
          <button type="button" className="rk-cta" disabled={!changed.length || state === "busy"} onClick={() => void save()} data-testid="rk-save">
            {state === "busy" ? S.saving : changed.length ? fill(S.save, { n: changed.length }) : state === "saved" ? S.saved : S.same}
          </button>
        )}
      </div>
      {error && (
        <p className="rk-error" role="alert">
          {error}
        </p>
      )}
      {!draft ? (
        <Missing T={T} failed={saved === null} onRetry={() => setTurn((n) => n + 1)} />
      ) : (
        <>
          <div className="rk-row">
            {row("background")}
            <div className="rk-pills" role="group" aria-label={S.background[0]}>
              {(["warm", "white"] as const).map((x) => (
                <button key={x} type="button" aria-pressed={draft.background === x} disabled={state === "busy"} onClick={() => set({ background: x })} data-testid={`rk-bg-${x}`}>
                  {S[x]}
                </button>
              ))}
            </div>
          </div>
          <div className="rk-row is-wide">
            {row("levels")}
            <div className="rk-pills" role="group" aria-label={S.levels[0]}>
              {ROOMS.map((x) => {
                const on = draft.levels.includes(x);
                return (
                  <button key={x} type="button" aria-pressed={on} disabled={state === "busy"} onClick={() => set({ levels: ROOMS.filter((r) => (r === x ? !on : draft.levels.includes(r))) })} data-testid={`rk-level-${x}`}>
                    {x.toUpperCase()}
                  </button>
                );
              })}
            </div>
          </div>
          {PLAIN.map((k) => flip(k, draft[k], () => void toggle(k)))}
          {flip("voice", !!draft.voice, () => void toggleVoice())}
        </>
      )}
    </section>
  );
}

export function Missing({ T, failed, onRetry }: { T: ControlText; failed: boolean; onRetry: () => void }) {
  if (!failed) return <p role="status">{T.loading}</p>;
  return (
    <p role="alert">
      {T.failed}{" "}
      <button type="button" className="rk-link" onClick={onRetry}>
        {T.retry}
      </button>
    </p>
  );
}
