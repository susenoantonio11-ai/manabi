"use client";

/**
 * Tombol unduh video Sensei di Add Material (docs/99). Rekaman asli langsung diunduh. Versi perbaikan kalimat dibuatkan dulu
 * oleh server menjadi video biasa berlatar putih, jadi tombol ini menunggu sampai berkasnya ada.
 */
import { useEffect, useRef, useState } from "react";
import { Download, Loader2 } from "lucide-react";
import { ApiError } from "@/lib/api";
import { videoDownload } from "@/lib/explainer-videos";

const EVERY = 4000;
const LONGEST = 10 * 60 * 1000;

export function VideoDownload({ id, vx }: { id: string; vx: (key: string, vars?: Record<string, string | number>) => string }) {
  const [state, setState] = useState<"idle" | "asking" | "making" | "done">("idle");
  const [error, setError] = useState<string | null>(null);
  const alive = useRef(true);
  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, []);

  const start = async () => {
    setError(null);
    setState("asking");
    const until = Date.now() + LONGEST;
    try {
      for (;;) {
        const d = await videoDownload(id);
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
        if (Date.now() > until) throw new ApiError(504, "slow", vx("download.slow"));
        setState("making");
        await new Promise((r) => setTimeout(r, EVERY));
        if (!alive.current) return;
      }
    } catch (e) {
      if (!alive.current) return;
      setState("idle");
      setError(e instanceof ApiError ? e.message : vx("download.failed"));
    }
  };

  const busy = state === "asking" || state === "making";
  return (
    <>
      <button type="button" className="mam-btn" onClick={() => void start()} disabled={busy} data-testid="exv-download" data-state={state}>
        {busy ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <Download className="size-4" aria-hidden />} {vx("download.button")}
      </button>
      <p className={`mam-hint exv-download-note${error ? " is-warn" : ""}`} role="status" data-testid="exv-download-note">
        {error ?? vx(`download.${state === "asking" ? "idle" : state}`)}
      </p>
    </>
  );
}
