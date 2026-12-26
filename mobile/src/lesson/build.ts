/** Menyusun satu pertemuan dari data MANABI: tujuan, bentuk, adegan, latihan, dan yang dibawa pulang. Tidak ada isi karangan. */
import CHOUKAI from "@/content/choukai.json";
import INTRO from "@/content/intro.json";
import READING from "@/content/reading.json";
import { load } from "@/lib/api";
import { bookClip, openBook } from "@/lib/book";
import { wordCard, wordMean, type Card, type Word } from "@/lib/cards";
import { kanaClip, talkClip, ttsClip, type Clip } from "@/lib/clips";
import { pick, say, type Lang, type Say } from "@/lib/i18n";
import { isJa, kanaOf, plain, tokens, type Token } from "@/lib/ruby";
import { lineData, TEN, type GrammarRow, type LineId } from "./lines";
import { SIZE, type Built, type Form, type Minutes, type Question } from "./model";
import { mixed, others, weave } from "./quiz";

type Example = { word: string; romaji: string; id: string; en: string };
type Letters = { kind: "letters"; id: string; book: string; number: number; day: number; script: string; range: string; rows: { kana: string; romaji: string }[][]; examples: Example[] };
type Day = { kind: "day"; id: string; number: number; title: string; sign: string };
type Ctx = { lang: Lang; t: Say; minutes: Minutes };
type Said = { ja: string; mean: string; clip?: Clip | null; ruby?: Token[] };

const uniq = <T extends { ja: string }>(list: T[]) => list.filter((x, i) => list.findIndex((y) => y.ja === x.ja) === i);
const noteOf = (meaning: string, form: string, example = "", example_tr = "") => ({ meaning: meaning.slice(0, 300), form: form.slice(0, 300), example: example.slice(0, 300), example_tr: example_tr.slice(0, 300) });
const heard = (x: Said): Clip[] => (x.clip ? [x.clip] : [ttsClip(x.ja)]);

/** Tiga jenis soal kata: artinya, tulisannya, dan yang terdengar. */
function wordQuiz(list: Said[], { t }: Ctx): Question[][] {
  const told = (x: Said) => ({ full: x.ja, meaning: x.mean });
  return [
    list.flatMap((x) => mixed({ ...told(x), ask: t(`Mana yang artinya ${x.mean}?`, `Which one means ${x.mean}?`, `「${x.mean}」はどれですか。`), options: [x, ...others(x, list, 3)].map((y) => y.ja), answer: 0 })),
    list.flatMap((x) => mixed({ ...told(x), ask: t("Kata mana yang terdengar?", "Which word do you hear?", "どのことばが聞こえますか。"), listen: heard(x), options: [x, ...others(x, list, 3)].map((y) => y.ja), answer: 0 })),
    list.flatMap((x) => mixed({ ...told(x), ask: t("Apa artinya?", "What does it mean?", "どんな意味ですか。"), stem: x.ja, options: [x, ...others(x, list, 3)].map((y) => y.mean), answer: 0 })),
  ];
}
const lineQuiz = (list: Said[], { t }: Ctx): Question[] =>
  uniq(list).flatMap((x) => {
    const all = [x, ...others(x, list, 2)];
    return mixed({ full: x.ja, meaning: x.mean, ask: t("Kalimat mana yang terdengar?", "Which sentence do you hear?", "どの文が聞こえますか。"), listen: heard(x), options: all.map((y) => y.ja), sub: all.map((y) => y.mean), answer: 0 });
  });

// ---------- Introduce to Japanese ----------
const ROMAJI = new Map((INTRO.lessons as (Letters | Day)[]).flatMap((l) => (l.kind === "letters" ? l.rows.flat().map((x) => [x.kana, x.romaji] as const) : [])));
const POOL = (INTRO.lessons as (Letters | Day)[]).flatMap((l) => (l.kind === "letters" ? l.examples : []));

async function letters(l: Letters, c: Ctx): Promise<Built> {
  const { t, lang } = c;
  const book = await openBook().catch(() => null);
  const part = book?.pack.letters[l.book];
  const mean = (w: Example) => (lang === "id" ? w.id : w.en);
  const all = l.rows.flat();
  const own: (Example & { clip?: Clip | null })[] = part
    ? part.words.map(([ja, id], i) => ({ word: plain(ja), romaji: "", id, en: POOL.find((w) => w.word === plain(ja))?.en ?? id, clip: kanaClip(`w:${plain(ja)}`) ?? bookClip(book, part.day, `v${part.from[1] + i}`) }))
    : l.examples.map((w) => ({ ...w, clip: kanaClip(`w:${w.word}`) }));
  const sample = (k: string) => [...own, ...POOL].find((w) => w.word.startsWith(k)) ?? [...own, ...POOL].find((w) => w.word.includes(k));
  const words: Said[] = own.map((w) => ({ ja: w.word, mean: mean(w), clip: w.clip }));
  const sound = (x: { kana: string; romaji: string }, i: number) => kanaClip(x.romaji) ?? (part ? bookClip(book, part.day, `z${part.from[0] + i}`) : null) ?? ttsClip(x.kana);
  const forms = all.map((x, i): Form => {
    const w = sample(x.kana);
    const how = part?.letters.find((y) => y.k === x.kana);
    return {
      chip: x.kana,
      draw: x.kana,
      read: x.romaji === "-" ? undefined : x.romaji,
      note: lang === "id" ? how?.note || undefined : undefined,
      clip: x.romaji === "-" ? null : sound(x, i),
      example: w && { ja: w.word, read: w.romaji, mean: mean(w), clip: kanaClip(`w:${w.word}`) ?? ttsClip(w.word) },
    };
  });
  const kana: Said[] = all.flatMap((x, i) => (x.romaji === "-" ? [] : [{ ja: x.kana, mean: x.romaji, clip: sound(x, i) }]));
  const near: Said[] = kana.length >= 4 ? kana : [...kana, ...["あ", "い", "う", "え", "お"].filter((k) => !kana.some((x) => x.ja === k)).map((k) => ({ ja: k, mean: ROMAJI.get(k)! }))];
  const reads = kana.flatMap((x) => mixed({ full: x.ja, meaning: x.mean, ask: t("Dibaca apa huruf ini?", "How do you read this letter?", "何と読みますか。"), stem: x.ja, options: [x, ...others(x, near, 3)].map((y) => y.mean), answer: 0 }));
  const hears = kana.flatMap((x) => mixed({ full: x.ja, meaning: x.mean, ask: t("Huruf mana yang terdengar?", "Which letter do you hear?", "どの文字が聞こえますか。"), listen: heard(x), options: [x, ...others(x, near, 3)].map((y) => y.ja), answer: 0 }));
  const sushi = l.id === "h2";
  const scene: Said[] = part?.talk.length
    ? part.talk.map(([, ja, m], i) => ({ ja: plain(ja), ruby: tokens(ja), mean: m, clip: bookClip(book, part.day, `d${part.from[2] + i}`) ?? ttsClip(plain(ja)) }))
    : sushi
      ? [{ ja: "すしを ください。", mean: t("Saya minta sushi.", "Sushi, please.", "おすしを頼みます。"), clip: ttsClip("すしをください。") }]
      : [];
  const first = words[0];
  return {
    lesson: {
      title: l.range,
      sub: `${l.script === "hiragana" ? "Hiragana" : "Katakana"}, ${t(`Pertemuan ${l.number}`, `Lesson ${l.number}`, `第${l.number}回`)}`,
      goal: {
        head: t(`Hari ini kamu akan membaca ${all.length} huruf`, `Today you will read ${all.length} letters`, `今日は${all.length}つの文字を読みます`),
        big: l.rows.map((r) => r.map((x) => x.kana).join(all.length > 12 ? " " : "")).join("\n"),
        note: first && t(`Setelah itu, kamu bisa membaca ${first.ja}, artinya ${first.mean}.`, `After that you can read ${first.ja}, ${first.mean}.`, `そのあと、「${first.ja}」が読めるようになります。`),
      },
      formHead: t("Lihat arah goresannya", "Watch how it is written", "書き順を見ましょう"),
      forms,
      sceneHead: sushi ? t("Pakai di depan toko sushi", "Use it at the sushi shop", "おすし屋さんで使いましょう") : t("Dengarkan, lalu tirukan", "Listen, then repeat", "聞いて、まねしましょう"),
      shop: sushi,
      scene,
      quiz: weave([reads, hears, ...wordQuiz(words, c)], SIZE[c.minutes].quiz),
      items: words.length ? words : kana,
      // Pertemuan pertama belum punya kata, jadi hurufnya sendiri yang menjadi kartu
      cards: own.length
        ? own.map((w): Card => ({ id: `intro:${w.word}`, ja: w.word, read: w.romaji || w.word, mean: mean(w), from: l.range, clip: kanaClip(`w:${w.word}`) ? `w:${w.word}` : undefined }))
        : kana.map((x): Card => ({ id: `intro:${x.ja}`, ja: x.ja, read: x.ja, mean: x.mean, from: l.range, clip: kanaClip(x.mean) ? x.mean : undefined })),
      href: `/course/introduce-to-japanese/class?view=class&tab=board&lesson=${l.id}`,
      note: noteOf(l.range, all.map((x) => x.kana).join(" "), first?.ja, first?.mean),
      activity: "class",
      sources: "all",
    },
  };
}

async function day(l: Day, c: Ctx): Promise<Built> {
  const { t } = c;
  const book = await openBook();
  const d = book?.pack.days.find((x) => x.n === l.number);
  if (!d) return { lesson: null, why: t("Isi buku untuk hari ini belum tersedia untuk akunmu.", "The book for this day is not available for your account yet.", "この日の教材は、まだこのアカウントでは使えません。") };
  const at = (key: string) => bookClip(book, d.n, key);
  const saidOf = (ja: string, mean: string, key: string): Said => ({ ja: plain(ja), ruby: tokens(ja), mean, clip: at(key) ?? ttsClip(plain(ja)) });
  const words = d.words.map(([ja, m], i) => ({ ...saidOf(ja, m, `v${i}`), read: kanaOf(ja) }));
  const talk = d.talk.map(([who, ja, m], i) => ({ ...saidOf(ja, m, `d${i}`), who }));
  const phrases = d.phrases.map(([ja, m], i) => saidOf(ja, m, `u${i}`));
  const forms: Form[] = [
    ...d.patterns.map(([p, why, ja, m], i): Form => ({ chip: plain(p), big: plain(p), ruby: tokens(p), note: why, example: { ja: plain(ja), read: kanaOf(ja), mean: m, clip: at(`p${i}`) ?? ttsClip(plain(ja)) } })),
    ...d.kanji.map(([k, w, m], i): Form => ({ chip: k, draw: k, example: { ja: plain(w), read: kanaOf(w), mean: m, clip: at(`k${i}`) ?? ttsClip(plain(w)) } })),
    ...words.map((w): Form => ({ chip: w.ja, big: w.ja, ruby: w.ruby, mean: w.mean, clip: w.clip })),
  ];
  const listening = (d.heard ?? []).map(([ja, m], i) => saidOf(ja, m, `q${i}`));
  const gaps = (d.fill ?? []).flatMap(([ja, m]) => {
    const g = /\[(.+?)\]/.exec(ja);
    return g ? [{ ja, mean: m, gap: g[1] }] : [];
  });
  const fill = gaps.flatMap((x) =>
    mixed({ ask: t("Isi bagian yang kosong", "Fill in the blank", "空いているところに入るのはどれですか。"), stem: plain(x.ja.replace(/\[.+?\]/, "（　）")), stemSub: x.mean, options: [x.gap, ...new Set(gaps.map((y) => y.gap).filter((y) => y !== x.gap))].slice(0, 4), answer: 0, full: plain(x.ja.replace(/\[(.+?)\]/, "$1")), meaning: x.mean }),
  );
  const read = d.read ? mixed({ ask: d.read.ask[1], stem: [d.read.title, ...d.read.lines].map(plain).join("\n"), options: d.read.options.map((o) => plain(o[0])), sub: d.read.options.map((o) => o[1]), answer: d.read.answer, full: plain(d.read.options[d.read.answer][0]), meaning: d.read.options[d.read.answer][1] }) : [];
  return {
    lesson: {
      title: t(`Hari ${l.number}`, `Day ${l.number}`, `${l.number}日目`),
      sub: l.title,
      goal: { head: d.title, big: l.sign, note: d.goal },
      formHead: t("Kenali pola dan katanya", "Get to know the patterns and words", "文型とことばを見ましょう"),
      forms,
      sceneHead: t("Dengarkan percakapannya", "Listen to the conversation", "会話を聞きましょう"),
      scene: talk.length ? talk : phrases,
      quiz: weave([...wordQuiz(uniq(words), c), listening.length ? lineQuiz(listening, c) : [], lineQuiz(talk, c), fill, read], SIZE[c.minutes].quiz),
      items: words.map((w) => ({ ja: w.ja, read: w.read === w.ja ? undefined : w.read, mean: w.mean })),
      cards: uniq(words).filter((w) => isJa(w.ja)).map((w): Card => ({ id: `intro:${w.ja}`, ja: w.ja, read: w.read, mean: w.mean, from: t(`Hari ${l.number}`, `Day ${l.number}`, `${l.number}日目`) })),
      href: `/course/introduce-to-japanese/class?view=class&tab=board&lesson=${l.id}`,
      note: noteOf(d.title, d.patterns.map((p) => plain(p[0])).join("、"), talk[0]?.ja, talk[0]?.mean),
      activity: "class",
      sources: "all",
    },
  };
}

// ---------- Vocabulary ----------
async function vocabulary(id: string, c: Ctx): Promise<Built> {
  const { t, lang } = c;
  const [set, n] = [id.slice(0, id.lastIndexOf(".")), Number(id.slice(id.lastIndexOf(".") + 1))];
  const { items } = await load<{ items: Word[] }>(`/vocab/sets/${set}/words`);
  const list = items.slice((n - 1) * TEN, n * TEN);
  const title = t(`Kata ${(n - 1) * TEN + 1} – ${(n - 1) * TEN + list.length}`, `Words ${(n - 1) * TEN + 1} – ${(n - 1) * TEN + list.length}`, `${(n - 1) * TEN + 1} – ${(n - 1) * TEN + list.length}語`);
  const told = (e: NonNullable<Word["example"]>) => (lang === "id" && e.id) || e.en || e.id || "";
  const words = list.map((w): Said & { read: string } => ({ ja: w.term, read: w.reading, mean: wordMean(w, lang) }));
  const written = words.filter((w) => w.read !== w.ja).map((w) => ({ ja: w.ja, mean: w.read }));
  const reads = written.flatMap((x) => mixed({ ask: t("Bagaimana membacanya?", "How do you read it?", "何と読みますか。"), stem: x.ja, options: [x, ...others(x, written, 3)].map((y) => y.mean), answer: 0, full: x.ja, meaning: `${x.mean}, ${words.find((w) => w.ja === x.ja)!.mean}` }));
  return {
    lesson: {
      title,
      sub: LEVEL(t),
      goal: { head: t(`Hari ini kamu belajar ${list.length} kata`, `Today you will learn ${list.length} words`, `今日は${list.length}語を学びます`), big: words.slice(0, 3).map((w) => w.ja).join("\n") },
      formHead: t("Kenali katanya", "Get to know the words", "ことばを見ましょう"),
      forms: list.map((w, i): Form => ({ chip: w.term, big: w.term, ruby: w.reading === w.term ? undefined : [{ s: w.term, r: w.reading }], mean: words[i].mean, clip: ttsClip(w.reading || w.term), example: w.example ? { ja: w.example.ja, read: "", mean: told(w.example), clip: ttsClip(w.example.ja) } : undefined })),
      sceneHead: t("Dengarkan di dalam kalimat", "Hear them in a sentence", "文の中で聞きましょう"),
      scene: list.flatMap((w) => (w.example ? [{ ja: w.example.ja, mean: told(w.example), clip: ttsClip(w.example.ja) }] : [])),
      quiz: weave([...wordQuiz(words, c), reads], SIZE[c.minutes].quiz),
      items: words.map((w) => ({ ja: w.ja, read: w.read === w.ja ? undefined : w.read, mean: w.mean })),
      cards: list.map((w) => wordCard(w, lang, title)),
      href: `/vocabulary/learn?view=class&tab=board&set=${set}${list[0]?.vocabulary_id ? `&word=${list[0].vocabulary_id}` : ""}`,
      note: noteOf(words[0]?.mean ?? "", words.map((w) => w.ja).join("、"), list[0]?.example?.ja, list[0]?.example ? told(list[0].example) : ""),
      activity: "class",
      sources: "all",
    },
  };
}
const LEVEL = (t: Say) => t("Level adalah perkiraan", "Levels are estimates", "レベルは目安です");

// ---------- Kanji ----------
type KanjiCard = { character: string; meaning_id: string | null; meanings_en: string[]; onyomi: string[]; kunyomi: string[] };
type KanjiEx = { ja: string; reading: string | null; en: string | null; id: string | null };
async function kanji(id: string, c: Ctx): Promise<Built> {
  const { t, lang } = c;
  const [mod, n] = id.split(".").map(Number);
  const { items } = await load<{ items: KanjiCard[] }>(`/kanji-library/modules/${mod}`);
  const list = items.slice((n - 1) * TEN, n * TEN);
  // Contoh kata satu kanji boleh gagal dimuat tanpa menggagalkan pelajarannya
  const more = await Promise.all(list.map((k) => load<{ words: KanjiEx[]; sentences: KanjiEx[] }>(`/kanji-library/kanji/${encodeURIComponent(k.character)}`).catch(() => ({ words: [], sentences: [] }))));
  const told = (e: KanjiEx) => (lang === "id" && e.id) || e.en || e.id || "";
  const all = list.map((k): Said => ({ ja: k.character, mean: wordMean(k, lang) }));
  const words = more.flatMap((m) => m.words.slice(0, 1)).map((w) => ({ ja: w.ja, mean: told(w), clip: ttsClip(w.reading || w.ja), read: w.reading ?? "" }));
  const means = all.flatMap((x) => mixed({ ask: t("Apa arti kanji ini?", "What does this kanji mean?", "この漢字の意味はどれですか。"), stem: x.ja, options: [x, ...others(x, all, 3)].map((y) => y.mean), answer: 0, full: x.ja, meaning: x.mean }));
  const signs = all.flatMap((x) => mixed({ ask: t(`Kanji mana yang artinya ${x.mean}?`, `Which kanji means ${x.mean}?`, `「${x.mean}」はどの漢字ですか。`), options: [x, ...others(x, all, 3)].map((y) => y.ja), answer: 0, full: x.ja, meaning: x.mean }));
  const title = list.map((k) => k.character).slice(0, 5).join("");
  return {
    lesson: {
      title,
      sub: `${t(`Modul ${mod}`, `Module ${mod}`, `モジュール${mod}`)}, ${t(`Pertemuan ${n}`, `Lesson ${n}`, `第${n}回`)}`,
      goal: { head: t(`Hari ini kamu mengenal ${list.length} kanji`, `Today you will meet ${list.length} kanji`, `今日は${list.length}字の漢字に出会います`), big: [title, list.slice(5).map((k) => k.character).join("")].filter(Boolean).join("\n") },
      formHead: t("Lihat arah goresannya", "Watch how it is written", "書き順を見ましょう"),
      forms: list.map((k, i): Form => {
        const w = more[i].words[0];
        return { chip: k.character, draw: k.character, mean: all[i].mean, read: [...k.kunyomi.slice(0, 2), ...k.onyomi.slice(0, 2)].join("、"), clip: ttsClip(k.kunyomi[0]?.replace(/[.\-]/g, "") || k.onyomi[0] || k.character), example: w && { ja: w.ja, read: w.reading ?? "", mean: told(w), clip: ttsClip(w.reading || w.ja) } };
      }),
      sceneHead: t("Temukan di dalam kalimat", "Find them in a sentence", "文の中で見つけましょう"),
      scene: more.flatMap((m) => m.sentences.slice(0, 1)).map((s) => ({ ja: s.ja, mean: told(s), clip: ttsClip(s.ja) })),
      quiz: weave([means, signs, ...wordQuiz(uniq(words), c).slice(1)], SIZE[c.minutes].quiz),
      items: list.map((k, i) => ({ ja: k.character, read: k.kunyomi[0] ?? k.onyomi[0], mean: all[i].mean })),
      cards: list.map((k, i): Card => ({ id: `kanji:${k.character}`, ja: k.character, read: [k.kunyomi[0], k.onyomi[0]].filter(Boolean).join("、"), mean: all[i].mean, from: title, grade: { path: `/kanji-library/kanji/${encodeURIComponent(k.character)}/review`, body: {} } })),
      href: `/kanji/learn?view=class&tab=board&module=${mod}&char=${encodeURIComponent(list[0].character)}`,
      note: noteOf(all[0].mean, list.map((k) => k.character).join(" "), words[0]?.ja, words[0]?.mean),
      activity: "class",
      sources: "all",
    },
  };
}

// ---------- Grammar ----------
type GrammarDetail = GrammarRow & { explanation_id: string | null; explanation_en: string | null; formation: string; usage_notes: string | null; nuance: string | null; examples: { ja: string; tokens: { s: string; r?: string | null }[]; id: string; en: string }[] };
async function grammar(id: string, c: Ctx): Promise<Built> {
  const { t, lang } = c;
  const [g, { grammar: rows = [] }] = await Promise.all([load<GrammarDetail>(`/grammar/${id}`), lineData("grammar")]);
  const meanOf = (x: Pick<GrammarRow, "meaning_id" | "meaning_en">) => (lang === "id" && x.meaning_id) || x.meaning_en || x.meaning_id;
  const mean = meanOf(g);
  const near = rows.filter((r) => r.jlpt_level === g.jlpt_level).map((r) => ({ ja: r.pattern, mean: meanOf(r) }));
  const self = { ja: g.pattern, mean };
  const ex = g.examples.map((e): Said => ({ ja: e.ja, mean: (lang === "id" && e.id) || e.en || e.id, ruby: e.tokens.length ? e.tokens.map((k) => ({ s: k.s, r: k.r || undefined })) : undefined, clip: ttsClip(e.ja) }));
  const uses = [0, 1].flatMap(() => mixed({ ask: t(`Kapan ${g.pattern} dipakai?`, `When do you use ${g.pattern}?`, `「${g.pattern}」の意味はどれですか。`), options: [self, ...others(self, near, 3)].map((y) => y.mean), answer: 0, full: g.pattern, meaning: mean }));
  const which = mixed({ ask: t(`Pola mana yang artinya "${mean}"?`, `Which pattern means "${mean}"?`, `「${mean}」を表す文型はどれですか。`), options: [self, ...others(self, near, 3)].map((y) => y.ja), answer: 0, full: g.pattern, meaning: mean });
  const sentences = ex.flatMap((x) => mixed({ ask: t("Apa arti kalimat ini?", "What does this sentence mean?", "この文の意味はどれですか。"), stem: x.ja, options: [x, ...others(x, ex, 2)].map((y) => y.mean), answer: 0, full: x.ja, meaning: x.mean }));
  return {
    lesson: {
      title: g.pattern,
      sub: `N${g.jlpt_level}, ${LEVEL(t)}`,
      goal: { head: t("Hari ini kamu memakai satu pola", "Today you will use one pattern", "今日はひとつの文型を使います"), big: g.pattern, note: mean },
      formHead: t("Lihat susunannya", "See how it is built", "作り方を見ましょう"),
      forms: [{ chip: g.pattern, big: g.pattern, read: g.formation, mean, note: ((lang === "id" && g.explanation_id) || g.explanation_en || g.explanation_id) ?? undefined }],
      sceneHead: t("Dengarkan di dalam kalimat", "Hear it in a sentence", "文の中で聞きましょう"),
      scene: ex,
      quiz: weave([uses.slice(0, 1), which, ex.length > 1 ? lineQuiz(ex, c) : [], sentences], SIZE[c.minutes].quiz),
      items: [{ ja: g.pattern, mean }, ...ex.slice(0, 2).map((x) => ({ ja: x.ja, mean: x.mean }))],
      cards: [{ id: `grammar:${g.id}`, ja: g.pattern, read: g.formation.slice(0, 80), mean, from: g.pattern }],
      href: `/grammar/learn?view=class&tab=board&level=${g.jlpt_level}&point=${g.id}`,
      note: noteOf(mean, g.formation, ex[0]?.ja, ex[0]?.mean),
      activity: "class",
      sources: "all",
    },
  };
}

// ---------- Reading dan percakapan ----------
function reading(id: string, c: Ctx): Built {
  const { t, lang } = c;
  const r = READING.find((x) => x.id === id)!;
  const title = r.title.replace(/\u3000/g, "");
  const tr = (list: string[]) => pick(lang, list);
  const lines = r.lines.map(([ja, ...m]): Said => ({ ja, mean: tr(m), clip: ttsClip(ja) }));
  const words = r.words.map(([ja, read, ...m]): Said & { read: string } => ({ ja, read, mean: tr(m), clip: ttsClip(read || ja) }));
  const text = r.lines.map((l) => l[0]).join("\n");
  const content = r.quiz.flatMap((q) => mixed({ ask: t("Baca, lalu jawab", "Read, then answer", "読んで答えましょう"), passage: text, stem: q.ask, options: q.options, answer: q.answer, full: q.options[q.answer], meaning: "", why: tr(q.why) }));
  const gist = mixed({ ask: t("Judul mana yang cocok?", "Which title fits?", "合う題名はどれですか。"), passage: text, options: r.titles.map((x) => x[0]), sub: r.titles.map((x) => tr(x.slice(1))), answer: 0, full: r.titles[0][0], meaning: tr(r.titles[0].slice(1)), why: tr(r.gist) });
  return {
    lesson: {
      title,
      sub: `N${r.level}, ${LEVEL(t)}`,
      goal: { head: t("Hari ini kamu membaca satu bacaan", "Today you will read one text", "今日はひとつの文章を読みます"), big: title, note: tr(r.name) },
      formHead: t("Kenali katanya dulu", "Get to know the words first", "まず、ことばを見ましょう"),
      forms: words.map((w) => ({ chip: w.ja, big: w.ja, ruby: w.read && w.read !== w.ja ? [{ s: w.ja, r: w.read }] : undefined, mean: w.mean, clip: w.clip })),
      sceneHead: t("Baca baris demi baris", "Read it line by line", "一行ずつ読みましょう"),
      scene: lines,
      quiz: [...content, ...gist, ...weave(wordQuiz(words, c), 8)].slice(0, SIZE[c.minutes].quiz),
      items: words.map((w) => ({ ja: w.ja, read: w.read === w.ja ? undefined : w.read, mean: w.mean })),
      cards: words.map((w): Card => ({ id: `read:${w.ja}`, ja: w.ja, read: w.read, mean: w.mean, from: title })),
      href: `/practice/reading/class?view=class&tab=board&level=${r.level}&lesson=${r.id}`,
      note: noteOf(tr(r.name), words.map((w) => w.ja).join("、"), lines[0].ja, lines[0].mean),
      activity: "class",
      sources: "all",
      reading: r,
      credit: r.revision ? undefined : t("Bacaan ini ditulis MANABI dengan bantuan AI.", "This text was written by MANABI with the help of AI.", "この文章はAIの助けを借りてMANABIが書きました。"),
    },
  };
}
function choukai(id: string, c: Ctx): Built {
  const { t, lang } = c;
  const x = CHOUKAI.find((y) => y.id === id)!;
  const lines = x.lines.map((l): Said => ({ ja: l.ja, mean: pick(lang, l.tr) === l.ja ? "" : l.tr[lang === "ja" ? 2 : lang === "en" ? 1 : 0], clip: talkClip(l.cut) }));
  const whole = lines.map((l) => l.clip!);
  const place = pick(lang, x.place);
  return {
    lesson: {
      title: x.ja,
      sub: `N${x.level}, ${LEVEL(t)}`,
      goal: { head: pick(lang, x.ask), big: x.ja, note: t(`Tempatnya: ${place}. Cari jawabannya sambil mendengar.`, `The place: ${place}. Listen for the answer.`, "聞きながら、答えを探しましょう。") },
      formHead: "",
      forms: [],
      sceneHead: t("Dengarkan percakapannya", "Listen to the conversation", "会話を聞きましょう"),
      scene: lines,
      quiz: [...mixed({ ask: pick(lang, x.ask), listen: whole, options: x.options, answer: x.answer, full: x.options[x.answer], meaning: "", why: pick(lang, x.why) }), ...lineQuiz(lines, c)].slice(0, SIZE[c.minutes].quiz),
      items: lines.map((l) => ({ ja: l.ja, mean: l.mean })),
      cards: [],
      href: `/practice/choukai/learning/class?view=class&tab=board&talk=${x.id}`,
      note: noteOf(place, x.ja, lines[0].ja, lines[0].mean),
      activity: "listening",
      sources: "voice",
    },
  };
}

export async function build(line: LineId, id: string, lang: Lang, minutes: Minutes): Promise<Built> {
  const c: Ctx = { lang, t: say(lang), minutes };
  const got = await (line === "vocabulary" ? vocabulary(id, c) : line === "kanji" ? kanji(id, c) : line === "grammar" ? grammar(id, c) : line === "reading" ? reading(id, c) : line === "choukai" ? choukai(id, c) : intro(id, c));
  if (got.lesson) got.lesson.scene = got.lesson.scene.slice(0, line === "reading" || line === "choukai" ? undefined : SIZE[minutes].scene);
  return got;
}
function intro(id: string, c: Ctx) {
  const l = (INTRO.lessons as (Letters | Day)[]).find((x) => x.id === id)!;
  return l.kind === "letters" ? letters(l, c) : day(l, c);
}

