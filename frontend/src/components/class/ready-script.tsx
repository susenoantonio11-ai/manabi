"use client";

/**
 * Naskah siap pakai dari buku kurikulum (docs/144). Muncul begitu polanya dipilih di Tambah Materi, tidak memakai AI atau saldo.
 * Pola yang sudah punya video dibiarkan, jadi server tidak mengirim apa pun.
 */
import { useEffect, useState } from "react";
import { z } from "zod";
import { BookOpenCheck, Loader2 } from "lucide-react";
import type { DeskText } from "@/components/class/material-desk/desk-text";
import { api } from "@/lib/api";
import { plainText } from "@/lib/script-marks";

const readySchema = z.object({ style: z.string(), text: z.string(), seconds: z.number(), draft_id: z.string().nullable(), added: z.number().default(0), left: z.array(z.string()).default([]) }).nullable();

export function ReadyScript({ T, materialKey, busy, opening, stamp, onOpen }: {
  T: DeskText;
  materialKey: string | null;
  busy: boolean;
  opening: boolean;
  /** Berubah setiap daftar video dibaca ulang, supaya naskah yang sudah menjadi video hilang dari sini. */
  stamp: string;
  onOpen: () => void;
}) {
  const key = materialKey?.startsWith("grammar:") ? materialKey : null;
  const [ready, setReady] = useState<{ key: string; data: z.infer<typeof readySchema> } | null>(null);
  useEffect(() => {
    if (!key) return;
    let alive = true;
    api(`/admin/explainer-videos/ready-script?key=${encodeURIComponent(key)}`, readySchema)
      .then((data) => alive && setReady({ key, data }))
      .catch(() => alive && setReady(null));
    return () => {
      alive = false;
    };
  }, [key, stamp]);
  const s = ready && ready.key === key ? ready.data : null;
  if (!s) return null;
  const t = T.video.ready;
  return (
    <section className="v-ready" aria-labelledby="v-ready-title" data-testid="exv-ready">
      <h3 id="v-ready-title" className="jh-serif">
        <BookOpenCheck className="size-5" aria-hidden /> {t.title}
      </h3>
      <p className="mam-hint">
        {t.style}: <b>{t.styles[s.style] ?? s.style}</b>. {t.length.replace("{t}", String(Math.round(s.seconds)))}
      </p>
      {s.added > 0 && (
        <p className="mam-hint" data-testid="exv-ready-added">
          {t.added.replace("{n}", String(s.added))}
        </p>
      )}
      {s.left.length > 0 && (
        <div className="mam-hint is-warn" data-testid="exv-ready-left">
          <p>{t.left.replace("{n}", String(s.left.length))}</p>
          <ul className="mnb-scroll">
            {s.left.map((x, i) => (
              <li key={i}>{x}</li>
            ))}
          </ul>
        </div>
      )}
      <div className="v-ready-text mnb-scroll" tabIndex={0} role="group" aria-label={t.title}>
        {s.text.split("\n").map((line, i) => (
          <p key={i}>{plainText(line)}</p>
        ))}
      </div>
      <button type="button" className="t-kc is-ok" onClick={onOpen} disabled={busy} data-testid="exv-ready-open">
        {opening && <Loader2 className="size-4 animate-spin" aria-hidden />} {s.draft_id ? t.again : t.open}
      </button>
      <p className="mam-hint">{t.note}</p>
    </section>
  );
}
