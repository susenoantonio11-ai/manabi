"use client";

/** Paket simulasi dari ZIP (docs/193): satu paket = satu baris di daftar paket Simulasi. Hanya akun official.
 * Daftarnya tersusun dalam rak per ujian dan level (docs/200): JFT, lalu JLPT N5 sampai N1. */
import { useEffect, useRef, useState } from "react";
import { z } from "zod";
import { api, ApiError } from "@/lib/api";
import { useI18n, type AuthLocale } from "@/lib/i18n/auth-i18n";
import { categorySchema } from "@/lib/schemas";
import { importConfigSchema } from "@/lib/import-schemas";
import { uploadToS3 } from "@/lib/s3-upload";
import type { DeskText } from "./desk-text";
import { Head, Notice, message, type NoticeData } from "./parts";

export const packSchema = z.object({ name: z.string(), questions: z.number(), added: z.boolean(), record_id: z.string(), replaced: z.boolean().optional(), exam: z.enum(["jft", "jlpt"]).default("jft"), level: z.number().nullable().default(null), published: z.boolean().default(true), parts: z.array(categorySchema).default([]) });
type Pack = z.infer<typeof packSchema>;
/** Rak tetap, urutannya dari yang paling mudah. Nama paket di tiap rak mengikuti pola yang diterima server. */
const SHELVES = [{ key: "jft", title: "Simulasi JFT", pattern: "JFT.Simulasi.0001" }, ...[5, 4, 3, 2, 1].map((n) => ({ key: `n${n}`, title: `Simulasi JLPT N${n}`, pattern: `JLPT.N${n}.Simulasi.0001` }))];
const shelfOf = (p: Pack) => (p.exam === "jft" ? "jft" : `n${p.level}`);
const fill = (s: string, v: Record<string, string | number>) => s.replace(/\{(\w+)\}/g, (_, k) => String(v[k] ?? ""));

const TEXT: Record<AuthLocale, { title: string; note: string; send: string; sending: string; reading: string; none: string; n: string; done: string; kept: string; failed: string; swap: string; swapNote: string; swapped: string; shelf: string; empty: string; other: string; view: string; review: string; some: string }> = {
  id: {
    title: "Paket simulasi", note: "Satu pintu untuk semua paket simulasi: JFT dan JLPT N5 sampai N1. Satu ZIP berisi satu atau beberapa paket soal lengkap, dan setiap paket langsung terdaftar di daftar paket Simulasi ujian dan levelnya. Nama yang sudah ada tidak ditimpa.",
    send: "Unggah paket simulasi (ZIP)", sending: "Mengunggah {n}%", reading: "Memasukkan soal", none: "Belum ada paket simulasi.", n: "{n} soal",
    done: "{n} paket masuk dan sudah terdaftar di Simulasi.", kept: "{n} paket sudah ada sebelumnya dan tidak diubah.", failed: "Paket belum bisa dimasukkan.",
    swap: "Ganti isi paket (ZIP)", swapNote: "Ganti isi paket: soal, kunci, dan pembahasan paket yang namanya sama diganti dengan isi ZIP ini. Nomor soal dan riwayat siswa tetap. Jumlah soalnya harus sama.",
    swapped: "{n} paket diganti isinya.", shelf: "{p} paket · {n} soal", empty: "Belum ada paket. Nama paketnya {name} dan seterusnya.", other: "Paket lain", view: "Lihat isi", review: "Ditinjau, siswa belum melihat", some: "Terbit di Persiapan: {list}",
  },
  en: {
    title: "Simulation packs", note: "One door for every simulation pack: JFT and JLPT N5 to N1. One ZIP holds one or more complete question packs, and each pack is listed straight away in the Simulation pack list of its exam and level. A name that already exists is not replaced.",
    send: "Upload simulation packs (ZIP)", sending: "Uploading {n}%", reading: "Adding the questions", none: "No simulation packs yet.", n: "{n} questions",
    done: "{n} packs added and listed in Simulation.", kept: "{n} packs were already there and were not changed.", failed: "The packs could not be added.",
    swap: "Replace pack contents (ZIP)", swapNote: "Replace pack contents: the questions, keys and explanations of packs with the same name are replaced by this ZIP. Question numbers and learner history stay. The number of questions must be the same.",
    swapped: "{n} packs had their contents replaced.", shelf: "{p} packs · {n} questions", empty: "No packs yet. Packs here are named {name} and so on.", other: "Other packs", view: "View contents", review: "In review, hidden from students", some: "In Preparation: {list}",
  },
  ja: {
    title: "模擬試験パック", note: "模擬試験パックはすべてここから登録します（JFTとJLPT N5からN1まで）。ZIP一つに問題パックを一つ以上入れます。パックはすぐに、その試験とレベルの模擬試験パック一覧に出ます。同じ名前のパックは上書きしません。",
    send: "模擬試験パックをアップロード（ZIP）", sending: "アップロード中 {n}%", reading: "問題を登録しています", none: "模擬試験パックはまだありません。", n: "{n}問",
    done: "{n}パックを登録し、模擬試験に出しました。", kept: "{n}パックはすでにあるため、変更していません。", failed: "パックを登録できませんでした。",
    swap: "パックの内容を入れかえる（ZIP）", swapNote: "内容の入れかえ：同じ名前のパックの問題、正答、解説をこのZIPの内容にかえます。問題番号と学習者の記録はそのままです。問題数は同じでなければなりません。",
    swapped: "{n}パックの内容を入れかえました。", shelf: "{p}パック · {n}問", empty: "パックはまだありません。名前は {name} からです。", other: "その他のパック", view: "内容を見る", review: "確認中、学習者には非公開", some: "試験準備に公開中：{list}",
  },
};

async function send(file: File, replace: boolean, onPct: (n: number) => void): Promise<Pack[]> {
  if ((await api("/imports/config", importConfigSchema)).upload_mode === "s3") {
    const key = await uploadToS3(file, "book", onPct);
    return api("/admin/exam-packs", packSchema.array(), { method: "POST", body: { key, replace } });
  }
  // Development: storage lokal lewat backend
  const form = new FormData();
  form.append("file", file);
  const res = await fetch(`/api/v1/admin/exam-packs/upload${replace ? "?replace=true" : ""}`, { method: "POST", body: form, credentials: "same-origin" });
  const json = await res.json().catch(() => null);
  if (!res.ok) throw new ApiError(res.status, json?.error?.code ?? "error", json?.error?.message ?? res.statusText);
  return packSchema.array().parse(json);
}

export function PackSection({ T: D, onOpen }: { T: DeskText; onOpen: (id: string) => void }) {
  const { locale } = useI18n();
  const T = TEXT[locale];
  const [packs, setPacks] = useState<Pack[] | null>(null);
  const [pct, setPct] = useState<number | null>(null);
  const [note, setNote] = useState<NoticeData | null>(null);
  const [swap, setSwap] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const swapInput = useRef<HTMLInputElement>(null);
  const load = () => api("/admin/exam-packs", packSchema.array()).then(setPacks, () => setPacks([]));
  useEffect(() => {
    void load();
  }, []);

  async function upload(file: File, replace = false) {
    setNote(null);
    setPct(0);
    setSwap(replace);
    try {
      const out = await send(file, replace, setPct);
      const added = out.filter((p) => p.added).length;
      const swapped = out.filter((p) => p.replaced).length;
      const kept = out.length - added - swapped;
      setNote({ tone: "ok", text: [swapped ? fill(T.swapped, { n: swapped }) : "", added ? fill(T.done, { n: added }) : "", kept ? fill(T.kept, { n: kept }) : ""].filter(Boolean).join(" ") });
      await load();
    } catch (e) {
      setNote({ tone: "warn", text: message(e, T.failed) });
    }
    setPct(null);
    if (input.current) input.current.value = "";
    if (swapInput.current) swapInput.current.value = "";
  }

  const known = new Set(SHELVES.map((s) => s.key));
  const rest = (packs ?? []).filter((p) => !known.has(shelfOf(p)));
  const shelves = [...SHELVES.map((s) => ({ ...s, title: s.title, packs: (packs ?? []).filter((p) => shelfOf(p) === s.key) })),
    ...(rest.length ? [{ key: "other", title: T.other, pattern: "", packs: rest }] : [])];
  /** Rak dengan paket yang masih ditinjau dibuka lebih dulu, supaya tidak terlewat. */
  const first = (shelves.find((s) => s.packs.some((p) => !p.published)) ?? shelves.find((s) => s.packs.length))?.key;

  return (
    <section id="paket" className="t-sc" data-testid="exam-packs">
      <Head title={T.title} note={T.note} />
      {note && <Notice {...note} testId="exam-packs-note" />}
      {packs && (packs.length ? (
        <div className="t-sh" data-testid="exam-packs-list">
          {shelves.map((s) => (
            <details key={s.key} className="t-shf" open={s.key === first} data-testid={`exam-shelf-${s.key}`}>
              <summary>
                <strong>{s.title}</strong>
                <span>{fill(T.shelf, { p: s.packs.length, n: s.packs.reduce((a, p) => a + p.questions, 0) })}</span>
              </summary>
              {s.packs.length ? (
                <ul className="t-shl mnb-scroll">
                  {s.packs.map((p) => (
                    <li key={p.record_id}>
                      <b>{p.name}</b>
                      <span>{fill(T.n, { n: p.questions })}</span>
                      {!p.published && <em className="t-stage is-review">{p.parts.length ? fill(T.some, { list: p.parts.map((c) => D.cls[c]).join(", ") }) : T.review}</em>}
                      <button type="button" className="t-ln" aria-label={`${T.view} ${p.name}`} onClick={() => onOpen(p.record_id)} data-testid={`pack-view-${p.name}`}>
                        {T.view}
                      </button>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="t-she">{fill(T.empty, { name: s.pattern })}</p>
              )}
            </details>
          ))}
        </div>
      ) : (
        <p className="t-em">{T.none}</p>
      ))}
      <div className="t-pk">
        <label className="t-kc" aria-disabled={pct !== null}>
          {pct === null || swap ? T.send : pct < 100 ? fill(T.sending, { n: pct }) : T.reading}
          <input ref={input} type="file" accept=".zip,application/zip" hidden disabled={pct !== null} data-testid="exam-packs-file" onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) void upload(file);
          }} />
        </label>
        {!!packs?.length && (
          <label className="t-kc" aria-disabled={pct !== null}>
            {pct === null || !swap ? T.swap : pct < 100 ? fill(T.sending, { n: pct }) : T.reading}
            <input ref={swapInput} type="file" accept=".zip,application/zip" hidden disabled={pct !== null} data-testid="exam-packs-swap" onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) void upload(file, true);
            }} />
          </label>
        )}
      </div>
      {!!packs?.length && <p className="t-pkn">{T.swapNote}</p>}
    </section>
  );
}
