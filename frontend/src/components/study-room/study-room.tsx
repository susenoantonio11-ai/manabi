"use client";

/**
 * Ruang Belajar 自習室 (docs/127, disetujui user 2026-12-25): soal persiapan ujian dengan bantuan untuk lima kelas JLPT dan empat
 * bagian JFT. Alamatnya memuat ujian, level, kelas, sesi, dan soal, jadi pulang dari pelajaran membuka soal yang sama.
 */
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { useAuth } from "@/components/auth/auth-provider";
import { ClassBackButton } from "@/components/layout/page-back";
import { useClassVoice } from "@/components/class/class-voice";
import { fill } from "@/components/course/jlpt-text";
import { PREP_PAGE_TEXT } from "@/components/exam-prep/page-text";
import { CLASS_JA, EXAM_CLASSES, JFT_PARTS } from "@/components/exam/exam-format";
import { ExamGuard } from "@/components/exam/exam-guard";
import { useFullView } from "@/components/exam/full-view";
import { PreviewNotice } from "@/components/exam/preview-notice";
import { useExamAccess } from "@/components/exam/use-exam";
import { newPreview, sessionApi } from "@/lib/exam-preview";
import { SMART_EXAM_ROOM, studyRoomHref } from "@/lib/exam-room";
import { sessionRules } from "@/lib/exam-setup";
import { SETUP_TEXT } from "@/components/exam/setup/setup-text";
import { useI18n } from "@/lib/i18n/auth-i18n";
import { prepPageHref } from "@/lib/prep-links";
import { sessionSchema, type PracticeSession } from "@/lib/practice-schemas";
import { QUIZ_DESK } from "@/lib/question-links";
import type { Category } from "@/lib/schemas";
import { prepOf, roomCats, stateOf, useStudySession, type Room } from "./study-data";
import { StudyDone } from "./study-done";
import { StudyQuestion, type Retry } from "./study-question";
import { useMarked } from "./study-side";
import { STUDY_TEXT } from "./study-text";
import { usePrefs } from "./use-prefs";
import "@/components/course/course-hub.css";
import "@/components/class/classroom.css";
import { useVoicePace } from "@/lib/sensei-voice";
import "./study-room.css";
import "@/components/exam/neon-room.css";
import "@/components/exam-prep/prep-neon.css";

/** Kelas JFT dalam urutan ujiannya. */
const JFT_TABS: { cat: Category; ja: string }[] = JFT_PARTS.map((x) => ({ cat: x.cats.at(-1)!, ja: x.ja }));

function roomOf(params: URLSearchParams): Room {
  const exam = params.get("exam") === "jft" ? "jft" : "jlpt";
  const cat = EXAM_CLASSES.find((x) => x === params.get("class")) ?? "vocabulary";
  const level = Number(params.get("level"));
  return { exam, level: level >= 1 && level <= 5 ? Math.floor(level) : 5, cat: exam === "jft" && cat === "kanji" ? "vocabulary" : cat, all: params.get("class") === "all" };
}
/** Tulis sesi dan soal di alamat tanpa menambah riwayat. */
function put(values: Record<string, string>) {
  const url = new URL(window.location.href);
  url.searchParams.delete("alone");
  for (const [k, v] of Object.entries(values)) url.searchParams.set(k, v);
  if (url.href !== window.location.href) window.history.replaceState(null, "", url);
}

/** Sesi baru dibuka: soal di alamat dipakai bila ada di sesi ini, selain itu dilanjutkan dari soal pertama yang belum dijawab. */
function show(s: PracticeSession) {
  const asked = new URLSearchParams(window.location.search).get("q");
  const item = s.items.find((i) => i.question_id === asked) ?? s.items.find((i) => !i.answer?.selected_option_id) ?? s.items[0];
  put({ s: s.id, ...(item && { q: item.question_id }) });
}

export function StudyRoom() {
  const { locale } = useI18n();
  const T = STUDY_TEXT[locale];
  const params = useSearchParams();
  const router = useRouter();
  const { user } = useAuth();
  const { access, loading, gateHref } = useExamAccess();
  const asked = roomOf(params);
  const jft = asked.exam === "jft";
  useVoicePace(jft ? "jft" : asked.level);
  const [alone, setBare] = useState(false);
  const [retry, setRetry] = useState<Retry | null>(null);
  const session = useStudySession(asked, params.get("s"), access, (opened) => {
    // Pilihan "Tanpa bantuan" dari halaman Persiapan hanya dibaca saat sesinya dibuka
    const alone = new URLSearchParams(window.location.search).get("alone");
    if (alone !== null) {
      setBare(alone === "1");
      setRetry(null);
    }
    show(opened);
  });
  // Halaman ini tetap tersimpan saat siswa pindah, jadi sesi lama tidak boleh tampil di alamat sesi yang baru
  const sid = params.get("s");
  const s = session.s && (!sid || session.s.id === sid) ? session.s : null;
  const voice = useClassVoice();
  const view = useFullView();
  const [prefs, setPrefs] = usePrefs();
  const [done, setDone] = useState<string | null>(null);

  const index = Math.max(0, s?.items.findIndex((i) => i.question_id === params.get("q")) ?? 0);
  const item = s?.items[index];
  // Sesi semua kelas: kelasnya mengikuti soal yang sedang dibuka
  const cat = asked.all && item ? item.category : asked.cat;
  const room = { ...asked, cat: jft && cat === "kanji" ? ("vocabulary" as const) : cat };
  const prep = prepOf(s);
  const prepHere = prep && prepPageHref({ exam: room.exam, level: room.level, cat: room.all ? null : room.cat });
  const P = PREP_PAGE_TEXT[locale];
  // Bantuan yang dipilih di menu Atur ujianmu (docs/130). Tanpa bantuan = tidak bisa dinyalakan lagi di sini
  const rules = s && sessionRules(s);
  const bare = alone || rules?.aids.length === 0;

  const cls = (jft ? T.jftCls : T.cls)[room.cat];
  const ja = jft ? JFT_TABS.find((x) => x.cat === room.cat)!.ja : `${CLASS_JA[room.cat]} N${room.level}`;
  const name = jft ? (room.all ? SETUP_TEXT[locale].allParts : cls) : `${room.all ? P.allName : cls} N${room.level}`;
  const label = `${T.room}, ${jft ? "JFT " : ""}${name}`;
  const marked = useMarked(s, label);

  const ended = !!s && done === s.id;
  const again = retry && item && retry.id === item.question_id ? retry : null;

  const leave = () => {
    voice.stop();
    setRetry(null);
    setDone(null);
  };
  const open = (i: number) => {
    leave();
    if (s) put({ q: s.items[i].question_id });
  };
  const repeat = (state: "again" | "helped", bareNow: boolean) => {
    const [first, ...queue] = s!.items.filter((i) => stateOf(s!, i) === state).map((i) => i.question_id);
    if (!first) return;
    leave();
    setBare(bareNow);
    setRetry({ id: first, picked: null, queue, turn: Date.now() });
    put({ q: first });
  };
  const finish = () => {
    leave();
    if (view.on) view.toggle();
    setDone(s!.id);
    window.scrollTo({ top: 0 });
  };
  const next = () => {
    if (again) {
      const [id, ...queue] = again.queue;
      if (!id) return finish();
      voice.stop();
      setRetry({ id, picked: null, queue, turn: again.turn + 1 });
      return put({ q: id });
    }
    if (index < s!.items.length - 1) open(index + 1);
    else finish();
  };
  const sample = async () => {
    const id = newPreview({ type: "quiz", level: jft ? 5 : room.level, title: name, cats: roomCats(room), minutes: 0 });
    const data = await sessionApi(`/practice/sessions/${id}`, sessionSchema);
    show(data);
    session.set(data);
  };

  const tabs = jft ? JFT_TABS : EXAM_CLASSES.map((cat) => ({ cat, ja: CLASS_JA[cat] }));
  const classes = ["jh mcl-scope rb px", view.on && "is-fullview", (!prefs.furigana || (rules && !rules.aids.includes("furigana"))) && "is-plain-kanji", prefs.red && "is-red-sheet", prefs.size === "l" && "is-large"].filter(Boolean).join(" ");
  const note = (text: string, extra?: React.ReactNode) => (
    <section className="rb-empty" data-testid="study-empty">
      <p role="status">{text}</p>
      {extra}
    </section>
  );

  return (
    <div className={classes} data-testid="study-room">
      {s && item && !ended && <ExamGuard s={s} onClosed={finish} />}
      {!view.on && (
        <>
          <div className="mcl-crumbs">
            <ClassBackButton fallback={prepHere ?? "/exam"} />
            <nav aria-label="Breadcrumb" className="mcl-crumb-list">
              <span className="contents">
                <Link href="/exam">{SMART_EXAM_ROOM}</Link>
                <span aria-hidden>›</span>
              </span>
              {prepHere && (
                <span className="contents">
                  <Link href={prepHere} data-testid="study-to-prep">
                    {P.crumb}
                  </Link>
                  <span aria-hidden>›</span>
                </span>
              )}
              <strong aria-current="page">{prep ? fill(P.n, { n: s!.items.length }) : T.room}</strong>
            </nav>
          </div>
          {s && <PreviewNotice id={s.id} />}
          <header className="rb-head">
            <div>
              <h1 className="jh-serif" lang={ended ? undefined : "ja"} translate={ended ? undefined : "no"} title={ended ? undefined : jft ? T.jftTitle : name}>
                {ended ? T.doneTitle : room.all ? (jft ? "全分野" : `全科目 N${room.level}`) : ja}
              </h1>
              <p lang="ja">自習室{ended && "　まとめ"}</p>
            </div>
            <div className="rb-side-head">
          {!ended && !prep && !asked.all && (
            <div className={jft ? "rb-tabs is-four" : "rb-tabs"} role="group" aria-label={T.classes}>
              {tabs.map((x) => (
                <button
                  key={x.cat}
                  type="button"
                  aria-pressed={x.cat === room.cat}
                  onClick={() => {
                    if (x.cat === room.cat) return;
                    leave();
                    router.replace(studyRoomHref({ exam: room.exam, level: room.level, category: x.cat }), { scroll: false });
                  }}
                  data-testid={`study-tab-${x.cat}`}
                >
                  <b lang="ja" title={(jft ? T.jftCls : T.cls)[x.cat]}>{x.ja}</b>
                  <span className="sr-only">{(jft ? T.jftCls : T.cls)[x.cat]}</span>
                </button>
              ))}
            </div>
          )}
            {s && !ended && rules?.aids.length !== 0 && (
              <div>
                <p id="rb-how">{T.how}</p>
                <div className="rb-mode" role="group" aria-labelledby="rb-how">
                  {[false, true].map((x) => (
                    <button
                      key={String(x)}
                      type="button"
                      aria-pressed={bare === x}
                      onClick={() => {
                        voice.stop();
                        setBare(x);
                      }}
                      data-testid={x ? "mode-bare" : "mode-help"}
                    >
                      {x ? T.noHelp : T.withHelp}
                    </button>
                  ))}
                </div>
              </div>
            )}
            </div>
          </header>
        </>
      )}
      {!access ? (
        loading ? (
          note(T.loading)
        ) : (
          note(
            T.gate,
            <Link href={gateHref} className="rb-btn is-red">
              {T.gateButton}
            </Link>,
          )
        )
      ) : session.error === "failed" ? (
        note(
          T.failed,
          <button type="button" className="rb-btn" onClick={session.retry}>
            {T.tryAgain}
          </button>,
        )
      ) : session.error === "empty" || (s && !item) ? (
        note(
          fill(T.empty, { x: jft ? `JFT ${name}` : name }),
          <>
            <p>{T.emptyNote}</p>
            {user?.role === "admin" && (
              <div>
                <button type="button" className="rb-btn is-red" onClick={() => void sample()} data-testid="study-sample">
                  {T.sampleOpen}
                </button>
                <Link href={`${QUIZ_DESK}&exam=${room.exam}&lv=${room.level}&kelas=${room.cat}`} className="rb-btn" data-testid="study-add">
                  {T.addQuestions}
                </Link>
              </div>
            )}
          </>,
        )
      ) : !s || !item ? (
        note(T.loading)
      ) : ended ? (
        <StudyDone T={T} s={s} room={room} name={name} words={marked.items} onRepeat={() => repeat("again", false)} onAlone={() => repeat("helped", true)} onMore={() => void session.renew().then(leave)} onBack={leave} />
      ) : (
        <StudyQuestion
          key={`${item.question_id}:${again?.turn ?? ""}`}
          {...{ T, room, s, item, index, bare, name, ja, label, view, voice, prefs, marked }}
          retry={again}
          onRetry={setRetry}
          onPrefs={setPrefs}
          onSession={session.set}
          onOpen={open}
          onNext={next}
          nextLabel={again ? (again.queue.length ? T.next : T.finish) : index < s.items.length - 1 ? T.next : T.finish}
          onRepeat={() => repeat("again", false)}
          onResult={finish}
        />
      )}
    </div>
  );
}
