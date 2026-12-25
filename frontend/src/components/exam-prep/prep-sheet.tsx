"use client";

/** Lembar semua soal (docs/129): satu baris per 問題 atau per kelas, satu lingkaran per soal dengan hasil terakhirnya. */
import { fill } from "@/components/course/jlpt-text";
import { INTL_LOCALE, useI18n } from "@/lib/i18n/auth-i18n";
import type { PrepAt } from "@/lib/prep-links";
import type { PrepPageText } from "./page-text";
import { tally, type SheetRow, type Tally } from "./prep-data";

type State = "alone" | "helped" | "again" | "fresh";
const STATES: State[] = ["alone", "helped", "again", "fresh"];
/** Lebih dari ini, satu lingkaran mewakili beberapa soal supaya barisnya tetap terbaca. */
const MAX_OVALS = 60;

/** Lingkaran yang sudah dijawab dicampur merata seperti lembar jawaban, yang belum di belakang. */
function ovalsOf(t: Tally, unit: number): State[] {
  const n = { alone: Math.ceil(t.alone / unit), helped: Math.ceil(t.helped / unit), again: Math.ceil(t.again / unit) };
  const left = { ...n };
  const keys = ["alone", "helped", "again"] as const;
  const out: State[] = [];
  for (let i = n.alone + n.helped + n.again; i > 0; i--) {
    const k = keys.reduce((a, b) => (left[b] / (n[b] + 0.6) > left[a] / (n[a] + 0.6) ? b : a));
    left[k]--;
    out.push(k);
  }
  return [...out, ...Array.from({ length: Math.ceil(t.fresh / unit) }, (): State => "fresh")];
}

type Props = {
  T: PrepPageText;
  at: PrepAt;
  name: string;
  rows: SheetRow[];
  total: number;
  state: "loading" | "failed" | "guest" | "ready";
  only: string | null;
  onOnly: (key: string | null) => void;
  onRetry: () => void;
  rowName: (r: SheetRow) => { ja: string; text?: string };
};

export function PrepSheet({ T, at, name, rows, total, state, only, onOnly, onRetry, rowName }: Props) {
  const { locale } = useI18n();
  const num = (n: number) => n.toLocaleString(INTL_LOCALE[locale]);
  const list = rows.map((row) => ({ row, t: tally(row.mondai), exam: row.mondai.reduce((a, m) => a + m.exam, 0), ...rowName(row) }));
  const unit = Math.max(1, Math.ceil(Math.max(...list.map((x) => x.t.total)) / MAX_OVALS));
  const long = at.cat === "reading" && at.exam === "jlpt";
  return (
    <section className="pp-sheet" aria-labelledby="pp-sheet">
      <h2 id="pp-sheet" className="jh-serif">
        {fill(T.sheetTitle, { x: name })}
      </h2>
      <p role="status" data-testid="prep-total">
        {state === "loading" ? T.loading : state === "failed" ? T.failed : state === "guest" ? fill(T.guestSheet, { x: name }) : !total ? fill(T.emptySheet, { x: name }) : [fill(at.cat ? T.sheetBody : T.sheetBodyAll, { n: num(total) }), unit > 1 ? fill(T.manyEach, { n: unit }) : T.oneEach, long && T.byLength].filter(Boolean).join(" ")}
      </p>
      {state === "failed" && (
        <button type="button" className="rb-btn" onClick={onRetry}>
          {T.retry}
        </button>
      )}
      <ol className={list.length < 3 ? "is-few" : undefined}>
        {list.map(({ row, t, exam, ja, text }) => (
          <li key={row.key} className={only && only !== row.key ? "is-off" : undefined} data-testid={`prep-row-${row.key}`}>
            <div className="pp-name">
              <b lang="ja">{ja}</b>
              {text !== ja && <span>{text}</span>}
            </div>
            {t.total ? (
              <div className="pp-ovals" role="img" aria-label={STATES.map((s) => `${T.states[s]} ${t[s]}`).join(", ")}>
                {ovalsOf(t, unit).map((s, i) => (
                  <i key={i} className={`is-${s}`} />
                ))}
              </div>
            ) : (
              <p className="pp-ovals">{[state === "ready" && `${T.rowNone}.`, exam > 0 && `${fill(T.inExam, { n: Math.round(exam) })}.`].filter(Boolean).join(" ")}</p>
            )}
            <p className="pp-pct">
              {t.total > 0 && (
                <>
                  {t.pct !== null && <b className="jh-serif">{t.pct}%</b>}
                  <span>{t.pct === null ? T.untried : T.right}</span>
                </>
              )}
            </p>
            {t.total > 0 && (
              <button type="button" className="rb-btn" aria-pressed={only === row.key} aria-label={fill(T.pickX, { x: ja })} onClick={() => onOnly(only === row.key ? null : row.key)} data-testid={`prep-only-${row.key}`}>
                {only === row.key ? T.picked : T.pick}
              </button>
            )}
          </li>
        ))}
      </ol>
      <ul className="pp-legend">
        {STATES.map((s) => (
          <li key={s}>
            <i className={`is-${s}`} aria-hidden /> {T.states[s]}
          </li>
        ))}
      </ul>
    </section>
  );
}
