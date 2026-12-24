"use client";

/** Kartu soal ruang Simulasi JLPT: petunjuk, bacaan, soal, pilihan (radio, bisa dengan keyboard), dan pembahasan setelah selesai. */
import Link from "next/link";
import { ArrowLeft, ArrowRight, Bookmark, CircleAlert, CircleCheck, CircleX, Loader2, Play } from "lucide-react";
import { useRef, useState, type ReactNode } from "react";
import { CollectZone } from "@/components/collect/collect-provider";
import { AudioPlayer, MediaImage } from "@/components/media/audio-player";
import { FuriganaText, StemText, tokenArrayFrom } from "@/components/questions/japanese-text";
import { useI18n, type I18nKey } from "@/lib/i18n/auth-i18n";
import { CATEGORY_LABEL } from "@/lib/labels";
import { mediaUrl } from "@/lib/media-schemas";
import type { PracticeSession, SessionItem } from "@/lib/practice-schemas";
import { learnerQuestionPath } from "@/lib/question-links";
import { Instruction } from "./jft-instruction";
import { ReportDialog } from "./jlpt-tools";

type Props = {
  s: PracticeSession;
  item: SessionItem;
  number: number;
  total: number;
  furigana: boolean;
  clock: ReactNode;
  onChoose: (optionId: string) => void;
  onMark: () => void;
  onLater?: () => void;
  onPrev?: () => void;
  onNext?: () => void;
  /** Teks tombol di soal terakhir (selesai bagian / selesai ujian). */
  nextLabel?: string;
};

export function JlptQuestion({ s, item, number, total, furigana, clock, onChoose, onMark, onLater, onPrev, onNext, nextLabel }: Props) {
  const { t } = useI18n();
  const [report, setReport] = useState(false);
  const inProgress = s.status === "in_progress";
  const f = item.furigana;
  const prompt = tokenArrayFrom(f?.prompt);
  const passage = tokenArrayFrom(f?.passage);
  const stem = tokenArrayFrom(f?.tokens);
  const isJft = s.config.exam_type === "jft";
  const listening = item.category === "listening";
  return (
    <section className="mcl-card sim-question" aria-label={t("ses.soal_number", { number })} data-testid="sim-question">
      <div className="sim-meta">
        <span className="sim-count">
          {t("ses.soal")} <b>{number}</b> / {total}
        </span>
        <span className="sim-chip">
          {t(`practice.cat_${item.category}` as I18nKey)} <span lang="ja">({CATEGORY_LABEL[item.category].ja})</span>
        </span>
        {clock}
        <span className="sim-meta__tools">
          {inProgress && (
            <button type="button" className="sim-tool" aria-pressed={item.marked} onClick={onMark} data-testid="sim-mark">
              <Bookmark aria-hidden /> {t(item.marked ? "ses.ditandai" : "ses.tandai")}
            </button>
          )}
          <button type="button" className="sim-tool" onClick={() => setReport(true)} data-testid="sim-report">
            <CircleAlert aria-hidden /> {t("jlptSim.report")}
          </button>
        </span>
      </div>

      <CollectZone className={furigana ? "sim-body" : "sim-body furigana-hidden"} source={{ module: item.category === "reading" ? "reading" : "practice", questionId: isJft ? undefined : item.question_id }}>
        {listening && !item.audio_asset_id && <p className="exr-warn">{t("ses.audio_soal_ini_tidak_tersedia")}</p>}
        {item.audio_asset_id && <QuestionAudio s={s} item={item} assetId={item.audio_asset_id} />}
        {item.prompt_i18n && <Instruction texts={item.prompt_i18n} />}
        {item.prompt_ja && !item.prompt_i18n && <div className="sim-prompt">{prompt ? <FuriganaText tokens={prompt} /> : <p lang="ja">{item.prompt_ja}</p>}</div>}
        {item.image_asset_id && <MediaImage assetId={item.image_asset_id} alt={t("ses.gambar_soal")} />}
        {/* Bacaan 聴解 adalah skrip audio: server baru mengirimnya setelah ujian selesai */}
        {item.passage_ja && (
          <div className="sim-passage" lang="ja" tabIndex={0}>
            {passage ? <FuriganaText tokens={passage} inline /> : item.passage_ja}
          </div>
        )}
        {item.stem_ja && item.stem_ja !== item.prompt_i18n?.en && <div className="sim-stem">{stem ? <FuriganaText tokens={stem} target={item.target_text} /> : <StemText text={item.stem_ja} target={item.target_text} />}</div>}
        <fieldset className="sim-answers" disabled={!inProgress}>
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
                {o.image_asset_id && <MediaImage assetId={o.image_asset_id} alt={t("jftSim.optionImage", { n: o.position })} className="sim-option-image" />}
                <span lang="ja">{o.image_asset_id && o.text_ja === `絵${o.position}` ? null : tokens ? <FuriganaText tokens={tokens} inline /> : o.text_ja}</span>
                {key && <CircleCheck aria-label={t("ses.kunci")} />}
                {wrong && <CircleX aria-label={t("ses.salah")} />}
              </label>
            );
          })}
        </fieldset>
        {item.revealed && <Explanation item={item} link={!isJft} />}
      </CollectZone>

      <div className="sim-actions-row">
        <button type="button" className="sim-tool" disabled={!onPrev} onClick={onPrev}>
          <ArrowLeft aria-hidden /> {t("ses.sebelumnya")}
        </button>
        {inProgress && onLater && (
          <button type="button" className="sim-tool is-later" onClick={onLater} data-testid="sim-later">
            <Bookmark aria-hidden /> {t("jlptSim.later")}
          </button>
        )}
        <button type="button" className="exr-btn" disabled={!onNext} onClick={onNext} data-testid="sim-next">
          {nextLabel ?? t("ses.selanjutnya")} <ArrowRight aria-hidden />
        </button>
      </div>
      <ReportDialog open={report} onOpenChange={setReport} sessionId={s.id} questionId={item.question_id} />
    </section>
  );
}

function Explanation({ item, link }: { item: SessionItem; link: boolean }) {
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
      {link && (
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
  const limit = s.config.audio_replay === "twice" ? 2 : s.config.audio_replay === "once" ? 1 : 0;
  if (item.revealed || !limit) return <AudioPlayer assetId={assetId} clip={clip} />;
  return (
    <>
      <OnceAudio limit={limit} assetId={assetId} clip={clip} sessionId={s.id} questionId={item.question_id} />
      <p className="mcl-note">{t("ses.skrip_audio_baru_terlihat_setelah")}</p>
    </>
  );
}

/** Audio diputar satu kali (JLPT) atau dua kali (JFT) seperti ujian: tanpa jeda dan tanpa mundur. Satu pemutaran baru dianggap terpakai setelah terdengar sampai selesai. */
function OnceAudio({ limit, assetId, clip, sessionId, questionId }: { limit: number; assetId: string; clip: { start: number; end: number } | null; sessionId: string; questionId: string }) {
  const { t } = useI18n();
  const ref = useRef<HTMLAudioElement>(null);
  const [plays, setPlays] = useState(() => readPlayed(sessionId).filter((x) => x === questionId).length);
  const [state, setState] = useState<"ready" | "loading" | "playing" | "used" | "failed">(plays >= limit ? "used" : "ready");
  const [progress, setProgress] = useState(0);
  const ended = useRef(false); // "ended" dan "timeupdate" bisa datang bersamaan: satu pemutaran dihitung sekali

  const start = () => {
    const el = ref.current;
    if (!el) return;
    ended.current = false;
    if (state === "failed") el.load();
    setState("loading");
    el.play().catch(() => setState("failed"));
  };
  const finish = () => {
    if (state === "used" || ended.current) return;
    ended.current = true;
    ref.current?.pause();
    if (ref.current) ref.current.currentTime = clip?.start ?? 0;
    setProgress(0);
    setPlays(plays + 1);
    setState(plays + 1 >= limit ? "used" : "ready");
    try {
      window.localStorage.setItem(playedKey(sessionId), JSON.stringify([...readPlayed(sessionId), questionId]));
    } catch {
      // penyimpanan diblokir: batas putar berlaku sampai halaman ditutup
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
      <div className="sim-bar__track" aria-hidden>
        <i style={{ width: `${state === "used" ? 100 : progress}%` }} />
      </div>
      <p>{t(state === "failed" ? "jlptSim.audioFailed" : limit > 1 ? "jftSim.audioTwice" : "jlptSim.audioOnce", { n: Math.max(0, limit - plays) })}</p>
    </div>
  );
}
