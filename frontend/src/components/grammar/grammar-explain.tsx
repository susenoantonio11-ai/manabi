"use client";

/**
 * Halaman penjelasan Grammar Master Class (/grammar), docs/165, desain disetujui user 2026-12-27: tujuan, empat buku, kurikulum per minggu,
 * satu pertemuan, dan gerbangnya, lalu tombol ke Smart Classroom. Dipasang di dalam ClassDoor dan dilihat semua orang di /grammar. Tombolnya
 * membuka ruang kelas, tamu mendapat materi contohnya (docs/166).
 * Jumlah pola, soal, minggu, dan nama polanya dari curriculum-data.ts, jadi sama dengan halaman Kurikulum dan bukunya.
 */
import Link from "next/link";
import { Fragment, useEffect, useState } from "react";
import type { z } from "zod";
import { CURRICULUM_PATH, GRAMMAR_BOOKS, grammarBookOf } from "@/components/about/curriculum-data";
import { CURRICULUM_GRAMMAR_TEXT } from "@/components/about/curriculum-grammar-text";
import { useAuth } from "@/components/auth/auth-provider";
import { useWidePage } from "@/components/class/smart-room/smart-room";
import { fill } from "@/components/course/jlpt-text";
import "@/components/intro/intro-explain.css";
import { ClassBackButton } from "@/components/layout/page-back";
import { SourceLink } from "@/components/sources/source-link";
import { api } from "@/lib/api";
import { GRAMMAR_MASTER_CLASS } from "@/lib/brand-assets";
import { CLASS_DOORS, INTRO_PAGE } from "@/lib/class-doors";
import { PROGRAM_CRUMB, PROGRAMS_HREF } from "@/lib/course-labels";
import { useI18n } from "@/lib/i18n/auth-i18n";
import { classEntrySchema } from "@/lib/my-learning";
import { GRAMMAR_EXPLAIN_TEXT, type GrammarLevel } from "./grammar-explain-text";
import "./grammar-explain.css";

const LEVELS: GrammarLevel[] = [4, 3, 2, 1];
/** Kalimat di papan: sebab dan polanya. Akibatnya selalu sama. Ditulis untuk halaman ini, bukan salinan buku. */
const SAY: Record<GrammarLevel, [string, string]> = {
  4: ["電車が遅れた", "ので"],
  3: ["電車が遅れた", "せいで"],
  2: ["電車が遅れた", "ばかりに"],
  1: ["電車の遅延", "ゆえに"],
};
/** Satu kata Jepang yang mewakili setiap minggu. */
const WEEK_SIGNS: Record<GrammarLevel, string[]> = {
  4: "ので しか なさい ため ながら おく たら のに くれる させる ほど すぎる".split(" "),
  3: "せいで うちに として くらい わけだ ふり さえ べき がち つれて ついで くせに 際に 文末 意見".split(" "),
  2: "以上 次第 限り つつ 抜く 得る ものか にしろ 応じて やら ぶる つまり 文末 意見".split(" "),
  1: "境に がてら ゆえ 最後 ものを まじき 極み すら たる ずくめ 即して いわば 文体 意見".split(" "),
};
/** Soal, menit, dan jawaban benar yang diperlukan di gerbang setiap level, sesuai bukunya. */
const GATES: Record<GrammarLevel, { q: number; m: number; pass: number }> = {
  4: { q: 21, m: 25, pass: 19 },
  3: { q: 23, m: 20, pass: 18 },
  2: { q: 22, m: 20, pass: 18 },
  1: { q: 20, m: 20, pass: 16 },
};
const STEPS: [string, number][] = [["めあて", 10], ["形", 30], ["場面", 30], ["練習", 40], ["まとめ", 10]];
const RIGHT = "せいで";
const CHOICES = [RIGHT, "おかげで", "ように"];
const PATTERNS = GRAMMAR_BOOKS.reduce((n, b) => n + b.facts.patterns, 0);
/** Simulasi 1 di buku N3 ke atas bukan gerbang. */
const isGate = (l: { k: string; p: string }) => l.k === "g" && l.p.startsWith("Gerbang");
const meetingsOf = (level: GrammarLevel) => grammarBookOf(level)!.lessons.filter(isGate).map((l) => l.m);

export function GrammarExplain() {
  const { locale } = useI18n();
  const T = GRAMMAR_EXPLAIN_TEXT[locale];
  useWidePage();
  const { status } = useAuth();
  // Hanya siswa yang programnya memuat grammar melihat "Start learning", lalu "Lanjutkan belajar" (user 2026-12-27 22:21 WIB)
  const [entry, setEntry] = useState<z.infer<typeof classEntrySchema> | null>(null);
  useEffect(() => {
    if (status !== "authenticated") return;
    let live = true;
    api("/my-learning/classes/grammar", classEntrySchema).then((e) => live && setEntry(e)).catch(() => undefined);
    return () => {
      live = false;
    };
  }, [status]);
  const enter = (
    <Link href={CLASS_DOORS["/grammar"]} className="ix-cta" data-testid="grammar-enter">
      {entry?.enrolled ? (entry.started ? T.resume : T.start) : T.enter}
    </Link>
  );
  const [level, setLevel] = useState<GrammarLevel>(4);
  const [open, setOpen] = useState<{ level: GrammarLevel; week: number }>({ level: 4, week: 1 });
  const [answer, setAnswer] = useState("");
  const [cause, pattern] = SAY[level];

  const week = () => {
    const book = grammarBookOf(open.level)!;
    const own = book.lessons.filter((l) => l.w === open.week);
    const gate = own.findLast(isGate);
    return (
      <div className="gx-week" aria-live="polite" data-testid="grammar-week">
        <h3>
          {fill(T.week, { l: open.level, n: open.week })}: <span lang="id">{book.weeks[open.week - 1].t}</span>
        </h3>
        <ol>
          {own.filter((l) => l.k === "p").map((l) => (
            <li key={l.n}>
              <b lang="ja">{l.p}</b>
              <span lang="id">{l.t}</span>
            </li>
          ))}
        </ol>
        <p>{gate ? fill(T.endGate, { n: gate.p.replace(/\D/g, "") }) : T.endWorkshop}</p>
        {T.bookLanguage && <p>{T.bookLanguage}</p>}
      </div>
    );
  };
  /** Isi tambahan di bawah kalimat setiap langkah. */
  const examples = [
    null,
    <p key="1" className="gx-ja" lang="ja">友だちの＋おかげで　／　雨の＋せいで</p>,
    <p key="2" className="gx-ja" lang="ja">「引っ越し、早かったですね。」<br />「ええ、友だちのおかげです。」</p>,
    <Fragment key="3">
      <p className="gx-ja" lang="ja">バスが来なかった（　　）、遅刻しました。</p>
      <div className="gx-choices" role="group" aria-label={T.answers} translate="no">
        {CHOICES.map((c) => (
          <button key={c} type="button" lang="ja" aria-pressed={c === answer} className={c !== answer ? undefined : c === RIGHT ? "is-right" : "is-wrong"} onClick={() => setAnswer(c)} data-testid="grammar-choice">
            {c}
          </button>
        ))}
      </div>
      <p className="gx-why" aria-live="polite" data-testid="grammar-why">{T.why[answer]}</p>
    </Fragment>,
    null,
  ];

  return (
    <div className="ix gx" data-testid="grammar-hub">
      <section className="gx-hero" aria-labelledby="gx-title">
        <div className="mcl-crumbs">
          <ClassBackButton fallback={PROGRAMS_HREF} />
          <nav aria-label="Breadcrumb" className="mcl-crumb-list">
            <Link href={PROGRAM_CRUMB.href}>{PROGRAM_CRUMB.label}</Link>
            <span aria-hidden>›</span>
            <strong aria-current="page">{GRAMMAR_MASTER_CLASS}</strong>
          </nav>
        </div>
        <div className="lp-wrap gx-row">
          <div className="gx-say">
            <p className="ix-name">
              {GRAMMAR_MASTER_CLASS} <span lang="ja">文法</span>
            </p>
            <h1 id="gx-title">
              <span>{T.title[0]} </span>
              <span>{T.title[1]}</span>
            </h1>
            <p className="ix-lead">{fill(T.lead, { n: PATTERNS })}</p>
            <div className="ix-go">
              {enter}
              <a href="#tujuan">{T.read}</a>
            </div>
          </div>
          <div className="gx-sign" aria-live="polite" data-testid="grammar-sign">
            <div>
              <p className="gx-line-ja" lang="ja">
                <span>{cause}</span>
                <b className={`is-n${level}`}>{pattern}</b>
                <span>会議に間に合いませんでした。</span>
              </p>
              <p>{T.says[level][0]}</p>
              <p className="gx-feel">{T.says[level][1]}</p>
            </div>
          </div>
        </div>
        <div className="gx-town" aria-hidden />
        <div className="gx-bar">
          <div className="lp-wrap" role="group" aria-label={T.pickLevel}>
            {LEVELS.map((n) => (
              <button key={n} type="button" aria-pressed={n === level} onClick={() => setLevel(n)} data-testid={`grammar-level-${n}`}>
                <b>N{n}</b>
                <span>{T.tone[n]}</span>
              </button>
            ))}
          </div>
        </div>
      </section>

      <section id="tujuan" className="gx-goal" aria-labelledby="gx-goal">
        <div className="lp-wrap">
          <div>
            <h2 id="gx-goal">{T.goalTitle}</h2>
            {T.goal.map((x) => (
              <p key={x} className="ix-lead">
                {x}
              </p>
            ))}
          </div>
          <dl>
            <div>
              <dt>{T.beginner[0]}</dt>
              <dd>
                {T.beginner[1]}
                <Link href={INTRO_PAGE}>Introduce to Japanese</Link>
                {T.beginner[2]}
              </dd>
            </div>
            {T.fit.map(([who, what]) => (
              <div key={who}>
                <dt>{who}</dt>
                <dd>{what}</dd>
              </div>
            ))}
          </dl>
        </div>
      </section>

      <section id="buku" className="gx-books" aria-labelledby="gx-books">
        <div className="lp-wrap">
          <h2 id="gx-books">{T.booksTitle}</h2>
          <ol>
            {LEVELS.map((n) => {
              const book = grammarBookOf(n)!;
              return (
                <li key={n} data-testid={`grammar-book-${n}`}>
                  <Link href={`${CURRICULUM_PATH}${book.home}`} aria-label={book.name}>
                    {/* eslint-disable-next-line @next/next/no-img-element -- srcset sendiri, gambar statis dari /public */}
                    <img src={`/about/kurikulum-sampul-n${n}-532.webp`} srcSet={`/about/kurikulum-sampul-n${n}-532.webp 532w, /about/kurikulum-sampul-n${n}.webp 1064w`} sizes="178px" width={532} height={756} alt={CURRICULUM_GRAMMAR_TEXT[n][locale].coverAlt} loading="lazy" />
                  </Link>
                  <div>
                    <h3 lang="ja">{book.name}</h3>
                    <p className="gx-facts">{fill(T.bookFacts, { p: book.facts.patterns, w: book.facts.weeks, q: book.facts.questions.toLocaleString(locale) })}</p>
                    <p>{T.can[n]}</p>
                  </div>
                </li>
              );
            })}
          </ol>
          <div className="gx-more">
            <p>{T.qr}</p>
            <Link href={`${CURRICULUM_PATH}${grammarBookOf(4)!.home}`} data-testid="grammar-curriculum">
              {T.curriculum}
            </Link>
          </div>
        </div>
      </section>

      <section id="kurikulum" className="gx-map" aria-labelledby="gx-map">
        <div className="lp-wrap">
          <h2 id="gx-map">{T.mapTitle}</h2>
          <p className="ix-lead">{T.mapLead}</p>
          {LEVELS.map((n) => {
            const { weeks } = grammarBookOf(n)!;
            return (
              <div key={n} className="gx-level">
                <h3>
                  N{n} <small>{fill(T.weeks, { n: weeks.length })}</small>
                </h3>
                <div className={`gx-weeks is-n${n}`}>
                  {weeks.map((w) => (
                    <button key={w.n} type="button" aria-pressed={n === open.level && w.n === open.week} aria-label={`${fill(T.week, { l: n, n: w.n })}, ${w.t}`} onClick={() => setOpen({ level: n, week: w.n })} data-testid={`grammar-week-${n}-${w.n}`}>
                      <small>{w.n}</small>
                      <span lang="ja">{WEEK_SIGNS[n][w.n - 1]}</span>
                    </button>
                  ))}
                </div>
                {n === open.level && week()}
              </div>
            );
          })}
          <p className="ix-note">{T.levelNote}</p>
        </div>
      </section>

      <section className="gx-day" aria-labelledby="gx-day">
        <div className="lp-wrap">
          <div>
            <h2 id="gx-day">{T.dayTitle}</h2>
            <p className="ix-lead">
              {T.dayLead[0]}
              <span lang="ja">おかげで</span>
              {T.dayLead[1]}
              <span lang="ja">せいで</span>
              {T.dayLead[2]}
            </p>
          </div>
          <ol>
            {STEPS.map(([step, minutes], i) => (
              <li key={step}>
                <i>{fill(T.minutes, { n: minutes })}</i>
                <h3>
                  <span lang="ja">{step}</span>
                  {T.steps[i] && <small> {T.steps[i]}</small>}
                </h3>
                <div>
                  {T.stepBody[i]}
                  {examples[i]}
                </div>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section id="capaian" className="gx-gate" aria-labelledby="gx-gate">
        <div className="lp-wrap">
          <h2 id="gx-gate">{T.gateTitle}</h2>
          <p className="ix-lead">{T.gateLead}</p>
          <table>
            <thead>
              <tr>
                {T.gateHead.map((h) => (
                  <th key={h} scope="col">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {LEVELS.map((n) => (
                <tr key={n} data-testid={`grammar-gate-${n}`}>
                  <th scope="row">N{n}</th>
                  {[meetingsOf(n).join(", "), fill(T.gateTest, GATES[n]), fill(T.gatePass, { n: GATES[n].pass }), T.gateLast[n]].map((x, i) => (
                    <td key={i} data-label={T.gateHead[i + 1]}>
                      {x}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
          <p className="ix-note">{T.gateNote}</p>
        </div>
      </section>

      <section id="masuk" className="gx-in" aria-labelledby="gx-in">
        <div className="lp-wrap">
          <div>
            <h2 id="gx-in">{T.inTitle}</h2>
            <p className="ix-lead">{T.inLead}</p>
            <div className="ix-go">{enter}</div>
            <p className="ix-note">
              <SourceLink />
            </p>
          </div>
          <div className="gx-formula" lang="ja" role="img" aria-label={T.formula}>
            <p>
              <b className="is-verb">動詞・い形容詞</b>＋<b>ので</b>
            </p>
            <p>
              <b className="is-noun">名詞・な形容詞</b>＋な＋<b>ので</b>
            </p>
          </div>
          {/* eslint-disable-next-line @next/next/no-img-element -- foto Sensei dari /public */}
          <img src="/home/sensei-welcome.webp" width={1126} height={1080} alt={T.sensei} loading="lazy" />
        </div>
      </section>
    </div>
  );
}
