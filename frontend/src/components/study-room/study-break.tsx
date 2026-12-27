"use client";

/** Bongkar soal setelah dijawab (docs/127). Isinya hanya dari data MANABI dan soal itu sendiri, tidak ada yang dikarang. */
import { useEffect, useMemo, useState } from "react";
import { z } from "zod";
import { StrokeOrder } from "@/components/cards/stroke-order";
import { fill } from "@/components/course/jlpt-text";
import { SourceLink } from "@/components/sources/source-link";
import { api } from "@/lib/api";
import { useI18n } from "@/lib/i18n/auth-i18n";
import { useMeanings } from "@/lib/meanings";
import type { SessionItem } from "@/lib/practice-schemas";
import { hasKanji, linkOf, orderPieces, type Line } from "./study-data";
import { Covered } from "./study-lines";
import type { StudyText } from "./study-text";

type Props = { T: StudyText; item: SessionItem; passage: Line[]; stem: Line[]; evidence: number[]; redSheet: boolean };

export function StudyBreak(p: Props) {
  const { T, item } = p;
  const answer = item.options.find((o) => o.id === item.answer?.correct_option_id)?.text_ja ?? "";
  const kind = item.category;
  return (
    <section className="rb-break" data-testid="study-break">
      <h3 className="jh-serif">{T.breakTitle[kind]}</h3>
      {kind === "kanji" && <KanjiParts {...p} answer={answer} />}
      {kind === "vocabulary" && <Words {...p} text={item.options.map((o) => o.text_ja).join("\n")} />}
      {kind === "grammar" && <Pattern {...p} answer={answer} />}
      {(kind === "reading" || kind === "listening") && <Flow {...p} />}
    </section>
  );
}

function useFetched<T>(key: string, load: () => Promise<T>) {
  const [state, setState] = useState<{ key: string; data: T | null } | null>(null);
  useEffect(() => {
    let alive = true;
    load()
      .then((data) => alive && setState({ key, data }))
      .catch(() => alive && setState({ key, data: null }));
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- load selalu mengikuti key
  }, [key]);
  return state?.key === key ? state.data : undefined;
}

type Row = { ja: string; read?: string | null; mean: string | null; more?: string | null; moreJa?: boolean };
function Table({ T, rows, redSheet }: { T: StudyText; rows: Row[]; redSheet: boolean }) {
  return (
    <div className="rb-rows">
      {rows.map((r, i) => (
        <div key={`${r.ja}${i}`}>
          <span className="rb-jp" lang="ja">
            {r.ja}
            {r.read && r.read !== r.ja && <small>{r.read}</small>}
          </span>
          <span>
            <Covered on={redSheet} T={T}>
              {r.mean || T.noMeaning}
            </Covered>
          </span>
          <span lang={r.moreJa ? "ja" : undefined}>{r.more}</span>
        </div>
      ))}
    </div>
  );
}

// ------------------------------------------------------------------ kanji

const reading = z.object({ reading: z.string() });
const kanjiSchema = z.object({
  character: z.string(),
  meaning_id: z.string().nullable(),
  meanings_en: z.array(z.string()),
  radical: z.string().nullable(),
  on: z.array(reading),
  kun: z.array(reading),
  words: z.array(z.object({ ja: z.string(), reading: z.string().nullable().optional(), id: z.string().nullable(), en: z.string().nullable() })),
});

function KanjiParts({ T, item, answer, redSheet }: Props & { answer: string }) {
  const M = useMeanings();
  const chars = useMemo(() => [...new Set([...`${item.target_text ?? ""}${answer}`].filter((c) => hasKanji(c) && c !== "々"))].slice(0, 3), [item.target_text, answer]);
  const data = useFetched(chars.join(""), () => Promise.all(chars.map((c) => api(`/kanji-library/kanji/${encodeURIComponent(c)}`, kanjiSchema).catch(() => null))));
  if (!chars.length) return <p>{T.breakNone}</p>;
  if (data === undefined) return <p>{T.loading}</p>;
  const found = data?.filter((x) => x !== null) ?? [];
  const words = found.flatMap((k) => k.words.slice(0, 2)).filter((w, i, all) => all.findIndex((x) => x.ja === w.ja) === i);
  return (
    <>
      <div className="rb-kanji">
        {chars.map((c) => {
          const k = found.find((x) => x.character === c);
          return (
            <div key={c}>
              <div className="rb-stroke">
                <StrokeOrder char={c} only="watch" />
              </div>
              {k ? (
                <dl>
                  <dt>{T.on}</dt>
                  <dd lang="ja">{k.on.map((x) => x.reading).join("、") || T.none}</dd>
                  <dt>{T.kun}</dt>
                  <dd lang="ja">{k.kun.slice(0, 4).map((x) => x.reading).join("、") || T.none}</dd>
                  <dt>{T.part}</dt>
                  <dd lang="ja">{k.radical || T.none}</dd>
                  <dt>{T.meaning}</dt>
                  <dd>
                    <Covered on={redSheet} T={T}>
                      {M.kanji(k).text || T.noMeaning}
                    </Covered>
                  </dd>
                </dl>
              ) : (
                <p>{T.breakNone}</p>
              )}
            </div>
          );
        })}
      </div>
      {words.length > 0 && <Table T={T} redSheet={redSheet} rows={words.map((w) => ({ ja: w.ja, read: w.reading, mean: M.exampleWord(w).text }))} />}
      <SourceLink to="kanjidic2" newTab />
    </>
  );
}

// ------------------------------------------------------------------ kosakata

/** Arti Inggris dari kamus bisa sangat panjang, tiga yang pertama cukup untuk membedakan. */
const short = (en: string[]) => en.flatMap((x) => x.split("; ")).slice(0, 3).join("; ");
const wordList = z.object({ items: z.array(z.object({ word: z.string(), reading: z.string(), en: z.array(z.string()), meaning: z.string().nullable(), example: z.object({ ja: z.string() }).nullable() })) });
function Words({ T, text, redSheet }: Props & { text: string }) {
  const M = useMeanings();
  const lang = M.lang === "id" ? "id" : "en";
  const data = useFetched(`${lang}|${text}`, () => api("/study/dictionary/board", wordList, { method: "POST", body: { text, lang } }));
  if (data === undefined) return <p>{T.loading}</p>;
  // Akhiran seperti いく di 連れていく sering tertukar dengan kata lain yang bunyinya sama, jadi kata berkanji didahulukan
  const kanji = data?.items.filter((w) => hasKanji(w.word)) ?? [];
  const words = kanji.length > 1 ? kanji : (data?.items ?? []);
  if (!words.length) return <p>{T.breakNone}</p>;
  return (
    <>
      <Table T={T} redSheet={redSheet} rows={words.slice(0, 6).map((w) => ({ ja: w.word, read: w.reading, mean: M.exampleWord({ ja: w.word, reading: w.reading, en: short(w.en), id: lang === "id" ? w.meaning : null }).text, more: w.example?.ja, moreJa: true }))} />
      <SourceLink to="jmdict" newTab />
    </>
  );
}

// ------------------------------------------------------------------ grammar

const patternSchema = z.object({ id: z.string(), pattern: z.string(), meaning_id: z.string().nullable(), meaning_en: z.string().nullable().optional() });
const patternDetail = patternSchema.extend({ formation: z.string().nullable(), examples: z.array(z.object({ ja: z.string() })) });
const bare = (x: string) => x.replace(/[〜～~\s　（）()・/].*?/g, "");

/** Pola di setiap pilihan yang ada di Grammar Library, yang benar dulu. */
async function patternsOf(options: string[]) {
  const rows = await Promise.all(
    options.map(async (o) => {
      const key = bare(o);
      if (key.length < 2 || key.length > 14) return null;
      const list = await api(`/grammar?q=${encodeURIComponent(key)}`, z.array(patternSchema)).catch(() => []);
      const hit = list.find((x) => bare(x.pattern) === key) ?? list.find((x) => key.startsWith(bare(x.pattern)) && bare(x.pattern).length >= 2);
      return hit ? api(`/grammar/${hit.id}`, patternDetail).catch(() => null) : null;
    }),
  );
  return rows.filter((x) => x !== null).filter((x, i, all) => all.findIndex((y) => y.id === x.id) === i);
}

function Pattern({ T, item, stem, answer, redSheet }: Props & { answer: string }) {
  const { locale } = useI18n();
  const key = item.options.map((o) => o.text_ja).sort((a, b) => Number(b === answer) - Number(a === answer));
  const data = useFetched(key.join("|"), () => patternsOf(key));
  const text = stem.map((l) => l.ja).join("");
  const blank = /[（(][\s　]*[）)]|＿+|_{2,}/.exec(text);
  const around = blank ? [text.slice(0, blank.index).split(/[、。]/).at(-1), answer, text.slice(blank.index + blank[0].length).replace(/^[、。]/, "").split(/[、。]/)[0]] : [];
  const order = orderPieces(stem, answer);
  return (
    <>
      {blank && (
        <div className="rb-formula" lang="ja">
          {around.map((x, i) =>
            x ? (
              <span key={i} className={i === 1 ? "is-key" : undefined}>
                {x}
              </span>
            ) : null,
          )}
        </div>
      )}
      {data === undefined ? (
        <p>{T.loading}</p>
      ) : data?.length ? (
        <Table T={T} redSheet={redSheet} rows={data.map((g) => ({ ja: g.pattern, read: g.formation, mean: (locale === "en" ? g.meaning_en : null) || g.meaning_id, more: g.examples[0]?.ja, moreJa: true }))} />
      ) : (
        !blank && !order && <p>{T.breakNone}</p>
      )}
      {order && <Order key={item.question_id} T={T} seed={item.question_id} {...order} />}
    </>
  );
}

function Order({ T, seed, head, pieces, tail }: { T: StudyText; seed: string; head: string; pieces: string[]; tail: string }) {
  const [picked, setPicked] = useState<number[]>([]);
  // Urutan acak yang tetap untuk satu soal, tidak pernah sama dengan jawabannya
  const shuffled = useMemo(() => {
    const turns = [[2, 0, 3, 1], [1, 3, 0, 2], [3, 1, 0, 2], [2, 3, 1, 0]];
    return turns[[...seed].reduce((a, c) => a + c.charCodeAt(0), 0) % turns.length];
  }, [seed]);
  const full = picked.length === pieces.length;
  const right = full && picked.every((x, i) => x === i);
  return (
    <div className="rb-order" data-testid="study-order">
      <p>
        <b>{T.order}</b> {T.orderHow}
      </p>
      <div className="rb-slots" lang="ja">
        {head && <span>{head}</span>}
        {pieces.map((_, i) => (
          <button key={i} type="button" className="is-slot" disabled={picked[i] === undefined} aria-label={picked[i] === undefined ? fill(T.orderBox, { n: i + 1 }) : pieces[picked[i]]} onClick={() => setPicked((p) => p.filter((_, n) => n !== i))}>
            {picked[i] === undefined ? "　" : pieces[picked[i]]}
          </button>
        ))}
        {tail && <span>{tail}</span>}
      </div>
      <div className="rb-slots" lang="ja">
        {shuffled.map((i) => (
          <button key={i} type="button" disabled={picked.includes(i)} onClick={() => setPicked((p) => [...p, i])} data-testid={`order-${i}`}>
            {pieces[i]}
          </button>
        ))}
      </div>
      <p aria-live="polite" className="rb-order-note">
        <b>{full ? (right ? T.orderRight : T.orderWrong) : ""}</b>
      </p>
    </div>
  );
}

// ------------------------------------------------------------------ bacaan dan percakapan

/** Awal, kalimat yang membelok, dan bagian yang paling dekat dengan jawaban. Urut seperti di bacaannya. */
function Flow({ T, passage, evidence }: Props) {
  if (!passage.length) return <p>{T.breakNone}</p>;
  const turns = passage.flatMap((l, i) => (i > 0 && linkOf(l.ja) && !evidence.includes(i) ? [i] : [])).slice(0, 3);
  const at = [...new Set([0, ...turns, ...evidence, ...(evidence.length ? [] : [passage.length - 1])])].sort((a, b) => a - b);
  const name = (i: number) => {
    if (evidence.includes(i)) return T.answerHere;
    if (i === 0) return T.first;
    const link = linkOf(passage[i].ja);
    return link ? T.links[link] : T.last;
  };
  return (
    <ol className="rb-flow">
      {at.map((i) => (
        <li key={i} className={evidence.includes(i) ? "is-key" : undefined}>
          <b>{name(i)}</b>
          <span className="rb-jp" lang="ja">
            {passage[i].ja}
          </span>
          {passage[i].translation && <span>{passage[i].translation}</span>}
        </li>
      ))}
    </ol>
  );
}
