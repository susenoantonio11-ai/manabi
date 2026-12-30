"use client";

/**
 * Persiapan ujian per kategori (docs/129, desain disetujui user 2026-12-26): semua soal dari semua materi di satu lembar, susunan soal,
 * analisis, pembahasan, dan kapan siap ujian. Alamatnya memuat ujian, level, dan kategori. Mengerjakannya di Ruang Belajar.
 */
import { ArrowRight } from "lucide-react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useState } from "react";
import { useAuth } from "@/components/auth/auth-provider";
import { ClassBackButton } from "@/components/layout/page-back";
import { fill } from "@/components/course/jlpt-text";
import { CLASS_JA, EXAM_CLASSES, JFT_PARTS, LEVELS_ASC } from "@/components/exam/exam-format";
import { lessonHref } from "@/components/exam/result-parts";
import { useExamAccess } from "@/components/exam/use-exam";
import { VoiceSources } from "@/components/sources/voice-sources";
import { STUDY_TEXT } from "@/components/study-room/study-text";
import { SETUP_TEXT } from "@/components/exam/setup/setup-text";
import { useRules } from "@/components/exam/setup/use-setup";
import { placeOf as rulesPlace, type Quick } from "@/lib/exam-setup";
import { examSetupHref, SMART_EXAM_ROOM } from "@/lib/exam-room";
import { withReturn } from "@/lib/exam-return";
import { INTL_LOCALE, useI18n } from "@/lib/i18n/auth-i18n";
import type { SessionItem } from "@/lib/practice-schemas";
import { PREP_AMOUNTS, PREP_SCOPES, prepClassHref, prepPageHref, prepSampleHref, type PrepAt } from "@/lib/prep-links";
import type { Category } from "@/lib/schemas";
import { PREP_PAGE_TEXT, type PrepPageText } from "./page-text";
import { PrepAnalysisView } from "./prep-analysis";
import { examCount, READY, sheetOf, tally, usePrepMisses, usePrepOverview, useStartPrep, weakestRow, type SheetRow } from "./prep-data";
import { PrepMissList } from "./prep-misses";
import { PrepMine, PrepSetup, type SetupValue } from "./prep-setup";
import { PrepSheet } from "./prep-sheet";
import "@/components/course/course-hub.css";
import "@/components/class/classroom.css";
import "@/components/study-room/study-room.css";
import "./prep-page.css";

const JFT_CATS = JFT_PARTS.map((p) => p.cats.at(-1)!);
const jaOf = (at: PrepAt) => (at.exam === "jft" ? JFT_PARTS[JFT_CATS.indexOf(at.cat!)].ja : at.cat ? CLASS_JA[at.cat] : "全科目");
const FIRST_MISSES = 3;

function placeOf(params: URLSearchParams): PrepAt {
  const cat = EXAM_CLASSES.find((c) => c === params.get("class")) ?? null;
  const level = Number(params.get("level"));
  if (params.get("exam") === "jft") return { exam: "jft", level: 5, cat: !cat || cat === "kanji" ? "vocabulary" : cat };
  return { exam: "jlpt", level: level >= 1 && level <= 5 ? Math.floor(level) : 5, cat };
}

export function PrepPage() {
  const { locale } = useI18n();
  const T = PREP_PAGE_TEXT[locale];
  const S = STUDY_TEXT[locale];
  const params = useSearchParams();
  const { user } = useAuth();
  const { access, loading, gateHref } = useExamAccess();
  const at = placeOf(params);
  const jft = at.exam === "jft";
  const [turn, setTurn] = useState(0);
  const data = usePrepOverview(access ? at : null, turn);
  const [pick, setPick] = useState<Omit<SetupValue, "only">>(() => ({
    scope: PREP_SCOPES.find((x) => x === params.get("take")) ?? "all",
    amount: PREP_AMOUNTS.find((x) => x === params.get("count")) ?? "20",
    own: 15,
    alone: false,
  }));
  // Bentuk soal yang dipilih hanya berlaku di kategori ini
  const here = prepPageHref(at);
  const [only, setOnly] = useState<{ at: string; key: string } | null>(null);
  const [limit, setLimit] = useState({ at: here, n: FIRST_MISSES });
  const misses = usePrepMisses(access ? at : null, limit.at === here ? limit.n : FIRST_MISSES);
  const start = useStartPrep(at, T.startFailed);
  // Pengaturan dari panel "Atur lebih rinci" dipakai lebih dulu, kecuali siswa memilih cara cepat
  const { rules, custom } = useRules("prep", rulesPlace("prep", at));
  const [fast, setFast] = useState(false);

  const cls = (c: Category) => (jft ? S.jftCls : S.cls)[c];
  const goal = jft ? "JFT" : `N${at.level}`;
  const name = jft ? cls(at.cat!) : at.cat ? `${cls(at.cat)} ${goal}` : goal;
  const ja = jft ? `JFT 対策　${jaOf(at)}` : `${jaOf(at)} ${goal}　対策`;
  const rows = sheetOf(at, data);
  const all = tally(rows.flatMap((r) => r.mondai));
  const admin = user?.role === "admin";
  const go = (to: PrepAt) => window.history.replaceState(null, "", prepPageHref(to));
  const value: SetupValue = { ...pick, only: only?.at === here ? only.key : null };
  const change = ({ only: key, ...rest }: Partial<SetupValue>) => {
    if (key) setFast(true);
    if (key !== undefined) setOnly(key === null ? null : { at: here, key });
    setPick((p) => ({ ...p, ...rest }));
  };

  const wanted = pick.amount === "exam" ? examCount(rows) : pick.amount === "own" ? pick.own : Number(pick.amount);
  const quick: Quick = { ...at, scale: "full", count: Math.min(100, Math.max(5, Math.round(wanted))) };

  return (
    <div className="jh mcl-scope rb pp" data-testid="prep-page">
      <div className="mcl-crumbs">
        <ClassBackButton fallback="/exam?type=prep#pilih" />
        <nav aria-label="Breadcrumb" className="mcl-crumb-list">
          <Link href="/exam">{SMART_EXAM_ROOM}</Link>
          <span aria-hidden>›</span>
          <strong aria-current="page">{T.crumb}</strong>
        </nav>
      </div>
      <header className="rb-head">
        <div>
          <h1 className="jh-serif" lang="ja" translate="no" title={fill(T.title, { x: jft ? "JFT" : name })}>
            {ja}
          </h1>
          <p>{fill(T.title, { x: jft ? "JFT" : name })}</p>
        </div>
        <div className="rb-side-head">
      <div className={jft ? "rb-tabs is-four" : "rb-tabs"} role="group" aria-label={T.category}>
        {(jft ? JFT_CATS : [null, ...EXAM_CLASSES]).map((cat) => (
          <button key={cat ?? "all"} type="button" aria-pressed={cat === at.cat} onClick={() => go({ ...at, cat })} data-testid={`prep-tab-${cat ?? "all"}`}>
            <b lang="ja" title={cat ? cls(cat) : T.all}>{jaOf({ ...at, cat })}</b>
            <span className="sr-only">{cat ? cls(cat) : T.all}</span>
          </button>
        ))}
      </div>
        <div className="pp-levels" role="group" aria-label={T.goal}>
          {LEVELS_ASC.map((level) => (
            <button key={level} type="button" aria-pressed={!jft && level === at.level} onClick={() => go({ exam: "jlpt", level, cat: jft ? null : at.cat })} data-testid={`prep-level-${level}`}>
              N{level}
            </button>
          ))}
          <button type="button" aria-pressed={jft} onClick={() => !jft && go({ exam: "jft", level: 5, cat: at.cat ?? "vocabulary" })} data-testid="prep-level-jft">
            JFT
          </button>
        </div>
        </div>
      </header>

      <div className="pp-book" data-testid="prep-book">
        <PrepSheet
          T={T}
          at={at}
          name={name}
          rows={rows}
          total={all.total}
          state={!access ? (loading ? "loading" : "guest") : data === undefined ? "loading" : data === null ? "failed" : "ready"}
          only={value.only}
          onOnly={(key) => change({ only: key, ...(key && pick.scope === "weak" && { scope: "all" }) })}
          onRetry={() => setTurn((n) => n + 1)}
          rowName={(r) => (r.ja ? { ja: r.ja, text: T.mondai[r.ja] } : { ja: CLASS_JA[r.cat], text: cls(r.cat) })}
        />
        {access && custom && !fast ? (
          <PrepMine key={here} T={T} S={SETUP_TEXT[locale]} locale={locale} at={at} quick={quick} rules={rules} onQuick={() => setFast(true)} />
        ) : (
          <PrepSetup
            T={T}
            at={at}
            rows={rows}
            value={value}
            onChange={change}
            ready={!!data}
            busy={start.busy === "set"}
            onStart={(body) => void start.start("set", body, value.alone)}
            gate={!access && !loading ? gateHref : null}
            sample={admin && data && !all.total ? prepSampleHref(at) : null}
          />
        )}
      </div>

      <PrepAnalysisView T={T} at={at} rows={rows} data={data} busy={start.busy} onDrill={(key, body) => void start.start(key, body)} />
      <PrepMissList
        key={here}
        T={T}
        at={at}
        name={`${goal} ${at.cat ? cls(at.cat) : ""}`.trim()}
        data={misses}
        tried={all.done > 0}
        access={access}
        busy={start.busy}
        onRedo={(id) => void start.start(`redo:${id}`, { question_ids: [id] })}
        onAll={() => setLimit({ at: here, n: 100 })}
        onAllDone={limit.at === here && limit.n > FIRST_MISSES}
      />
      <PrepReady T={T} at={at} name={name} rows={rows} miss={misses?.items[0] ?? null} />
      <p className="rb-foot">
        <VoiceSources machine />
      </p>
    </div>
  );
}

/** Hanya soal yang bisa dijawab sendiri yang dihitung. Papan Smart Classroom di sebelahnya pilihan, bukan jalan utama. */
function PrepReady({ T, at, name, rows, miss }: { T: PrepPageText; at: PrepAt; name: string; rows: SheetRow[]; miss: SessionItem | null }) {
  const { locale } = useI18n();
  const jft = at.exam === "jft";
  const all = tally(rows.flatMap((r) => r.mondai));
  const share = all.total ? all.alone / all.total : 0;
  const num = (n: number) => n.toLocaleString(INTL_LOCALE[locale]);
  const cat = at.cat ?? weakestRow(rows)?.cat ?? "kanji";
  // Pelajaran dari soal salah terbaru, selain itu halaman depan kelasnya
  const lesson = miss?.grammar_id ? lessonHref(miss, at.exam, at.level) : null;
  return (
    <section className="pp-ready">
      <div className="pp-when" data-testid="prep-ready">
        <h2 className="jh-serif">{jft ? T.readyTitleJft : T.readyTitle}</h2>
        <p>{T.readyBody}</p>
        <div className="pp-bar" aria-hidden>
          <i className="is-alone" style={{ width: `${share * 100}%` }} />
          <em style={{ left: `${READY * 100}%` }} />
        </div>
        <p className="pp-scale">
          <span>{fill(T.readyAt, { a: num(all.alone), b: num(all.total), p: Math.round(share * 100) })}</span>
          <span>{T.suggested}</span>
        </p>
        <Link href={jft ? examSetupHref("jft") : examSetupHref("class", { level: at.level, category: at.cat ?? undefined })} className="rb-btn" data-testid="prep-try">
          {jft ? T.tryJft : fill(T.tryClass, { x: name })}
        </Link>
      </div>
      <div className="avr-chalk rb-board" data-testid="prep-board">
        <h2>{T.boardTitle}</h2>
        <p className="rb-board-name" lang="ja">
          {(lesson && miss?.grammar_ja) || CLASS_JA[cat]}
        </p>
        <p>{T.boardBody}</p>
        <Link href={withReturn(lesson ?? prepClassHref(at, cat), prepPageHref(at))} className="rb-btn is-ghost" data-testid="prep-class">
          {T.boardOpen} <ArrowRight aria-hidden />
        </Link>
      </div>
    </section>
  );
}

