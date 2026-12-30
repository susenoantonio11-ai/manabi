"use client";

/**
 * Data Ruang Belajar (docs/127): sesi 20 soal, kalimat dengan furigana dan terjemahan, hasil per soal, dan kalimat yang paling dekat
 * dengan jawaban. Semua permintaan sesi lewat sessionApi, jadi soal contoh akun official tidak pernah sampai ke server.
 */
import { useCallback, useEffect, useState } from "react";
import { EXAM_CLASSES } from "@/components/exam/exam-format";
import { isJftMaterial } from "@/components/reading/dokkai-data";
import { api, ApiError } from "@/lib/api";
import { isPreviewId, sessionApi } from "@/lib/exam-preview";
import { sessionSchema, type PracticeSession, type SessionItem, type Study, type StudyState } from "@/lib/practice-schemas";
import { catalogSessionSchema, learningCatalogSchema } from "@/lib/question-bank-schemas";
import type { Category } from "@/lib/schemas";
import { readerSchema, type ReaderOut } from "@/lib/study-schemas";

export const SESSION_SIZE = 20;
/** Siap ujian kelas: 16 dari 20 soal bisa sendiri. */
export const readyAt = (total: number) => Math.ceil(total * 0.8);

export type Room = { exam: "jlpt" | "jft"; level: number; cat: Category; /** Sesi campuran dari halaman Persiapan. cat = kelas soal yang sedang dibuka. */ all?: boolean };
/** Empat bagian JFT: kanji dan kosakata satu bagian. */
export const roomCats = (r: Room): Category[] => (r.all ? [...EXAM_CLASSES] : r.exam === "jft" && r.cat === "vocabulary" ? ["kanji", "vocabulary"] : [r.cat]);

// ------------------------------------------------------------------ sesi

type Loaded = { key: string; data: PracticeSession | null; error: "empty" | "failed" | null };

/** Soal JFT = materi yang judul atau foldernya memuat JFT, di level yang paling banyak soalnya untuk bagian ini. */
async function jftScope(cats: Category[]) {
  const rows = await Promise.all([5, 4, 3, 2, 1].map((level) => api(`/learning-materials/catalog?level=${level}`, learningCatalogSchema).then((c) => ({ level, items: c.materials.filter(isJftMaterial) }))));
  const count = (x: (typeof rows)[number]) => x.items.reduce((a, m) => a + cats.reduce((b, c) => b + (m.category_counts[c] ?? 0), 0), 0);
  const best = rows.reduce((a, b) => (count(b) > count(a) ? b : a));
  return count(best) ? { level: best.level, material_ids: best.items.slice(0, 50).map((m) => m.id) } : null;
}

async function openSession(room: Room, restart: boolean): Promise<PracticeSession | null> {
  const categories = roomCats(room);
  const scope = room.exam === "jft" ? await jftScope(categories) : { level: room.level, material_ids: [] };
  if (!scope) return null;
  const body = { ...scope, categories, mode: "learning", count: SESSION_SIZE, recommend: true, restart };
  const r = await api("/learning-materials/session", catalogSessionSchema, { method: "POST", body });
  return api(`/practice/sessions/${r.session_id}`, sessionSchema);
}

/** sid = sesi di alamat halaman, supaya muat ulang dan pulang dari pelajaran membuka soal yang sama. */
export function useStudySession(room: Room, sid: string | null, enabled: boolean, onOpen: (s: PracticeSession) => void) {
  const [tries, setTries] = useState(0);
  const key = `${room.exam}|${room.exam === "jlpt" ? room.level : ""}|${room.all ? "all" : room.cat}|${tries}`;
  const [state, setState] = useState<Loaded | null>(null);
  const settle = (work: Promise<PracticeSession | null>, alive: () => boolean) =>
    work
      .then((data) => {
        if (!alive()) return;
        setState({ key, data, error: data ? null : "empty" });
        if (data) onOpen(data);
      })
      .catch((e) => alive() && setState({ key, data: null, error: e instanceof ApiError && e.status === 422 ? "empty" : "failed" }));
  useEffect(() => {
    if (!enabled) return;
    let alive = true;
    const saved = sid ? sessionApi(`/practice/sessions/${sid}`, sessionSchema).catch(() => null) : Promise.resolve(null);
    void settle(saved.then((s) => s ?? openSession(room, false)), () => alive);
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- key memuat ujian, level, dan kelas. sid hanya dibaca saat dibuka
  }, [key, enabled]);
  const cur = state?.key === key ? state : null;
  return {
    s: cur?.data ?? null,
    error: cur?.error ?? null,
    set: useCallback((data: PracticeSession) => setState({ key, data, error: null }), [key]),
    /** Sesi 20 soal berikutnya. */
    renew: () => settle(openSession(room, true), () => true),
    retry: () => setTries((n) => n + 1),
  };
}

/** config.prep: sesi yang disusun di halaman Persiapan (docs/129), dengan 問題 setiap soalnya. */
export const prepOf = (s: PracticeSession | null) => (s?.config.prep ?? null) as { mondai: Record<string, string> } | null;
export const studyOf = (s: PracticeSession) => (s.config.study ?? {}) as Study;
/** Hasil satu soal, rumusnya sama dengan state_of di study_room.py. null = belum dijawab. */
export function stateOf(s: PracticeSession, i: SessionItem): StudyState | null {
  if (!i.answer?.selected_option_id) return null;
  const e = studyOf(s)[i.question_id];
  return e?.state ?? (!i.answer.is_correct ? "again" : e?.help ? "helped" : "alone");
}

// ------------------------------------------------------------------ kalimat

export type Token = { s: string; r?: string | null };
export type Line = { ja: string; tokens: Token[]; translation: string | null };
type Part = "passage" | "stem" | "options";
export type Lines = Record<Part, Line[]>;

const memory = new Map<string, ReaderOut>();
async function read(text: string, lang: string, translate: boolean) {
  const key = `${translate ? lang : ""}|${text}`;
  const hit = memory.get(key);
  if (hit) return hit;
  const out = await api("/study/reader", readerSchema, { method: "POST", body: { text, lang, translate } });
  memory.set(key, out);
  return out;
}

/** Furigana saja, tanpa AI. */
export const readText = (text: string) => read(text, "id", false);

const rows = (text: string | null | undefined) => (text ?? "").split(/\r?\n/).filter((x) => x.trim());

/** Furigana untuk bacaan, soal, dan pilihan dalam satu permintaan, lalu terjemahannya bila diminta. */
export function useLines(item: SessionItem, passage: string | null, lang: string, translate: boolean) {
  const parts: Record<Part, string[]> = { passage: rows(passage), stem: rows(item.stem_ja), options: item.options.map((o) => o.text_ja.replace(/\s*\n\s*/g, " ")) };
  const text = [...parts.passage, ...parts.stem, ...parts.options].join("\n");
  const [plain, setPlain] = useState<{ text: string; out: ReaderOut } | null>(null);
  const [done, setDone] = useState<{ key: string; out: ReaderOut | null; error: "off" | "failed" | null } | null>(null);
  useEffect(() => {
    let alive = true;
    read(text, "id", false)
      .then((out) => alive && setPlain({ text, out }))
      .catch(() => undefined); // tanpa furigana soalnya tetap terbaca
    return () => {
      alive = false;
    };
  }, [text]);
  const key = `${lang}|${text}`;
  useEffect(() => {
    if (!translate) return;
    let alive = true;
    read(text, lang, true)
      .then((out) => alive && setDone({ key, out, error: null }))
      .catch((e) => alive && setDone({ key, out: null, error: e instanceof ApiError && e.code === "ai_not_configured" ? "off" : "failed" }));
    return () => {
      alive = false;
    };
  }, [translate, key, text, lang]);
  const tr = translate && done?.key === key ? done : null;
  const from: Record<Part, number> = { passage: 0, stem: parts.passage.length, options: parts.passage.length + parts.stem.length };
  const lines = Object.fromEntries(
    (Object.keys(parts) as Part[]).map((p) => {
      const out = plain?.text === text ? plain.out.sentences : null;
      if (!out) return [p, parts[p].map((ja): Line => ({ ja, tokens: [{ s: ja }], translation: null }))];
      const at = out.flatMap((x, i) => (x.para >= from[p] && x.para < from[p] + parts[p].length ? [{ ja: x.ja, tokens: x.tokens, translation: tr?.out?.sentences[i]?.translation ?? null, para: x.para }] : []));
      // Pilihan jawaban selalu satu baris per pilihan, walau berisi dua kalimat
      if (p !== "options") return [p, at];
      return [p, parts.options.map((ja, i): Line => {
        const of = at.filter((x) => x.para === from.options + i);
        return { ja, tokens: of.length ? of.flatMap((x) => x.tokens) : [{ s: ja }], translation: of.map((x) => x.translation).filter(Boolean).join(" ") || null };
      })];
    }),
  ) as Lines;
  return { lines, translating: translate && !tr, trError: tr?.error ?? null };
}

const HAN = /\p{Script=Han}/u;
export const hasKanji = (x: string) => HAN.test(x);
/** Soal cara baca kanji: bacaan kata yang diuji ditutup sampai dijawab. */
export const coveredWord = (i: SessionItem) => (i.category === "kanji" && i.target_text && hasKanji(i.target_text) ? i.target_text : null);
/** Yang dibacakan: bagian kosong menjadi jeda, kata yang diuji tidak disebut. */
export const spoken = (ja: string, covered: string | null) => (covered ? ja.replaceAll(covered, "、なになに、") : ja).replace(/[（(][\s　]*[）)]|＿+|_+/g, "、");

/** Potong token di batas kata yang diuji, supaya garis bawahnya tepat. */
export function markTarget(tokens: Token[], target: string | null): (Token & { target?: boolean })[] {
  const full = tokens.map((x) => x.s).join("");
  const from = target ? full.indexOf(target) : -1;
  if (!target || from < 0) return tokens;
  const to = from + target.length;
  let at = 0;
  return tokens.flatMap((x) => {
    const a = at;
    at += x.s.length;
    if (at <= from || a >= to) return [x];
    if (x.r) return [{ ...x, target: true }];
    const cut = (p: number, q: number, target: boolean) => (q > p ? [{ s: x.s.slice(p - a, q - a), target }] : []);
    return [...cut(a, Math.max(a, from), false), ...cut(Math.max(a, from), Math.min(at, to), true), ...cut(Math.min(at, to), at, false)];
  });
}

// ------------------------------------------------------------------ bukti di bacaan

const clean = (x: string) => x.replace(/[\s　、。！？「」『』（）()・…]/g, "");
/** Potongan yang sama terpanjang, hanya dihitung bila memuat kanji atau katakana. */
function overlap(a: string, b: string): number {
  let best = 0;
  for (let i = 0; i < a.length; i++)
    for (let n = best + 1; i + n <= a.length && b.includes(a.slice(i, i + n)); n++) if (/[\p{Script=Han}\p{Script=Katakana}]/u.test(a.slice(i, i + n))) best = n;
  return best;
}
/**
 * Kalimat yang paling dekat dengan jawaban benar. Kutipan Jepang di penjelasan tersimpan dipakai dulu, lalu kata yang sama dengan
 * pilihan yang benar. Tidak ada yang cukup dekat = kosong, tidak ditebak.
 */
export function evidenceOf(item: SessionItem, passage: Line[]): number[] {
  if (!item.revealed || !passage.length) return [];
  const quotes = (`${item.why_key ?? ""} ${item.explanation ?? ""}`.match(/[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}ー々０-９0-9、]{3,}/gu) ?? []).map(clean).filter((q) => q.length >= 3);
  const quoted = passage.flatMap((l, i) => (quotes.some((q) => clean(l.ja).includes(q)) ? [i] : []));
  if (quoted.length && quoted.length <= 3) return quoted;
  const key = clean(item.options.find((o) => o.id === item.answer?.correct_option_id)?.text_ja ?? "");
  const score = passage.map((l) => overlap(key, clean(l.ja)));
  const top = Math.max(0, ...score);
  return top >= Math.min(3, Math.max(2, Math.ceil(key.length / 3))) ? score.flatMap((x, i) => (x === top ? [i] : [])).slice(0, 2) : [];
}

const LINK_WORDS = {
  but: ["しかし", "でも", "けれど", "ところが", "ただ、", "それでも", "とはいえ", "一方"],
  so: ["だから", "そのため", "したがって", "それで", "そこで", "その結果"],
  for: ["たとえば", "例えば"],
  also: ["また", "さらに", "そのうえ", "しかも", "それに"],
  sum: ["つまり", "要するに", "このように"],
  then: ["その代わり", "そして", "それから", "じゃあ", "では"],
  now: ["今では", "今は", "最近"],
};
type LinkKind = keyof typeof LINK_WORDS;
/** Kata penghubung di awal kalimat, juga sesudah nama pembicara. */
const LINKS = (Object.keys(LINK_WORDS) as LinkKind[]).map((k) => [k, new RegExp(`^[「『　\\s]*(?:[^：:]{1,8}[：:])?\\s*(?:${LINK_WORDS[k].join("|")})`)] as const);
export const linkOf = (ja: string) => LINKS.find(([, r]) => r.test(ja))?.[0] ?? null;

/** Kalimat aslinya dipotong per kata berkanji, untuk disusun kembali. null = kalimatnya terlalu pendek. */
export function orderPieces(stem: Line[], answer: string): { head: string; pieces: string[]; tail: string } | null {
  const all = stem.length === 1 ? stem[0].tokens : [];
  const full = all.map((x) => x.s).join("");
  const blank = /[（(][\s　]*[）)]|＿+|_{2,}/.exec(full);
  if (!blank || full.search(/[★＊*]/) >= 0) return null;
  const pieces: string[] = [];
  const add = (from: number, to: number) => {
    let at = 0;
    let open = false;
    for (const x of all) {
      const a = Math.max(at, from);
      const b = Math.min(at + x.s.length, to);
      const text = b > a ? x.s.slice(a - at, b - at) : "";
      at += x.s.length;
      if (!text) continue;
      if (x.r || !open) pieces.push(text);
      else pieces[pieces.length - 1] += text;
      open = true;
    }
  };
  add(0, blank.index);
  const before = pieces.length;
  add(blank.index + blank[0].length, full.length);
  // Tanda baca dan akhiran tepat sesudah bagian kosong menempel ke jawabannya
  const glue = pieces[before] && !hasKanji(pieces[before]) ? pieces.splice(before, 1)[0] : "";
  pieces.splice(before, 0, answer + glue);
  if (pieces.length < 5) return null;
  const start = Math.max(0, Math.min(before - 2, pieces.length - 5));
  const mid = pieces.slice(start, start + 4);
  if (new Set(mid).size < 4) return null;
  return { head: pieces.slice(0, start).join(""), pieces: mid, tail: pieces.slice(start + 4).join("") };
}

export const sampleRoom = (s: PracticeSession | null) => !!s && isPreviewId(s.id);
