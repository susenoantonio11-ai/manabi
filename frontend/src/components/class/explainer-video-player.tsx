"use client";

/**
 * Pemutar video avatar di papan Pembahasan (docs/65). Papan, garis play, dan tombolnya sama dengan pembahasan bersuara
 * (docs/60). Bedanya: figur, suara, dan waktunya berasal dari video, isi papan berganti pada detik yang sudah ditinjau.
 */
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode, type RefObject } from "react";
import { Captions, CaptionsOff, Gauge, Loader2, Pause, Play, RotateCcw, SkipBack, SkipForward, Volume2, VolumeX } from "lucide-react";
import { VoiceSources } from "@/components/sources/voice-sources";
import { Ruby } from "@/components/class/explainer-board";
import type { PlayerVoice } from "@/components/class/explainer-player";
import { SenseiPresenter } from "@/components/class/sensei-presenter";
import { ExplainerBoard } from "@/components/class/explainer-board";
import type { BoardEdit } from "@/components/class/board-stage";
import { PointsBoard } from "@/components/class/video-board";
import { DubPicker, DubStatus, dubLang, dubRow } from "@/components/class/dub-picker";
import { PlayerScreen, type MenuRow } from "@/components/class/player-screen";
import { SubtitlePicker, SubtitleStatus, subtitleLang, subtitleRow } from "@/components/class/subtitle-picker";
import { PART_NAME } from "@/components/class/room-wall";
import { VideoFigure } from "@/components/class/video-figure";
import { activeAt, boardScene, coolVideo, isAsked, videoUrl, type ExplainerVideo } from "@/lib/explainer-videos";
import { clock } from "@/lib/explainers";
import { useSounding } from "@/lib/sounding";
import { useDub } from "@/lib/use-dub";
import { useSubtitles } from "@/lib/use-subtitles";
import { useI18n, type I18nKey } from "@/lib/i18n/auth-i18n";

const k = (key: string) => key as I18nKey;
const SPEEDS = [0.8, 1, 1.2];
const RETRIES = 3;
/** Selisih suara dan gambar yang masih dibiarkan, dalam detik. */
const DRIFT = 0.25;
const onlyJapanese = (text: string) => /[ぁ-ゖァ-ヺ一-鿿々]/.test(text) && !/[A-Za-zÀ-ɏ]{2,}/.test(text);

type Prefs = { speed?: number; cc?: boolean; sub?: string | null; /** Bahasa suara penjelasan, null = suara asli (docs/103). */ dub?: string | null };

/** Kendali dari luar untuk editor admin: waktu sekarang dan lompat ke detik tertentu. */
export type VideoControl = { time: () => number; seek: (t: number) => void; /** Putar satu kalimat saja. */ play: (from: number, to: number) => void; pause: () => void };

export function ExplainerVideoPlayer({
  video: x,
  sound,
  prefs,
  onPrefs,
  controlRef,
  edit,
  tools,
  room,
}: {
  video: ExplainerVideo;
  sound: Pick<PlayerVoice, "voiceRef" | "onSpeaking" | "interruptRef">;
  prefs?: Prefs;
  onPrefs?: (p: Prefs) => void;
  controlRef?: RefObject<VideoControl | null>;
  /** Tulisan papan diubah langsung di papan (docs/88), hanya dari tinjauan admin. */
  edit?: BoardEdit;
  /** Alat edit tepat di bawah papan. */
  tools?: ReactNode;
  /** Di ruang kelas: papan memenuhi ruang dan tombolnya di dalam layar (docs/149). rows = pilihan bahasa dan tampilan di menu. */
  room?: { rows: MenuRow[]; onEdit?: () => void };
}) {
  const { t } = useI18n();
  const { voiceRef, onSpeaking, interruptRef } = sound;
  const ref = useRef<HTMLVideoElement>(null);
  const [src, setSrc] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);
  const [shown, setShown] = useState(false);
  const [time, setTime] = useState(0);
  const [playing, setPlaying] = useState(false);
  useSounding(playing);
  const [started, setStarted] = useState(false);
  const [ended, setEnded] = useState(false);
  const [waiting, setWaiting] = useState(false);
  const [mute, setMute] = useState(false);
  const [speed, setSpeed] = useState(SPEEDS.includes(prefs?.speed ?? 1) ? (prefs?.speed ?? 1) : 1);
  const [cc, setCc] = useState(prefs?.cc ?? false); // papan hanya memuat poin: teks ucapan hanya bila diminta
  const [sub, setSub] = useState(subtitleLang(prefs?.sub));
  const [dubIn, setDubIn] = useState(dubLang(prefs?.dub, x.lang));
  const audioRef = useRef<HTMLAudioElement>(null);
  const tries = useRef(0);
  /** Posisi yang dipulihkan setelah tautan diperbarui. */
  const resume = useRef<{ at: number; play: boolean } | null>(null);
  /** Berhenti di detik ini (memutar satu kalimat dari editor). */
  const stopAt = useRef<number | null>(null);
  const total = x.duration ?? 0;
  const spoken = useMemo(() => x.captions.filter((c) => !c.note), [x.captions]);
  const said = useMemo(() => spoken.map((c) => c.text).join("\n"), [spoken]);
  const dub = useDub(x.id, spoken.length ? dubIn : null, said);
  const dubbed = !!dub.src;

  const load = useCallback(
    (fresh = false) =>
      videoUrl(x.id, fresh)
        .then((url) => {
          setFailed(false);
          setSrc(url);
        })
        .catch(() => setFailed(true)),
    [x.id],
  );
  useEffect(() => void load(), [load]);

  const pause = useCallback(() => ref.current?.pause(), []);
  // Siswa memakai mikrofon atau tombol suara lain di ruang kelas: video ikut berhenti
  useEffect(() => {
    if (!interruptRef) return;
    interruptRef.current = pause;
    return () => {
      interruptRef.current = null;
    };
  }, [interruptRef, pause]);
  useEffect(() => () => onSpeaking(false), [onSpeaking]);

  useEffect(() => {
    if (ref.current) ref.current.playbackRate = speed;
    if (audioRef.current) audioRef.current.playbackRate = speed;
  }, [speed, src, dub.src]);

  /** Suara sulih mengikuti gambar: waktu, putar, dan jedanya. */
  const follow = useCallback(() => {
    const v = ref.current;
    const a = audioRef.current;
    if (!v || !a?.src || a.seeking || a.readyState < 1) return;
    if (v.ended) return; // kalimat terakhir boleh selesai sesudah gambarnya
    if (Math.abs(a.currentTime - v.currentTime) > DRIFT) a.currentTime = v.currentTime;
    if (v.paused || v.seeking || v.readyState < 3) a.pause();
    else if (a.paused) void a.play().catch((e: unknown) => e instanceof DOMException && e.name === "NotAllowedError" && v.pause()); // browser meminta satu ketukan lagi
  }, []);

  // Garis play dan isi papan mengikuti video, 10 kali per detik
  useEffect(() => {
    if (!playing) return;
    const id = window.setInterval(() => {
      const v = ref.current;
      if (!v) return;
      setTime(v.currentTime);
      follow();
      if (stopAt.current !== null && v.currentTime >= stopAt.current) {
        stopAt.current = null;
        v.pause();
      }
    }, 100);
    return () => window.clearInterval(id);
  }, [playing, follow]);

  const play = () => {
    const v = ref.current;
    if (!v) return;
    voiceRef.current?.stop();
    stopAt.current = null;
    if (failed || !src) {
      resume.current = { at: time, play: true };
      tries.current = 0;
      return void load(true);
    }
    if (ended) v.currentTime = 0;
    setEnded(false);
    void v.play().catch(() => undefined);
    // Dijalankan di ketukan yang sama, supaya Safari mengizinkan suaranya
    const a = audioRef.current;
    if (a?.src) {
      a.currentTime = v.currentTime;
      void a.play().catch(() => undefined);
    }
  };
  const seek = useCallback(
    (to: number) => {
      const v = ref.current;
      stopAt.current = null;
      const at = Math.max(0, Math.min(total ? total - 0.05 : to, to));
      if (v) v.currentTime = at;
      if (audioRef.current?.src) audioRef.current.currentTime = at;
      setTime(at);
      setEnded(false);
    },
    [total],
  );
  useEffect(() => {
    if (!controlRef) return;
    controlRef.current = {
      time: () => ref.current?.currentTime ?? 0,
      seek,
      pause,
      play: (from, to) => {
        seek(from);
        stopAt.current = to;
        void ref.current?.play().catch(() => undefined);
      },
    };
    return () => {
      controlRef.current = null;
    };
  }, [controlRef, seek, pause]);

  const index = activeAt(x.scenes, time);
  const scene = x.scenes[index];
  const points = useMemo(() => x.captions.filter((c) => c.role), [x.captions]);
  const until = x.scenes[index + 1]?.start ?? total;
  // Papan soal: pilihan selesai tersusun sebelum bagian berikutnya. Video belum diputar = papan tampil penuh.
  const progress = started ? Math.min(1, Math.max(0, (time - scene.start) / Math.max(0.5, (until - scene.start) * 0.85))) : 1;
  const caption = spoken[activeAt(spoken, time)];
  const subtitles = useSubtitles(`/study/explainers/videos/${x.id}`, cc ? sub : null, said);
  const translated = cc && sub && caption ? subtitles.line(caption.text) : undefined;
  const pickSubtitle = (p: { cc: boolean; sub?: string | null }) => {
    setCc(p.cc);
    if (p.sub !== undefined) setSub(p.sub);
    onPrefs?.(p);
  };
  const live = shown && (started || time > 0);
  const width = x.width ?? 9;
  const height = x.height ?? 16;
  const fraction = total ? Math.min(1, (ended ? total : time) / total) : 0;
  const toggle = () => (playing ? pause() : play());
  const prev = () => seek(time - scene.start > 2 || index === 0 ? scene.start : x.scenes[index - 1].start);
  const next = () => seek(x.scenes[index + 1].start);
  const pickSpeed = (v: number) => {
    setSpeed(v);
    onPrefs?.({ speed: v });
  };
  const pickDub = (to: string | null) => {
    setDubIn(to);
    onPrefs?.({ dub: to });
  };
  /**
   * Seluruh badan = ruang terang, setengah badan = papan tulis lama. Jawabannya dari server, jadi ruangnya benar sejak awal (docs/238).
   * Belum terbaca server = ruang terang, dan papan lama baru tampil bila videonya terbukti setengah badan. Jangan dibalik: papan lama
   * pernah tampil beberapa detik di setiap video baru. Hasil ukurnya menempel, supaya layar tidak berkedip bolak-balik.
   */
  const [bust, setBust] = useState<string | null>(null);
  const onBust = useCallback(() => setBust(x.id), [x.id]);
  const whole = x.keyed && (x.framing ? x.framing === "full" : bust !== x.id);
  const stage = (
    <>
      {isAsked(scene) && !edit ? (
        <ExplainerBoard key={`${x.id}-${index}`} source={x.source} scene={boardScene(scene)} lang={x.lang} progress={progress} />
      ) : (
        <PointsBoard source={x.source} points={points} lang={x.lang} time={started && !edit ? time : null} edit={edit} />
      )}
      {/* Sebelum video diputar: figur resmi yang sama, tangan terlihat (mockup docs/68) */}
      {x.keyed && !whole && <SenseiPresenter />}
      <div className="exp-figure" data-shown={shown}>
        <video
          ref={ref}
          src={src ?? undefined}
          crossOrigin="anonymous"
          playsInline
          preload="auto"
          muted={mute || dubbed}
          className={x.keyed ? "is-source" : ""}
          aria-label={t(k("explainer.video.figure"))}
          onPlay={() => {
            setStarted(true);
            setPlaying(true);
            onSpeaking(true);
          }}
          onPlaying={() => {
            tries.current = 0;
            setWaiting(false);
          }}
          onPause={(e) => {
            if (!e.currentTarget.ended) audioRef.current?.pause();
            setPlaying(false);
            setWaiting(false);
            onSpeaking(false);
          }}
          onWaiting={() => {
            setWaiting(true);
            audioRef.current?.pause();
          }}
          onEnded={() => setEnded(true)}
          onLoadedMetadata={(e) => {
            coolVideo();
            const v = e.currentTarget;
            v.playbackRate = speed;
            const r = resume.current;
            resume.current = null;
            if (!r) return;
            v.currentTime = r.at;
            if (r.play) void v.play().catch(() => undefined);
          }}
          onError={() => {
            if (!src) return;
            // Tautan kedaluwarsa atau jaringan putus: minta tautan baru dan lanjutkan dari detik yang sama
            resume.current ??= { at: time, play: playing };
            setSrc(null);
            setPlaying(false);
            onSpeaking(false);
            if (tries.current++ < RETRIES) window.setTimeout(() => void load(true), 800 * tries.current);
            else setFailed(true);
          }}
          data-testid="explainer-video"
        />
        {dub.src && <audio ref={audioRef} src={dub.src} preload="auto" muted={mute} onLoadedMetadata={(e) => (e.currentTarget.playbackRate = speed)} data-testid="explainer-dub" />}
        <VideoFigure videoRef={ref} width={width} height={height} keyed={x.keyed} onReady={() => setShown(true)} onBust={onBust} full={whole} />
      </div>
      {(waiting || failed) && (
        <p className="exp-wait" role="status">
          {failed ? (
            t(k("explainer.video.failed"))
          ) : (
            <>
              <Loader2 className="size-4 animate-spin" aria-hidden /> {t(k("explainer.video.loading"))}
            </>
          )}
        </p>
      )}
    </>
  );
  const captionLine = cc && spoken.length > 0 && (
    <p className="exp-cc" lang={translated && sub ? sub : x.lang} aria-live="polite" data-testid="explainer-caption">
      {translated && sub !== "ja" && onlyJapanese(caption.text) && (
        // Kalimat contoh Jepang tetap terbaca di atas artinya
        <span className="exp-cc-ja" lang="ja">
          {caption.tokens.length ? <Ruby tokens={caption.tokens} /> : caption.text}
        </span>
      )}
      {translated ? translated.tokens.length ? <Ruby tokens={translated.tokens} /> : translated.text : caption.tokens.length ? <Ruby tokens={caption.tokens} /> : caption.text}
    </p>
  );
  const track = (
    <div
      className="exp-track"
      role="slider"
      tabIndex={0}
      aria-label={t(k("explainer.video.position"))}
      aria-valuemin={0}
      aria-valuemax={Math.round(total)}
      aria-valuenow={Math.round(time)}
      aria-valuetext={`${clock(time)} / ${clock(total)}`}
      onClick={(e) => {
        const r = e.currentTarget.getBoundingClientRect();
        seek(((e.clientX - r.left) / r.width) * total);
      }}
      onKeyDown={(e) => {
        const to = { ArrowRight: time + 5, ArrowUp: time + 5, ArrowLeft: time - 5, ArrowDown: time - 5, Home: 0, End: total }[e.key];
        if (to === undefined) return;
        e.preventDefault();
        seek(to);
      }}
      data-testid="explainer-track"
      data-scene={index + 1}
    >
      <i style={{ width: `${(fraction * 100).toFixed(2)}%` }} />
    </div>
  );
  const note = (
    <p className="avc-note" data-testid="explainer-video-note">
      {t(k("explainer.video.origin"))} <VoiceSources newTab />
    </p>
  );
  const screen = `exp-screen is-video${x.keyed ? "" : " is-framed"}${started ? "" : " is-idle"}${live ? " is-live" : ""}`;

  const inWall = !room && whole;
  if (room || inWall)
    return (
      <section className={room ? "exp is-room" : "exp is-room is-solo"} aria-label={t(k("explainer.tab"))} data-testid="explainer-video-player" data-playing={playing} data-time={time.toFixed(1)}>
        <PlayerScreen
          className={screen}
          buttons={{
            playing,
            ended,
            onPlay: toggle,
            onPrev: prev,
            onNext: next,
            prevOff: false,
            nextOff: index >= x.scenes.length - 1,
            time: `${clock(time)} / ${clock(total)}`,
            mute,
            onMute: () => setMute(!mute),
            cc,
            onCc: () => pickSubtitle({ cc: !cc }),
            menu: [...(room?.rows ?? []), ...(spoken.length ? [dubRow(t, dubIn, x.lang, pickDub), subtitleRow(t, cc, sub, pickSubtitle)] : []), { id: "speed", label: t(k("explainer.speed")), icon: <Gauge aria-hidden />, options: SPEEDS.map((v) => ({ id: String(v), label: `${v}x`, on: v === speed, testId: `explainer-speed-${v}`, pick: () => pickSpeed(v) })) }],
            onEdit: room?.onEdit,
          }}
          track={track}
          caption={captionLine}
          status={
            <>
              {spoken.length > 0 && <DubStatus lang={dubIn} dub={dub} />}
              {cc && spoken.length > 0 && <SubtitleStatus lang={sub} subtitles={subtitles} />}
            </>
          }
          note={note}
          solo={inWall}
          wall={whole ? { live, parts: x.scenes.map((s, i) => ({ name: PART_NAME[s.kind] ?? s.kind, on: i === index, done: i < index, go: () => seek(s.start) })) } : undefined}
        >
          {stage}
        </PlayerScreen>
        {inWall && tools}
      </section>
    );
  return (
    <section className="exp" aria-label={t(k("explainer.tab"))} data-testid="explainer-video-player" data-playing={playing} data-time={time.toFixed(1)}>
      <div className={screen}>
        {stage}
      </div>
      {tools}

      {captionLine}
      {spoken.length > 0 && (
        <DubPicker
          lang={dubIn}
          spoken={x.lang}
          dub={dub}
          onPick={pickDub}
        />
      )}
      {spoken.length > 0 && <SubtitlePicker on={cc} lang={sub} subtitles={subtitles} onPick={pickSubtitle} />}

      <div className="exp-bar">
        <button type="button" onClick={prev} aria-label={t(k("explainer.prev"))} data-testid="explainer-prev">
          <SkipBack className="size-5" aria-hidden />
        </button>
        <button
          type="button"
          className="is-main"
          onClick={toggle}
          aria-label={playing ? t(k("explainer.pause")) : ended ? t(k("explainer.replay")) : t(k("explainer.play"))}
          data-testid="explainer-play"
        >
          {playing ? <Pause className="size-5" aria-hidden /> : ended ? <RotateCcw className="size-5" aria-hidden /> : <Play className="size-5" aria-hidden />}
        </button>
        <button type="button" onClick={next} disabled={index >= x.scenes.length - 1} aria-label={t(k("explainer.next"))} data-testid="explainer-next">
          <SkipForward className="size-5" aria-hidden />
        </button>
        {track}
        <span className="exp-count">
          {clock(time)} / {clock(total)}
        </span>
        <button type="button" onClick={() => setMute(!mute)} aria-pressed={mute} aria-label={mute ? t(k("explainer.unmute")) : t(k("explainer.mute"))}>
          {mute ? <VolumeX className="size-5" aria-hidden /> : <Volume2 className="size-5" aria-hidden />}
        </button>
        <button
          type="button"
          onClick={() => pickSubtitle({ cc: !cc })}
          aria-pressed={cc}
          aria-label={t(k("explainer.captions"))}
        >
          {cc ? <Captions className="size-5" aria-hidden /> : <CaptionsOff className="size-5" aria-hidden />}
        </button>
        <select
          value={speed}
          aria-label={t(k("explainer.speed"))}
          onChange={(e) => pickSpeed(Number(e.target.value))}
        >
          {SPEEDS.map((s) => (
            <option key={s} value={s}>
              {s}x
            </option>
          ))}
        </select>
      </div>
      {note}
    </section>
  );
}
