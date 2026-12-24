"use client";

/**
 * Ruang Simulasi JLPT (/mock-exam/session/[id]), kit user "MANABI_JLPT_Simulation_Kit" (docs/76): bagian berwaktu di atas,
 * soal di kiri, progres dan navigasi di kanan. Setelah selesai, halaman yang sama menampilkan hasil dan pembahasan.
 */
import Link from "next/link";
import { useParams } from "next/navigation";
import { ChartColumn, Clock, Cloud, CloudOff, List, Loader2, LockKeyhole, Send, SkipForward } from "lucide-react";
import { useEffect, useState } from "react";
import { ClassBackButton } from "@/components/class/class-shell";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Skeleton } from "@/components/ui/skeleton";
import { EXAM_TYPE_JA, examSetupHref, SMART_EXAM_ROOM } from "@/lib/exam-room";
import { useI18n, type I18nKey } from "@/lib/i18n/auth-i18n";
import { formatClock, type MockTimer, type SessionItem } from "@/lib/practice-schemas";
import { CardTitle } from "./exam-dashboard";
import { exitFullscreen } from "./fullscreen";
import { JftNotes, JftResult } from "./jft-result";
import { JlptQuestion } from "./jlpt-question";
import { JlptResult } from "./jlpt-result";
import { SimulationTools, useReading } from "./jlpt-tools";
import { useSimulation, type SaveState } from "./use-simulation";
import "./exam-room.css";
import "./jlpt-simulation.css";

const k = (s: string) => s as I18nKey;
const minutes = (seconds: number) => Math.round(seconds / 60);

export function JlptSimulation() {
  const { t } = useI18n();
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
  const isJft = s?.config.exam_type === "jft";
  const room = t(isJft ? "jftSim.title" : "jlptSim.title");
  const crumbs = (
    <div className="mcl-crumbs">
      <ClassBackButton fallback="/exam" />
      <nav aria-label="Breadcrumb" className="mcl-crumb-list">
        <Link href="/exam">{SMART_EXAM_ROOM}</Link>
        <span aria-hidden>›</span>
        <Link href={isJft ? examSetupHref("jft") : examSetupHref("jlpt", { level })}>{t(isJft ? "jftSim.title" : "jlptSim.setupTitle")}</Link>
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
  const isLastSection = sectionIdx >= sections.length - 1;
  const answered = items.filter((x) => x.answer?.selected_option_id).length;
  const pct = Math.round((answered / Math.max(1, items.length)) * 100);
  const step = isLastSection ? "finish" : "section";
  const next = items[index + 1];
  /** Bagian menyimak JFT: soal yang sudah dilewati tidak bisa dibuka lagi. */
  const oneWay = sim.oneWay;
  const goNext = () => (next ? sim.open(next.question_id) : setConfirm(step));

  return (
    <div className="mcl-scope exr sim" data-testid="jlpt-simulation" data-size={reading.size}>
      {crumbs}
      <header className="sim-top">
        <div className="sim-id">
          <span className="sim-tile">{isJft ? "A2" : `N${level}`}</span>
          <div>
            <h1>{room}</h1>
            <p lang="ja">{isJft ? EXAM_TYPE_JA.jft : "日本語能力試験 模擬試験"}</p>
          </div>
        </div>
        {inProgress && <SectionTabs sections={sections} current={sectionIdx} onNext={() => setConfirm("section")} />}
        <SimulationTools s={s} answered={s.items.filter((x) => x.answer?.selected_option_id).length} reading={reading} onReading={setReading} />
      </header>

      {!inProgress && (isJft ? <JftResult s={s} /> : <JlptResult s={s} onUpdate={sim.apply} />)}

      <div className="sim-grid">
        {item ? (
          <JlptQuestion
            key={item.question_id}
            s={s}
            item={item}
            number={index + 1}
            total={items.length}
            furigana={reading.furigana}
            clock={inProgress ? <Countdown seconds={sim.remaining} label={t(isJft ? "jftSim.timeLeft" : "ses.sisa_waktu_bagian_ini")} /> : null}
            onChoose={sim.choose}
            onMark={() => void sim.mark(!item.marked)}
            onLater={oneWay ? undefined : () => {
              if (!item.marked) void sim.mark(true);
              if (next) sim.open(next.question_id);
            }}
            onPrev={index > 0 && !oneWay ? () => sim.open(items[index - 1].question_id) : undefined}
            onNext={next || inProgress ? goNext : undefined}
            nextLabel={next ? undefined : t(isLastSection ? "ses.selesaikan_ujian" : "ses.selesai_bagian_ini")}
          />
        ) : (
          <div />
        )}

        <aside className="exr-stack">
          {inProgress && (
            <section className="mcl-card exr-card" aria-labelledby="sim-progress" data-testid="sim-progress">
              <CardTitle id="sim-progress" icon={ChartColumn} sub={t("jlptSim.sectionOf", { a: sectionIdx + 1, b: sections.length })}>
                {t("examRoom.progress")}
              </CardTitle>
              <div className="sim-bar">
                <div role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} aria-labelledby="sim-progress">
                  <i style={{ width: `${pct}%` }} />
                </div>
                <b>{pct}%</b>
              </div>
              <p className="sim-bar__note">
                {t("ses.answeredinsection_length_dijawab_di_bagi", { answeredInSection: answered, length: items.length })}
                <SaveBadge state={sim.save} onRetry={() => void sim.retrySave()} />
              </p>
            </section>
          )}
          <Navigator items={items} current={item?.question_id} inProgress={inProgress} oneWay={oneWay} onOpen={sim.open} />
          <section className="mcl-card exr-card" aria-labelledby="sim-overview" data-testid="sim-overview">
            <CardTitle id="sim-overview" icon={ChartColumn}>
              {isJft ? t("jftSim.overview") : t("jlptSim.overview", { n: level ?? "" })}
            </CardTitle>
            <ol className="sim-overview">
              {sections.map((x, i) => (
                <li key={x.key} className={inProgress && i === sectionIdx ? "is-current" : undefined}>
                  <b>{t("jlptSim.sectionN", { n: i + 1 })}</b>
                  <span>{t(k(`jlptSim.section.${x.key}`))}</span>
                  <b>{isJft ? t("mock.docQuestions", { n: s.items.filter((q) => q.section === x.key).length }) : x.status === "done" ? t("jlptSim.used", { a: minutes(x.used_s), b: minutes(x.limit_s) }) : t("ses.limit_s_60_mnt", { limit_s_60: minutes(x.limit_s) })}</b>
                </li>
              ))}
            </ol>
          </section>
          {isJft && <JftNotes s={s} />}
          {inProgress && (
            <section className="mcl-card exr-card sim-actions">
              {!isLastSection && (
                <button type="button" className="sim-outline" onClick={() => setConfirm("section")} disabled={sim.busy}>
                  <SkipForward aria-hidden /> {t("ses.selesai_bagian_ini")}
                </button>
              )}
              <button type="button" className={isLastSection ? "exr-btn" : "sim-outline"} onClick={() => setConfirm("finish")} disabled={sim.busy}>
                <Send aria-hidden /> {t("ses.selesaikan_ujian")}
              </button>
              <p className="mcl-note">{t("ses.jawaban_tersimpan_setiap_kali_dipilih")}</p>
            </section>
          )}
        </aside>
      </div>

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

/** Bagian yang sudah lewat dan yang belum waktunya terkunci, seperti ujian. Bagian berikutnya bisa dibuka dengan konfirmasi. */
function SectionTabs({ sections, current, onNext }: { sections: MockTimer["sections"]; current: number; onNext: () => void }) {
  const { t } = useI18n();
  return (
    <ol className="sim-tabs" aria-label={t("ses.bagian_ujian")}>
      {sections.map((x, i) => (
        <li key={x.key}>
          <button type="button" aria-current={i === current ? "step" : undefined} disabled={i !== current && i !== current + 1} onClick={() => i === current + 1 && onNext()}>
            {i !== current ? <LockKeyhole aria-hidden /> : <i aria-hidden />}
            <span>
              <b>
                {t("jlptSim.sectionN", { n: i + 1 })}
                {x.status === "done" && ` (${t("examRoom.completed")})`}
              </b>
              <small>{t(k(`jlptSim.section.${x.key}`))}</small>
            </span>
          </button>
        </li>
      ))}
    </ol>
  );
}

function Countdown({ seconds, label }: { seconds: number | null; label: string }) {
  const left = Math.max(0, seconds ?? 0);
  return (
    <span className={`sim-clock${left < 300 ? " is-low" : ""}`} role="timer" aria-label={label} data-testid="section-timer">
      <Clock aria-hidden /> {formatClock(left)}
    </span>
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

function Navigator({ items, current, inProgress, oneWay, onOpen }: { items: SessionItem[]; current?: string; inProgress: boolean; oneWay: boolean; onOpen: (id: string) => void }) {
  const { t } = useI18n();
  const legend = inProgress ? ["current", "answered", "empty", "marked"] : ["current", "correct", "wrong", "marked"];
  const state = (x: SessionItem) => (x.revealed ? (x.answer?.is_correct ? "correct" : "wrong") : x.answer?.selected_option_id ? "answered" : "empty");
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
                disabled={oneWay && x.question_id !== current}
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
