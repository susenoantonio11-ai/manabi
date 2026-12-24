"use client";

/**
 * Persiapan & Simulasi Ujian JLPT (/course/jlpt), docs/105. Desain user 2026-12-24 (kit MANABI_JLPT_Learning_Hub_Kit)
 * menggantikan JLPT Hub lama (docs/46). Satu halaman: hero dengan video demo di atas pemandangan, kartu level N5 sampai
 * N1, dan enam fitur Smart Exam Room. Jumlah materi, latihan, dan progres hanya dari GET /jlpt/overview, angka di gambar
 * contoh tidak dipakai. Semua teks hitam, warna level hanya di aksen; putih hanya di atas foto dan tombol merah.
 */
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { ArrowRight, BookOpen, BrainCircuit, ChartColumnIncreasing, ClipboardCheck, Layers, MonitorCheck, Play, Timer, Video, X } from "lucide-react";
import { ClassBackButton } from "@/components/class/class-shell";
import { ApiError, api } from "@/lib/api";
import { COURSE_LABEL_JLPT } from "@/lib/course-labels";
import { SMART_EXAM_ROOM } from "@/lib/exam-room";
import { useI18n, type I18nKey } from "@/lib/i18n/auth-i18n";
import { JLPT_DEMO_VIDEO, JLPT_LEVEL_ART, JLPT_SCENE, jlptLevelHref } from "@/lib/jlpt-landing";
import { usePageVideo } from "@/lib/page-videos";
import { jlptOverviewSchema, type JlptOverview } from "@/lib/jlpt-schemas";
import "./jlpt-learning-hub.css";

const k = (key: string) => key as I18nKey;

export function JlptLearningHub() {
  const { t } = useI18n();
  return (
    <div className="jlh mcl-scope" data-testid="jlpt-hub">
      <div className="mcl-crumbs">
        <ClassBackButton fallback="/course" />
        <nav aria-label="Breadcrumb" className="mcl-crumb-list">
          <Link href="/course">Course</Link>
          <span aria-hidden>›</span>
          <strong aria-current="page">{COURSE_LABEL_JLPT}</strong>
        </nav>
      </div>
      <section className="jlh-hero" aria-labelledby="jlh-title">
        <div className="jlh-copy">
          <p className="jlh-eyebrow">JLPT Learning Hub</p>
          <h1 id="jlh-title">{COURSE_LABEL_JLPT}</h1>
          <p className="jlh-desc">{t(k("jlptLanding.desc"))}</p>
          <Link href="/exam" className="jlh-cta" data-testid="jlpt-enter-exam-room">
            <Play aria-hidden />
            {t(k("jlptLanding.enter"), { room: SMART_EXAM_ROOM })}
            <ArrowRight aria-hidden />
          </Link>
        </div>
        <HeroDemo />
      </section>
      <div className="jlh-panel">
        <LevelGrid />
        <Features />
      </div>
    </div>
  );
}

/** Pemandangan dengan tombol putar. Video diputar di area yang sama dan baru dimuat setelah ditekan. */
function HeroDemo() {
  const { t } = useI18n();
  const [playing, setPlaying] = useState(false);
  const [failed, setFailed] = useState(false);
  const custom = usePageVideo(["jlpt-demo"]);
  const playBtn = useRef<HTMLButtonElement>(null);
  const stop = () => {
    setPlaying(false);
    // Tombol putar baru muncul lagi setelah render
    requestAnimationFrame(() => playBtn.current?.focus({ preventScroll: true }));
  };
  return (
    <div className={`jlh-scene${playing ? " is-playing" : ""}`} data-testid="jlpt-demo">
      {/* eslint-disable-next-line @next/next/no-img-element -- srcset manual dari /public supaya tajam di semua layar */}
      <img
        className="jlh-scene__art"
        src={JLPT_SCENE.src}
        srcSet={JLPT_SCENE.srcSet}
        sizes="(max-width: 1000px) 100vw, 930px"
        width={JLPT_SCENE.width}
        height={JLPT_SCENE.height}
        alt={t(k("jlptLanding.sceneAlt"))}
        fetchPriority="high"
      />
      {playing ? (
        <>
          <video
            src={custom === undefined ? undefined : (custom?.url ?? JLPT_DEMO_VIDEO)}
            controls
            autoPlay
            playsInline
            aria-label={t(k("jlptLanding.demoLabel"), { room: SMART_EXAM_ROOM })}
            onEnded={stop}
            onError={() => {
              setFailed(true);
              stop();
            }}
            data-testid="jlpt-demo-video"
          />
          <button type="button" className="jlh-close" onClick={stop} aria-label={t(k("jlptLanding.closeVideo"))} data-testid="jlpt-demo-close">
            <X aria-hidden />
          </button>
        </>
      ) : (
        <>
          <p className="jlh-tag">
            <Video aria-hidden /> {t(k("jlptLanding.demoLabel"), { room: SMART_EXAM_ROOM })}
          </p>
          <button
            ref={playBtn}
            type="button"
            className="jlh-play"
            onClick={() => {
              setFailed(false);
              setPlaying(true);
            }}
            aria-label={t(k("jlptLanding.watch"), { room: SMART_EXAM_ROOM })}
            data-testid="jlpt-demo-play"
          >
            <Play aria-hidden />
          </button>
          <div className="jlh-caption">
            <b>{t(k("jlptLanding.watch"), { room: SMART_EXAM_ROOM })}</b>
            <span role={failed ? "alert" : undefined}>{t(k(failed ? "jlptLanding.videoFailed" : "jlptLanding.demoSub"))}</span>
          </div>
        </>
      )}
    </div>
  );
}

function LevelGrid() {
  const { t } = useI18n();
  const [data, setData] = useState<JlptOverview | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [tick, setTick] = useState(0);
  useEffect(() => {
    let alive = true;
    api("/jlpt/overview", jlptOverviewSchema)
      .then((d) => {
        if (!alive) return;
        setData(d);
        setError(null);
      })
      .catch((e) => alive && setError(e instanceof ApiError ? e.message : t(k("jlptHub.loadFailed"))));
    return () => {
      alive = false;
    };
  }, [tick, t]);
  // Tombol penuh menandai level target siswa, tanpa target = N5 seperti di desain
  const main = data?.target_level ?? 5;
  return (
    <section aria-labelledby="jlh-levels" aria-busy={!data && !error}>
      <div className="jlh-title">
        <Torii />
        <h2 id="jlh-levels">{t(k("jlptHub.pickLevel"))}</h2>
        <p>{t(k("jlptLanding.levelsDesc"))}</p>
      </div>
      {error && !data && (
        <p className="jlh-error" role="alert" data-testid="jlpt-error">
          {error}{" "}
          <button type="button" onClick={() => setTick((x) => x + 1)}>
            {t(k("jlptHub.retry"))}
          </button>
        </p>
      )}
      <div className="jlh-levels">
        {JLPT_LEVEL_ART.map(({ level, src, srcSet }) => {
          const c = data?.levels.find((x) => x.level === level);
          const pct = c?.progress_pct != null ? Math.round(c.progress_pct) : null;
          return (
            <article key={level} className={`jlh-level is-n${level}`} data-testid={`jlpt-level-${level}`}>
              {/* eslint-disable-next-line @next/next/no-img-element -- hiasan kartu, srcset manual dari /public */}
              <img src={src} srcSet={srcSet} sizes="(max-width: 640px) 60vw, 220px" alt="" loading="lazy" />
              <h3>N{level}</h3>
              <span className="jlh-badge">{t(k(`jlptLanding.lv${level}.name`))}</span>
              <p>{t(k(`jlptLanding.lv${level}.desc`))}</p>
              <dl>
                <div>
                  <BookOpen aria-hidden />
                  <dd data-testid={`jlpt-materials-${level}`}>{c ? c.materials : "–"}</dd>
                  <dt>{t(k("jlptLanding.materials"))}</dt>
                </div>
                <div>
                  <Layers aria-hidden />
                  <dd data-testid={`jlpt-questions-${level}`}>{c ? c.questions : "–"}</dd>
                  <dt>{t(k("jlptLanding.questions"))}</dt>
                </div>
              </dl>
              <div className="jlh-progress">
                <span role="progressbar" aria-label={`${t(k("jlptHub.progress"))} N${level}`} aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct ?? 0}>
                  <i style={{ width: `${pct ?? 0}%` }} />
                </span>
                <b>{pct != null ? `${pct}%` : "–"}</b>
              </div>
              <Link href={jlptLevelHref(level)} className={`jlh-start${level === main ? " is-main" : ""}`} aria-label={`${t(k("jlptLanding.start"))} N${level}`} data-testid={`jlpt-start-${level}`}>
                {t(k("jlptLanding.start"))} <ArrowRight aria-hidden />
              </Link>
            </article>
          );
        })}
      </div>
      <p className="jlh-note">{t(k("jlptLanding.note"))}</p>
    </section>
  );
}

const FEATURES = [
  { key: "format", icon: MonitorCheck },
  { key: "time", icon: Timer },
  { key: "score", icon: ClipboardCheck },
  { key: "review", icon: BrainCircuit },
  { key: "weak", icon: ChartColumnIncreasing },
  { key: "bank", icon: Layers },
] as const;

function Features() {
  const { t } = useI18n();
  return (
    <section aria-labelledby="jlh-features">
      <div className="jlh-title">
        <Layers aria-hidden />
        <h2 id="jlh-features">{t(k("jlptLanding.features"), { room: SMART_EXAM_ROOM })}</h2>
        <p>{t(k("jlptLanding.featuresDesc"))}</p>
      </div>
      <ul className="jlh-features" data-testid="jlpt-features">
        {FEATURES.map(({ key, icon: Icon }) => (
          <li key={key}>
            <span>
              <Icon aria-hidden />
            </span>
            <h3>{t(k(`jlptLanding.f.${key}.title`))}</h3>
            <p>{t(k(`jlptLanding.f.${key}.desc`))}</p>
          </li>
        ))}
      </ul>
    </section>
  );
}

function Torii() {
  return (
    <svg viewBox="0 0 32 28" fill="currentColor" aria-hidden>
      <path d="M1 1c10 2.4 20 2.4 30 0l-1.2 5H2.2zM4 10h24v3H4zM7 6h4l-1 21H6zM21 6h4l1 21h-4zM14.5 6h3v5h-3z" />
    </svg>
  );
}
