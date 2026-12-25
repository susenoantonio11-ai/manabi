"use client";

/**
 * Bagian Smart Exam Room yang sama untuk /course/jlpt dan /course/jft (docs/109, docs/110): video dengan sampul lambang
 * MANABI, kalimat Penting tepat di bawahnya, fitur, dan tombol masuk. Beranda memakai video dan sampul yang sama (EXAM_VIDEO).
 * Video diputar di tempat sampulnya dan baru dimuat setelah ditekan.
 */
import Link from "next/link";
import { useRef, useState, type ReactNode } from "react";
import { Play } from "lucide-react";
import { EXAM_VIDEO } from "@/components/landing/home-data";
import { HOME_TEXT } from "@/components/landing/home-text";
import { SMART_EXAM_ROOM } from "@/lib/exam-room";
import { useI18n, type AuthLocale } from "@/lib/i18n/auth-i18n";
import { usePageVideo, type VideoSlot } from "@/lib/page-videos";
import "./course-hub.css";

const TEXT = {
  id: {
    video: "Video animasi Smart Exam Room dengan suara",
    poster: "Lambang MANABI, daun putih yang tumbuh dari buku terbuka, dengan tulisan Sekarang giliranmu",
    play: "Putar dengan suara",
    videoFailed: "Video belum bisa diputar. Coba lagi nanti.",
    enter: "Masuk Smart Exam Room",
  },
  en: {
    video: "Animated Smart Exam Room video with sound, in Indonesian",
    poster: "The MANABI emblem, a white leaf growing from an open book, with the words Sekarang giliranmu (now it's your turn)",
    play: "Play with sound",
    videoFailed: "The video can't be played right now. Please try again later.",
    enter: "Enter Smart Exam Room",
  },
  ja: {
    video: "Smart Exam Roomの音声つきアニメーション動画（インドネシア語）",
    poster: "和紙の上のMANABIのロゴ。開いた本から育つ白い葉と「Sekarang giliranmu（次はあなたの番）」の文字",
    play: "音声つきで再生",
    videoFailed: "動画を再生できません。しばらくしてからもう一度お試しください。",
    enter: "Smart Exam Roomに入る",
  },
} satisfies Record<AuthLocale, Record<string, string>>;

type Props = {
  slot: VideoSlot;
  /** Awalan data-testid halaman pemakainya. */
  prefix: string;
  body: ReactNode;
  features: string[][];
  href: string;
};

export function ExamRoomSection({ slot, prefix, body, features, href }: Props) {
  const { locale } = useI18n();
  const T = TEXT[locale];
  const custom = usePageVideo([slot]);
  const [playing, setPlaying] = useState(false);
  const [failed, setFailed] = useState(false);
  const btn = useRef<HTMLButtonElement>(null);
  const stop = () => {
    setPlaying(false);
    // Tombol baru muncul lagi setelah render
    requestAnimationFrame(() => btn.current?.focus({ preventScroll: true }));
  };
  return (
    <section className="jh-sec" aria-labelledby="jh-room">
      <div className="jh-head">
        <h2 id="jh-room" className="jh-serif jh-h2">
          {SMART_EXAM_ROOM}
        </h2>
        <p>{body}</p>
      </div>
      <div className="jh-video" data-testid={`${prefix}-demo`}>
        {/* eslint-disable-next-line @next/next/no-img-element -- srcset manual dari /public, sampul pengganti dari penyimpanan */}
        <img src={custom?.poster ?? EXAM_VIDEO.poster} srcSet={custom ? undefined : EXAM_VIDEO.posterSet} sizes="(max-width: 1440px) 100vw, 1392px" width={1920} height={1080} alt={custom ? "" : T.poster} loading="lazy" />
        {playing ? (
          <video
            src={custom?.url ?? EXAM_VIDEO.src}
            controls
            autoPlay
            playsInline
            aria-label={T.video}
            onEnded={stop}
            onError={() => {
              setFailed(true);
              stop();
            }}
            data-testid={`${prefix}-demo-video`}
          />
        ) : (
          <button
            ref={btn}
            type="button"
            className="jh-play"
            disabled={custom === undefined}
            onClick={() => {
              setFailed(false);
              setPlaying(true);
            }}
            data-testid={`${prefix}-demo-play`}
          >
            <span>
              <Play aria-hidden />
            </span>
            {T.play}
          </button>
        )}
      </div>
      {failed && (
        <p className="jh-error" role="alert">
          {T.videoFailed}
        </p>
      )}
      <p className="jh-note" data-testid={`${prefix}-note`}>
        {HOME_TEXT[locale].exam.note}
      </p>
      <ul className="jh-features" data-testid={`${prefix}-features`}>
        {features.map(([name, text]) => (
          <li key={name}>
            <b>{name}</b>
            {text}
          </li>
        ))}
      </ul>
      <Link href={href} className="jh-btn is-red" data-testid={`${prefix}-enter-exam-room`}>
        {T.enter}
      </Link>
    </section>
  );
}
