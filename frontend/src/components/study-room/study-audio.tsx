"use client";

/** Pemutar audio soal mendengar (docs/127). Gelombangnya dari audio soal itu sendiri. Audio panjang atau tertutup = garis putar biasa. */
import { useEffect, useRef, useState } from "react";
import { useClipPlayer } from "@/components/choukai/use-clip-player";
import { fill } from "@/components/course/jlpt-text";
import { useI18n } from "@/lib/i18n/auth-i18n";
import { mediaUrl } from "@/lib/media-schemas";
import type { StudyText } from "./study-text";

const RATES = [0.75, 1, 1.25];
const BARS = 56;
/** Di atas ini berkasnya audio utuh satu ujian, terlalu berat untuk dibaca gelombangnya di ponsel. */
const MAX_WAVE_SECONDS = 180;
const PLAY = "M7 4.5v15a1 1 0 0 0 1.5.86l12-7.5a1 1 0 0 0 0-1.72l-12-7.5A1 1 0 0 0 7 4.5z";
const STOP = "M6 4h4.5v16H6zM13.5 4H18v16h-4.5z";

async function readWave(url: string): Promise<number[]> {
  const data = await fetch(url).then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error("audio"))));
  const ctx = new OfflineAudioContext(1, 1, 22050);
  const samples = (await ctx.decodeAudioData(data)).getChannelData(0);
  const size = Math.floor(samples.length / BARS);
  const peaks = Array.from({ length: BARS }, (_, i) => {
    let top = 0;
    for (let k = i * size; k < (i + 1) * size; k += 8) top = Math.max(top, Math.abs(samples[k]));
    return top;
  });
  const max = Math.max(...peaks, 0.01);
  return peaks.map((p) => Math.max(6, Math.round((p / max) * 100)));
}

export function StudyAudio({ assetId, startMs, endMs, T, onListened, onStart }: { assetId: string; startMs: number | null; endMs: number | null; T: StudyText; /** Selesai didengar satu kali. */ onListened: () => void; /** Suara lain dihentikan dulu. */ onStart: () => void }) {
  const { locale } = useI18n();
  const ref = useRef<HTMLAudioElement>(null);
  const [length, setLength] = useState<number | null>(null);
  const [rate, setRate] = useState(1);
  const [loop, setLoop] = useState(false);
  const [failed, setFailed] = useState(false);
  const [wave, setWave] = useState<number[] | null>(null);
  const cut = startMs != null && endMs != null && endMs > startMs;
  const clip = cut ? { start: startMs / 1000, end: endMs / 1000 } : length ? { start: 0, end: length } : null;
  // Akhir audio datang dari batas klip atau dari browser, satu kali putar dihitung satu kali
  const counted = useRef(false);
  const finished = () => {
    if (counted.current) return;
    counted.current = true;
    onListened();
    if (!loop) return;
    window.setTimeout(() => {
      const el = ref.current;
      if (!el) return;
      el.currentTime = clip?.start ?? 0;
      void el.play();
    }, 400);
  };
  const player = useClipPlayer(ref, clip, finished);
  const url = mediaUrl(assetId);
  const readable = !cut && length !== null && length <= MAX_WAVE_SECONDS;
  useEffect(() => {
    if (!readable) return;
    let alive = true;
    readWave(url)
      .then((w) => alive && setWave(w))
      .catch(() => undefined); // tanpa gelombang tetap ada garis putar
    return () => {
      alive = false;
    };
  }, [readable, url]);
  const done = player.duration ? player.elapsed / player.duration : 0;
  const speed = (r: number) => `${r.toLocaleString(locale === "id" ? "id-ID" : "en")}x`;
  return (
    <div className="rb-audio" data-testid="study-audio">
      <audio
        ref={ref}
        src={url}
        preload="metadata"
        onLoadedMetadata={(e) => {
          const el = e.currentTarget;
          if (Number.isFinite(el.duration)) setLength(el.duration);
          if (startMs != null) el.currentTime = startMs / 1000;
        }}
        onError={() => setFailed(true)}
        {...player.bind}
        onPlay={() => {
          counted.current = false;
          player.bind.onPlay();
        }}
        onEnded={finished}
      />
      <div className="rb-audio-row">
        <button type="button" className="rb-play" aria-label={player.playing ? T.pause : T.play} disabled={!clip || failed} onClick={() => {
            if (player.playing) return player.pause();
            onStart();
            void player.play();
          }} data-testid="study-play">
          <svg width="28" height="28" viewBox="0 0 24 24" fill="#fff" aria-hidden>
            <path d={player.playing ? STOP : PLAY} />
          </svg>
        </button>
        {wave ? (
          <div className="rb-wave" aria-hidden>
            {wave.map((h, i) => (
              <span key={i} className={done > 0 && i / BARS <= done ? "is-on" : undefined} style={{ height: `${h}%` }} />
            ))}
          </div>
        ) : (
          <div className="rb-line" aria-hidden>
            <span style={{ width: `${done * 100}%` }} />
          </div>
        )}
        <b>{fill(T.seconds, { n: Math.round(player.duration) })}</b>
      </div>
      <div className="rb-audio-keys">
        <button type="button" className="rb-btn" onClick={() => player.seek(player.time - 3)}>
          {T.back3}
        </button>
        {RATES.map((r) => (
          <button
            key={r}
            type="button"
            className="rb-btn"
            aria-pressed={rate === r}
            onClick={() => {
              setRate(r);
              if (ref.current) ref.current.playbackRate = r;
            }}
          >
            {speed(r)}
          </button>
        ))}
        <button type="button" className="rb-btn" aria-pressed={loop} onClick={() => setLoop((x) => !x)}>
          {T.loop}
        </button>
      </div>
      {failed && <p role="alert">{T.audioFailed}</p>}
    </div>
  );
}
