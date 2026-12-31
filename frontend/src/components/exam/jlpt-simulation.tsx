"use client";

/**
 * Ruang Simulasi JLPT (/mock-exam/session/[id]), kit user "MANABI_JLPT_Simulation_Kit" (docs/76): kertas berwaktu di atas,
 * buku soal di kiri, lembar jawaban di kanan (docs/125). Setelah selesai, halaman yang sama menampilkan hasil dan pembahasan.
 */
import Link from "next/link";
import { useParams } from "next/navigation";
import { Cloud, CloudOff, Loader2 } from "lucide-react";
import { useEffect, useState } from "react";
import { fill } from "@/components/course/jlpt-text";
import { ClassBackButton } from "@/components/layout/page-back";
import { Skeleton } from "@/components/ui/skeleton";
import { SMART_EXAM_ROOM } from "@/lib/exam-room";
import { isPreviewId } from "@/lib/exam-preview";
import { sessionRules } from "@/lib/exam-setup";
import { useI18n } from "@/lib/i18n/auth-i18n";
import { formatClock } from "@/lib/practice-schemas";
import { ExamGuard } from "./exam-guard";
import { useFullView } from "./full-view";
import { exitFullscreen, stayFullscreen } from "./fullscreen";
import { Explanation, QuestionContent } from "./jlpt-question";
import { JlptResult, paperNames } from "./jlpt-result";
import { PreviewNotice } from "./preview-notice";
import { useReading } from "./jlpt-tools";
import { isWrong, roomClass, WayHome } from "./result-parts";
import { AnswerPad, HandInDialog, mondaiBlocks, PadDock, PaperQuestion, PartStrip, RoomHead, RoomTools, tagged } from "./room-parts";
import { ROOM_TEXT } from "./room-text";
import { useSimulation, type SaveState } from "./use-simulation";
import "./exam-room.css";
import "./jlpt-simulation.css";

const minutes = (seconds: number) => Math.round(seconds / 60);

export function JlptSimulation() {
  const { t, locale } = useI18n();
  const T = ROOM_TEXT[locale];
  const { id } = useParams<{ id: string }>();
  const view = useFullView(!isPreviewId(id)); // tanda soal contoh ada di kepala ruang, jadi harus tetap terlihat
  const sim = useSimulation(id);
  const { s, inProgress, sectionIdx } = sim;
  const [confirm, setConfirm] = useState<null | "section" | "finish">(null);
  const [reading, setReading] = useReading();
  /** Soal di kertas yang sudah ditutup, bila jawabannya dibuka per kertas atau per soal (docs/130). */
  const [look, setLook] = useState<string | null>(null);

  // Keluar dari layar penuh begitu selesai atau halaman ditinggalkan
  const done = !!s && !inProgress;
  useEffect(() => {
    if (done) exitFullscreen();
  }, [done]);
  useEffect(stayFullscreen, []);

  const level = s?.level ?? null;
  const crumbs = (
    <div className="mcl-crumbs">
      <ClassBackButton fallback="/exam" />
      <nav aria-label="Breadcrumb" className="mcl-crumb-list">
        <Link href="/exam">{SMART_EXAM_ROOM}</Link>
        <span aria-hidden>›</span>
        <strong aria-current="page">{t("jlptSim.room")}</strong>
      </nav>
    </div>
  );

  if (sim.error)
    return (
      <div className="mcl-scope exr sim">
        {crumbs}
        <section className="mcl-card exr-card" role="alert">
          <h2>{t("ses.ujian_tidak_bisa_dibuka")}</h2>
          <p className="exr-empty">{sim.error}</p>
          <Link href="/exam" className="mcl-outline-btn">
            {t("ses.kembali_ke_mock_examination")}
          </Link>
        </section>
      </div>
    );
  if (!s?.timer)
    return (
      <div className="mcl-scope exr sim">
        {crumbs}
        <Skeleton className="h-96 w-full" />
      </div>
    );

  if (!inProgress) return <JlptResult s={s} onUpdate={sim.apply} />;

  const { sections } = s.timer;
  const seen = s.items.find((x) => x.question_id === look && x.section !== sections[sectionIdx].key);
  const items = seen ? s.items.filter((x) => x.section === seen.section) : sim.items;
  const item = seen ?? sim.item;
  const index = seen ? items.indexOf(seen) : sim.index;
  const open = seen ? setLook : sim.open;
  const paper = seen ? sections.findIndex((x) => x.key === seen.section) : sectionIdx;
  const reveal = sessionRules(s)?.reveal ?? "end";
  const isLastSection = sectionIdx >= sections.length - 1;
  const answered = items.filter((x) => x.answer?.selected_option_id).length;
  const step = isLastSection ? "finish" : "section";
  const next = items[index + 1];
  const blocks = mondaiBlocks(items, (x) => (x.revealed ? (isWrong(x) ? "yellow" : "green") : x.marked ? "yellow" : undefined));
  const block = blocks.find((b) => b.rows.some((r) => r.item === item));
  const row = block?.rows.find((r) => r.item === item);
  const names = paperNames(s);
  const following = sections[sectionIdx + 1];
  const pad = (close?: () => void) => (
    <AnswerPad
      T={T}
      title={names[paper]}
      note={fill(T.count, { a: answered, b: items.length })}
      blocks={blocks}
      current={item?.question_id}
      onOpen={(q) => {
        open(q);
        close?.();
      }}
      legend={items.some((x) => x.revealed) ? ["right", "wrong"] : ["filled", "later"]}
    >
      <SaveBadge state={sim.save} onRetry={() => void sim.retrySave()} />
      <button
        type="button"
        className="rx-btn is-wide"
        disabled={sim.busy}
        onClick={() => {
          close?.();
          if (seen) setLook(null);
          else setConfirm(step);
        }}
        data-testid={seen ? "back-now" : undefined}
      >
        {seen ? T.backNow : isLastSection ? T.finishExam : T.finishPart}
      </button>
    </AnswerPad>
  );

  return (
    <div className={`${roomClass(view.on, !!item?.passage_ja)} nx`} data-paper="light" data-testid="jlpt-simulation" data-size={reading.size}>
      <ExamGuard s={s} onClosed={() => void sim.reload()} />
      <RoomHead T={T} title={`${t("jlptSim.title")} N${level}`} ja="日本語能力試験　模擬試験" here={t("jlptSim.room")} seconds={sim.remaining}>
        <PreviewNotice id={s.id} />
      </RoomHead>
      {/* Kertas yang sudah lewat dan yang belum waktunya terkunci, yang berikutnya dibuka lewat konfirmasi */}
      <PartStrip
        label={t("ses.bagian_ujian")}
        current={paper}
        parts={sections.map((x, i) => {
          const of = s.items.filter((q) => q.section === x.key);
          const state = i === sectionIdx ? T.partNow : x.status === "done" ? (reveal === "end" ? T.partDone : T.partOpen) : T.partNext;
          return { key: x.key, ja: names[i], count: of.filter((q) => q.answer?.selected_option_id).length, total: of.length, state: fill(state, { n: minutes(x.limit_s) }), disabled: i < sectionIdx ? reveal === "end" || !of.length : i > sectionIdx + 1 };
        })}
        onOpen={(i) => {
          if (i > sectionIdx) return setConfirm("section");
          setLook(i < sectionIdx ? s.items.find((x) => x.section === sections[i].key)!.question_id : null);
        }}
      />
      <RoomTools T={T} s={s} item={item} reading={reading} onReading={setReading} answered={s.items.filter((x) => x.answer?.selected_option_id).length} participants>
        <button type="button" className="rx-btn is-end" onClick={() => {
            setLook(null);
            setConfirm("finish");
          }} disabled={sim.busy} data-testid="room-finish">
          {T.finishExam}
        </button>
      </RoomTools>
      <div className="rx-grid">
        {item && block && row ? (
          <PaperQuestion
            T={T}
            view={view}
            label={block.ja}
            note={fill(T.of, { a: row.no, b: item.category === "listening" ? block.rows.length : items.length })}
            onPrev={index > 0 ? () => open(items[index - 1].question_id) : undefined}
            onNext={() => (next ? open(next.question_id) : seen ? setLook(null) : setConfirm(step))}
            nextLabel={next ? undefined : seen ? T.backNow : isLastSection ? T.finishExam : T.finishPart}
            later={seen ? undefined : {
              on: item.marked,
              toggle: () => {
                void sim.mark(!item.marked);
                if (!item.marked && next) sim.open(next.question_id);
              },
            }}
          >
            <QuestionContent s={s} item={item} furigana={reading.furigana} onChoose={sim.choose} tags={{ key: T.key, mine: T.mine }}>
              {isWrong(item) ? <WayHome T={T} s={s} item={item} no={row.no}>{T.retryLater}</WayHome> : item.revealed && <Explanation item={item} />}
            </QuestionContent>
          </PaperQuestion>
        ) : (
          <div />
        )}
        {pad()}
      </div>
      <PadDock T={T} seconds={sim.remaining} count={answered} total={items.length}>
        {pad}
      </PadDock>

      <HandInDialog
        T={T}
        open={confirm !== null && inProgress && !seen}
        title={confirm === "finish" ? T.handIn : fill(T.closePaper, { x: names[sectionIdx] })}
        note={confirm === "finish" ? (isLastSection ? T.handNote : `${T.handEarly} ${T.handNote}`) : T.closeNote}
        from={{ label: <span lang="ja">{names[sectionIdx]}</span>, value: `${answered}/${items.length}`, note: confirm === "finish" ? undefined : fill(T.leftN, { x: formatClock(Math.max(0, sim.remaining ?? 0)) }) }}
        to={
          confirm === "finish" || !following
            ? { label: T.left, value: formatClock(Math.max(0, sim.remaining ?? 0)) }
            : { next: true, label: <span lang="ja">{names[sectionIdx + 1]}</span>, value: `0/${s.items.filter((x) => x.section === following.key).length}`, note: fill(T.startsNow, { n: minutes(following.limit_s) }) }
        }
        rows={tagged(blocks)}
        busy={sim.busy}
        confirm={confirm === "finish" ? T.submit : T.closeGo}
        onOpen={sim.open}
        onConfirm={async () => (await sim.advance(confirm!)) && setConfirm(null)}
        onClose={() => setConfirm(null)}
      />
    </div>
  );
}

function SaveBadge({ state, onRetry }: { state: SaveState; onRetry: () => void }) {
  const { t } = useI18n();
  if (state === "idle") return null;
  if (state === "error")
    return (
      <button type="button" className="sim-save is-error" onClick={onRetry} data-testid="save-retry">
        <CloudOff aria-hidden /> {t("ses.gagal_simpan")}. {t("ses.coba_lagi")}
      </button>
    );
  return (
    <span className="sim-save" aria-live="polite" data-testid={`save-${state}`}>
      {state === "saving" ? <Loader2 className="animate-spin" aria-hidden /> : <Cloud aria-hidden />} {t(state === "saving" ? "ses.menyimpan" : "ses.tersimpan")}
    </span>
  );
}
