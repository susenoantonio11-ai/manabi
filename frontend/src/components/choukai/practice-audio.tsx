"use client";

/**
 * Pemutar audio soal Choukai Practice: file asli dari Media Library (S3 lewat /api/media, range request), dibatasi ke
 * klip soal [audio_start_ms, audio_end_ms) bila ada, selain itu seluruh file. Memakai ClipPlayerBar yang sama dengan
 * Listening Studio: putar/jeda, geser posisi, ulangi, kecepatan 0.5x sampai 2x, volume, ulangi klip.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ClipPlayerBar } from "./clip-player-bar";
import { useClipPlayer } from "./use-clip-player";

const RATES = [0.5, 0.75, 1, 1.25, 1.5, 2];

export function PracticeAudio({
  assetId,
  startMs,
  endMs,
  label,
}: {
  assetId: string;
  startMs: number | null;
  endMs: number | null;
  label: string;
}) {
  const audioRef = useRef<HTMLAudioElement>(null);
  const [duration, setDuration] = useState<number | null>(null);
  const [loop, setLoop] = useState(false);
  const clip = useMemo(() => {
    if (startMs != null && endMs != null && endMs > startMs) return { start: startMs / 1000, end: endMs / 1000 };
    return duration ? { start: 0, end: duration } : null;
  }, [startMs, endMs, duration]);

  const loopRef = useRef(loop);
  useEffect(() => {
    loopRef.current = loop;
  }, [loop]);
  const playerRef = useRef<ReturnType<typeof useClipPlayer> | null>(null);
  const onEnd = useCallback(() => {
    if (loopRef.current) window.setTimeout(() => void playerRef.current?.play(true), 400);
  }, []);
  const player = useClipPlayer(audioRef, clip, onEnd);
  useEffect(() => {
    playerRef.current = player;
  });

  useEffect(() => {
    const el = audioRef.current;
    if (!el) return;
    const onMeta = () => {
      if (Number.isFinite(el.duration)) setDuration(el.duration);
      if (startMs != null) el.currentTime = startMs / 1000;
    };
    el.addEventListener("loadedmetadata", onMeta);
    if (el.readyState >= 1) onMeta();
    return () => el.removeEventListener("loadedmetadata", onMeta);
  }, [startMs]);

  return (
    <div data-testid="choukai-practice-audio">
      <ClipPlayerBar
        audioRef={audioRef}
        mediaId={assetId}
        label={label}
        player={player}
        rateOptions={RATES}
        loop={loop}
        onToggleLoop={() => setLoop((v) => !v)}
      />
    </div>
  );
}
