/**
 * Video pembahasan マナビ先生 (docs/60): tipe naskah, kunci materi, dan isi pelajaran yang kurikulumnya ada di kode.
 *
 * Kunci materi (target key) sama di halaman kelas dan di Add Material:
 *   grammar:<id> | question:<id> | choukai:<id> | kanji:<huruf> | vocab:<id> | passage:<id> | topic:<id> -> isi diambil backend dari database
 *   lesson:intro-<id> | lesson:jft-<kelas>-<id> | lesson:reading-<id> | lesson:choukai-<id> | article:<revisi> -> isi dikirim dari kurikulum di file ini
 */
import { z } from "zod";
import { DOKKAI_NEWS } from "@/lib/dokkai-news";
import { LESSONS, plain, textOf } from "@/components/reading/reading-lessons";
import { TALK_IDS, TALKS } from "@/components/choukai/choukai-master-data";
import { CHOUKAI_MASTER_TEXT } from "@/components/choukai/choukai-master-text";
import { currentIds, INTRO_MODULES, type IntroLesson } from "@/lib/intro-curriculum";
import { JFT_CLASSES, type JftLessonBody } from "@/lib/jft-curriculum";
import { kindOfKey, type MaterialKind } from "@/lib/material-types";

export type ExplainLang = "id" | "ja" | "en";
export type ExplainMode = "quick" | "steps" | "deep";
export const EXPLAIN_LANGS: { id: ExplainLang; label: string; speech: string }[] = [
  { id: "id", label: "Indonesia", speech: "id-ID" },
  { id: "ja", label: "日本語", speech: "ja-JP" },
  { id: "en", label: "English", speech: "en-US" },
];
export const EXPLAIN_MODES: ExplainMode[] = ["quick", "steps", "deep"];

const token = z.object({ s: z.string(), r: z.string().nullable().optional() });
const langText = z.object({ id: z.string(), ja: z.string(), en: z.string() });
const question = z.object({
  id: z.string().nullable(),
  code: z.string().nullable(),
  prompt: z.string().nullable(),
  stem: z.string(),
  stem_tokens: z.array(token),
  passage: z.string().nullable(),
  passage_tokens: z.array(token),
  options: z.array(z.object({ text: z.string(), tokens: z.array(token) })),
  answer: z.number(),
  answer_verified: z.boolean(),
  arrange: z.object({ slots: z.number(), star: z.number(), before: z.array(token), after: z.array(token) }).nullable(),
});
/** コツ pola yang sudah disetujui (docs/153). */
export const patternTipSchema = z.object({ id: z.string(), en: z.string(), ja: z.string() });
export type PatternTip = z.infer<typeof patternTipSchema>;
export const explainSourceSchema = z.object({
  kind: z.string(),
  title: z.string(),
  level: z.string().nullable(),
  heading: z.string(),
  heading_tokens: z.array(token),
  reading: z.string().nullable(),
  meaning: z.object({ id: z.string(), en: z.string() }),
  formation: z.string().nullable(),
  facts: z.array(z.object({ label: z.string(), text: z.string() })),
  text: z.string(),
  examples: z.array(z.object({ ja: z.string(), tokens: z.array(token), id: z.string(), en: z.string() })),
  similar: z.array(z.object({ pattern: z.string(), difference_id: z.string() })),
  questions: z.array(question),
  /** Papan video: 1 = sudah digeser admin sebelum format yang sama untuk semua video (docs/100). */
  board_layout: z.number().optional(),
  /** null = コツ pola ini belum disetujui. */
  tip: patternTipSchema.nullish(),
});
export const sceneSchema = z.object({
  kind: z.enum(["opening", "closing", "intro", "pattern", "example", "compare", "points", "question", "arrange", "answer", "summary"]),
  ref: z.number().nullable(),
  focus_option: z.number().nullable(),
  order: z.array(z.number()),
  points: z.array(langText),
  say: langText,
  say_tokens: z.array(token).default([]),
});
export const explainerSchema = z.object({
  id: z.string(),
  key: z.string(),
  title: z.string(),
  mode: z.enum(["quick", "steps", "deep"]),
  source: explainSourceSchema,
  scenes: z.array(sceneSchema),
});
export const explainerListSchema = z.array(explainerSchema);
export const explainerAdminSchema = explainerSchema.extend({
  status: z.enum(["generating", "review", "approved", "rejected", "failed", "archived"]),
  error: z.string().nullable(),
  issues: z.array(z.object({ level: z.enum(["error", "warn"]), scene: z.number().nullable(), message: z.string() })),
  stale: z.boolean(),
  model: z.string().nullable(),
  tokens_in: z.number(),
  tokens_out: z.number(),
  review_note: z.string().nullable(),
  reviewed_at: z.string().nullable(),
  created_at: z.string(),
  opening: sceneSchema,
  closing: sceneSchema,
});
export const audioProgressSchema = z.object({ ready: z.number(), total: z.number(), working: z.boolean() });
export const explainerItemsSchema = z.array(
  z.object({ id: z.string(), key: z.string(), kind: z.string(), title: z.string(), mode: z.enum(["quick", "steps", "deep"]), status: explainerAdminSchema.shape.status, created_at: z.string() }),
);
export const explainPreviewSchema = z.object({ key: z.string(), source: explainSourceSchema, warnings: z.array(z.string()) });

export type ExplainToken = z.infer<typeof token>;
export type ExplainSource = z.infer<typeof explainSourceSchema>;
export type ExplainQuestion = z.infer<typeof question>;
export type ExplainScene = z.infer<typeof sceneSchema>;
export type Explainer = z.infer<typeof explainerSchema>;
export type ExplainerAdmin = z.infer<typeof explainerAdminSchema>;
export type ExplainerItem = z.infer<typeof explainerItemsSchema>[number];

/** Materi yang sedang dibuka di halaman kelas. locked = pembahasan soal baru terbuka setelah soalnya dijawab. */
export type ExplainTarget = { keys: string[]; locked?: boolean; /** Label level di papan, bila kelas ini memakai pembahasan milik kelas lain (docs/190). */ level?: string };

export const introLessonKey = (id: string) => `lesson:intro-${id}`;
/**
 * Pembahasan dan catatan satu pelajaran. Kunci terakhir menyimpan catatan siswa. Pertemuan yang dulu satu dan sekarang dipecah tetap
 * menemukan video lamanya, dan catatan lamanya ada di pertemuan pertama pecahannya (docs/142).
 */
export function introExplainKeys(l: IntroLesson): string[] {
  if (l.kind === "day" || !l.was) return [introLessonKey(l.id)];
  const old = introLessonKey(l.was);
  return currentIds(l.was)[0] === l.id ? [introLessonKey(l.id), old] : [introLessonKey(l.id), old, introLessonKey(l.id)];
}
export const jftLessonKey = (cls: string, id: string) => `lesson:jft-${cls}-${id}`;
export const readingLessonKey = (id: string) => `lesson:reading-${id}`;
export const choukaiTalkKey = (id: string) => `lesson:choukai-${id}`;
export const articleKey = (id: string) => `article:${id}`;

export type ExplainMaterial = {
  title: string;
  level?: string;
  text?: string;
  meaning?: { id: string; en: string };
  formation?: string;
  examples?: { ja: string; id: string; en: string }[];
  questions?: { stem: string; options: string[]; answer: number }[];
};
export type CodeLesson = { key: string; label: string; group: string; /** null = tidak termasuk jenis mana pun. */ kind: MaterialKind | null; /** Jenis bacaan, perkiraan dari panjang teks. */ category?: string; material: ExplainMaterial };

function jftMaterial(b: JftLessonBody): ExplainMaterial {
  if (b.kind === "grammar")
    return {
      title: b.pattern,
      level: "JFT",
      meaning: b.title,
      text: `${b.explain.id}\n${b.explain.en}`,
      examples: b.examples.map(({ ja, id, en }) => ({ ja, id, en })),
      questions: b.quiz.map((q) => ({ stem: q.q, options: q.options, answer: q.answer + 1 })),
    };
  if (b.kind === "vocabulary")
    return { title: b.theme, level: "JFT", meaning: b.title, examples: b.words.slice(0, 20).map(({ ja, id, en }) => ({ ja, id, en })) };
  if (b.kind === "reading")
    return {
      title: b.label,
      level: "JFT",
      meaning: b.title,
      text: `${b.text.join("\n")}\n${b.translation.id}\n${b.translation.en}`,
      questions: b.quiz.map((q) => ({ stem: q.q, options: q.options, answer: q.answer + 1 })),
    };
  return { title: b.chars.join("・"), level: "JFT", meaning: b.title, text: b.chars.join("、") };
}

/** Semua pertemuan yang isinya ada di kode (Introduce to Japanese, JFT) dan berita Dokkai, untuk halaman Add Material. */
export function codeLessons(): CodeLesson[] {
  const intro = INTRO_MODULES.flatMap((m) =>
    m.lessons.map((l) => ({
      key: introLessonKey(l.id),
      label: l.kind === "day" ? `Hari ${l.number}. ${l.title}` : `${l.script === "hiragana" ? "Hiragana" : "Katakana"} ${l.number}. ${l.range}`,
      group: "Introduce to Japanese",
      // Isi harinya berhak cipta dan ada di paket buku, jadi guru menulis atau mengunggah materinya sendiri
      material:
        l.kind === "day"
          ? { title: l.title }
          : {
              title: l.range,
              text: l.rows.map((r) => r.map((c) => `${c.kana} (${c.romaji})`).join(" ")).join("\n"),
              examples: l.examples.map((x) => ({ ja: x.word, id: x.id, en: x.en })),
            },
    })),
  );
  const jft = JFT_CLASSES.flatMap((c) =>
    c.modules.flatMap((m) =>
      m.lessons.map((l) => ({ key: jftLessonKey(c.id, l.id), label: `${l.number}. ${l.body.title.id}`, group: `JFT · ${c.name}`, material: jftMaterial(l.body) })),
    ),
  );
  const readings = LESSONS.map((l) => ({
    key: readingLessonKey(l.id),
    label: `N${l.level}. ${l.title}`,
    group: "Reading Master Class",
    material: {
      title: l.title,
      level: `N${l.level}`,
      meaning: { id: l.name[0], en: l.name[1] },
      text: textOf(l).join("\n"),
      examples: l.lines.map(([line, id, en]) => ({ ja: plain(line), id, en })),
      questions: l.quiz.map((q) => ({ stem: q.ask, options: q.options, answer: q.answer + 1 })),
    },
  }));
  const talks = TALK_IDS.map((id) => {
    const { level, ja, lines, options, answer } = TALKS[id];
    const [idn, en, jp] = (["id", "en", "ja"] as const).map((l) => CHOUKAI_MASTER_TEXT[l].talk[id]);
    return {
      key: choukaiTalkKey(id),
      label: `N${level}. ${idn.place}`,
      group: "Daily Conversation Class",
      material: {
        title: ja,
        level: `N${level}`,
        meaning: { id: idn.place, en: en.place },
        text: lines.join("\n"),
        examples: lines.map((line, i) => ({ ja: line, id: idn.lines[i], en: en.lines[i] })),
        questions: [{ stem: jp.ask, options, answer: answer + 1 }],
      },
    };
  });
  const news = DOKKAI_NEWS.map((n) => ({
    key: articleKey(n.id),
    label: n.title,
    group: "Dokkai",
    material: { title: n.title, text: n.paragraphs.join("\n").slice(0, 6000) },
  }));
  return [...intro, ...jft, ...readings, ...talks, ...news].map((l) => {
    const kind = kindOfKey(l.key);
    return { ...l, kind, category: kind === "reading" ? (l.key.startsWith("article:") ? "long" : "short") : undefined };
  });
}

/** Opening dan penutup tetap マナビ先生: selalu diucapkan dalam bahasa Jepang, terjemahannya hanya teks (docs/62). */
export const isFixedScene = (s: ExplainScene) => s.kind === "opening" || s.kind === "closing";
export const sceneLang = (s: ExplainScene, lang: ExplainLang): ExplainLang => (isFixedScene(s) ? "ja" : lang);
/** Naskah admin (hanya isi yang bisa diedit) menjadi urutan lengkap yang ditonton siswa. */
export const playable = (x: ExplainerAdmin): Explainer => ({ ...x, scenes: [x.opening, ...x.scenes, x.closing] });

/** Alamat suara satu adegan (MP3 dari server). v = penanda isi, supaya naskah yang diedit tidak memakai audio lama. */
export function sceneAudioUrl(x: Explainer, scene: number, lang: ExplainLang, voice: string, narrator?: string | null) {
  const spoken = sceneLang(x.scenes[scene], lang);
  let h = 0;
  for (const c of x.scenes[scene].say[spoken]) h = (Math.imul(h, 31) + c.codePointAt(0)!) | 0;
  return `/api/v1/study/explainers/${x.id}/audio/${scene}?lang=${spoken}&voice=${voice}&v=${(h >>> 0).toString(36)}${narrator && voice === "male" ? "&by=sensei" : ""}`;
}

/** Perkiraan lama pembahasan dalam detik (tempo suara server, sama dengan speech.seconds di backend). */
export function estimateSeconds(scenes: ExplainScene[], pick: ExplainLang) {
  return scenes.reduce((sum, s) => {
    const lang = sceneLang(s, pick);
    const text = s.say[lang];
    const ja = text.match(/[\u3040-\u30ff\u3400-\u9fff々]/g)?.length ?? 0;
    const words = lang === "ja" ? 0 : (text.match(/[A-Za-zÀ-ÿ0-9]+/g)?.length ?? 0);
    return sum + ja / 5.4 + words / (lang === "id" ? 2.0 : 2.6) + 0.8;
  }, 0);
}
export const clock = (sec: number) => `${Math.floor(Math.round(sec) / 60)}:${String(Math.round(sec) % 60).padStart(2, "0")}`;

const JA = /[\u3040-\u30ff\u3400-\u9fff々〆ー〜～、。「」『』（）？！\s]*[\u3040-\u30ff\u3400-\u9fff々]+[\u3040-\u30ff\u3400-\u9fff々〆ー〜～、。「」『』（）？！\s]*/g;
export type SpeechPart = { text: string; ja: boolean };

/** Teks bersih untuk dibacakan: simbol pola dan tanda kurung tidak ikut dibaca. */
const spoken = (s: string) => s.replace(/[〜～★☆＿_「」『』（）()"“”]/g, " ").replace(/\s+/g, " ").trim();

/**
 * Cadangan bila suara server untuk bahasa itu tidak ada: ucapan campuran dipecah agar kata Jepang tidak dilafalkan
 * dengan logat bahasa lain oleh suara perangkat.
 */
export function speechParts(text: string, lang: ExplainLang): SpeechPart[] {
  if (lang === "ja") return (text.match(/[^。！？!?]+[。！？!?]?/g) ?? []).map((s) => ({ text: spoken(s), ja: true })).filter((p) => p.text);
  const out: SpeechPart[] = [];
  let at = 0;
  for (const m of text.matchAll(JA)) {
    out.push({ text: spoken(text.slice(at, m.index)), ja: false }, { text: spoken(m[0]), ja: true });
    at = m.index + m[0].length;
  }
  out.push({ text: spoken(text.slice(at)), ja: false });
  return out.filter((p) => /[\p{L}\p{N}]/u.test(p.text));
}
