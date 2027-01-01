import { ALL_LESSONS } from "@/lib/intro-curriculum";
import { INTRO_MODULES } from "@/lib/intro-curriculum";
import CLIPS from "@/components/intro/intro-sound.json";
import STROKES from "@/components/intro/kana-strokes.json";
import { LESSONS, plain } from "@/components/reading/reading-lessons";
import { PAPERS, PARTS, sentenceJa, sentenceTr } from "@/components/reading/reading-master-data";
import { READING_MASTER_TEXT as RT } from "@/components/reading/reading-master-text";
import { DOKKAI_NEWS } from "@/lib/dokkai-news";
import { TALKS, TALK_IDS, QUICK, NUMBERS } from "@/components/choukai/choukai-master-data";
import { CHOUKAI_MASTER_TEXT as T } from "@/components/choukai/choukai-master-text";
import { PROGRAM_TEXT } from "@/lib/programs";

const L = ["id", "en", "ja"] as const;
export const intro = { lessons: ALL_LESSONS, modules: INTRO_MODULES.map((m) => ({ id: m.id, key: m.key, days: m.days })) };
export const clips = CLIPS;
export const strokes = STROKES;
export const reading = LESSONS.map((l) => ({
  id: l.id, level: l.level, number: l.number, title: l.title, name: l.name,
  lines: l.lines.map(([ja, ...tr]) => [plain(ja), ...tr]),
  words: l.words, gist: l.gist, quiz: l.quiz, titles: l.titles, revision: l.source?.revision ?? null,
  /** Baris bertanda untuk papan kata tunjuk: [kata] = pilihan, [*kata] = jawaban, {kata} = yang ditanyakan. */
  marked: l.lines.map((x) => x[0]), point: l.point, events: l.events,
}));
/** Halaman Reading Master Class. Kalimat jembatan ditulis untuk setiap gabungan keterangan (bit ke-i = keterangan ke-i). */
export const readpage = {
  parts: PARTS.map((p, i) => ({ id: p.id, color: p.color, ask: L.map((x) => RT[x].parts[i]) })),
  bridge: Array.from({ length: 2 ** PARTS.length }, (_, bits) => {
    const on = PARTS.filter((_p, i) => bits & (1 << i)).map((p) => p.id);
    return { ja: sentenceJa(on), id: sentenceTr(on, 0), en: sentenceTr(on, 1) };
  }),
  papers: PAPERS.map((p, i) => ({ id: p.lesson.id, answer: p.answer, ask: L.map((x) => RT[x].papers[i][0]), hint: L.map((x) => RT[x].papers[i][1]) })),
};
export const news = DOKKAI_NEWS.map((n) => ({ id: n.id, title: n.title, date: n.date, chars: n.chars, minutes: n.minutes, paragraphs: n.paragraphs }));
export const choukai = TALK_IDS.map((id) => ({
  id, level: TALKS[id].level, ja: TALKS[id].ja, options: TALKS[id].options, answer: TALKS[id].answer,
  lines: TALKS[id].lines.map((ja, i) => ({ ja, cut: TALKS[id].cuts[i], tr: L.map((x) => T[x].talk[id].lines[i] ?? "") })),
  place: L.map((x) => T[x].talk[id].place), ask: L.map((x) => T[x].talk[id].ask), why: L.map((x) => T[x].talk[id].why),
}));
export const programs = Object.fromEntries(Object.keys(PROGRAM_TEXT.id).map((s) => [s, { name: L.map((x) => PROGRAM_TEXT[x][s as "jlpt"].name), body: L.map((x) => PROGRAM_TEXT[x][s as "jlpt"].body) }]));

import { VERBS } from "@/components/grammar/grammar-master-data";
import { ROOTS } from "@/components/kanji/kanji-master-data";
import { KANJI_MASTER_TEXT as KT } from "@/components/kanji/kanji-master-text";
import { WORDS } from "@/components/vocab/vocab-master-data";
import { VOCAB_MASTER_TEXT as VT } from "@/components/vocab/vocab-master-text";
/** Contoh yang bisa dicoba di halaman penjelasan kelas, sama dengan halaman Master Class di web. */
export const peek = {
  roots: ROOTS.map((r, i) => ({ char: r.char, kanji: r.kanji.map((k, j) => ({ char: k.char, reading: k.reading, word: k.word, mean: L.map((x) => KT[x].roots[i].kanji[j][0]), why: L.map((x) => KT[x].roots[i].kanji[j][2]) })) })),
  words: WORDS.map((w, i) => ({ word: w.word, pairs: w.pairs.map((p, j) => ({ object: p.object, verb: p.verb, ja: p.before + p.used + "。", tr: L.map((x) => VT[x].pairs[i][j][1]), why: L.map((x) => VT[x].pairs[i][j][2]) })) })),
  verbs: VERBS.map((v) => ({ dict: v.dict, object: v.object, te: v.te })),
};

import { CLASS_JA, JFT_COUNTS, JFT_FULL, JFT_PARTS, JFT_TARGETS, PAPERS as EXAM_PAPERS } from "@/components/exam/exam-format";
import APP_TEXT from "./app-text.json";
import { GOUKAKU_DOTS } from "./goukaku";
import { ROOM_TEXT } from "@/components/exam/room-text";
import { meaningOf, SETUP_TEXT } from "@/components/exam/setup/setup-text";
import { PREP_PAGE_TEXT } from "@/components/exam-prep/page-text";
import { TYPE_JA } from "@/components/landing/exam-room-data";
import { STUDY_TEXT } from "@/components/study-room/study-text";
const jaNames = [...new Set([
  ...Object.values(EXAM_PAPERS).flat().flatMap((p) => [p.short, ...p.mondai.map((m) => m[0])]), ...JFT_PARTS.map((p) => p.ja), ...Object.values(CLASS_JA), ...Object.values(TYPE_JA),
  "語の意味", "語の用法", "漢字の読み", "漢字の意味と用法", "文法", "表現", "内容理解", "社交的なやりとり", "店や公共機関", "指示・アナウンス",
])];
/** Teks dan cap 合格 yang sudah tidak dipakai web sejak ruang ujian baru (docs/226), tetapi masih dipakai layar aplikasi. Teks web selalu didahulukan. */
const keep = <W extends object, A extends object>(web: Record<(typeof L)[number], W>, app: Record<(typeof L)[number], A>) =>
  Object.fromEntries(L.map((x) => [x, { ...app[x], ...web[x] }]));
/** Smart Exam Room: format ujian, nama bentuk soal, dan semua teks ruangnya, sama dengan web. */
export const exam = {
  papers: EXAM_PAPERS, jft: { parts: JFT_PARTS, targets: JFT_TARGETS, full: JFT_FULL, counts: JFT_COUNTS }, classJa: CLASS_JA, typeJa: TYPE_JA, goukaku: GOUKAKU_DOTS,
  mean: Object.fromEntries(jaNames.map((ja) => [ja, [meaningOf(ja, "id"), meaningOf(ja, "en")]])),
  room: ROOM_TEXT, setup: keep(SETUP_TEXT, APP_TEXT.setup), study: keep(STUDY_TEXT, APP_TEXT.study), prep: keep(PREP_PAGE_TEXT, APP_TEXT.prep),
};
