"use client";

/** Paket simulasi dari ZIP (docs/193): satu paket = satu baris di daftar paket Simulasi. Hanya akun official. */
import { useEffect, useRef, useState } from "react";
import { z } from "zod";
import { api, ApiError } from "@/lib/api";
import { useI18n, type AuthLocale } from "@/lib/i18n/auth-i18n";
import { importConfigSchema } from "@/lib/import-schemas";
import { uploadToS3 } from "@/lib/s3-upload";
import { Head, Notice, message, type NoticeData } from "./parts";

const packSchema = z.object({ name: z.string(), questions: z.number(), added: z.boolean(), record_id: z.string() });
type Pack = z.infer<typeof packSchema>;
const fill = (s: string, v: Record<string, string | number>) => s.replace(/\{(\w+)\}/g, (_, k) => String(v[k] ?? ""));

const TEXT: Record<AuthLocale, { title: string; note: string; send: string; sending: string; reading: string; none: string; n: string; done: string; kept: string; failed: string }> = {
  id: {
    title: "Paket simulasi", note: "Satu ZIP berisi satu atau beberapa paket soal lengkap. Setiap paket langsung terdaftar di daftar paket Simulasi. Nama yang sudah ada tidak ditimpa.",
    send: "Unggah paket simulasi (ZIP)", sending: "Mengunggah {n}%", reading: "Memasukkan soal", none: "Belum ada paket simulasi.", n: "{n} soal",
    done: "{n} paket masuk dan sudah terdaftar di Simulasi.", kept: "{n} paket sudah ada sebelumnya dan tidak diubah.", failed: "Paket belum bisa dimasukkan.",
  },
  en: {
    title: "Simulation packs", note: "One ZIP holds one or more complete question packs. Each pack is listed in the Simulation pack list straight away. A name that already exists is not replaced.",
    send: "Upload simulation packs (ZIP)", sending: "Uploading {n}%", reading: "Adding the questions", none: "No simulation packs yet.", n: "{n} questions",
    done: "{n} packs added and listed in Simulation.", kept: "{n} packs were already there and were not changed.", failed: "The packs could not be added.",
  },
  ja: {
    title: "模擬試験パック", note: "ZIP一つに、問題パックを一つ以上入れます。パックはすぐに模擬試験のパック一覧に出ます。同じ名前のパックは上書きしません。",
    send: "模擬試験パックをアップロード（ZIP）", sending: "アップロード中 {n}%", reading: "問題を登録しています", none: "模擬試験パックはまだありません。", n: "{n}問",
    done: "{n}パックを登録し、模擬試験に出しました。", kept: "{n}パックはすでにあるため、変更していません。", failed: "パックを登録できませんでした。",
  },
};

async function send(file: File, onPct: (n: number) => void): Promise<Pack[]> {
  if ((await api("/imports/config", importConfigSchema)).upload_mode === "s3") {
    const key = await uploadToS3(file, "book", onPct);
    return api("/admin/exam-packs", packSchema.array(), { method: "POST", body: { key } });
  }
  // Development: storage lokal lewat backend
  const form = new FormData();
  form.append("file", file);
  const res = await fetch("/api/v1/admin/exam-packs/upload", { method: "POST", body: form, credentials: "same-origin" });
  const json = await res.json().catch(() => null);
  if (!res.ok) throw new ApiError(res.status, json?.error?.code ?? "error", json?.error?.message ?? res.statusText);
  return packSchema.array().parse(json);
}

export function PackSection() {
  const { locale } = useI18n();
  const T = TEXT[locale];
  const [packs, setPacks] = useState<Pack[] | null>(null);
  const [pct, setPct] = useState<number | null>(null);
  const [note, setNote] = useState<NoticeData | null>(null);
  const input = useRef<HTMLInputElement>(null);
  const load = () => api("/admin/exam-packs", packSchema.array()).then(setPacks, () => setPacks([]));
  useEffect(() => {
    void load();
  }, []);

  async function upload(file: File) {
    setNote(null);
    setPct(0);
    try {
      const out = await send(file, setPct);
      const added = out.filter((p) => p.added).length;
      setNote({ tone: "ok", text: [added ? fill(T.done, { n: added }) : "", out.length > added ? fill(T.kept, { n: out.length - added }) : ""].filter(Boolean).join(" ") });
      await load();
    } catch (e) {
      setNote({ tone: "warn", text: message(e, T.failed) });
    }
    setPct(null);
    if (input.current) input.current.value = "";
  }

  return (
    <section id="paket" className="t-sc" data-testid="exam-packs">
      <Head title={T.title} note={T.note} />
      {note && <Notice {...note} testId="exam-packs-note" />}
      {packs && (packs.length ? (
        <ul className="t-rows mnb-scroll" data-testid="exam-packs-list">
          {packs.map((p) => (
            <li key={p.record_id}>
              <span>
                <b>{p.name}</b>
                <span>{fill(T.n, { n: p.questions })}</span>
              </span>
            </li>
          ))}
        </ul>
      ) : (
        <p className="t-em">{T.none}</p>
      ))}
      <label className="t-kc" aria-disabled={pct !== null}>
        {pct === null ? T.send : pct < 100 ? fill(T.sending, { n: pct }) : T.reading}
        <input ref={input} type="file" accept=".zip,application/zip" hidden disabled={pct !== null} data-testid="exam-packs-file" onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) void upload(file);
        }} />
      </label>
    </section>
  );
}
