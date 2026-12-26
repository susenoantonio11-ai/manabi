"use client";

/**
 * Tab Latihan untuk satu hari dari buku kurikulum (docs/141): kosakata, pola, choukai, bacaan, percakapan, dan flashcard. Semua
 * soalnya dari isi hari itu. Soal mendengar selalu mencocokkan dengan tulisan Jepang, artinya kecil di bawah (permintaan user).
 */
import { useMemo, useState } from "react";
import type { VirtualBoard } from "@/components/class/class-lesson";
import { MaterialPractice } from "@/components/class/material-practice/material-practice";
import { shuffled, type LocalItem, type PracticeMode } from "@/components/class/material-practice/practice-model";
import { RubyLine } from "@/components/questions/ruby-line";
import { useI18n } from "@/lib/i18n/auth-i18n";
import type { DayLesson } from "@/lib/intro-curriculum";
import { isJa, kanaOf, plain } from "@/lib/ruby-text";
import { bookClip, type ClassPack, type PackDay } from "./class-pack";
import { DAY_TEXT, forms, type DayText } from "./day-text";
import { introMaterial } from "./intro-drills";
import "./intro-master.css";

type Said = { ja: string; id: string; clip: string };
const GAP = /\[(.+?)\]/;
const uniq = (list: Said[]) => list.filter((x, i) => list.findIndex((y) => plain(y.ja) === plain(x.ja)) === i);
/** Pengecoh dengan tulisan dan arti yang berbeda dari jawabannya, dan berbeda satu sama lain. */
const others = (x: Said, pool: Said[], n: number) =>
  shuffled(pool)
    .filter((y, i, all) => y.id !== x.id && plain(y.ja) !== plain(x.ja) && all.findIndex((z) => z.id === y.id) === i)
    .slice(0, n);

export function dayItems(day: PackDay, pack: ClassPack, D: DayText) {
  const at = (key: string, lang?: "i") => bookClip(day.n, key, lang);
  const id = (key: string) => `hari-${day.n}:${key}`;
  const words = day.words.map(([ja, mean], i): Said => ({ ja, id: mean, clip: at(`v${i}`) }));
  const talk = day.talk.map(([, ja, mean], i): Said => ({ ja, id: mean, clip: at(`d${i}`) }));
  // Hari dengan percakapan pendek meminjam pengecoh dari hari tetangganya
  const near = pack.days.slice(Math.max(0, day.n - 3), day.n + 1).flatMap((d) => (d.n > day.n + 1 ? [] : d.talk.map(([, ja, mean]): Said => ({ ja, id: mean, clip: "" }))));
  const lines = uniq(talk);
  const told = (x: Said) => ({ full: x.ja, meaning: x.id, after: `intro:${x.clip}` });
  /** Pilihan tulisan Jepang dengan artinya kecil di bawah. */
  const ja = (x: Said, wrong: Said[], sub = true) => ({ options: [x, ...wrong].map((y) => y.ja), ...(sub && { optionSub: [x, ...wrong].map((y) => y.id) }), answer: 0, optionsJa: true });

  const vocab = uniq(words).flatMap((x, i): LocalItem[] => {
    const wrong = others(x, words, 3);
    return [
      { ...told(x), id: id(`meaning:${i}`), form: "meaning", ask: D.askMeaning, stem: x.ja, options: [x.id, ...wrong.map((y) => y.id)], answer: 0 },
      { ...told(x), id: id(`word:${i}`), form: "word", ask: D.askWord, stem: x.id, ...ja(x, wrong, false) },
    ];
  });
  const written = uniq([...day.kanji.map(([, w, mean], i): Said => ({ ja: w, id: mean, clip: at(`k${i}`) })), ...words]).filter((x) => plain(x.ja) !== kanaOf(x.ja));
  const reading = written.length < 3 ? [] : written.map((x, i): LocalItem => ({ ...told(x), id: id(`reading:${i}`), form: "reading", ask: D.askReading, stem: plain(x.ja), options: [kanaOf(x.ja), ...others(x, written, 3).map((y) => kanaOf(y.ja))], answer: 0, optionsJa: true }));

  const gaps = (day.fill ?? []).map(([ja, mean]) => ({ ja, id: mean, gap: GAP.exec(ja)![1] }));
  const fillIn = gaps.map((x, i): LocalItem => ({
    id: id(`fill:${i}`),
    form: "fill",
    ask: D.askFill,
    stem: x.ja.replace(GAP, "（　　）"),
    stemSub: x.id,
    options: [x.gap, ...gaps.filter((y) => y.gap !== x.gap).map((y) => y.gap)],
    answer: 0,
    optionsJa: true,
    full: x.ja.replace(GAP, "$1"),
    meaning: x.id,
    after: `intro:${at(`e${i}`)}`,
  }));
  const sentences = [...day.patterns.map(([, , ja, mean], i): Said => ({ ja, id: mean, clip: at(`p${i}`) })), ...talk, ...day.phrases.map(([ja, mean], i): Said => ({ ja, id: mean, clip: at(`u${i}`) }))];
  const order = sentences.flatMap((x, i): LocalItem[] => {
    const parts = x.ja.split(" ");
    if (parts.length < 3 || parts.length > 7 || !isJa(x.ja)) return [];
    return [{ ...told(x), id: id(`order:${i}`), form: "order", ask: D.askOrder, listen: `intro:${x.clip}`, custom: (p) => <ArrangeParts {...p} D={D} parts={parts} meaning={x.id} /> }];
  });

  const heard = (day.heard ?? []).map(([ja, mean], i): Said => ({ ja, id: mean, clip: at(`q${i}`) }));
  const choukai: LocalItem[] = [
    ...heard.map((x, i): LocalItem => ({ ...told(x), id: id(`heard:${i}`), form: "heard", ask: D.askHeard, listen: `intro:${x.clip}`, ...ja(x, heard.filter((y) => y !== x)) })),
    ...(day.listen && day.write
      ? [
          {
            id: id("dialog"),
            form: "dialog",
            ask: D.askDialog,
            listen: `intro:${day.listen.lines.map((_, i) => at(`l${i}`)).join("|")}`,
            full: day.write[1],
            why: <Script D={D} lines={day.listen.lines} />,
            custom: (p: Parameters<NonNullable<LocalItem["custom"]>>[0]) => <ArrangeParts {...p} D={D} {...answerTiles(day.write![1], day.words.map((x) => x[0]))} question={day.write![0]} />,
          },
        ]
      : []),
    ...lines.map((x, i): LocalItem => ({ ...told(x), id: id(`line:${i}`), form: "line", ask: D.askHeard, listen: `intro:${x.clip}`, ...ja(x, others(x, [...lines, ...(lines.length < 4 ? near : [])], 2)) })),
    ...uniq(words).map((x, i): LocalItem => ({ ...told(x), id: id(`hear:${i}`), form: "word", ask: D.askHeard, listen: `intro:${x.clip}`, ...ja(x, others(x, words, 3)) })),
  ];

  const read: LocalItem[] = day.read
    ? [{ id: id("read"), form: "content", ask: D.askRead, passage: `${day.read.title}\n${day.read.lines.join("\n")}`, stem: day.read.ask[0], stemSub: day.read.ask[1], options: day.read.options.map((x) => x[0]), optionSub: day.read.options.map((x) => x[1]), answer: day.read.answer, optionsJa: true, full: day.read.options[day.read.answer][0], meaning: day.read.options[day.read.answer][1], after: `intro:${at(`c${day.read.answer}`)}` }]
    : [];

  const next = talk.slice(0, -1).flatMap((x, i): LocalItem[] => {
    const reply = talk[i + 1];
    // Kalimat yang muncul dua kali tidak punya satu lanjutan yang pasti
    if (talk.filter((y) => y.ja === x.ja).length > 1) return [];
    const wrong = others(reply, [...talk.filter((y) => y !== x), ...(talk.length < 4 ? near : [])], 2);
    return [{ ...told(reply), id: id(`next:${i}`), form: "next", ask: D.askNext, stem: x.ja, stemSub: x.id, listen: `intro:${x.clip}`, ...ja(reply, wrong) }];
  });
  const mean = lines.map((x, i): LocalItem => ({ ...told(x), id: id(`say:${i}`), form: "meaning", ask: D.askReply, stem: x.ja, options: [x.id, ...others(x, [...lines, ...(lines.length < 4 ? near : [])], 2).map((y) => y.id)], answer: 0 }));

  const card = (key: string, form: string, x: Said, back?: React.ReactNode): LocalItem => ({
    id: id(`card:${key}`),
    form,
    ask: "",
    front: <span lang="ja">{plain(x.ja)}</span>,
    back: (
      <>
        {plain(x.ja) !== kanaOf(x.ja) && <span lang="ja">{kanaOf(x.ja)}</span>}
        <b>{x.id}</b>
        {back}
      </>
    ),
    after: `intro:${x.clip}`,
  });
  const cards = [
    ...uniq(words).map((x, i) => card(`v${i}`, "word", x)),
    ...day.kanji.map(([c, w, m], i) =>
      card(
        `k${i}`,
        "kanji",
        { ja: c, id: m, clip: at(`k${i}`) },
        <span lang="ja">
          <RubyLine text={w} />
        </span>,
      ),
    ),
    ...day.patterns.flatMap(([p, why, ex], i) =>
      isJa(p)
        ? [
            card(
              `p${i}`,
              "pattern",
              { ja: p, id: why, clip: at(`p${i}`) },
              <span lang="ja">
                <RubyLine text={ex} />
              </span>,
            ),
          ]
        : [],
    ),
    ...uniq(sentences.filter((x) => !x.clip.includes(":p"))).map((x, i) => card(`s${i}`, "phrase", x)),
  ];
  return { words: [...vocab, ...reading], pattern: [...fillIn, ...order], choukai, read, talk: [...next, ...mean], cards };
}

/** Jawaban dipecah per kata bila ada spasinya, dan per huruf bila hanya satu kata. Potongan lainnya dari kosakata hari itu. */
function answerTiles(answer: string, words: string[]) {
  const phrase = answer.replace(/。$/, "").split(" ");
  const parts = phrase.length > 1 ? phrase : [...kanaOf(phrase[0])];
  const spare = phrase.length > 1 ? words : words.flatMap((w) => [...kanaOf(w)]);
  return { parts, extra: shuffled([...new Set(spare)].filter((x) => !parts.includes(x))).slice(0, phrase.length > 1 ? 2 : Math.max(2, 7 - parts.length)) };
}

export function DayDrills({ lesson, day, pack, board, drill, onChange, onFinish }: { lesson: DayLesson; day: PackDay; pack: ClassPack; board: VirtualBoard | null; drill: string | null; onChange: (patch: { drill: string; cards: null }) => void; onFinish: (score: number, total: number) => void }) {
  const { locale } = useI18n();
  const D = DAY_TEXT[locale];
  const made = useMemo(() => dayItems(day, pack, D), [day, pack, D]);
  const kinds = { words: [D.words, 8], pattern: [D.pattern, 20], choukai: [D.choukai, 15], read: [D.read, 60], talk: [D.talk, 12], cards: [D.cards, 6] } as const;
  const empty = { pattern: D.patternNone, read: D.readNone } as Record<string, string>;
  const modes = (Object.keys(kinds) as (keyof typeof kinds)[]).map((k): PracticeMode => ({
    id: k,
    testId: `day-drill-${k}`,
    kind: "local",
    name: D.mode[k],
    seconds: kinds[k][1],
    forms: forms(kinds[k][0]).filter((f) => made[k].some((x) => x.form === f.key)),
    items: made[k],
    empty: empty[k],
    ...(k === "cards" ? { unit: "card" } : { onFinish }),
  }));
  return (
    <div data-testid="day-practice">
      <MaterialPractice key={lesson.id} material={introMaterial(lesson.id)} title={`${lesson.number}日目`} label={lesson.title} level={5} modes={modes} mode={drill ?? "words"} onMode={(x) => onChange({ drill: x, cards: null })} board={board} voices />
    </div>
  );
}

function Script({ D, lines }: { D: DayText; lines: [string, string][] }) {
  return (
    <span className="im-script">
      <b>{D.heardWords}</b>
      {lines.map(([who, ja], i) => (
        <span key={i} lang="ja">
          <i>{who}</i> <RubyLine text={ja} />
        </span>
      ))}
    </span>
  );
}

/** Menyusun kalimat atau jawaban dari potongannya. Dinilai begitu semua potongannya terpasang. */
function ArrangeParts({ D, parts, extra = [], meaning, question, done, answered }: { D: DayText; parts: string[]; /** Potongan yang bukan jawabannya. */ extra?: string[]; meaning?: string; question?: string; done: (right: boolean) => void; answered: boolean }) {
  const [tiles] = useState(() => {
    const mixed = shuffled([...parts, ...extra]);
    return mixed.join() === parts.join() ? [...mixed.slice(1), mixed[0]] : mixed;
  });
  const [placed, setPlaced] = useState<number[]>([]);
  return (
    <div className="im-ex is-parts" data-testid="day-arrange">
      {question && (
        <p>
          <b>{question}</b>
        </p>
      )}
      {meaning && <p>{meaning}</p>}
      <div className="im-line" role="group" aria-label={question ? D.answerIs : D.askOrder} lang="ja" data-testid="day-arrange-line">
        {placed.map((i) => (
          <button key={i} type="button" disabled={answered} onClick={() => setPlaced(placed.filter((x) => x !== i))}>
            <RubyLine text={tiles[i]} />
          </button>
        ))}
      </div>
      <div className="im-tiles" lang="ja">
        {tiles.map((c, i) => (
          <button
            key={i}
            type="button"
            disabled={answered || placed.includes(i)}
            onClick={() => {
              const next = [...placed, i];
              setPlaced(next);
              if (next.length === parts.length) done(next.map((x) => tiles[x]).join() === parts.join());
            }}
            data-testid="day-tile"
          >
            <RubyLine text={c} />
          </button>
        ))}
      </div>
    </div>
  );
}
