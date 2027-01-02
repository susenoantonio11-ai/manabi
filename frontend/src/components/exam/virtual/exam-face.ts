/** Nama, susunan, dan baris kartu ujian (docs/120, docs/226). Dipakai layar depan, layar pengaturan, dan halaman info. */
import { fill } from "@/components/course/jlpt-text";
import { EXAM_TYPE_JA, SCALES, type ExamType, type Scale } from "@/lib/exam-room";
import { COUNTS, isSim, type Quick, type Rules, type SavedSet, type SetupKind, type SetupPlan } from "@/lib/exam-setup";
import type { AuthLocale } from "@/lib/i18n/auth-i18n";
import type { PrepAmount } from "@/lib/prep-links";
import type { Category } from "@/lib/schemas";
import type { Activity, ExamCenterText } from "../exam-center-text";
import { CLASS_JA, countOf, EXAM_CLASSES, JFT_COUNTS, JFT_FULL, JFT_PARTS, PAPERS } from "../exam-format";
import { packTitle, ruleFacts } from "../setup/setup-facts";
import { setName, setWhen } from "../setup/setup-source";
import { meaningOf, type SetupText } from "../setup/setup-text";

/** size 0 sampai 2 = pilihan di COUNTS, 3 = isi sendiri (own). */
export type Ticket = { act: Activity; exam: "jlpt" | "jft"; level: number; target: number; length: Scale; cat: Category | null; size: number; own: number; amount: PrepAmount };
export const OWN = 3;
export const ACTS: Activity[] = ["prep", "class", "sim", "quiz"];
export const TICKET_TYPE: Record<ExamType | "prep", Partial<Ticket>> = { prep: { act: "prep" }, jlpt: { act: "sim", exam: "jlpt" }, jft: { act: "sim", exam: "jft" }, class: { act: "class" }, quiz: { act: "quiz" } };
/** Pilihan yang dipakai setiap kategori. Hanya ini yang disimpan dan dihitung sebagai perubahan. */
const KEYS: Record<Activity, (keyof Ticket)[]> = { prep: ["exam", "level", "cat", "amount", "own"], sim: ["exam", "level", "target", "length"], class: ["level", "cat", "size", "own"], quiz: ["level", "cat", "size", "own"] };
export const ticketDiff = (a: Ticket, b: Ticket) => KEYS[a.act].filter((k) => a[k] !== b[k] && (k !== "own" || (a.size === OWN && b.size === OWN))).length;
export const ticketPart = (t: Ticket): Partial<Ticket> => Object.fromEntries(KEYS[t.act].map((k) => [k, t[k]]));

export const kindOf = (t: Ticket): SetupKind => (t.act === "sim" ? t.exam : t.act);
export function quickOf(t: Ticket): Quick {
  const kind = kindOf(t);
  const count = t.act === "class" || t.act === "quiz" ? (t.size === OWN ? t.own : COUNTS[t.act][t.size]) : 20;
  return { exam: kind === "jft" ? "jft" : "jlpt", level: t.level, cat: isSim(kind) ? null : t.cat, scale: kind === "jft" && t.length === "mini" ? "half" : t.length, count };
}

export type RowUnit = "paper" | "part" | "klass" | "type";
export const unitOf = (kind: SetupKind, q: Quick): RowUnit => (kind === "jlpt" ? "paper" : kind === "jft" ? "part" : q.cat ? "type" : kind === "prep" && q.exam === "jft" ? "part" : "klass");
/** Nama Jepang satu baris susunan. Kertas JLPT memakai nama pendeknya. */
export const rowJa = (kind: SetupKind, level: number, r: { key: string; ja: string }) => (kind === "jlpt" ? (PAPERS[level].find((p) => p.section === r.key)?.short ?? r.ja) : r.ja);

/** Baris kartu dari format ujian, untuk tamu dan selama soal yang siap masih dihitung. */
export function formatOf(kind: SetupKind, q: Quick) {
  const share = (rows: { ja: string; n: number }[], total: number) => {
    const all = rows.reduce((a, r) => a + r.n, 0) || 1;
    let left = total;
    return rows.map((r, i) => {
      const n = i === rows.length - 1 ? left : Math.round((total * r.n) / all);
      left -= n;
      return { key: r.ja, ja: r.ja, on: true, got: n, minutes: 0, listening: false };
    });
  };
  const mondai = PAPERS[q.level].flatMap((p) => p.mondai);
  if (kind === "jlpt") {
    const rows = PAPERS[q.level].map((p) => ({ key: p.section, ja: p.ja, on: true, got: Math.round(countOf(p) * SCALES[q.scale]), minutes: Math.round(p.minutes * SCALES[q.scale]), listening: p.key === "listening" }));
    return { rows, total: rows.reduce((a, r) => a + r.got, 0), minutes: rows.reduce((a, r) => a + r.minutes, 0) };
  }
  if (kind === "jft") {
    const total = JFT_FULL.questions * SCALES[q.scale];
    return { rows: share(JFT_PARTS.map((p) => ({ ja: p.ja, n: JFT_COUNTS[p.cats[0]] })), total), total, minutes: JFT_FULL.minutes * SCALES[q.scale] };
  }
  const rows = q.cat ? mondai.filter((m) => m[2] === q.cat).map(([ja, n]) => ({ ja, n })) : EXAM_CLASSES.map((c) => ({ ja: CLASS_JA[c], n: mondai.filter((m) => m[2] === c).reduce((a, m) => a + m[1], 0) }));
  return { rows: share(rows, q.count), total: q.count, minutes: kind === "quiz" ? null : Math.round(q.count * (q.count > 40 ? 1 : 0.75)) };
}

export type FaceRow = { name: string; ja?: string; value: string; pick?: Category };
export type Face = {
  name: string;
  ja: string;
  rows: FaceRow[];
  /** null = tanpa batas, undefined = masih dihitung. */
  minutes: number | null | undefined;
  total: number | undefined;
};

/** Isi kartu ujian. wait = susunannya masih dihitung server. */
export function examFace({ T, S, locale, act, kind, quick, rules, plan, chosen, wait }: { T: ExamCenterText; S: SetupText; locale: AuthLocale; act: Exclude<Activity, "prep">; kind: SetupKind; quick: Quick; rules: Rules; plan: SetupPlan | null; chosen: SavedSet | null; wait: boolean }): Face {
  const level = kind === "jft" ? "JFT" : `N${quick.level}`;
  const cls = quick.cat ? T.cls[quick.cat] : T.all;
  const name = chosen ? setName(S, chosen) : fill(T.ticket[act].name, { x: kind === "jft" ? "JFT" : kind === "jlpt" ? `JLPT ${level}` : `${cls} ${level}` });
  const ja = isSim(kind) ? EXAM_TYPE_JA[kind as ExamType] : `${kind === "quiz" ? "小テスト" : "クラス試験"} ${quick.cat ? CLASS_JA[quick.cat] : "全科目"}`;
  if (chosen) {
    return {
      name, ja, minutes: undefined, total: chosen.total,
      rows: [
        { name: S.tMade, value: setWhen(chosen, locale) },
        { name: S.tDone, value: chosen.in_progress ? fill(S.tPartsN, { a: chosen.answered, b: chosen.total }) : chosen.score === null ? S.setEnded : fill(S.scoreN, { n: chosen.score }) },
        { name: S.source, value: fill(S.nPackages, { n: chosen.packages }) },
      ],
    };
  }
  const pack = plan?.pack;
  const shown = plan ?? formatOf(kind, quick);
  const listening = plan ? plan.rows.some((r) => r.on && r.listening) : isSim(kind) || !quick.cat || quick.cat === "listening";
  const free = rules.time === "free";
  return {
    name: pack ? `${kind === "jft" ? level : `JLPT ${level}`} · ${packTitle(S, pack.title)}` : name, ja,
    total: wait ? undefined : shown.total,
    // Tanpa susunan dari server (tamu), waktu yang dipilih sendiri tetap ikut
    minutes: wait ? undefined : plan ? plan.minutes : free ? null : rules.time === "own" && rules.minutes ? rules.minutes : shown.minutes,
    rows: [
      ...shown.rows.map((r) => {
        const own = rowJa(kind, quick.level, r);
        return { name: meaningOf(own, locale), ja: own, value: wait ? "…" : !plan?.pack && rules.off.includes(r.key) ? S.off : kind === "jlpt" && r.minutes ? `${fill(S.questions, { n: r.got })}, ${fill(S.minutes, { n: r.minutes })}` : fill(S.questions, { n: r.got }) };
      }),
      ...ruleFacts(S, kind, rules, listening, plan).map(([n, value]) => ({ name: n, value })),
    ],
  };
}
