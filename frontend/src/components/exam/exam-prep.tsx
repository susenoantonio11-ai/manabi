"use client";

/**
 * Pilihan dan kartu Persiapan 準備 di Smart Exam Room (docs/126, docs/129): ujian, kelas, level, bentuk soal, dan banyaknya dipilih di
 * tempat, kartunya langsung ikut berubah, lalu semuanya terbawa ke halaman persiapan. Tujuan tombolnya hanya di lib/prep-links.ts.
 */
import Link from "next/link";
import type { ReactNode } from "react";
import { ArrowRight, ChevronRight } from "lucide-react";
import { useAuth } from "@/components/auth/auth-provider";
import { fill } from "@/components/course/jlpt-text";
import { examCount, mixOf, sheetOf, tally } from "@/components/exam-prep/prep-data";
import { STUDY_TEXT } from "@/components/study-room/study-text";
import { INTL_LOCALE, useI18n } from "@/lib/i18n/auth-i18n";
import type { Rules } from "@/lib/exam-setup";
import { PREP_AMOUNTS, prepPageHref, scopeOf, type PrepAmount } from "@/lib/prep-links";
import type { Category } from "@/lib/schemas";
import type { ExamCenterText } from "./exam-center-text";
import { CLASS_JA, EXAM_CLASSES, JFT_PARTS, LEVELS_ASC } from "./exam-format";
import { Options } from "./exam-options";
import type { Ticket } from "./exam-ticket";
import { PREP_TEXT } from "./prep-text";
import type { SetupText } from "./setup/setup-text";
import { useExamAccess } from "./use-exam";
import type { Prep } from "./use-prep";

type Props = { T: ExamCenterText; ticket: Ticket; set: (patch: Partial<Ticket>) => void; prep: Prep };
type Row = { name?: string; ja?: string; value: string; pick?: Category };
const ROAD = [["準備", "prep"], ["クラス試験", "class"], ["模擬試験", "sim"]] as const;
const FEATURES = ["分析", "解説", "音声", "辞書"];
const JFT_CATS = JFT_PARTS.map((p) => p.cats.at(-1)!);

export function PrepOptions({ T, ticket, set, prep }: Props) {
  const { locale } = useI18n();
  const P = PREP_TEXT[locale];
  const { exam } = ticket;
  const { cat } = prep.at;
  const { weakest } = prep;
  const jft = exam === "jft";
  const [before, after] = P.suggest.split("{x}");
  return (
    <>
      <Options title={T.exam} options={["jlpt", "jft"] as const} value={exam} text={(x) => x.toUpperCase()} onPick={(x) => set({ exam: x, length: "full" })} testId="pick-exam" />
      {jft ? (
        <Options title={T.klass} options={JFT_CATS} value={cat!} text={(c) => STUDY_TEXT[locale].jftCls[c]} onPick={(c) => set({ cat: c })} testId="pick-class" />
      ) : (
        <Options title={T.klass} cols={3} options={[...EXAM_CLASSES, "all"] as const} value={cat ?? "all"} text={(c) => (c === "all" ? T.all : T.cls[c])} onPick={(c) => set({ cat: c === "all" ? null : c })} testId="pick-class" />
      )}
      {weakest && weakest !== cat && (
        <p className="ec-suggest" data-testid="prep-suggest">
          {before}
          <b>{T.cls[weakest]}</b>
          {after}{" "}
          <button type="button" onClick={() => set({ cat: weakest })}>
            {fill(P.pick, { x: T.cls[weakest] })}
          </button>
        </p>
      )}
      {!jft && <Options title={T.level} cols={5} options={LEVELS_ASC} value={ticket.level} text={(l) => `N${l}`} onPick={(level) => set({ level })} testId="pick-level" />}
      <Options title={P.amount} cols={4} options={PREP_AMOUNTS} value={ticket.amount} text={(x) => P.amounts[x]} onPick={(amount) => set({ amount })} testId="pick-amount" />
    </>
  );
}

/** Banyaknya soal untuk susunan di server. "Isi sendiri" diisi di halaman persiapan. */
export function prepCount(prep: Prep, amount: PrepAmount) {
  if (amount !== "exam") return amount === "own" ? 20 : Number(amount);
  return Math.min(100, Math.max(5, Math.round(examCount(sheetOf(prep.at, prep.data)))));
}

type CardProps = Props & { S: SetupText; rules: Rules; /** Memakai pengaturan siswa sendiri. */ custom: boolean; /** Ada perubahan yang belum disimpan. */ locked: boolean };
/** Isi kartu dari pilihan dan soal yang benar-benar siap. */
function usePrepCard({ T, S, ticket, set, prep, rules, custom }: CardProps) {
  const { locale } = useI18n();
  const { user } = useAuth();
  const { access } = useExamAccess();
  const P = PREP_TEXT[locale];
  const { at, data } = prep;
  const jft = at.exam === "jft";
  const goal = jft ? "JFT" : `N${at.level}`;
  const cls = (c: Category) => (jft ? STUDY_TEXT[locale].jftCls : T.cls)[c];
  const num = (n: number) => n.toLocaleString(INTL_LOCALE[locale]);
  const n = (template: string, x: number) => fill(template, { n: num(x) });

  const sheet = sheetOf(at, data);
  const scope = scopeOf(rules);
  const total = data ? tally(sheet.flatMap((r) => r.mondai)).total : undefined;
  const none = total === 0;
  const want = ticket.amount === "exam" ? Math.round(examCount(sheet)) : Number(ticket.amount);
  const count = ticket.amount === "own" ? null : data && total ? mixOf(sheet, scope, null, want).count : none ? 0 : want;

  const owner: Row = { name: T.owner, value: user?.display_name ?? T.ownerEmpty };
  const rows: Row[] = [owner];
  if (at.cat) {
    for (const r of sheet) if (r.mondai[0].exam) rows.push({ ja: r.ja, value: n(P.inExam, Math.round(r.mondai[0].exam)) });
  } else {
    // Semua kelas: setiap baris adalah tombol pilih kelas
    for (const r of sheet) {
      const ready = tally(r.mondai).total;
      rows.push({ name: T.cls[r.cat], ja: CLASS_JA[r.cat], value: !data ? n(P.inExam, examCount([r])) : ready ? n(P.readyShort, ready) : P.notYet, pick: r.cat });
    }
  }
  if (total !== undefined) rows.push({ name: P.ready, value: total ? n(P.readyN, total) : P.notYet });

  const label = jft ? cls(at.cat!) : at.cat ? `${cls(at.cat)} ${goal}` : goal;
  const official = user?.role === "admin";
  const back = prep.other && { exam: "jlpt" as const, level: prep.other, cat: at.cat };
  return {
    P,
    name: at.cat ? `${cls(at.cat)} ${goal}` : `${P.all} ${goal}`,
    ja: `${jft ? JFT_PARTS[JFT_CATS.indexOf(at.cat!)].ja : at.cat ? CLASS_JA[at.cat] : "全科目"} ${goal} 対策`,
    rows,
    note: fill(at.cat ? P.note : P.noteAll, { x: jft ? `${label} JFT` : label }),
    button: fill(P.open, { x: at.cat ? cls(at.cat) : goal }),
    href: prepPageHref(at, { scope, amount: ticket.amount }),
    // Belum ada soal: tombolnya mati, kecuali untuk akun official yang perlu melihat halamannya
    disabled: none && !official,
    status: !access ? undefined : data === undefined ? P.loading : data === null ? P.loadError : none ? [fill(P.none, { x: at.exam.toUpperCase() }), official && P.official].filter(Boolean).join(" ") : undefined,
    instead: none && back ? { text: fill(P.use, { x: at.cat ? `${T.cls[at.cat]} N${back.level}` : `N${back.level}` }), go: () => set(back) } : undefined,
    side: [
      { label: T.count, value: count === null ? P.own : num(count) },
      { label: jft ? P.exam : T.lv, value: goal },
      { label: P.help, value: !custom ? P.helpOn : rules.aids.length ? fill(S.nOfFour, { n: rules.aids.length }) : S.unused },
    ],
  };
}

export function PrepCard(props: CardProps) {
  const { T, S, set, custom, locked } = props;
  const { access, loading, gateHref } = useExamAccess();
  const card = usePrepCard(props);
  const { P } = card;
  const gate = !access && !loading;
  const label: ReactNode = (
    <>
      {card.button} <ArrowRight aria-hidden />
    </>
  );
  return (
    <div className="ec-ticket" data-testid="exam-ticket">
      <div className="ec-ticket-main">
        <div className="ec-ticket-top">
          <span lang="ja">準備</span>
          {custom ? <b className="ec-mine" data-testid="ticket-mine">{S.mine}</b> : <span>{T.ticket.prep.corner}</span>}
        </div>
        <p className="jh-serif ec-ticket-name" aria-live="polite" data-testid="ticket-name">
          {card.name}
        </p>
        <p lang="ja">{card.ja}</p>
        <dl className="ec-prep-rows" data-testid="prep-rows">
          {card.rows.map((r) => (
            <div key={r.name ?? r.ja}>
              <dt>
                {r.name} {r.ja && r.ja !== r.name && <span lang="ja">{r.ja}</span>}
              </dt>
              <dd>
                {r.pick ? (
                  <button type="button" className="ec-row-pick" aria-label={`${fill(P.pick, { x: T.cls[r.pick] })}, ${r.value}`} onClick={() => set({ cat: r.pick })} data-testid={`prep-row-${r.pick}`}>
                    {r.value} <ChevronRight aria-hidden />
                  </button>
                ) : (
                  r.value
                )}
              </dd>
            </div>
          ))}
        </dl>
        {!card.disabled && (
          <div className="ec-inside">
            <b>{P.inside}</b>
            <ul>
              {FEATURES.map((ja, i) => (
                <li key={ja}>
                  <span lang="ja">{ja}</span>
                  {P.features[i]}
                </li>
              ))}
            </ul>
          </div>
        )}
        <p className="ec-ticket-note">{card.note}</p>
        {!gate && locked ? (
          <button type="button" className="jh-btn is-red is-lock" disabled data-testid="setup-start">
            {S.saveFirst}
          </button>
        ) : !gate && card.disabled ? (
          <button type="button" className="jh-btn is-red" disabled data-testid="setup-start">
            {label}
          </button>
        ) : (
          <Link href={gate ? gateHref : card.href} className="jh-btn is-red" data-testid="setup-start">
            {label}
          </Link>
        )}
        <p className="ec-ticket-status" aria-live="polite" data-testid="setup-note">
          {gate ? T.gate : locked ? S.saveFirstNote : card.status}{" "}
          {!gate && !locked && card.instead && (
            <button type="button" className="ec-instead" onClick={card.instead.go} data-testid="prep-instead">
              {card.instead.text}
            </button>
          )}
        </p>
      </div>
      <div className="ec-stub is-prep">
        <dl>
          {card.side.map((s, i) => (
            <div key={i}>
              <dt>{s.label}</dt>
              <dd className={i || !/\d/.test(s.value) ? undefined : "jh-serif"} data-testid={["setup-count", "setup-got", "setup-help"][i]}>
                {s.value}
              </dd>
            </div>
          ))}
        </dl>
        <nav className="ec-road" aria-label={P.road}>
          <b>{P.road}</b>
          <ol>
            {ROAD.map(([ja, act], i) => (
              <li key={act}>
                <button type="button" aria-pressed={act === "prep"} onClick={() => set({ act, size: 1 })} data-testid={`prep-road-${act}`}>
                  <span lang="ja">{ja}</span>
                  {P.roads[i]}
                </button>
              </li>
            ))}
          </ol>
        </nav>
      </div>
    </div>
  );
}
