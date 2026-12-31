/** Kartu Persiapan 準備 (docs/126, docs/129): isinya dari pilihan dan soal yang benar-benar siap. Tujuan tombolnya hanya di lib/prep-links.ts. */
import { fill } from "@/components/course/jlpt-text";
import { examCount, mixOf, sheetOf, tally } from "@/components/exam-prep/prep-data";
import { STUDY_TEXT } from "@/components/study-room/study-text";
import type { Rules } from "@/lib/exam-setup";
import { INTL_LOCALE, type AuthLocale } from "@/lib/i18n/auth-i18n";
import { prepPageHref, scopeOf, type PrepAmount } from "@/lib/prep-links";
import type { Category } from "@/lib/schemas";
import type { ExamCenterText } from "../exam-center-text";
import { CLASS_JA, JFT_PARTS } from "../exam-format";
import { PREP_TEXT } from "../prep-text";
import type { Prep } from "../use-prep";
import type { Face, FaceRow, Ticket } from "./exam-face";

export const JFT_CATS = JFT_PARTS.map((p) => p.cats.at(-1)!);

/** Banyaknya soal untuk susunan di server. "Isi sendiri" diisi di halaman persiapan. */
export function prepCount(prep: Prep, amount: PrepAmount) {
  if (amount !== "exam") return amount === "own" ? 20 : Number(amount);
  return Math.min(100, Math.max(5, Math.round(examCount(sheetOf(prep.at, prep.data)))));
}

export type PrepFace = Face & { href: string; disabled: boolean; status: string | null; instead: { text: string; to: Partial<Ticket> } | null; ownCount: boolean };

export function prepFace({ T, locale, ticket, prep, rules, access, official }: { T: ExamCenterText; locale: AuthLocale; ticket: Ticket; prep: Prep; rules: Rules; access: boolean; official: boolean }): PrepFace {
  const P = PREP_TEXT[locale];
  const { at, data } = prep;
  const jft = at.exam === "jft";
  const goal = jft ? "JFT" : `N${at.level}`;
  const cls = (c: Category) => (jft ? STUDY_TEXT[locale].jftCls : T.cls)[c];
  const n = (template: string, x: number) => fill(template, { n: x.toLocaleString(INTL_LOCALE[locale]) });

  const sheet = sheetOf(at, data);
  const scope = scopeOf(rules);
  const total = data ? tally(sheet.flatMap((r) => r.mondai)).total : undefined;
  const none = total === 0;
  const want = ticket.amount === "exam" ? Math.round(examCount(sheet)) : Number(ticket.amount);

  const rows: FaceRow[] = [];
  if (at.cat) {
    for (const r of sheet) if (r.mondai[0].exam) rows.push({ name: r.ja, ja: r.ja, value: n(P.inExam, Math.round(r.mondai[0].exam)) });
  } else {
    for (const r of sheet) {
      const ready = tally(r.mondai).total;
      rows.push({ name: T.cls[r.cat], ja: CLASS_JA[r.cat], value: !data ? n(P.inExam, examCount([r])) : ready ? n(P.readyShort, ready) : P.notYet, pick: r.cat });
    }
  }
  if (total !== undefined) rows.push({ name: P.ready, value: total ? n(P.readyN, total) : P.notYet });

  const back = none && prep.other ? { exam: "jlpt" as const, level: prep.other, cat: at.cat } : null;
  return {
    name: fill(P.named, { x: at.cat ? `${cls(at.cat)} ${goal}` : `${P.all} ${goal}` }),
    ja: `${jft ? JFT_PARTS[JFT_CATS.indexOf(at.cat!)].ja : at.cat ? CLASS_JA[at.cat] : "全科目"} ${goal} 対策`,
    rows,
    minutes: rules.time === "own" && rules.minutes ? rules.minutes : null,
    total: ticket.amount === "own" ? undefined : data && total ? mixOf(sheet, scope, null, want).count : none ? 0 : want,
    ownCount: ticket.amount === "own",
    href: prepPageHref(at, { scope, amount: ticket.amount }),
    // Belum ada soal: tombolnya mati, kecuali untuk akun official yang perlu melihat halamannya
    disabled: none && !official,
    status: !access ? null : data === undefined ? null : data === null ? P.loadError : none ? [fill(P.none, { x: at.exam.toUpperCase() }), official && P.official].filter(Boolean).join(" ") : null,
    instead: back && { text: fill(P.use, { x: at.cat ? `${T.cls[at.cat]} N${back.level}` : `N${back.level}` }), to: back },
  };
}
