"use client";

/** Analisis per kategori (docs/128). Belum ada jawaban = contoh yang ditandai contoh, tidak pernah tercampur dengan data siswa. */
import { fill } from "@/components/course/jlpt-text";
import { CLASS_JA } from "@/components/exam/exam-format";
import { useI18n } from "@/lib/i18n/auth-i18n";
import type { PrepAt } from "@/lib/prep-links";
import type { PrepAnalysis, PrepOverview, PrepPick } from "@/lib/prep-schemas";
import type { PrepPageText } from "./page-text";
import { catsOf, paceOf, tally, type Mix, type SheetRow } from "./prep-data";
import { sampleAnalysis, sampleRows } from "./prep-sample";

type Bar = { key: string; name: string; ja: boolean; value: string; parts: { tone: string; share: number }[]; mark?: number };
type Pick = { key: string; a: string; b?: string | null; note?: string | null; wrong: number; total: number; ids: string[]; take?: Mix[number]["take"] };

const HAS_JA = /[\u3040-\u30ff\u3400-\u9fff]/;
const clock = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
const share = (key: string, name: string, right: number, total: number): Bar => ({ key, name, ja: HAS_JA.test(name), value: `${right}/${total}`, parts: [{ tone: right / total < 0.7 ? "is-low" : "is-good", share: right / total }] });
const merge = (list: (PrepAnalysis | undefined)[]): PrepAnalysis => ({ bars: list.flatMap((a) => a?.bars ?? []), picks: list.flatMap((a) => a?.picks ?? []), times: list.flatMap((a) => a?.times ?? []), heard: list.flatMap((a) => a?.heard ?? []) });
const HEARD = ["once", "twice", "script", "wrong"] as const;

function pickOf(T: PrepPageText, p: PrepPick): Pick {
  const known = T.ask[p.key];
  const base = { key: `${p.key}|${p.other ?? ""}`, wrong: p.wrong, total: p.total, ids: p.ids };
  return known && !p.other ? { ...base, a: known[0], note: known[1] } : { ...base, a: p.key, b: p.other, note: p.note ?? (p.kind ? T.trap[p.kind] : null) };
}

type Props = { T: PrepPageText; at: PrepAt; rows: SheetRow[]; data: PrepOverview | null | undefined; busy: string | null; onDrill: (key: string, body: { question_ids: string[] } | { scope: "all"; take: Mix[number]["take"] }) => void };

export function PrepAnalysisView({ T, at, rows: real, data, busy, onDrill }: Props) {
  const { locale } = useI18n();
  if (data === null) return null; // gagal dimuat: sudah tertulis di lembar soal, jangan diganti contoh
  const sample = !real.some((r) => tally(r.mondai).done);
  const rows = sample ? sampleRows(real) : real;
  const a = merge(catsOf(at).map((c) => (sample ? sampleAnalysis(c, real, locale) : data?.analysis[c])));
  const head = T.heads[at.cat ?? "all"];
  const done = rows.map((row) => ({ row, t: tally(row.mondai) })).filter((x) => x.t.done);
  const plain = done.map(({ row, t }) => share(row.key, row.ja || CLASS_JA[row.cat], t.alone + t.helped, t.done));

  let bars: Bar[] = [];
  if (at.cat === "reading" && a.times.length) {
    const pace = paceOf(at, "reading");
    const top = Math.max(pace, ...a.times.map((x) => x.seconds)) * 1.06;
    bars = a.times.map((x) => ({ key: x.mondai, name: x.mondai, ja: true, value: clock(x.seconds), parts: [{ tone: x.seconds > pace ? "is-low" : "is-good", share: x.seconds / top }], mark: pace / top }));
  } else if (at.cat === "listening" && a.heard.length) {
    bars = a.heard.map((h) => {
      const total = HEARD.reduce((n, k) => n + h[k], 0);
      return { key: h.mondai, name: h.mondai, ja: true, value: `${h.once}/${total}`, parts: HEARD.map((k) => ({ tone: `is-${k}`, share: h[k] / total })) };
    });
  } else if (at.cat && a.bars.length > 1) bars = a.bars.slice(0, 6).map((b) => share(b.key, T.bar[b.key] ?? b.key, b.right, b.total));
  const own = bars.length > 0;
  if (!own) bars = plain;

  const picks: Pick[] = at.cat
    ? a.picks.map((p) => pickOf(T, p)).sort((x, y) => y.wrong - x.wrong)
    : rows
        .flatMap((r) => r.mondai.map((m) => ({ m, t: tally([m]) })))
        .filter((x) => x.t.again)
        .sort((x, y) => x.t.pct! - y.t.pct! || y.t.again - x.t.again)
        .map(({ m, t }) => ({ key: `${m.category}:${m.mondai}`, a: m.mondai, note: T.mondai[m.mondai], wrong: t.again, total: t.done, ids: [], take: [{ category: m.category, mondai: m.mondai, count: Math.min(20, t.total) }] }));

  return (
    <section className="pp-sec" aria-labelledby="pp-analysis" data-testid="prep-analysis" data-sample={sample || undefined}>
      <div className="pp-head">
        <h2 id="pp-analysis" className="jh-serif">
          {head.title}
        </h2>
        <p>{head.body}</p>
      </div>
      {sample && (
        <p className="pp-sample" data-testid="prep-sample-note">
          <b>{T.sampleTag}</b> {data === undefined ? "" : T.sampleNote}
        </p>
      )}
      <div className="pp-two">
        <div>
          <h3>
            {own || !at.cat ? head.bars : T.barsPlain}
            {own && bars[0].mark !== undefined && <small>{fill(T.pace, { t: clock(paceOf(at, "reading")) })}</small>}
          </h3>
          <ul className="pp-bars" data-testid="prep-bars">
            {bars.map((b) => (
              <li key={b.key}>
                <span lang={b.ja ? "ja" : undefined}>{b.name}</span>
                <div className="pp-bar" aria-hidden>
                  {b.parts.map((x, i) => (
                    <i key={i} className={x.tone} style={{ width: `${x.share * 100}%` }} />
                  ))}
                  {b.mark !== undefined && <em style={{ left: `${b.mark * 100}%` }} />}
                </div>
                <b>{b.value}</b>
              </li>
            ))}
          </ul>
          {own && at.cat === "listening" && (
            <ul className="pp-legend is-square">
              {HEARD.map((k) => (
                <li key={k}>
                  <i className={`is-${k}`} aria-hidden /> {T.heard[k]}
                </li>
              ))}
            </ul>
          )}
        </div>
        <div>
          <h3>{head.picks}</h3>
          {picks.length === 0 && <p className="pp-none">{T.noPicks}</p>}
          <ol className="pp-picks" data-testid="prep-picks">
            {picks.slice(0, 3).map((p) => {
              const n = p.take ? p.take[0].count : p.ids.length;
              return (
                <li key={p.key}>
                  <p className="pp-pair" lang="ja">
                    <span>{p.a}</span>
                    {p.b && (
                      <>
                        <svg width="26" height="20" viewBox="0 0 26 20" fill="none" stroke="#c71925" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" role="img" aria-label={T.swapped}>
                          <path d="M3 6h19M17 1.5l5 4.5-5 4M23 14H4M9 9.5L4 14l5 4.5" />
                        </svg>
                        <span>{p.b}</span>
                      </>
                    )}
                  </p>
                  {p.note && <p>{p.note}</p>}
                  <div>
                    <b>{fill(T.wrongOf, { a: p.wrong, b: p.total })}</b>
                    {!sample && n > 0 && (
                      <button type="button" className="rb-btn" disabled={busy !== null} onClick={() => onDrill(p.key, p.take ? { scope: "all", take: p.take } : { question_ids: p.ids })} data-testid="prep-drill">
                        {fill(T.drillN, { n })}
                      </button>
                    )}
                  </div>
                </li>
              );
            })}
          </ol>
        </div>
      </div>
    </section>
  );
}

