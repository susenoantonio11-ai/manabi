"use client";

/**
 * Laptop 3D di beranda (docs/170, disetujui user 2026-12-28). Badannya satu gambar, layarnya HTML biasa yang dimiringkan dengan transform CSS,
 * jadi video, animasi, dan tombolnya tetap tajam dan bisa ditekan. Kontrolnya seperti YouTube: muncul saat kursor bergerak, layar diketuk, atau dijeda.
 */
import { useEffect, useRef, useState, type CSSProperties, type PointerEvent, type ReactNode } from "react";
import { Maximize, Minimize, Volume2, VolumeX } from "lucide-react";
import type { PageVideo } from "@/lib/page-videos";
import type { HomeText } from "./home-text";
import { clock, PAUSE, PLAY } from "./home-player";

/** Lama kontrol terlihat sesudah gerakan terakhir. */
const REST = 2500;

type Props = {
  H: HomeText;
  /** Video dari Kelola Video. Kosong = children, animasi lima adegan. */
  video?: PageVideo | null;
  paused: boolean;
  onPause: (paused: boolean) => void;
  /** Dijeda atau tidak terlihat di layar. */
  still: boolean;
  /** Garis waktu animasi: bagian yang sedang berjalan. */
  part: { key: number; from: number; to: number; seconds: number };
  children: ReactNode;
};

export function Laptop({ H, video, paused, onPause, still, part, children }: Props) {
  const T = H.scenes;
  const box = useRef<HTMLDivElement>(null);
  const media = useRef<HTMLVideoElement>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const touch = useRef(false);
  const heard = useRef(false);
  const [awake, setAwake] = useState(false);
  const [sound, setSound] = useState(false);
  const [volume, setVolume] = useState(1);
  const [time, setTime] = useState(0);
  const [full, setFull] = useState(false);

  useEffect(() => {
    if (still) media.current?.pause();
    else void media.current?.play().catch(() => undefined);
  }, [still, video]);
  useEffect(() => {
    const change = () => setFull(!!box.current && document.fullscreenElement === box.current);
    document.addEventListener("fullscreenchange", change);
    return () => {
      document.removeEventListener("fullscreenchange", change);
      clearTimeout(timer.current);
    };
  }, []);

  const wake = () => {
    setAwake(true);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setAwake(false), REST);
  };
  const seek = (t: number) => {
    if (media.current) media.current.currentTime = t;
    setTime(t);
  };
  const setLoud = (on: boolean, level = volume) => {
    const v = media.current;
    if (!v) return;
    // Pertama kali bersuara: diulang dari awal, supaya penjelasannya tidak terpotong
    if (on && !heard.current) {
      heard.current = true;
      seek(0);
    }
    v.muted = !on;
    v.volume = level;
    setVolume(level);
    setSound(on);
    if (on) onPause(false);
  };
  /** Selesai ditonton dengan suara: kembali berulang tanpa suara, tidak mengulang suaranya sendiri. */
  const finish = () => {
    heard.current = false;
    setLoud(false);
    seek(0);
    void media.current?.play().catch(() => undefined);
  };
  const toggleFull = () => {
    if (document.fullscreenElement) return void document.exitFullscreen();
    // iPhone hanya mengizinkan layar penuh untuk videonya sendiri
    const v = media.current as (HTMLVideoElement & { webkitEnterFullscreen?: () => void }) | null;
    if (box.current?.requestFullscreen) void box.current.requestFullscreen().catch(() => undefined);
    else v?.webkitEnterFullscreen?.();
  };
  /** Tetikus: tekan layar = putar atau jeda. Jari: tekan layar = tampilkan atau sembunyikan kontrol. */
  const press = () => {
    if (!touch.current) return onPause(!paused);
    if (!awake) return wake();
    clearTimeout(timer.current);
    setAwake(false);
  };

  return (
    <div className="ht-lap">
      <picture>
        <source media="(max-width: 820px)" srcSet="/home/laptop-kecil.webp" />
        {/* Badan laptop dari /public, dua gambar menurut lebar layar */}
        <img src="/home/laptop-besar.webp" alt="" width={1729} height={1205} fetchPriority="high" />
      </picture>
      <div
        className={awake || paused ? "ht-pic is-awake" : "ht-pic"}
        ref={box}
        data-testid="ht-pic"
        onPointerDown={(e: PointerEvent) => (touch.current = e.pointerType === "touch")}
        onPointerMove={(e: PointerEvent) => e.pointerType !== "touch" && wake()}
        onPointerLeave={(e: PointerEvent) => e.pointerType !== "touch" && setAwake(false)}
      >
        <div className="ht-face" onClick={press}>
          {video ? (
            <video
              ref={media}
              src={video.url}
              poster={video.poster}
              muted={!sound}
              loop={!sound}
              autoPlay
              playsInline
              aria-label={T.video}
              data-testid="ht-video"
              onTimeUpdate={(e) => setTime(e.currentTarget.currentTime)}
              onEnded={finish}
            />
          ) : (
            children
          )}
        </div>
        {video && !sound && (
          <button type="button" className="ht-unmute" onClick={() => setLoud(true)} aria-label={T.soundOn} data-testid="ht-unmute">
            <VolumeX aria-hidden />
            <span>{T.soundOn}</span>
            <span>{T.sound}</span>
          </button>
        )}
        <div className="ht-ui" onClick={wake}>
          {video ? (
            <input
              className="ht-seek"
              type="range"
              min={0}
              max={video.duration}
              step={0.1}
              value={time}
              onChange={(e) => seek(Number(e.target.value))}
              style={{ "--p": `${(time / video.duration) * 100}%` } as CSSProperties}
              aria-label={T.seek}
              aria-valuetext={clock(time)}
              data-testid="ht-seek"
            />
          ) : (
            <div className="ht-seek is-auto" aria-hidden>
              <i key={part.key} style={{ "--from": part.from, "--to": part.to, "--t": `${part.seconds}s` } as CSSProperties} />
            </div>
          )}
          <div className="ht-row">
            <button type="button" className="ht-pause" onClick={() => onPause(!paused)} aria-label={paused ? H.play : H.pause}>
              <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden>
                <path d={paused ? PLAY : PAUSE} />
              </svg>
            </button>
            {video && (
              <>
                <button type="button" onClick={() => setLoud(!sound)} aria-label={sound ? T.soundOff : T.soundOn} data-testid="ht-sound">
                  {sound ? <Volume2 aria-hidden /> : <VolumeX aria-hidden />}
                </button>
                <input
                  className="ht-volume"
                  type="range"
                  min={0}
                  max={1}
                  step={0.05}
                  value={sound ? volume : 0}
                  onChange={(e) => setLoud(Number(e.target.value) > 0, Number(e.target.value))}
                  aria-label={T.volume}
                />
                <span className="ht-clock-text">
                  {clock(time)} / {clock(video.duration)}
                </span>
                <button type="button" className="ht-full" onClick={toggleFull} aria-label={full ? T.fullOff : T.full} data-testid="ht-full">
                  {full ? <Minimize aria-hidden /> : <Maximize aria-hidden />}
                </button>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
