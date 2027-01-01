"use client";

/** Analisis Hasil Ujian di ujian kelas dan kuis (docs/229): dihitung dari jawaban siswa sendiri tanpa AI, jadi langsung tampil dan selalu sama dengan lembarnya. */
import { fill } from "@/components/course/jlpt-text";
import { useI18n } from "@/lib/i18n/auth-i18n";
import type { SessionItem } from "@/lib/practice-schemas";
import type { RuntimeLocale } from "@/lib/i18n/runtime";
import { isWrong, typeName } from "./result-parts";

const TEXT: Record<RuntimeLocale, { best: string; weak: string; all: string; row: string; time: string; slow: string; open: string }> = {
  id: { best: "Terkuat", weak: "Latih dulu", all: "Semua bentuk soal sudah benar.", row: "{a} dari {b} benar", time: "Rata-rata {n} detik per soal", slow: "Paling lama", open: "Buka nomor {n}" },
  en: { best: "Strongest", weak: "Practise first", all: "Every question type is correct.", row: "{a} of {b} correct", time: "{n} seconds per question on average", slow: "Slowest", open: "Open number {n}" },
  ja: { best: "強い", weak: "先に練習", all: "どの問題形式も全問正解です。", row: "{b}問中{a}問正解", time: "1問平均{n}秒", slow: "時間がかかった問題", open: "{n}番を開く" },
};

export function ResultBrief({ items, onOpen }: { items: SessionItem[]; onOpen: (id: string) => void }) {
  const { t, locale } = useI18n();
  const X = TEXT[locale];
  const rows = [...new Set(items.map(typeName))].map((name) => {
    const of = items.filter((x) => typeName(x) === name);
    return { name, total: of.length, right: of.filter((x) => !isWrong(x)).length };
  });
  const rate = (r: { right: number; total: number }) => r.right / r.total;
  const order = [...rows].sort((a, b) => rate(b) - rate(a) || b.total - a.total);
  const weak = order.at(-1);
  const timed = items.filter((x) => (x.answer?.time_spent_ms ?? 0) > 0);
  const slow = timed.length > 3 ? [...timed].sort((a, b) => b.answer!.time_spent_ms! - a.answer!.time_spent_ms!).slice(0, 3) : [];
  if (!weak) return null;
  return (
    <section className="rx-brief" data-testid="result-brief">
      <h2>{t("ses.analisis_hasil_ujian")}</h2>
      {rate(weak) === 1 ? (
        <p>{X.all}</p>
      ) : (
        <dl>
          {rate(order[0]) > rate(weak) && (
            <div>
              <dt>{X.best}</dt>
              <dd lang="ja">{order[0].name}</dd>
            </div>
          )}
          <div>
            <dt>{X.weak}</dt>
            <dd lang="ja">{weak.name}</dd>
          </div>
        </dl>
      )}
      <ul className="mnb-scroll">
        {rows.map((r) => (
          <li key={r.name}>
            <span lang="ja">{r.name}</span>
            <i className={rate(r) >= 0.7 ? "is-good" : undefined} aria-hidden>
              <b style={{ width: `${rate(r) * 100}%` }} />
            </i>
            <em aria-label={fill(X.row, { a: r.right, b: r.total })}>
              {r.right}/{r.total}
            </em>
          </li>
        ))}
      </ul>
      {timed.length > 0 && <p>{fill(X.time, { n: Math.max(1, Math.round(timed.reduce((a, x) => a + x.answer!.time_spent_ms!, 0) / timed.length / 1000)) })}</p>}
      {slow.length > 0 && (
        <p className="rx-slow">
          {X.slow}
          {slow.map((x) => {
            const n = items.indexOf(x) + 1;
            return (
              <button key={x.question_id} type="button" onClick={() => onOpen(x.question_id)} aria-label={fill(X.open, { n })}>
                {n}
              </button>
            );
          })}
        </p>
      )}
    </section>
  );
}
