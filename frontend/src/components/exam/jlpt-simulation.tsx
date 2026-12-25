"use client";

/**
 * Ruang Simulasi JLPT (/mock-exam/session/[id]), kit user "MANABI_JLPT_Simulation_Kit" (docs/76): kertas berwaktu di atas,
 * buku soal di kiri, lembar jawaban di kanan (docs/125). Setelah selesai, halaman yang sama menampilkan hasil dan pembahasan.
 */
import Link from "next/link";
import { useParams } from "next/navigation";
import { ChartColumn, Cloud, CloudOff, List, Loader2 } from "lucide-react";
import { useEffect, useState } from "react";
import { fill } from "@/components/course/jlpt-text";
import { ClassBackButton } from "@/components/class/class-shell";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Skeleton } from "@/components/ui/skeleton";
import { jlptOptionsHref, SMART_EXAM_ROOM } from "@/lib/exam-room";
import { useI18n, type I18nKey } from "@/lib/i18n/auth-i18n";
import type { MockTimer, PracticeSession, SessionItem } from "@/lib/practice-schemas";
import { roomClass } from "./class-exam-room";
import { CardTitle } from "./exam-controls";
import { PAPERS } from "./exam-format";
import { useFullView } from "./full-view";
import { exitFullscreen } from "./fullscreen";
import { JlptQuestion, QuestionContent } from "./jlpt-question";
import { JlptResult } from "./jlpt-result";
import { PreviewNotice } from "./preview-notice";
import { SimulationTools, useReading } from "./jlpt-tools";
import { AnswerPad, mondaiBlocks, PadDock, PaperQuestion, RoomHead, RoomTools } from "./room-parts";
import { ROOM_TEXT, type RoomText } from "./room-text";
import { useSimulation, type SaveState } from "./use-simulation";
import "./exam-room.css";
import "./jlpt-simulation.css";

const k = (s: string) => s as I18nKey;
const minutes = (seconds: number) => Math.round(seconds / 60);

export function JlptSimulation() {
  const { t, locale } = useI18n();
  const T = ROOM_TEXT[locale];
  const view = useFullView(true);
  const { id } = useParams<{ id: string }>();
  const sim = useSimulation(id);
  const { s, item, items, index, inProgress, sectionIdx } = sim;
  const [confirm, setConfirm] = useState<null | "section" | "finish">(null);
  const [reading, setReading] = useReading();

  // Keluar dari layar penuh begitu selesai atau halaman ditinggalkan
  const done = !!s && !inProgress;
  useEffect(() => {
    if (done) exitFullscreen();
  }, [done]);
  useEffect(() => exitFullscreen, []);

  const level = s?.level ?? null;
  const crumbs = (
    <div className="mcl-crumbs">
      <ClassBackButton fallback="/exam" />
      <nav aria-label="Breadcrumb" className="mcl-crumb-list">
        <Link href="/exam">{SMART_EXAM_ROOM}</Link>
        <span aria-hidden>›</span>
        <Link href={jlptOptionsHref(level)}>{t("jlptSim.setupTitle")}</Link>
        <span aria-hidden>›</span>
        <strong aria-current="page">{t(done ? "ses.hasil_ujian" : "jlptSim.room")}</strong>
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

  const { sections } = s.timer;
  if (!inProgress)
    return (
      <div className="mcl-scope exr sim" data-testid="jlpt-simulation" data-size={reading.size}>
        {crumbs}
        <PreviewNotice id={s.id} />
        <header className="sim-top">
          <div className="sim-id">
            <span className="sim-tile">N{level}</span>
            <div>
              <h1>{t("jlptSim.title")}</h1>
              <p lang="ja">日本語能力試験 模擬試験</p>
            </div>
          </div>
          <SimulationTools s={s} reading={reading} onReading={setReading} />
        </header>
        <JlptResult s={s} onUpdate={sim.apply} />
        <div className="sim-grid">
          {item ? (
            <JlptQuestion key={item.question_id} s={s} item={item} number={index + 1} total={items.length} furigana={reading.furigana} onPrev={index > 0 ? () => sim.open(items[index - 1].question_id) : undefined} onNext={index + 1 < items.length ? () => sim.open(items[index + 1].question_id) : undefined} />
          ) : (
            <div />
          )}
          <aside className="exr-stack">
            <Navigator items={items} current={item?.question_id} onOpen={sim.open} />
            <section className="mcl-card exr-card" aria-labelledby="sim-overview" data-testid="sim-overview">
              <CardTitle id="sim-overview" icon={ChartColumn}>
                {t("jlptSim.overview", { n: level ?? "" })}
              </CardTitle>
              <ol className="sim-overview">
                {sections.map((x, i) => (
                  <li key={x.key}>
                    <b>{t("jlptSim.sectionN", { n: i + 1 })}</b>
                    <span>{t(k(`jlptSim.section.${x.key}`))}</span>
                    <b>{t("jlptSim.used", { a: minutes(x.used_s), b: minutes(x.limit_s) })}</b>
                  </li>
                ))}
              </ol>
            </section>
          </aside>
        </div>
      </div>
    );

  const isLastSection = sectionIdx >= sections.length - 1;
  const answered = items.filter((x) => x.answer?.selected_option_id).length;
  const step = isLastSection ? "finish" : "section";
  const next = items[index + 1];
  const blocks = mondaiBlocks(items, (x) => (x.marked ? "yellow" : undefined));
  const block = blocks.find((b) => b.rows.some((r) => r.item === item));
  const row = block?.rows.find((r) => r.item === item);
  const names = sections.map((x) => (level && PAPERS[level]?.find((p) => p.section === x.key)?.short) || x.title);
  const pad = (close?: () => void) => (
    <AnswerPad
      T={T}
      title={names[sectionIdx]}
      note={fill(T.count, { a: answered, b: items.length })}
      blocks={blocks}
      current={item?.question_id}
      onOpen={(q) => {
        sim.open(q);
        close?.();
      }}
      legend={["filled", "later"]}
    >
      <SaveBadge state={sim.save} onRetry={() => void sim.retrySave()} />
      <button
        type="button"
        className="rx-btn is-wide"
        disabled={sim.busy}
        onClick={() => {
          close?.();
          setConfirm(step);
        }}
      >
        {isLastSection ? T.finishExam : T.finishPart}
      </button>
    </AnswerPad>
  );

  return (
    <div className={roomClass(view.on, !!item?.passage_ja)} data-testid="jlpt-simulation" data-size={reading.size}>
      <RoomHead T={T} title={`${t("jlptSim.title")} N${level}`} ja="日本語能力試験　模擬試験" crumbs={[[jlptOptionsHref(level), t("jlptSim.setupTitle")]]} here={t("jlptSim.room")} seconds={sim.remaining}>
        <PreviewNotice id={s.id} />
      </RoomHead>
      <Papers T={T} s={s} sections={sections} names={names} current={sectionIdx} onNext={() => setConfirm("section")} />
      <RoomTools T={T} s={s} item={item} reading={reading} onReading={setReading} answered={s.items.filter((x) => x.answer?.selected_option_id).length} participants>
        <button type="button" className="rx-btn is-end" onClick={() => setConfirm("finish")} disabled={sim.busy} data-testid="room-finish">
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
            onPrev={index > 0 ? () => sim.open(items[index - 1].question_id) : undefined}
            onNext={() => (next ? sim.open(next.question_id) : setConfirm(step))}
            nextLabel={next ? undefined : isLastSection ? T.finishExam : T.finishPart}
            later={{
              on: item.marked,
              toggle: () => {
                void sim.mark(!item.marked);
                if (!item.marked && next) sim.open(next.question_id);
              },
            }}
          >
            <QuestionContent s={s} item={item} furigana={reading.furigana} onChoose={sim.choose} />
          </PaperQuestion>
        ) : (
          <div />
        )}
        {pad()}
      </div>
      <PadDock T={T} seconds={sim.remaining} count={answered} total={items.length}>
        {pad}
      </PadDock>

      <Dialog open={confirm !== null && inProgress} onOpenChange={(o) => !o && setConfirm(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t(confirm === "section" ? "ses.selesaikan_bagian_ini" : "ses.selesaikan_ujian_sekarang")}</DialogTitle>
            <DialogDescription>
              {confirm === "section"
                ? t("ses.length_answeredinsection_soal_di_bagian", { length_answeredInSection: items.length - answered })
                : t(isLastSection ? "jlptSim.confirmFinish" : "jlptSim.confirmFinishEarly", { n: s.items.filter((x) => !x.answer?.selected_option_id).length })}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setConfirm(null)}>
              {t("ses.batal")}
            </Button>
            <Button onClick={async () => (await sim.advance(confirm!)) && setConfirm(null)} disabled={sim.busy}>
              {sim.busy && <Loader2 className="animate-spin" />} {t(confirm === "section" ? "ses.lanjut_ke_bagian_berikutnya" : "ses.selesaikan_ujian")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

/** Tiga kertas ujian. Yang sudah lewat dan yang belum waktunya terkunci, yang berikutnya bisa dibuka dengan konfirmasi. */
function Papers({ T, s, sections, names, current, onNext }: { T: RoomText; s: PracticeSession; sections: MockTimer["sections"]; names: string[]; current: number; onNext: () => void }) {
  const { t } = useI18n();
  return (
    <ol className="rx-papers" aria-label={t("ses.bagian_ujian")}>
      {sections.map((x, i) => {
        const of = s.items.filter((q) => q.section === x.key);
        const state = i === current ? T.partNow : x.status === "done" ? T.partDone : T.partNext;
        return (
          <li key={x.key}>
            <button type="button" aria-current={i === current ? "step" : undefined} disabled={i !== current && i !== current + 1} onClick={() => i === current + 1 && onNext()}>
              <b lang="ja">{names[i]}</b>
              <strong>
                {of.filter((q) => q.answer?.selected_option_id).length}/{of.length}
              </strong>
              <span>{fill(state, { n: minutes(x.limit_s) })}</span>
            </button>
          </li>
        );
      })}
    </ol>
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

function Navigator({ items, current, onOpen }: { items: SessionItem[]; current?: string; onOpen: (id: string) => void }) {
  const { t } = useI18n();
  const legend = ["current", "correct", "wrong", "marked"];
  const state = (x: SessionItem) => (x.answer?.is_correct ? "correct" : "wrong");
  return (
    <section className="mcl-card exr-card" aria-labelledby="sim-nav">
      <CardTitle id="sim-nav" icon={List}>
        {t("jlptSim.navigator")}
      </CardTitle>
      <ul className="sim-legend">
        {legend.map((x) => (
          <li key={x}>
            <i className={`is-${x}`} aria-hidden /> {t(k(`jlptSim.state_${x}`))}
          </li>
        ))}
      </ul>
      <ol className="sim-nav" data-testid="question-nav">
        {items.map((x, i) => {
          const st = state(x);
          return (
            <li key={x.question_id}>
              <button
                type="button"
                className={`is-${st}${x.marked ? " is-marked" : ""}`}
                aria-current={x.question_id === current ? "true" : undefined}
                aria-label={[t("ses.soal_number", { number: i + 1 }), t(k(`jlptSim.state_${st}`)), x.marked && t("jlptSim.state_marked")].filter(Boolean).join(", ")}
                onClick={() => onOpen(x.question_id)}
              >
                {i + 1}
              </button>
            </li>
          );
        })}
      </ol>
    </section>
  );
}
