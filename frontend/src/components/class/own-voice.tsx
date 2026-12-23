"use client";

/** Suara sendiri untuk video Sensei: unggah berkas atau rekam langsung (docs/86). Tidak memakai saldo HeyGen. */
import { useEffect, useRef, useState } from "react";
import { Loader2, Mic, Square, Upload } from "lucide-react";
import { timeText } from "@/lib/explainer-videos";

type Tx = (key: string, vars?: Record<string, string | number>) => string;
/** Sama dengan MAX_SECONDS di server. */
const MAX = 600;

export function OwnVoice({ way, busy, onSound, mx }: { way: "upload" | "record"; busy: string | null; onSound: (b: Blob) => void; mx: Tx }) {
  const [recording, setRecording] = useState(false);
  const [spent, setSpent] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [asking, setAsking] = useState(false);
  const rec = useRef<MediaRecorder | null>(null);
  const alive = useRef(true);
  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false; // pindah halaman: mikrofon dimatikan, rekamannya tidak dikirim
      if (rec.current?.state === "recording") rec.current.stop();
    };
  }, []);
  useEffect(() => {
    if (!recording) return;
    const from = Date.now();
    const id = window.setInterval(() => {
      const t = (Date.now() - from) / 1000;
      setSpent(t);
      if (t >= MAX && rec.current?.state === "recording") rec.current.stop();
    }, 200);
    return () => window.clearInterval(id);
  }, [recording]);

  const start = async () => {
    setError(null);
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === "undefined") return setError(mx("recordUnsupported"));
    setAsking(true);
    try {
      const mic = await navigator.mediaDevices.getUserMedia({ audio: true });
      const chunks: Blob[] = [];
      const r = new MediaRecorder(mic);
      r.ondataavailable = (e) => e.data.size && chunks.push(e.data);
      r.onstop = () => {
        mic.getTracks().forEach((t) => t.stop());
        if (!alive.current) return;
        setRecording(false);
        onSound(new Blob(chunks, { type: r.mimeType }));
      };
      if (!alive.current) return mic.getTracks().forEach((t) => t.stop());
      rec.current = r;
      r.start(1000);
      setSpent(0);
      setRecording(true);
    } catch {
      setError(mx("recordDenied"));
    } finally {
      setAsking(false);
    }
  };

  return (
    <div className="sct-own">
      <p className="mam-hint">{mx(way === "upload" ? "ownUploadHint" : "ownRecordHint")}</p>
      {way === "upload" ? (
        <label className="mam-field">
          <span>
            <Upload className="inline size-4" aria-hidden /> {mx("ownFile")}
          </span>
          <input
            type="file"
            accept="audio/*,.mp3,.wav,.m4a,.ogg"
            disabled={!!busy}
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) onSound(f);
              e.target.value = "";
            }}
            data-testid="exm-own-file"
          />
        </label>
      ) : (
        <div className="exs-actions">
          <button type="button" className="dk-btn" disabled={!!busy || asking} onClick={() => (recording ? rec.current?.stop() : void start())} data-testid="exm-record">
            {recording ? <Square className="size-4" aria-hidden /> : <Mic className="size-4" aria-hidden />} {recording ? mx("recordStop", { t: timeText(spent) }) : mx("recordStart")}
          </button>
        </div>
      )}
      {busy === "own" && (
        <p className="exs-audio" role="status">
          <Loader2 className="size-4 animate-spin" aria-hidden /> {mx("ownSending")}
        </p>
      )}
      {error && <p className="mam-error" role="alert">{error}</p>}
    </div>
  );
}
