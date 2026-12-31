/**
 * Ruang ujian dengan soal contoh, khusus akun official (docs/123). Semuanya berjalan di tab ini: tidak ada sesi, jawaban, atau nilai
 * yang dikirim ke server, jadi riwayat dan analitik tidak berubah. Ruangnya komponen yang sama dengan ruang siswa, hanya
 * permintaannya yang dijawab di sini lewat `sessionApi`.
 */
import type { z } from "zod";
import { CLASS_HREF, CLASS_JA, CLASS_MASTER, EXAM_CLASSES, PAPERS } from "@/components/exam/exam-format";
import { EXAM_CENTER_TEXT } from "@/components/exam/exam-center-text";
import { TALKS } from "@/components/choukai/choukai-master-data";
import { api, ApiError } from "@/lib/api";
import type { ExamType } from "@/lib/exam-room";
import type { Aid, Guard, SetupKind } from "@/lib/exam-setup";
import { getActiveLocale, type RuntimeLocale } from "@/lib/i18n/runtime";
import type { GuardLog, PracticeSession, SessionItem, Study } from "@/lib/practice-schemas";
import type { Category } from "@/lib/schemas";

const PREFIX = "contoh-";
export const isPreviewId = (id: string) => id.startsWith(PREFIX);

type Why = { sample: number } | { miss: number } | Record<RuntimeLocale, string>;
type Sample = { cat: Category; stem: string; options: string[]; key: number; why: Why; target?: string; passage?: string; prompt?: string; audio?: string; script?: string };

const COMMUTE = "先週から、会社まで自転車で通っています。電車より十五分ほど長くかかりますが、朝の空気が気持ちよく、会社に着くころには頭がすっきりしています。ただ、雨の日だけは電車を使うことにしています。";
const LISTEN = "話を聞いて、いちばんいいものを一つ選んでください。";

/** Soal contoh buatan MANABI, empat per kelas. sample dan miss = penjelasan yang sudah ada di teks halaman /exam. */
const SAMPLES: Sample[] = [
  { cat: "kanji", stem: "牛乳を冷やす。", target: "冷やす", options: ["さます", "ひやす", "こおす", "いやす"], key: 1, why: { sample: 0 } },
  { cat: "kanji", stem: "約束の時間に遅れてすみません。", target: "遅れて", options: ["たおれて", "おくれて", "はなれて", "わすれて"], key: 1, why: { miss: 0 } },
  { cat: "kanji", stem: "毎朝、新聞を配達しています。", target: "配達", options: ["はいたつ", "はいだつ", "くばたつ", "はいだち"], key: 0, why: { id: "配達 dibaca はいたつ, artinya mengantar barang.", en: "配達 is read はいたつ and means delivery.", ja: "「配達」は「はいたつ」と読みます。" } },
  { cat: "kanji", stem: "きかいがあれば、また行きたいです。", target: "きかい", options: ["機械", "器械", "機会", "期会"], key: 2, why: { id: "Kesempatan ditulis 機会. 機械 dibaca sama, tetapi artinya mesin.", en: "Chance is written 機会. 機械 sounds the same but means machine.", ja: "チャンスの意味の「きかい」は「機会」です。「機械」はマシンのことです。" } },
  { cat: "vocabulary", stem: "毎朝、犬を散歩に（　　）。", options: ["持っていく", "送っていく", "連れていく", "届けていく"], key: 2, why: { sample: 1 } },
  { cat: "vocabulary", stem: "電車の中に傘を（　　）しまった。", options: ["忘れて", "なくなって", "落ちて", "消えて"], key: 0, why: { miss: 1 } },
  { cat: "vocabulary", stem: "このシャツは少し（　　）ので、大きいサイズに換えてください。", options: ["あさい", "きつい", "ふとい", "ゆるい"], key: 1, why: { miss: 2 } },
  { cat: "vocabulary", stem: "土曜日のレストランの（　　）を取りました。", options: ["都合", "予定", "用意", "予約"], key: 3, why: { id: "Memesan tempat adalah 予約を取る. 予定 hanya berarti rencana.", en: "Booking a table is 予約を取る. 予定 only means a plan.", ja: "席を取っておくことは「予約を取る」と言います。「予定」は計画のことです。" } },
  { cat: "grammar", stem: "ドアの前に車が（　　）ので、出られません。", options: ["止めてある", "止めておく", "止めてみる", "止めてしまう"], key: 0, why: { sample: 2 } },
  { cat: "grammar", stem: "毎日練習した（　　）、漢字が読めるようになった。", options: ["せいで", "おかげで", "くせに", "わりに"], key: 1, why: { miss: 3 } },
  { cat: "grammar", stem: "忘れない（　　）、メモしておきます。", options: ["うちに", "あとで", "までに", "ところ"], key: 0, why: { miss: 4 } },
  { cat: "grammar", stem: "日本に来た（　　）は、ひらがなも読めませんでした。", options: ["たびに", "とたんに", "ばかりのころ", "うえに"], key: 2, why: { id: "～たばかりのころ berarti saat baru saja melakukan sesuatu.", en: "～たばかりのころ means the time just after doing something.", ja: "「～たばかりのころ」は、それをしてすぐの時期を表します。" } },
  { cat: "reading", passage: "本日は定休日です。明日は午前十時に開店します。", stem: "今日、この店はどうですか。", options: ["十時に開きます", "十時に閉まります", "一日中開いています", "休みです"], key: 3, why: { sample: 3 } },
  { cat: "reading", passage: "会議は三時からの予定でしたが、一時間早くなりました。", stem: "会議は何時からですか。", options: ["一時", "二時", "三時", "四時"], key: 1, why: { miss: 5 } },
  { cat: "reading", passage: COMMUTE, stem: "この人は、雨の日にどうしますか。", options: ["電車で会社に行きます", "自転車で会社に行きます", "会社を休みます", "十五分早く家を出ます"], key: 0, why: { id: "Kalimat terakhir menyebut hanya di hari hujan ia naik kereta, 雨の日だけは電車.", en: "The last sentence says only rainy days are by train, 雨の日だけは電車.", ja: "最後の文に「雨の日だけは電車を使う」とあります。" } },
  { cat: "reading", passage: COMMUTE, stem: "自転車で通うことについて、この人はどう思っていますか。", options: ["電車より速くて便利だ", "朝は寒いのでつらい", "時間はかかるが、気持ちがいい", "雨の日も楽しい"], key: 2, why: { id: "Lebih lama lima belas menit, tetapi udaranya enak dan kepala menjadi segar.", en: "It takes fifteen minutes longer, but the air is pleasant and the head feels clear.", ja: "十五分長くかかりますが、空気が気持ちよく、頭がすっきりすると書いてあります。" } },
  { cat: "listening", prompt: "文を聞いて、いちばんいい返事を一つ選んでください。", stem: "どう答えますか。", audio: "/choukai/q0.mp3", script: "すみません、ちょっと手伝ってもらえますか。", options: ["はい、手伝いました。", "ええ、いいですよ。", "いいえ、どういたしまして。"], key: 1, why: { sample: 4 } },
  { cat: "listening", prompt: LISTEN, stem: "お客さんは、お店の人に何を頼みましたか。", audio: "/choukai/g0.mp3", script: TALKS.store.lines.join("\n"), options: TALKS.store.options, key: TALKS.store.answer, why: { id: "Yang diminta adalah お箸を二つ, dua pasang sumpit.", en: "The customer asks for お箸を二つ, two pairs of chopsticks.", ja: "「お箸を二つください」と頼んでいます。" } },
  { cat: "listening", prompt: LISTEN, stem: "予約はいつになりましたか。", audio: "/choukai/g1.mp3", script: TALKS.clinic.lines.join("\n"), options: TALKS.clinic.options, key: TALKS.clinic.answer, why: { id: "Jam tiga lusa sudah penuh, jadi dipilih jam setengah lima.", en: "Three o'clock is full that day, so half past four is chosen.", ja: "三時はいっぱいなので、四時半に決まりました。" } },
  { cat: "listening", prompt: LISTEN, stem: "頼まれたことは何ですか。", audio: "/choukai/g3.mp3", script: TALKS.office.lines.join("\n"), options: TALKS.office.options, key: TALKS.office.answer, why: { id: "Tanggal rapat tetap. Yang diminta adalah mengirim bahan sebelum hari rapat.", en: "The meeting date stays. The request is to send the material by the day before.", ja: "会議の日は変わりません。前日までに資料を送るように頼まれました。" } },
];

type State = { id: string; type: ExamType; level: number; title: string; cats: Category[]; minutes: number; started: number; submitted: number | null; answers: Record<string, string>; marked: string[]; section: number; sectionStart: number; used: number[]; /** Milidetik menjawab per soal. */ spent?: Record<string, number>; /** Catatan Ruang Belajar (docs/127), sama dengan config.study di server. */ study?: Study; /** Aturan dari menu Atur ujianmu (docs/130). */ rules?: SampleRules; opened?: string[]; guard?: GuardLog };
type SampleRules = { kind: SetupKind; reveal: "each" | "part" | "end"; aids: Aid[]; audio: "once" | "free"; guard: Guard };

const save = (s: State) => window.sessionStorage.setItem(s.id, JSON.stringify(s));
function load(id: string): State {
  const raw = window.sessionStorage.getItem(id);
  if (!raw) throw new ApiError(404, "not_found", TEXT[getActiveLocale()].gone);
  return JSON.parse(raw) as State;
}

const TEXT: Record<RuntimeLocale, { gone: string; off: string; again: string }> = {
  id: { gone: "Ruang contoh ini sudah ditutup. Buka lagi dari Smart Exam Room.", off: "Fitur ini tidak berjalan di ruang contoh.", again: "Pelajari lagi di kelas ini." },
  en: { gone: "This sample room is closed. Open it again from the Smart Exam Room.", off: "This feature does not run in the sample room.", again: "Study this again in class." },
  ja: { gone: "この見本の部屋は閉じられました。Smart Exam Roomからもう一度開いてください。", off: "この機能は見本の部屋では使えません。", again: "このクラスでもう一度学びましょう。" },
};

/** Contoh soal yang dijawab salah beserta alasannya, untuk pembahasan di halaman Persiapan (docs/129). */
export function previewMisses(cats: Category[], limit: number): SessionItem[] {
  const answers = Object.fromEntries(SAMPLES.map((q, n) => [`${PREFIX}${n}`, `${PREFIX}${n}-${(q.key + 1) % q.options.length}`]));
  const items = sessionOf({ id: PREFIX, type: "quiz", level: 3, title: "", cats, minutes: 0, started: 0, submitted: null, answers, marked: [], section: 0, sectionStart: 0, used: [] }).items;
  // Semua kelas: satu soal per kelas
  return (cats.length > 2 ? cats.flatMap((c) => items.find((i) => i.category === c) ?? []) : items).slice(0, limit);
}

/** Buka ruang contoh. Mengembalikan alamat halamannya. */
export function openPreview(p: Pick<State, "type" | "level" | "title" | "cats" | "minutes" | "rules">): string {
  return `${p.type === "jlpt" ? "/mock-exam" : "/practice"}/session/${newPreview(p)}`;
}
/** Sesi contoh baru, mengembalikan nomornya. Dipakai langsung oleh Ruang Belajar. */
export function newPreview(p: Pick<State, "type" | "level" | "title" | "cats" | "minutes" | "rules">): string {
  const now = Date.now();
  const id = `${PREFIX}${p.type}-${now}`;
  save({ ...p, cats: p.cats.length ? p.cats : [...EXAM_CLASSES], id, started: now, submitted: null, answers: {}, marked: [], section: 0, sectionStart: now, used: [] });
  return id;
}

/** Bantuan Ruang Belajar di sesi contoh, aturannya sama dengan study_room.py. */
function studyPreview(s: State, step: string, body: { question_id: string; option_id: string; step?: number; helped?: boolean }): { s: State; out?: unknown } {
  const id = body.question_id;
  const q = SAMPLES[Number(id.slice(PREFIX.length))];
  const old = s.study?.[id];
  const write = (change: Study[string]) => ({ ...s, study: { ...s.study, [id]: { ...old, ...change } } });
  const right = (option: string | undefined) => option === `${id}-${q.key}`;
  if (step === "retry") {
    const state = old?.state ?? (!right(s.answers[id]) ? "again" : old?.help ? "helped" : "alone");
    return { s: write({ state: !right(body.option_id) ? "again" : state === "alone" || (state === "helped" && !body.helped) ? "alone" : "helped" }) };
  }
  const helped = s.answers[id] ? s : write({ help: true });
  if (step === "script") return { s: helped, out: { text: q.script ?? null } };
  if (step !== "hint") return { s: helped };
  const wrong = q.options.map((_, i) => i).filter((i) => i !== q.key).slice(0, q.options.length - 2);
  const hints = [{ kind: "look", text: null, option_id: null }, ...wrong.map((i) => ({ kind: "strike", text: null, option_id: `${id}-${i}` }))].slice(0, 3);
  return { s: helped, out: { hints: hints.slice(0, body.step), total: hints.length } };
}

const papersOf = (s: State) => PAPERS[s.level].filter((p) => p.cats.some((c) => s.cats.includes(c)));
const secondsSince = (t: number) => Math.floor((Date.now() - t) / 1000);
const why = (w: Why, l: RuntimeLocale) => ("sample" in w ? EXAM_CENTER_TEXT[l].samples[w.sample][1] : "miss" in w ? EXAM_CENTER_TEXT[l].misses[w.miss][0] : w[l]);

/** Simulasi: waktu bagian habis = pindah sendiri. Ujian kelas: waktu habis = terkumpul. */
function settle(s: State): State {
  if (s.submitted) return s;
  if (s.type !== "jlpt") return s.minutes && secondsSince(s.started) >= s.minutes * 60 ? { ...s, submitted: Date.now() } : s;
  return secondsSince(s.sectionStart) >= papersOf(s)[s.section].minutes * 60 ? nextSection(s) : s;
}
function nextSection(s: State): State {
  const papers = papersOf(s);
  const now = Date.now();
  const used = [...s.used, Math.min(secondsSince(s.sectionStart), papers[s.section].minutes * 60)];
  return s.section + 1 < papers.length ? { ...s, used, section: s.section + 1, sectionStart: now } : { ...s, used, submitted: now };
}

function timerOf(s: State) {
  const active = Math.min(secondsSince(s.sectionStart), papersOf(s)[s.section].minutes * 60);
  const sections = papersOf(s).map((p, i) => {
    const limit = p.minutes * 60;
    const current = !s.submitted && i === s.section;
    const used = s.used[i] ?? (current ? active : 0);
    return { key: p.section, title: p.ja, categories: p.cats as string[], limit_s: limit, used_s: used, remaining_s: limit - used, status: current ? ("active" as const) : i < s.used.length || s.submitted ? ("done" as const) : ("pending" as const) };
  });
  return { status: s.submitted ? "submitted" : "in_progress", current: s.section, remaining_seconds: s.submitted ? null : sections[s.section].remaining_s, sections };
}

function sessionOf(s: State): PracticeSession {
  const l = getActiveLocale();
  const jlpt = s.type === "jlpt";
  const reveal = s.rules?.reveal ?? (s.type === "quiz" ? "each" : "end");
  const instant = reveal === "each";
  const closed = !!s.submitted;
  const items: SessionItem[] = SAMPLES.flatMap((q, n) => {
    if (!s.cats.includes(q.cat)) return [];
    const id = `${PREFIX}${n}`;
    const picked = s.answers[id] ?? null;
    const section = jlpt ? papersOf(s).find((p) => p.cats.includes(q.cat))!.section : null;
    const revealed = closed || (instant && !!picked) || (reveal === "part" && (jlpt ? papersOf(s).findIndex((p) => p.section === section) < s.section : !!s.opened?.includes(q.cat)));
    const key = `${id}-${q.key}`;
    return [{
      position: 0, question_id: id, code: "", section, marked: s.marked.includes(id), category: q.cat, question_type: null,
      prompt_ja: q.prompt ?? null, passage_ja: q.passage ?? null, stem_ja: q.stem, target_text: q.target ?? null,
      options: q.options.map((text_ja, i) => ({ id: `${id}-${i}`, position: i + 1, text_ja })), furigana: null,
      answer: picked || revealed ? { selected_option_id: picked, is_correct: revealed ? picked === key : null, correct_option_id: revealed ? key : null, time_spent_ms: closed ? (s.spent?.[id] ?? null) : null } : null,
      revealed, answer_origin: null, explanation: revealed ? why(q.why, l) : null, translation_id: null,
      audio_asset_id: q.audio ?? null, transcript_ja: revealed ? (q.script ?? null) : null, recovered: false,
    }];
  }).map((x, i) => ({ ...x, position: i + 1 }));
  const parts = EXAM_CLASSES.flatMap((c) => {
    const n = items.filter((x) => x.category === c).length;
    return n ? [{ key: c, ja: CLASS_JA[c], n }] : [];
  });
  const tally = (cats: Category[]) => {
    const of = items.filter((x) => cats.includes(x.category));
    return { total: of.length, correct: of.filter((x) => x.answer?.is_correct).length, answered: of.filter((x) => x.answer?.selected_option_id).length };
  };
  const breakdown = closed ? EXAM_CLASSES.filter((c) => s.cats.includes(c)).map((category) => ({ category, section: null, ...tally([category]) })) : null;
  return {
    id: s.id, kind: jlpt ? "mock" : "practice", mode: jlpt ? "mock" : s.type === "quiz" ? "random" : "exam", status: closed ? "submitted" : "in_progress",
    started_at: new Date(s.started).toISOString(), submitted_at: s.submitted ? new Date(s.submitted).toISOString() : null,
    time_limit_seconds: s.minutes ? s.minutes * 60 : null, total_questions: items.length, answered: Object.keys(s.answers).length,
    correct_count: closed ? items.filter((x) => x.answer?.is_correct).length : null, title: s.title, level: s.level, source: s.type === "jft" ? "jft" : null,
    estimated_result: closed && jlpt ? estimate(s.level, tally, breakdown!, l) : null, instant_feedback: instant,
    remaining_seconds: !jlpt && !closed && s.minutes ? Math.max(0, s.minutes * 60 - secondsSince(s.started)) : null,
    config: { ai_analysis: false, audio_replay: s.rules?.audio ?? "once", study: s.study, rules: s.rules && { ...s.rules, parts, opened: s.opened ?? [] } }, items, breakdown, timer: jlpt ? timerOf(s) : null, guard_log: s.guard ?? null,
  };
}

/** Bentuk hasil sama dengan server (mock_blueprint.py): skor maksimal, batas per bagian, dan batas lulus per level. */
function estimate(level: number, tally: (c: Category[]) => { total: number; correct: number }, breakdown: NonNullable<PracticeSession["breakdown"]>, l: RuntimeLocale): PracticeSession["estimated_result"] {
  const lower = level >= 4;
  const parts: [string, string, Category[], number, number][] = lower
    ? [["language_reading", "言語知識（文字・語彙・文法）・読解", ["kanji", "vocabulary", "grammar", "reading"], 120, 38]]
    : [["language", "言語知識（文字・語彙・文法）", ["kanji", "vocabulary", "grammar"], 60, 19], ["reading", "読解", ["reading"], 60, 19]];
  parts.push(["listening", "聴解", ["listening"], 60, 19]);
  const sections = parts.map(([key, section, cats, max, min]) => {
    const { total, correct } = tally(cats);
    const scaled = total ? Math.round((correct / total) * max) : null;
    return { key, section, total, correct, scaled_estimate: scaled, meets_sectional_19: (scaled ?? 0) >= 19, tested: total > 0, max, min, meets_min: (scaled ?? 0) >= min };
  });
  const total = sections.reduce((a, x) => a + (x.scaled_estimate ?? 0), 0);
  const pass = { 1: 100, 2: 90, 3: 95, 4: 90, 5: 80 }[level]!;
  const all = sections.every((x) => x.tested);
  const pct = (b: { total: number; correct: number }) => Math.round((b.correct / b.total) * 100);
  const weak = breakdown.filter((b) => pct(b) < 70).sort((a, b) => pct(a) - pct(b));
  return {
    sections, max_per_section: 60, official_pass_total: pass, official_sectional_min: 19, listening_tested: tally(["listening"]).total > 0, disclaimer: "", version: 2, level,
    total_estimate: total, total_max: 180, pass_total: pass, all_sections_tested: all, verdict: !all ? "undetermined" : total >= pass && sections.every((x) => x.meets_min) ? "pass" : "fail",
    weakest_category: weak[0]?.category ?? null,
    recommendations: weak.slice(0, 3).map((b) => ({ category: b.category, title: CLASS_MASTER[b.category as Category], detail: TEXT[l].again, href: CLASS_HREF[b.category as Category], accuracy_pct: pct(b) })),
  };
}

type Options = NonNullable<Parameters<typeof api>[2]>;

/** Pengganti `api` di ruang ujian. Sesi contoh dijawab di sini, sesi lain diteruskan ke server. */
export async function sessionApi<T>(path: string, schema: z.ZodType<T> | null, opts: Options = {}): Promise<T> {
  const [, id, action = ""] = path.match(/^\/practice\/sessions\/([^/]+)\/?(.*)$/) ?? [];
  if (!id || !isPreviewId(id)) return api(path, schema, opts);
  let s = settle(load(id));
  const body = (opts.body ?? {}) as { question_id: string; option_id: string; marked: boolean; time_spent_ms?: number };
  if (action === "participants") return { display_name: "MANABI", others_active: 0 } as T;
  if (action === "report" || action === "analysis") throw new ApiError(409, "preview", TEXT[getActiveLocale()].off);
  if (action === "guard") {
    const e = opts.body as { kind: "leave" | "full" | "copy"; seconds: number };
    const rule = s.rules?.guard;
    const old = s.guard ?? { leave: 0, full: 0, copy: 0, seconds: 0 };
    const guard = s.submitted || !rule?.on || !rule[e.kind] ? old : { ...old, [e.kind]: old[e.kind] + 1, seconds: old.seconds + (e.kind === "copy" ? 0 : e.seconds) };
    const warnings = guard.leave + guard.full;
    s = { ...s, guard };
    if (!s.submitted && rule?.after === "submit" && rule.limit && warnings > rule.limit) s = { ...s, submitted: Date.now(), used: s.type === "jlpt" ? [...s.used, secondsSince(s.sectionStart)] : [] };
    save(s);
    return { ...guard, warnings, closed: !!s.submitted } as T;
  }
  if (action.startsWith("study/")) {
    const r = studyPreview(s, action.slice(6), body);
    save(r.s);
    return (r.out ?? sessionOf(r.s)) as T;
  }
  if (!s.submitted) {
    if (action === "answers") s = { ...s, answers: { ...s.answers, [body.question_id]: body.option_id }, spent: { ...s.spent, [body.question_id]: (s.spent?.[body.question_id] ?? 0) + (body.time_spent_ms ?? 0) } };
    if (action === "mark") s = { ...s, marked: [...s.marked.filter((x) => x !== body.question_id), ...(body.marked ? [body.question_id] : [])] };
    if (action === "open-part") s = { ...s, opened: [...(s.opened ?? []), (opts.body as { key: string }).key] };
    if (action === "next-section") s = nextSection(s);
    if (action === "submit") s = { ...s, used: s.type === "jlpt" ? [...s.used, secondsSince(s.sectionStart)] : [], submitted: Date.now() };
  }
  save(s);
  return (action === "tick" ? timerOf(s) : sessionOf(s)) as T;
}
