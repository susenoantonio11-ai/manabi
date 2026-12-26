/**
 * Bentuk data dan hitungan Smart Exam Room. Aturannya sama dengan web (lib/exam-setup.ts, components/exam). Susunan soal, waktu, dan
 * nilainya selalu dari server. Berkas ini tidak memakai React, jadi bisa diuji tanpa ponsel.
 */
import EXAM from "@/content/exam.json";
import type { Token } from "@/lib/ruby";

export type Lang = "id" | "en" | "ja";
export type Cat = "kanji" | "vocabulary" | "grammar" | "reading" | "listening";
export type Kind = "prep" | "jlpt" | "jft" | "class" | "quiz";
export type Exam = "jlpt" | "jft";
export const CATS: Cat[] = ["kanji", "vocabulary", "grammar", "reading", "listening"];
export const LEVELS = [5, 4, 3, 2, 1] as const;
export const AIDS = ["furigana", "translation", "dictionary", "reader"] as const;
export type Aid = (typeof AIDS)[number];
export const FOCUSES = ["weak", "wrong", "new", "marked"] as const;
export const REVEALS = ["each", "part", "end"] as const;

export const textOf = (lang: Lang) => ({ room: EXAM.room[lang], setup: EXAM.setup[lang], study: EXAM.study[lang], prep: EXAM.prep[lang] });
export type RoomText = (typeof EXAM.room)["id"];
export const fill = (s: string, v: Record<string, string | number>) => s.replace(/\{(\w+)\}/g, (all, k: string) => (k in v ? String(v[k]) : all));
export const classJa = EXAM.classJa as Record<Cat, string>;
const typeJa = EXAM.typeJa as Record<string, string>;
/** Arti nama bagian atau bentuk soal. Bahasa Jepang tidak memerlukannya. */
export const meaning = (ja: string, lang: Lang) => (lang === "ja" ? "" : ((EXAM.mean as Record<string, string[]>)[ja]?.[lang === "id" ? 0 : 1] ?? ""));
export const clock = (sec: number) => {
  const p = (n: number) => String(n).padStart(2, "0");
  const h = Math.floor(sec / 3600);
  return `${h ? `${h}.` : ""}${p(Math.floor((sec % 3600) / 60))}.${p(Math.floor(sec % 60))}`;
};

// ---------- Sesi ----------
export type Option = { id: string; position: number; text_ja: string };
export type Item = {
  position: number; question_id: string; section: string | null; marked: boolean; category: Cat; question_type: string | null; prompt_ja: string | null; passage_ja: string | null; passage_id?: string | null;
  stem_ja: string; target_text: string | null; options: Option[]; furigana: Record<string, unknown> | null;
  answer: { selected_option_id: string | null; is_correct: boolean | null; correct_option_id: string | null; time_spent_ms?: number | null } | null;
  revealed: boolean; answer_origin: string | null; explanation: string | null; translation_id: string | null;
  audio_asset_id?: string | null; audio_start_ms?: number | null; audio_end_ms?: number | null; image_asset_id?: string | null; transcript_ja?: string | null;
  recovered?: boolean; grammar_id?: string | null; grammar_ja?: string | null; grammar_meaning?: Record<string, string> | null;
  why_key?: string | null; why_mine?: string | null; why_points?: string[]; why_options?: Record<string, string>;
};
export type Timer = { status: string; current: number; remaining_seconds: number | null; sections: { key: string; title: string; limit_s: number; used_s: number; status: "pending" | "active" | "done" }[] };
export type Analysis = { summary: string; strengths: string[]; weaknesses: string[]; recommendations: { title: string; detail: string; category: string }[] };
type Section = { section: string; key?: string; tested?: boolean; scaled_estimate: number | null; max?: number; min?: number };
export type Estimate = { version?: number; sections: Section[]; max_per_section: number; total_estimate?: number; total_max?: number; pass_total?: number; verdict?: "pass" | "fail" | "undetermined"; ai?: Analysis };
export type Brief = { id: string; kind: string; mode: string; status: "in_progress" | "submitted" | "expired" | "abandoned"; started_at: string; submitted_at: string | null; time_limit_seconds: number | null; total_questions: number; answered: number; correct_count: number | null; title: string; estimated_result: Estimate | null; level?: number | null; source?: string | null };
export type Session = Brief & { instant_feedback: boolean; remaining_seconds: number | null; config: Record<string, unknown>; items: Item[]; timer?: Timer | null; analysis?: Analysis | null };

export type InRoom = { kind: Kind; reveal: (typeof REVEALS)[number]; aids: Aid[]; parts: { key: string; ja: string; n: number }[]; opened: string[] };
/** null = sesi yang dibuat tanpa pengaturan, misalnya mengulang soal yang salah. */
export const rulesIn = (s: Session) => {
  const r = s.config.rules as InRoom | undefined;
  return r && Array.isArray(r.aids) && Array.isArray(r.parts) ? r : null;
};
/** Bagian yang memuat soal ini, menurut urutan soal di server. */
export function partOf(rules: InRoom, item: Item) {
  let end = 0;
  return rules.parts.find((p) => item.position <= (end += p.n)) ?? null;
}
export const isWrong = (i: Item) => i.revealed && !i.answer?.is_correct;
export const isJft = (s: Pick<Session, "source">) => s.source === "jft";
export const picked = (i: Item) => i.answer?.selected_option_id ?? null;
export const placeIn = (i: Item, id: string | null | undefined) => i.options.findIndex((o) => o.id === id) + 1;
export const typeOf = (i: Item) => (i.question_type && typeJa[i.question_type]) || classJa[i.category];
/** Pilihan soal mendengar yang hanya diucapkan ditulis nomornya saja. */
export const spokenOnly = (o: Option) => o.text_ja.trim() === String(o.position);

const JFT_PARTS = EXAM.jft.parts as { ja: string; cats: Cat[] }[];
export function jftParts(items: Item[]) {
  let from = 1;
  return JFT_PARTS.flatMap(({ ja, cats }) => {
    const of = items.filter((x) => cats.includes(x.category));
    from += of.length;
    return of.length ? [{ ja, items: of, from: from - of.length }] : [];
  });
}
/** Urutan soal: JLPT per 問題, JFT per bagian dengan soal dari bacaan yang sama berdampingan, selain itu menurut server. */
export function ordered(s: Session): Item[] {
  const by = (list: Item[], key: (i: Item) => string) => {
    const groups = new Map<string, Item[]>();
    for (const i of list) groups.set(key(i), [...(groups.get(key(i)) ?? []), i]);
    return [...groups.values()].flat();
  };
  if (s.timer) return by(s.items, (i) => `${i.section}:${i.category}:${typeOf(i)}`);
  if (isJft(s)) return JFT_PARTS.flatMap(({ cats }) => by(s.items.filter((i) => cats.includes(i.category)), (i) => i.passage_id ?? i.passage_ja ?? i.question_id));
  return s.items;
}

// ---------- Lembar jawaban ----------
export type Tone = "yellow" | "green" | undefined;
export type PadRow = { item: Item; no: number; /** Nomor yang berdiri sendiri: 聴解 mulai lagi di setiap 問題, jadi ditulis 問題-nomor. */ tag: string };
export type Block = { ja: string; rows: PadRow[] };
const wide = (n: number) => String(n).replace(/\d/g, (d) => "０１２３４５６７８９"[Number(d)]);
export function mondaiBlocks(items: Item[]): Block[] {
  const blocks: (Block & { key: string })[] = [];
  items.forEach((item, at) => {
    const key = `${item.category}:${typeOf(item)}`;
    let b = blocks.at(-1);
    if (b?.key !== key) blocks.push((b = { key, ja: `問題${wide(blocks.length + 1)}　${typeOf(item)}`, rows: [] }));
    const no = item.category === "listening" ? b.rows.length + 1 : at + 1;
    b.rows.push({ item, no, tag: item.category === "listening" ? `${blocks.length}-${no}` : String(no) });
  });
  return blocks;
}
export function numberBlocks(items: Item[], from?: number): Block[] {
  const size = from !== undefined ? Math.max(5, Math.ceil(items.length / 2)) : items.length > 10 ? 10 : 5;
  return Array.from({ length: Math.ceil(items.length / size) }, (_, b) => {
    const rows = items.slice(b * size, (b + 1) * size).map((item, i) => ({ item, no: (from ?? 1) + b * size + i, tag: String((from ?? 1) + b * size + i) }));
    return { ja: rows.length > 1 ? `${rows[0].no}〜${rows.at(-1)!.no}` : String(rows[0].no), rows };
  });
}
/** Satu kertas jawaban. sec = bagian simulasi yang waktunya dihitung sendiri. */
export type PaperOf = { ja: string; items: Item[]; blocks: Block[]; sec?: Timer["sections"][number] };
export function papersOf(s: Session, items: Item[]): PaperOf[] {
  if (s.timer) {
    const names = (EXAM.papers as Record<string, { section: string; short: string }[]>)[String(s.level)] ?? [];
    return s.timer.sections.map((sec) => {
      const own = items.filter((i) => i.section === sec.key);
      return { ja: names.find((p) => p.section === sec.key)?.short ?? sec.title, items: own, blocks: mondaiBlocks(own), sec };
    });
  }
  if (isJft(s)) return jftParts(items).map((p) => ({ ja: p.ja, items: p.items, blocks: numberBlocks(p.items, p.from) }));
  return [{ ja: "", items, blocks: numberBlocks(items) }];
}

// ---------- Alasan dan pelajaran ----------
export const keyOf = (i: Item) => i.options.find((o) => o.id === i.answer?.correct_option_id);
const brief = (text: string) => (text.match(/[^.。!?！？\n]+[.。!?！？\n]*/g) ?? [text]).slice(0, 2).join("").trim();
/** Alasan singkat dari data soal: pola yang diuji, lalu catatan yang sudah tertulis. Tidak pernah dikarang. */
export function reasonsOf(i: Item, lang: Lang) {
  const T = EXAM.room[lang];
  const mean = lang === "ja" ? null : (i.grammar_meaning?.[lang] ?? i.grammar_meaning?.id);
  const pattern = i.grammar_ja && [fill(T.usesPattern, { x: i.grammar_ja }), mean].filter(Boolean).join(": ");
  const text = i.explanation?.trim();
  const written = [i.why_key ?? (text && brief(text)), i.why_mine, ...(i.why_points ?? [])].filter((x): x is string => !!x);
  return { list: [pattern, ...written.slice(0, 3)].filter((x): x is string => !!x), more: [...(text && text !== written[0] ? [text] : []), ...written.slice(3)], written: written.length > 0 };
}
export const lessonName = (i: Item) => i.grammar_ja ?? [classJa[i.category], i.question_type && typeJa[i.question_type]].filter(Boolean).join("　");
/** Jawaban salah dikelompokkan menurut pelajarannya, yang terbanyak dulu. */
export function lessonsOf(items: Item[]): [name: string, wrong: Item[]][] {
  const groups = new Map<string, Item[]>();
  for (const x of items.filter(isWrong)) groups.set(lessonName(x), [...(groups.get(lessonName(x)) ?? []), x]);
  return [...groups.entries()].sort((a, b) => b[1].length - a[1].length);
}
export const minutesSpent = (s: Brief) => (s.submitted_at ? Math.max(1, Math.round((Date.parse(s.submitted_at) - Date.parse(s.started_at)) / 60000)) : null);

// ---------- Pengaturan ----------
export type Quick = { exam: Exam; level: number; cat: Cat | null; scale: "full" | "half" | "mini"; count: number };
export type Rules = {
  off: string[]; focus: (typeof FOCUSES)[number][]; time: "usual" | "own" | "free"; minutes: number; audio: "once" | "free"; aids: Aid[]; reveal: (typeof REVEALS)[number];
  source: "auto" | "next" | "pick"; packages: string[]; /** Soal otomatis yang dilanjutkan. null = buat soal baru. */ resume: string | null; unverified: boolean; ai: boolean;
};
export const isSim = (k: Kind) => k === "jlpt" || k === "jft";
export const relaxed = (k: Kind) => k === "prep" || k === "quiz";
export const COUNTS = { class: [20, 40, 60], quiz: [10, 20, 30], prep: [10, 20, 40] } as const;
export const baseRules = (k: Kind): Rules => ({
  off: [], focus: [], time: relaxed(k) ? "free" : "usual", minutes: 0, audio: relaxed(k) ? "free" : "once", aids: k === "prep" ? [...AIDS] : [], reveal: relaxed(k) ? "each" : "end",
  source: "auto", packages: [], resume: null, unverified: false, ai: true,
});
/** Tempat berlakunya bagian, paket, dan riwayat yang dipilih. Level atau kelas lain punya susunan lain. */
export const placeOf = (k: Kind, q: Pick<Quick, "exam" | "level" | "cat">) => (k === "jft" ? "jft" : k === "jlpt" ? `N${q.level}` : `${q.exam === "jft" && k === "prep" ? "jft" : `N${q.level}`}:${q.cat ?? "all"}`);
export type Stored = { at: string; rules: Partial<Rules> };
export function fitRules(stored: Stored | undefined, at: string, base: Rules): Rules {
  if (!stored) return base;
  const r = { ...base, ...stored.rules };
  return stored.at === at ? r : { ...r, off: [], packages: [], resume: null, source: r.source === "pick" ? "auto" : r.source };
}
export const sameRules = (a: Rules, b: Rules) => {
  const norm = (r: Rules) => (r.resume !== null ? r.resume : JSON.stringify({ ...r, off: [...r.off].sort(), focus: [...r.focus].sort(), aids: AIDS.filter((x) => r.aids.includes(x)), packages: r.source === "pick" ? r.packages : [], minutes: r.time === "own" ? r.minutes : 0 }));
  return norm(a) === norm(b);
};
export const setupBody = (kind: Kind, q: Quick, r: Rules, seed: number) => ({
  kind, exam: q.exam, level: q.level, category: isSim(kind) ? null : q.cat, scale: q.scale, count: q.count, off: r.off, focus: r.focus, minutes: r.time === "own" && r.minutes ? r.minutes : null, no_limit: r.time === "free",
  audio: r.audio, aids: r.aids, reveal: r.reveal, source: r.source, package_ids: r.source === "pick" ? r.packages : [], unverified: r.unverified, ai_analysis: r.ai, seed,
});
export type Body = ReturnType<typeof setupBody>;
export type Plan = { rows: { key: string; ja: string; on: boolean; listening: boolean; want: number; got: number; minutes: number }[]; want: number; total: number; minutes: number | null; pace_minutes: number; packages: { id: string; title: string; count: number }[]; matched: number | null };
export type Package = { id: string; title: string; folder: string | null; questions: number; answered: number; done: boolean; score: number | null };
export type SavedSet = { id: string; setup: { kind: Kind; exam: Exam; level: number; category: Cat | null }; created_at: string; total: number; session_id: string; room: "exam" | "mock" | "study"; in_progress: boolean; answered: number; attempts: number; score: number | null };
/** Nama pendek kertas JLPT, selain itu nama dari server. */
export const rowJa = (kind: Kind, level: number, r: { key: string; ja: string }) => (kind === "jlpt" ? ((EXAM.papers as Record<string, { section: string; short: string }[]>)[String(level)]?.find((p) => p.section === r.key)?.short ?? r.ja) : r.ja);

// ---------- Tulisan ----------
export const tokensIn = (value: unknown): Token[] | undefined => {
  if (!Array.isArray(value)) return undefined;
  const out = value.flatMap((x: { s?: unknown; r?: unknown } | null) => (typeof x?.s === "string" ? [{ s: x.s, r: typeof x.r === "string" && x.r !== x.s ? x.r : undefined }] : []));
  return out.length ? out : undefined;
};
