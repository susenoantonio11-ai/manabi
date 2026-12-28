"use client";

/** Papan jalur (docs/172): lima jalur kerja, titik merah = menunggu akun official. Titik yang diklik membuka isinya. */
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { fill } from "@/components/course/jlpt-text";
import { LINES, loadBoard, type Board, type BoardItem, type LineKey, type Station } from "@/lib/control-room";
import { INTL_LOCALE, type AuthLocale } from "@/lib/i18n/auth-i18n";
import { PROGRAM_TEXT, type ProgramSlug } from "@/lib/programs";
import type { ControlText } from "./control-room-text";
import type { StudentFilter } from "./student-table";

export const LOOK: Record<LineKey, { ja: string; color: string }> = {
  materials: { ja: "教", color: "#ffd257" },
  questions: { ja: "問", color: "#9fd0f7" },
  videos: { ja: "動", color: "#ff9e8a" },
  explanations: { ja: "解", color: "#c3bdf8" },
  students: { ja: "生", color: "#b5dd92" },
};
const DESK = "/course/add-material?section=";
/** Tujuan tombol. Perhentian yang isinya punya halaman sendiri membuka isi pertamanya. */
const GO: Record<Exclude<LineKey, "students">, Record<string, string | "first">> = {
  materials: { todo: `${DESK}all#menunggu`, reading: `${DESK}all&stage=working#daftar`, review: `${DESK}all#menunggu`, live: `${DESK}all&stage=live#daftar` },
  questions: { writing: `${DESK}quiz`, review: "first", live: `${DESK}all#stok`, reported: `${DESK}all#laporan` },
  videos: { script: `${DESK}explainer#lanjutkan`, making: `${DESK}explainer#lanjutkan`, review: `${DESK}explainer#lanjutkan`, live: `${DESK}explainer#tayang` },
  explanations: { missing: "first", writing: "first", approve: "first", live: "first" },
};
const FALLBACK: Partial<Record<LineKey, string>> = { questions: `${DESK}quiz`, explanations: `${DESK}all&why=1` };
const FILTER: Record<string, StudentFilter> = { accounts: "all", noprogram: "none", learning: "all", passed: "all" };

type At = { line: LineKey; key: string };

function describe(T: ControlText, locale: AuthLocale, line: LineKey, station: string, x: BoardItem) {
  const I = T.item;
  const num = (n: number | null) => (n ?? 0).toLocaleString(INTL_LOCALE[locale]);
  const day = x.at ? new Intl.DateTimeFormat(INTL_LOCALE[locale], { day: "numeric", month: "long" }).format(new Date(x.at)) : "";
  const kind = x.kind ? (T.kinds[x.kind] ?? x.kind) : "";
  const level = x.level ? `N${x.level}` : "";
  const list = (...parts: (string | false | null | undefined)[]) => parts.filter(Boolean).join(", ");
  const count = (text: string) => fill(text, { n: num(x.count), t: num(x.total) });
  if (line === "students") {
    if (x.state === "day" || x.state === "idle") return [I[x.state], count(I.people)];
    return [x.title ?? I.untitled, x.kind ? list(PROGRAM_TEXT[locale][x.kind as ProgramSlug]?.name ?? x.kind, day) : fill(I.joined, { d: day })];
  }
  if (line === "explanations") return [kind, count(x.kind === "meaning" ? I.meanings : x.kind === "tip" ? I.patterns : station === "missing" || station === "live" ? I.questions : I.drafts)];
  if (line === "questions" && station === "live") return [kind, count(I.questions)];
  if (line === "questions" && station === "reported") return [x.title ?? I.untitled, list(kind, I.reasons[x.state ?? "other"] ?? I.reasons.other, x.note)];
  if (line === "questions") return [x.title || I.untitled, list(kind, level, x.state === "failed" ? I.failed : count(x.state === "checked" ? I.checked : I.questions))];
  const state = x.state === "failed" ? I.failed : x.state === "ready" ? I.ready : x.state === "board" ? I.board : null;
  return [x.title || I.untitled, list(kind, level, x.count ? count(I.questions) : null, state, day)];
}

export function LineBoard({ T, locale, onStudents }: { T: ControlText; locale: AuthLocale; /** Daftar siswa di bawah papan, bila perlu langsung di satu nama. */ onStudents: (f: StudentFilter, name?: string) => void }) {
  const [board, setBoard] = useState<Board | null>();
  const [picked, setPicked] = useState<At>();
  const load = useCallback(
    () =>
      loadBoard()
        .then(setBoard)
        .catch(() => setBoard((b) => b ?? null)),
    [],
  );
  // Sesudah bekerja di halaman lain, angkanya dihitung lagi begitu tab ini dibuka
  useEffect(() => {
    void load();
    const again = () => document.visibilityState === "visible" && void load();
    document.addEventListener("visibilitychange", again);
    return () => document.removeEventListener("visibilitychange", again);
  }, [load]);

  const num = (n: number) => n.toLocaleString(INTL_LOCALE[locale]);
  const find = (at: At) => board?.lines.find((l) => l.key === at.line)?.stations.find((s) => s.key === at.key);
  const waiting = (board?.lines ?? [])
    .flatMap((l) => l.stations.map((s) => ({ line: l.key, key: s.key, count: s.count, waiting: s.waiting })))
    .filter((s) => s.waiting && s.count > 0)
    .sort((a, b) => b.count - a.count);
  const total = waiting.reduce((n, s) => n + s.count, 0);
  // Sebelum memilih, yang terbuka adalah antrean terbesar
  const at: At = picked ?? waiting[0] ?? { line: "materials", key: "todo" };
  const next = waiting.filter((s) => s.line !== at.line || s.key !== at.key).slice(0, 3);

  const panel = (station: Station | undefined, phone: boolean) => {
    if (!station) return null;
    const S = T.stations[at.line][at.key];
    const to = at.line === "students" ? null : GO[at.line][at.key];
    const href = to === "first" ? (station.items[0]?.href ?? FALLBACK[at.line]!) : to;
    return (
      <div className={phone ? "rk-panel is-phone" : "rk-panel"} data-testid={phone ? "rk-panel-phone" : "rk-panel"}>
        <div aria-live={phone ? undefined : "polite"}>
          <h3>{fill(S.title, { n: num(station.count) })}</h3>
          <p>{S.note}</p>
          {station.items.length ? (
            <ul>
              {station.items.map((x, i) => {
                const [a, b] = describe(T, locale, at.line, at.key, x);
                return (
                  <li key={i}>
                    {x.href ? (
                      <Link href={x.href}>
                        <b>{a}</b>
                        <span>{b}</span>
                      </Link>
                    ) : (
                      <button type="button" onClick={() => onStudents(x.state === "day" || x.state === "idle" ? x.state : FILTER[at.key], x.title ?? undefined)}>
                        <b>{a}</b>
                        <span>{b}</span>
                      </button>
                    )}
                  </li>
                );
              })}
            </ul>
          ) : (
            <p className="rk-none">{T.empty}</p>
          )}
        </div>
        {href ? (
          <Link href={href} className="rk-cta" data-testid="rk-go">
            {S.go}
          </Link>
        ) : (
          <button type="button" className="rk-cta" onClick={() => onStudents(FILTER[at.key])} data-testid="rk-go">
            {S.go}
          </button>
        )}
        {!phone && next.length > 0 && (
          <div className="rk-next">
            <h4>{T.next}</h4>
            {next.map((s) => (
              <button key={`${s.line} ${s.key}`} type="button" onClick={() => setPicked(s)}>
                {T.lines[s.line]}, {T.stations[s.line][s.key].name}
                <b>{num(s.count)}</b>
              </button>
            ))}
          </div>
        )}
      </div>
    );
  };

  return (
    <section className="rk-desk" aria-labelledby="rk-board">
      <div className="lp-wrap">
        <div className="rk-head">
          <h2 id="rk-board" data-testid="rk-waiting" data-total={board ? total : undefined}>
            {!board ? (board === null ? T.failed : T.loading) : total ? fill(T.waiting, { n: num(total) }) : T.calm}
          </h2>
          {board === null ? (
            <button type="button" className="rk-btn" onClick={() => void load()}>
              {T.retry}
            </button>
          ) : (
            <p className="rk-legend">
              <span>
                <i className="is-wait" aria-hidden />
                {T.legendWait}
              </span>
              <span>
                <i aria-hidden />
                {T.legendRest}
              </span>
            </p>
          )}
        </div>
        {board !== null && (
          <div className="rk-board" aria-busy={!board}>
            <div className="rk-lines">
              {(Object.keys(LINES) as LineKey[]).map((line) => (
                <div key={line} className="rk-line" data-testid={`rk-line-${line}`}>
                  <h3>
                    <span className="rk-tile" style={{ background: LOOK[line].color }} lang="ja" aria-hidden>
                      {LOOK[line].ja}
                    </span>
                    {T.lines[line]}
                  </h3>
                  <div className="rk-stops">
                    <span className="rk-rail" style={{ background: LOOK[line].color }} aria-hidden />
                    {LINES[line].map((key) => {
                      const s = find({ line, key });
                      const on = !!s && at.line === line && at.key === key;
                      const wait = !!s?.waiting && s.count > 0;
                      return (
                        <button key={key} type="button" className={wait ? "is-wait" : undefined} aria-pressed={on} disabled={!s} onClick={() => setPicked({ line, key })} data-testid={`rk-${line}-${key}`} data-count={s?.count}>
                          <b>{s ? num(s.count) : ""}</b>
                          <span>{T.stations[line][key].name}</span>
                          {wait && <span className="sr-only">, {T.legendWait}</span>}
                        </button>
                      );
                    })}
                  </div>
                  {at.line === line && panel(find(at), true)}
                </div>
              ))}
            </div>
            {board ? panel(find(at), false) : <div className="rk-panel" />}
          </div>
        )}
      </div>
    </section>
  );
}
