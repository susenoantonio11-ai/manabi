"use client";

/** Layar video di layar pertama beranda (docs/242). Kontrolnya sama dengan sebelumnya (docs/170): diam = garis merah tipis, muncul saat kursor bergerak, layar diketuk, atau dijeda. */
import { useEffect, useRef, useState, type CSSProperties, type PointerEvent } from "react";
import { Maximize, Minimize, Volume2, VolumeX } from "lucide-react";
import { usePageVideo } from "@/lib/page-videos";
import type { HomeText } from "./home-text";
import { Icon } from "./promo-bits";
import { clock, useCalm } from "./promo-clock";

/** Lama kontrol terlihat sesudah gerakan terakhir. */
const REST = 2500;

export function PromoScreen({ H, still }: { H: HomeText; /** Keterangan gambar saat belum ada video. */ still: string }) {
  const T = H.scenes;
  const video = usePageVideo(["home-promo"]);
  const calm = useCalm();
  const box = useRef<HTMLDivElement>(null);
  const media = useRef<HTMLVideoElement>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const touch = useRef(false);
  const heard = useRef(false);
  const [choice, setPaused] = useState<boolean | null>(null);
  const paused = choice ?? calm;
  const [seen, setSeen] = useState(true);
  const [awake, setAwake] = useState(false);
  const [sound, setSound] = useState(false);
  const [volume, setVolume] = useState(1);
  const [time, setTime] = useState(0);
  const [full, setFull] = useState(false);

  useEffect(() => {
    if (paused || !seen) media.current?.pause();
    else void media.current?.play().catch(() => undefined);
  }, [paused, seen, video]);
  useEffect(() => {
    const change = () => setFull(!!box.current && document.fullscreenElement === box.current);
    const eye = new IntersectionObserver(([e]) => setSeen(e.isIntersecting));
    if (box.current) eye.observe(box.current);
    document.addEventListener("fullscreenchange", change);
    return () => {
      eye.disconnect();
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
    if (on) setPaused(false);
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
    if (!touch.current) return setPaused(!paused);
    if (!awake) return wake();
    clearTimeout(timer.current);
    setAwake(false);
  };

  return (
    <div
      className={awake || paused ? "pm-pic is-awake" : "pm-pic"}
      ref={box}
      data-testid="ht-pic"
      onPointerDown={(e: PointerEvent) => (touch.current = e.pointerType === "touch")}
      onPointerMove={(e: PointerEvent) => e.pointerType !== "touch" && wake()}
      onPointerLeave={(e: PointerEvent) => e.pointerType !== "touch" && setAwake(false)}
    >
      {video ? (
        <>
          <div className="pm-face" onClick={press}>
            <video ref={media} src={video.url} poster={video.poster} muted={!sound} loop={!sound} playsInline aria-label={T.video} data-testid="ht-video" onTimeUpdate={(e) => setTime(e.currentTarget.currentTime)} onEnded={finish} />
          </div>
          {!sound && (
            <button type="button" className="pm-unmute" onClick={() => setLoud(true)} data-testid="ht-unmute">
              <VolumeX aria-hidden />
              {T.soundOn}
            </button>
          )}
          <div className="pm-ui" onClick={wake}>
            <input
              className="pm-seek"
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
            <div className="pm-row" data-testid="ht-row">
              <button type="button" onClick={() => setPaused(!paused)} aria-label={paused ? H.play : H.pause} data-testid="ht-pause">
                <Icon name={paused ? "play" : "pause"} />
              </button>
              <button type="button" onClick={() => setLoud(!sound)} aria-label={sound ? T.soundOff : T.soundOn} data-testid="ht-sound">
                {sound ? <Volume2 aria-hidden /> : <VolumeX aria-hidden />}
              </button>
              <input className="pm-volume" type="range" min={0} max={1} step={0.05} value={sound ? volume : 0} onChange={(e) => setLoud(Number(e.target.value) > 0, Number(e.target.value))} aria-label={T.volume} />
              <span>
                {clock(time)} / {clock(video.duration)}
              </span>
              <button type="button" onClick={toggleFull} aria-label={full ? T.fullOff : T.full} data-testid="ht-full">
                {full ? <Minimize aria-hidden /> : <Maximize aria-hidden />}
              </button>
            </div>
          </div>
        </>
      ) : (
        video === null && (
          // eslint-disable-next-line @next/next/no-img-element -- gambar dari /public
          <img src="/home/promo-kelas.webp" srcSet="/home/promo-kelas-800.webp 800w, /home/promo-kelas.webp 1600w" sizes="(max-width: 1100px) 100vw, 548px" alt={still} width={1600} height={826} />
        )
      )}
    </div>
  );
}
