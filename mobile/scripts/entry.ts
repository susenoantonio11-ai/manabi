import { ALL_LESSONS } from "@/lib/intro-curriculum";
import { INTRO_MODULES } from "@/lib/intro-curriculum";
import CLIPS from "@/components/intro/intro-sound.json";
import STROKES from "@/components/intro/kana-strokes.json";
import { LESSONS, plain } from "@/components/reading/reading-lessons";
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
  words: l.words, gist: l.gist, quiz: l.quiz, titles: l.titles, sourced: !!l.source,
}));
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
