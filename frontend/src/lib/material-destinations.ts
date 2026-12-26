/**
 * Tujuan materi untuk halaman Add Material (docs/50). Daftar Program > Course > Class > Module > Lesson diambil
 * dari kurikulum yang benar-benar dipakai halaman kelas (lib/intro-curriculum.ts, lib/jft-curriculum.ts) dan
 * modul JLPT yang ada di sidebar. Tidak ada daftar karangan: kelas tanpa kurikulum di kode memakai isian bebas.
 *
 * Backend belum punya kolom course/class/module/lesson. Tujuan disimpan lewat mekanisme yang sudah ada:
 * folder Media Library milik admin dengan path "Program / Course / Class / Module / Lesson" (maksimal 5 tingkat,
 * sesuai MAX_DEPTH backend), ditambah jlpt_level dan target_categories di item Content Studio.
 */
import { INTRO_MODULES } from "@/lib/intro-curriculum";
import { JFT_CLASSES, type JftLessonBody } from "@/lib/jft-curriculum";
import type { Category } from "@/lib/content-studio-schemas";
import { COURSE_LABEL_JFT, COURSE_LABEL_JLPT } from "@/lib/course-labels";

export type Text2 = { id: string; en: string };
export type DestLesson = { id: string; label: Text2 };
export type DestModule = { id: string; label: Text2; lessons: DestLesson[] };
export type DestClass = {
  id: string;
  label: string;
  ja?: string;
  /** Halaman kelas (dipakai untuk tab Class/Slide/Materi/Latihan dan tombol Back). */
  href: string;
  /** null = kelas tanpa kurikulum di kode: Module dan Lesson diisi bebas. */
  modules: DestModule[] | null;
  /** Level JLPT tetap untuk kelas ini (kelas level JLPT). */
  level?: number;
  subject?: Category;
};
export type DestCourse = { id: string; label: string; href: string; classes: DestClass[]; subject?: Category };
export type DestProgram = { id: "foundation" | "jft" | "jlpt"; label: string; courses: DestCourse[] };

const T = (id: string, en: string): Text2 => ({ id, en });
const pad = (n: number) => String(n).padStart(2, "0");

const INTRO_MODULE_LABEL: Record<string, Text2> = {
  hiragana: T("Hiragana", "Hiragana"),
  katakana: T("Katakana", "Katakana"),
  sprout: T("Tunas", "Sprout"),
  leaf: T("Daun", "Leaf"),
  tip: T("Ujung daun", "Leaf tip"),
};

function jftLessonTitle(b: JftLessonBody): Text2 {
  return b.title;
}

const LEVELS = [5, 4, 3, 2, 1];

function levelClasses(base: string, subject: Category, query: (lv: number) => string): DestClass[] {
  return LEVELS.map((lv) => ({ id: `n${lv}`, label: `N${lv}`, href: `${base}${query(lv)}`, modules: null, level: lv, subject }));
}

export const PROGRAMS: DestProgram[] = [
  {
    id: "foundation",
    label: "MANABI Foundation",
    courses: [
      {
        id: "intro",
        label: "Introduce to Japanese",
        href: "/course/introduce-to-japanese",
        classes: [
          {
            id: "hiragana",
            label: "Hiragana & Katakana",
            ja: "ひらがな・カタカナ",
            href: "/course/introduce-to-japanese/class",
            level: undefined,
            modules: INTRO_MODULES.map((m) => ({
              id: m.id,
              label: { id: `${pad(m.number)} · ${INTRO_MODULE_LABEL[m.key].id}`, en: `${pad(m.number)} · ${INTRO_MODULE_LABEL[m.key].en}` },
              lessons: m.lessons.map((l) => ({ id: l.id, label: l.kind === "day" ? T(`Hari ${l.number} · ${l.title}`, `Day ${l.number} · ${l.title}`) : T(`Pertemuan ${l.number} · ${l.range}`, `Lesson ${l.number} · ${l.range}`) })),
            })),
          },
        ],
      },
    ],
  },
  {
    id: "jft",
    label: COURSE_LABEL_JFT,
    courses: [
      {
        id: "jft",
        label: "JFT-Basic Class",
        href: "/course/jft",
        classes: JFT_CLASSES.map((c) => ({
          id: c.id,
          label: c.name,
          ja: c.ja,
          href: `/course/jft/${c.id}`,
          subject: c.catalogCategory,
          modules: c.modules.map((m) => ({
            id: m.id,
            label: { id: `${pad(m.number)} · ${m.title.id}`, en: `${pad(m.number)} · ${m.title.en}` },
            lessons: m.lessons.map((l) => {
              const tt = jftLessonTitle(l.body);
              return { id: l.id, label: T(`Pertemuan ${l.number} · ${tt.id}`, `Lesson ${l.number} · ${tt.en}`) };
            }),
          })),
        })),
      },
    ],
  },
  {
    id: "jlpt",
    label: COURSE_LABEL_JLPT,
    courses: [
      { id: "kanji", label: "Kanji", href: "/kanji", subject: "kanji", classes: levelClasses("/kanji/learn", "kanji", (lv) => `?tab=practice&drill=exam&level=${lv}`) },
      { id: "vocabulary", label: "Vocabulary", href: "/vocabulary", subject: "vocabulary", classes: levelClasses("/vocabulary/learn", "vocabulary", (lv) => `?level=${lv}`) },
      { id: "grammar", label: "Grammar", href: "/grammar", subject: "grammar", classes: levelClasses("/grammar/learn", "grammar", (lv) => `?level=${lv}`) },
      { id: "choukai", label: "Choukai", href: "/practice/choukai", subject: "listening", classes: levelClasses("/practice/choukai/learning/class", "listening", (lv) => `?tab=practice&drill=exam&level=${lv}`) },
      {
        id: "dokkai",
        label: "Reading",
        href: "/practice/reading",
        subject: "reading",
        classes: levelClasses("/practice/reading/class", "reading", (lv) => `?tab=practice&drill=exam&level=${lv}`),
      },
    ],
  },
];

export type Destination = {
  program: DestProgram["id"];
  course: string;
  cls: string;
  /** id modul (kelas berkurikulum) atau teks bebas */
  module: string;
  /** id pertemuan (kelas berkurikulum) atau teks bebas */
  lesson: string;
  subject: Category | "auto";
  level: number | null;
};

export const findProgram = (id: string) => PROGRAMS.find((p) => p.id === id) ?? PROGRAMS[0];
export const findCourse = (p: DestProgram, id: string) => p.courses.find((c) => c.id === id) ?? p.courses[0];
export const findClass = (c: DestCourse, id: string) => c.classes.find((x) => x.id === id) ?? c.classes[0];

/** Isi default tujuan dari query halaman (?program=&course=&class=&module=&lesson=). */
export function destinationFrom(q: URLSearchParams): Destination {
  const p = findProgram(q.get("program") ?? "foundation");
  const c = findCourse(p, q.get("course") ?? "");
  const cl = findClass(c, q.get("class") ?? "");
  return normalize({
    program: p.id,
    course: c.id,
    cls: cl.id,
    module: q.get("module") ?? "",
    lesson: q.get("lesson") ?? "",
    subject: cl.subject ?? c.subject ?? "auto",
    // Level awal: kelas level JLPT memakai levelnya, JFT-Basic N4 (sama dengan katalog kelas JFT), Foundation N5.
    level: cl.level ?? (p.id === "jft" ? 4 : p.id === "foundation" ? 5 : null),
  });
}

/** Menjaga pilihan tetap sah setelah satu field berubah (course/class/module mengikuti induknya). */
export function normalize(d: Destination): Destination {
  const p = findProgram(d.program);
  const c = findCourse(p, d.course);
  const cl = findClass(c, d.cls);
  let mod = d.module;
  let lesson = d.lesson;
  if (cl.modules) {
    const m = cl.modules.find((x) => x.id === mod) ?? cl.modules.find((x) => x.lessons.some((l) => l.id === lesson)) ?? cl.modules[0];
    mod = m?.id ?? "";
    if (m && m.lessons.length) lesson = m.lessons.some((l) => l.id === lesson) ? lesson : m.lessons[0].id;
    // Modul "Segera" tanpa pertemuan: id pertemuan dari modul lain dikosongkan, nama bebas tetap.
    else if (cl.modules.some((x) => x.lessons.some((l) => l.id === lesson))) lesson = "";
  }
  return { ...d, program: p.id, course: c.id, cls: cl.id, module: mod, lesson, level: cl.level ?? d.level };
}

export function resolve(d: Destination, locale: string) {
  const p = findProgram(d.program);
  const c = findCourse(p, d.course);
  const cl = findClass(c, d.cls);
  const pick = (x: Text2) => (locale === "id" ? x.id : x.en);
  const mod = cl.modules?.find((m) => m.id === d.module) ?? null;
  const les = mod?.lessons.find((l) => l.id === d.lesson) ?? null;
  const moduleLabel = mod ? pick(mod.label) : d.module.trim();
  const lessonLabel = les ? pick(les.label) : d.lesson.trim();
  return { program: p, course: c, cls: cl, moduleLabel, lessonLabel, freeText: !cl.modules || (mod !== null && mod.lessons.length === 0) };
}

/** Nama folder aman: tanpa "/", maksimal 80 karakter (batas FolderIn backend). */
export const folderName = (s: string) => s.replace(/\s*\/\s*/g, " - ").replace(/\s+/g, " ").trim().slice(0, 80);

/** Path folder Media Library tujuan, urutan Program / Course / Class / Module / Lesson (bagian kosong dilewati). */
export function folderChain(d: Destination, locale: string): string[] {
  const r = resolve(d, locale);
  return [r.program.label, r.course.label, r.cls.label, r.moduleLabel, r.lessonLabel].map(folderName).filter(Boolean);
}

/** Kebalikan folderChain: tujuan dari folder materi yang sudah ada. null = foldernya bukan dari halaman Tambah Materi. */
export function destinationFromPath(path: string | null, locale: string): Destination | null {
  const parts = (path ?? "").split(" / ");
  const same = (label: string, i: number) => folderName(label) === parts[i];
  const p = PROGRAMS.find((x) => same(x.label, 0));
  const c = p?.courses.find((x) => same(x.label, 1));
  const cl = c?.classes.find((x) => same(x.label, 2));
  if (!p || !c || !cl) return null;
  const text = (x: Text2) => (locale === "id" ? x.id : x.en);
  const mod = cl.modules?.find((m) => same(text(m.label), 3));
  const les = mod?.lessons.find((l) => same(text(l.label), 4));
  return normalize({
    program: p.id, course: c.id, cls: cl.id,
    module: mod?.id ?? (cl.modules ? "" : (parts[3] ?? "")),
    lesson: les?.id ?? parts[4] ?? "",
    subject: cl.subject ?? c.subject ?? "auto",
    level: cl.level ?? null,
  });
}

/** Tautan Add Material dari halaman kelas, membawa konteks kelas yang sedang dibuka. */
export function addMaterialHref(ctx: { program: DestProgram["id"]; course: string; cls: string; module?: string; lesson?: string }) {
  const q = new URLSearchParams({ program: ctx.program, course: ctx.course, class: ctx.cls });
  if (ctx.module) q.set("module", ctx.module);
  if (ctx.lesson) q.set("lesson", ctx.lesson);
  return `/course/add-material?${q.toString()}`;
}
