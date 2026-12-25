"use client";

/** Isi soal semua ruang ujian (petunjuk, bacaan, soal, pilihan radio yang bisa dengan keyboard, audio) dan kartu pembahasan simulasi. */
import Link from "next/link";
import { ArrowLeft, ArrowRight, CircleAlert, CircleCheck, CircleX, Loader2, Play } from "lucide-react";
import { useRef, useState, type ReactNode } from "react";
import { CollectZone } from "@/components/collect/collect-provider";
import { AudioPlayer, MediaImage } from "@/components/media/audio-player";
import { FuriganaText, StemText, tokenArrayFrom } from "@/components/questions/japanese-text";
import { isPreviewId } from "@/lib/exam-preview";
import { useI18n, type I18nKey } from "@/lib/i18n/auth-i18n";
import { CATEGORY_LABEL } from "@/lib/labels";
import { mediaUrl } from "@/lib/media-schemas";
import type { PracticeSession, SessionItem } from "@/lib/practice-schemas";
import { learnerQuestionPath } from "@/lib/question-links";
import { ReadSplit } from "./full-view";
import { ReportDialog } from "./jlpt-tools";

type Props = { s: PracticeSession; item: SessionItem; number: number; total: number; furigana: boolean; onPrev?: () => void; onNext?: () => void };

/** Soal dan pembahasannya di hasil simulasi. Saat mengerjakan, ruangnya memakai PaperQuestion di room-parts.tsx (docs/125). */
export function JlptQuestion({ s, item, number, total, furigana, onPrev, onNext }: Props) {
  const { t } = useI18n();
  const [report, setReport] = useState(false);
  return (
    <section className="mcl-card sim-question" aria-label={t("ses.soal_number", { number })} data-testid="sim-question">
      <div className="sim-meta">
        <span className="sim-count">
          {t("ses.soal")} <b>{number}</b> / {total}
        </span>
        <span className="sim-chip">
          {t(`practice.cat_${item.category}` as I18nKey)} <span lang="ja">({CATEGORY_LABEL[item.category].ja})</span>
        </span>
        <span className="sim-meta__tools">
          <button type="button" className="sim-tool" onClick={() => setReport(true)} data-testid="sim-report">
            <CircleAlert aria-hidden /> {t("jlptSim.report")}
          </button>
        </span>
      </div>

      <QuestionContent s={s} item={item} furigana={furigana} onChoose={() => undefined}>
        {item.revealed && <Explanation item={item} />}
      </QuestionContent>

      <div className="sim-actions-row">
        <button type="button" className="sim-tool" disabled={!onPrev} onClick={onPrev}>
          <ArrowLeft aria-hidden /> {t("ses.sebelumnya")}
        </button>
        <button type="button" className="exr-btn" disabled={!onNext} onClick={onNext} data-testid="sim-next">
          {t("ses.selanjutnya")} <ArrowRight aria-hidden />
        </button>
      </div>
      <ReportDialog open={report} onOpenChange={setReport} sessionId={s.id} questionId={item.question_id} />
    </section>
  );
}

/** Isi soal yang sama di semua ruang: audio, petunjuk, bacaan, soal, dan pilihan. children = pembahasannya. */
export function QuestionContent({ s, item, furigana, onChoose, tags, children }: { s: PracticeSession; item: SessionItem; furigana: boolean; onChoose: (optionId: string) => void; /** Tulis "Jawaban benar" dan "Jawabanmu", bukan ikon. */ tags?: { key: string; mine: string }; children?: ReactNode }) {
  const { t } = useI18n();
  const f = item.furigana;
  const prompt = tokenArrayFrom(f?.prompt);
  const passage = tokenArrayFrom(f?.passage);
  const stem = tokenArrayFrom(f?.tokens);
  const listening = item.category === "listening";
  const shown = !listening || item.revealed ? item.passage_ja : null;
  return (
    <CollectZone className={furigana ? "sim-body" : "sim-body furigana-hidden"} source={{ module: item.category === "reading" ? "reading" : "practice", questionId: isPreviewId(s.id) ? undefined : item.question_id }}>
      <ReadSplit
        passage={shown}
        read={
          <>
            {listening && !item.audio_asset_id && <p className="exr-warn">{t("ses.audio_soal_ini_tidak_tersedia")}</p>}
            {item.audio_asset_id && <QuestionAudio key={item.question_id} s={s} item={item} assetId={item.audio_asset_id} />}
            {item.prompt_ja && <div className="sim-prompt">{prompt ? <FuriganaText tokens={prompt} /> : <p lang="ja">{item.prompt_ja}</p>}</div>}
            {item.image_asset_id && <MediaImage assetId={item.image_asset_id} alt={t("ses.gambar_soal")} />}
            {/* Bacaan 聴解 adalah skrip audio: server baru mengirimnya setelah ujian selesai */}
            {shown && (
              <div className="sim-passage" lang="ja" tabIndex={0}>
                {passage ? <FuriganaText tokens={passage} inline /> : shown}
              </div>
            )}
          </>
        }
      >
        {item.stem_ja && <div className="sim-stem">{stem ? <FuriganaText tokens={stem} target={item.target_text} /> : <StemText text={item.stem_ja} target={item.target_text} />}</div>}
        <fieldset className="sim-answers" disabled={s.status !== "in_progress" || item.revealed}>
          <legend className="sr-only">{t("ses.pilihan_jawaban")}</legend>
          {item.options.map((o, i) => {
            const tokens = tokenArrayFrom((f?.options as unknown[] | undefined)?.[i]);
            const selected = item.answer?.selected_option_id === o.id;
            const key = item.revealed && item.answer?.correct_option_id === o.id;
            const wrong = item.revealed && selected && !key;
            return (
              <label key={o.id} className={key ? "is-key" : wrong ? "is-wrong" : undefined}>
                <input type="radio" name={`q-${item.question_id}`} checked={selected} onChange={() => onChoose(o.id)} />
                <b>{o.position}</b>
                <span lang="ja">{tokens ? <FuriganaText tokens={tokens} inline /> : o.text_ja.trim() === String(o.position) ? "（音声）" : o.text_ja}</span>
                {tags && (key || wrong) && <em>{key ? tags.key : tags.mine}</em>}
                {!tags && key && <CircleCheck aria-label={t("ses.kunci")} />}
                {!tags && wrong && <CircleX aria-label={t("ses.salah")} />}
              </label>
            );
          })}
        </fieldset>
        {children}
      </ReadSplit>
    </CollectZone>
  );
}

export function Explanation({ item }: { item: SessionItem }) {
  const { t } = useI18n();
  return (
    <div className="sim-explain">
      <h3>{t(!item.answer?.selected_option_id ? "ses.tidak_dijawab" : item.answer.is_correct ? "ses.benar" : "ses.salah")}</h3>
      {item.answer_origin === "ai_suggested" && <p>{t("ses.kunci_masih_saran_ai_belum")}</p>}
      {item.translation_id && <p>{item.translation_id}</p>}
      {item.explanation && <p>{item.explanation}</p>}
      {item.transcript_ja && (
        <details>
          <summary>{t("ses.skrip_audio")}</summary>
          <p lang="ja">{item.transcript_ja}</p>
        </details>
      )}
      {!isPreviewId(item.question_id) && (
        <Link href={learnerQuestionPath(item.question_id)} target="_blank">
          {t("ses.buka_pembahasan_lengkap")} {item.code}
        </Link>
      )}
    </div>
  );
}

// ------------------------------------------------------------------ audio 聴解

const playedKey = (sessionId: string) => `manabi.exam.audio.${sessionId}`;
function readPlayed(sessionId: string): string[] {
  try {
    const v: unknown = JSON.parse(window.localStorage.getItem(playedKey(sessionId)) ?? "[]");
    return Array.isArray(v) ? v : [];
  } catch {
    return [];
  }
}

function QuestionAudio({ s, item, assetId }: { s: PracticeSession; item: SessionItem; assetId: string }) {
  const { t } = useI18n();
  const clip = item.audio_start_ms != null && item.audio_end_ms != null ? { start: item.audio_start_ms / 1000, end: item.audio_end_ms / 1000 } : null;
  if (item.revealed || s.config.audio_replay !== "once") return <AudioPlayer assetId={assetId} clip={clip} />;
  return (
    <>
      <OnceAudio assetId={assetId} clip={clip} sessionId={s.id} questionId={item.question_id} />
      <p className="mcl-note">{t("ses.skrip_audio_baru_terlihat_setelah")}</p>
    </>
  );
}

/** Audio diputar satu kali seperti ujian: tanpa jeda dan tanpa mundur. Baru dianggap terpakai setelah terdengar sampai selesai. */
function OnceAudio({ assetId, clip, sessionId, questionId }: { assetId: string; clip: { start: number; end: number } | null; sessionId: string; questionId: string }) {
  const { t } = useI18n();
  const ref = useRef<HTMLAudioElement>(null);
  const [state, setState] = useState<"ready" | "loading" | "playing" | "used" | "failed">(() => (readPlayed(sessionId).includes(questionId) ? "used" : "ready"));
  const [progress, setProgress] = useState(0);

  const start = () => {
    const el = ref.current;
    if (!el) return;
    if (state === "failed") el.load();
    setState("loading");
    el.play().catch(() => setState("failed"));
  };
  const finish = () => {
    ref.current?.pause();
    setState("used");
    try {
      window.localStorage.setItem(playedKey(sessionId), JSON.stringify([...new Set([...readPlayed(sessionId), questionId])]));
    } catch {
      // penyimpanan diblokir: batas sekali putar berlaku sampai halaman ditutup
    }
  };
  return (
    <div className="sim-audio" data-testid="once-audio" data-state={state}>
      <audio
        ref={ref}
        preload="auto"
        src={mediaUrl(assetId)}
        onLoadedMetadata={(e) => {
          if (clip) e.currentTarget.currentTime = clip.start;
        }}
        onPlaying={() => setState("playing")}
        // Terjeda bukan karena selesai (mis. headset dicabut): lanjut dari posisi yang sama
        onPause={() => setState((x) => (x === "playing" ? "ready" : x))}
        onError={() => setState("failed")}
        onEnded={finish}
        onTimeUpdate={(e) => {
          const { currentTime, duration } = e.currentTarget;
          const from = clip?.start ?? 0;
          const to = clip?.end ?? duration;
          if (to > from) setProgress(Math.min(100, Math.max(0, ((currentTime - from) / (to - from)) * 100)));
          if (clip && currentTime >= clip.end) finish();
        }}
      />
      <button type="button" className="exr-btn" onClick={start} disabled={state !== "ready" && state !== "failed"} data-testid="once-play">
        {state === "loading" ? <Loader2 className="animate-spin" aria-hidden /> : <Play aria-hidden />} {t(`jlptSim.audio_${state}` as I18nKey)}
      </button>
      <SoundBar value={state === "used" ? 100 : progress} />
      <p>{t(state === "failed" ? "jlptSim.audioFailed" : "jlptSim.audioOnce")}</p>
    </div>
  );
}

/** Batang suara sebagai penunjuk maju. Bentuknya hiasan tetap, bukan gelombang rekaman, jadi tidak dibacakan pembaca layar. */
const BARS = Array.from({ length: 75 }, (_, i) => 6 + Math.abs(Math.sin(i * 1.7) * Math.cos(i * 0.31)) * 32);
function SoundBar({ value }: { value: number }) {
  return (
    <svg className="sim-sound" viewBox="0 0 300 40" preserveAspectRatio="none" aria-hidden>
      {BARS.map((h, i) => (
        <rect key={i} x={i * 4} y={20 - h / 2} width={2.4} height={h} className={(i / BARS.length) * 100 < value ? "is-on" : undefined} />
      ))}
    </svg>
  );
}
