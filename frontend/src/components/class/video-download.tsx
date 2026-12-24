"use client";

/**
 * Tombol unduh video Sensei di Add Material: lengkap dengan papan (docs/101) atau Sensei saja (docs/99). Berkas yang belum ada
 * dibuatkan dulu oleh server, jadi tombol ini menunggu lalu mengunduhnya sendiri.
 */
import { useEffect, useRef, useState } from "react";
import { Download, Loader2 } from "lucide-react";
import { VideoFilm } from "@/components/class/video-film";
import { ApiError } from "@/lib/api";
import { boardDownload, videoDownload, type ExplainerVideo } from "@/lib/explainer-videos";
import { useI18n } from "@/lib/i18n/auth-i18n";
import { sendForm } from "@/lib/s3-upload";

type Kind = "board" | "plain";
type State = "idle" | "asking" | "drawing" | "sending" | "making" | "done";
const EVERY = 4000;
const LONGEST = 20 * 60 * 1000;

export function VideoDownload({ id, vx, video, dirty = false, live = false, onSave }: { id: string; vx: (key: string, vars?: Record<string, string | number>) => string; /** Ada bila papannya bisa ikut diunduh. */ video?: ExplainerVideo; /** Papan di editor berbeda dari yang tersimpan. */ dirty?: boolean; /** Sedang tayang: yang diunduh papan yang dilihat siswa, usulan dan suntingan tidak ikut disimpan diam-diam. */ live?: boolean; /** Simpan papan di editor dulu, supaya yang diunduh sama dengan yang terlihat. */ onSave?: () => Promise<boolean> }) {
  const { locale } = useI18n();
  const [kind, setKind] = useState<Kind | null>(null);
  const [state, setState] = useState<State>("idle");
  const [pct, setPct] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const alive = useRef(true);
  const film = useRef<{ done: (b: Blob) => void; fail: () => void } | null>(null);
  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, []);

  const start = async (which: Kind) => {
    setKind(which);
    setError(null);
    setPct(0);
    setState("asking");
    if (which === "board" && dirty && !live && onSave && !(await onSave())) return setState("idle");
    const until = Date.now() + LONGEST;
    let drawn = false;
    try {
      for (;;) {
        const d = which === "board" ? await boardDownload(id, locale) : await videoDownload(id);
        if (!alive.current) return;
        if (d.state === "ready" && d.url) {
          const a = document.createElement("a");
          a.href = d.url;
          a.download = "";
          document.body.append(a);
          a.click();
          a.remove();
          setState("done");
          return;
        }
        if (d.state === "draw" && d.upload) {
          if (drawn) throw new Error("gambar papan tidak tersimpan");
          drawn = true;
          setState("drawing");
          const pictures = await new Promise<Blob>((done, no) => {
            film.current = { done, fail: () => no(new Error("papan tidak bisa digambar")) };
          });
          if (!alive.current) return;
          setPct(0);
          setState("sending");
          await sendForm(d.upload, pictures, (n) => alive.current && setPct(n));
          if (!alive.current) return;
          continue;
        }
        if (Date.now() > until) throw new ApiError(504, "slow", vx("download.slow"));
        setState("making");
        await new Promise((r) => setTimeout(r, EVERY));
        if (!alive.current) return;
      }
    } catch (e) {
      if (!alive.current) return;
      setState("idle");
      setError(e instanceof ApiError ? e.message : vx(which === "board" ? "download.boardFailed" : "download.failed"));
    }
  };

  const busy = state !== "idle" && state !== "done";
  const note = () => {
    if (state === "drawing" || state === "sending") return vx(`download.${state}`, { n: pct });
    if (state === "making") return vx(kind === "board" ? "download.makingBoard" : "download.making");
    if (state === "done") return vx("download.done");
    return vx(!video ? "download.idle" : dirty ? (live ? "download.liveBoard" : "download.unsaved") : "download.both");
  };
  const button = (which: Kind) => (
    <button type="button" className="mam-btn" onClick={() => void start(which)} disabled={busy} data-testid={which === "board" ? "exv-download-board" : "exv-download"} data-state={kind === which ? state : "idle"}>
      {busy && kind === which ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <Download className="size-4" aria-hidden />} {vx(!video ? "download.button" : which === "board" ? "download.board" : "download.plain")}
    </button>
  );
  return (
    <>
      {video && button("board")}
      {button("plain")}
      <p className={`mam-hint exv-download-note${error ? " is-warn" : ""}`} role="status" data-testid="exv-download-note">
        {error ?? note()}
      </p>
      {video && state === "drawing" && <VideoFilm video={video} onStep={(p) => setPct(Math.round(p * 100))} onDone={(b) => film.current?.done(b)} onError={() => film.current?.fail()} />}
    </>
  );
}
