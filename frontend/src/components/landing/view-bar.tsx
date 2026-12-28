"use client";

/** Penanda selama akun official melihat situs sebagai siswa (docs/172). Tampil di semua halaman supaya jalan pulangnya selalu ada. */
import { useState } from "react";
import { viewAsStudent } from "@/lib/control-room";
import { useLandingText } from "./use-landing-text";

export function ViewBar() {
  const V = useLandingText().T.view;
  const [state, setState] = useState<"idle" | "busy" | "failed">("idle");
  return (
    <aside className="mnb-view-bar" aria-label={V.title} data-testid="view-bar">
      <p role={state === "failed" ? "alert" : undefined}>
        <b>{state === "failed" ? V.failed : V.title}</b>
        <span>{V.note}</span>
      </p>
      <button
        type="button"
        disabled={state === "busy"}
        onClick={() => {
          setState("busy");
          viewAsStudent(false).catch(() => setState("failed"));
        }}
        data-testid="view-back"
      >
        {V.back}
      </button>
    </aside>
  );
}
