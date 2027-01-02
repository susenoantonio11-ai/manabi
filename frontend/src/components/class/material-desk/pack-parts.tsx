"use client";

/** Terbit per kelas dan nomor paket Persiapannya (docs/251). Nomornya selalu dari server, tidak pernah ditebak di halaman. */
import { useEffect, useState } from "react";
import { z } from "zod";
import { fill } from "@/components/course/jlpt-text";
import { api } from "@/lib/api";
import { useI18n, type AuthLocale } from "@/lib/i18n/auth-i18n";
import { categorySchema, type Category } from "@/lib/schemas";
import type { DeskText } from "./desk-text";
import { Sure } from "./parts";

const numbersSchema = z.array(z.object({ category: categorySchema, questions: z.number(), packs: z.array(z.string()) }));
type Numbers = z.infer<typeof numbersSchema>;

const TEXT: Record<AuthLocale, { title: string; note: string; n: string; send: string; ask: string; pull: string; pullAsk: string; off: string; on: string; making: string; into: string; failed: string }> = {
  id: {
    title: "Terbitkan per kategori", note: "Kategori yang sudah selesai kamu periksa bisa terbit lebih dulu ke Persiapan. Nomor paketnya dibuat sistem. Simulasinya baru terbuka setelah paket ini terbit lengkap.",
    n: "{n} soal", send: "Terbitkan ke Persiapan", ask: "Siswa akan bisa mengerjakan {n} soal {c} di Persiapan. Terbitkan?", pull: "Tarik", pullAsk: "Siswa tidak akan melihat soal {c} dari paket ini lagi. Riwayat nilainya tetap. Tarik?",
    off: "Belum terbit", on: "Terbit", making: "Membuat nomor paket", into: "Masuk ke paket Persiapan", failed: "Nomor paket belum bisa dibaca. Muat ulang halaman ini.",
  },
  en: {
    title: "Publish by category", note: "A category you have finished checking can go to Preparation first. The system makes its pack number. The simulation opens only after the whole pack is published.",
    n: "{n} questions", send: "Publish to Preparation", ask: "Students will be able to take {n} {c} questions in Preparation. Publish?", pull: "Withdraw", pullAsk: "Students will no longer see the {c} questions from this pack. Their scores stay. Withdraw?",
    off: "Not published", on: "Published", making: "Making the pack number", into: "In Preparation pack", failed: "The pack number could not be read. Reload this page.",
  },
  ja: {
    title: "科目ごとに公開", note: "確認が終わった科目から、試験準備に先に公開できます。パック番号は自動で付きます。模擬試験は、パック全体を公開した後に開きます。",
    n: "{n}問", send: "試験準備に公開", ask: "学習者が試験準備で{c}の{n}問を解けるようになります。公開しますか。", pull: "取り下げる", pullAsk: "学習者にはこのパックの{c}が見えなくなります。成績は残ります。取り下げますか。",
    off: "未公開", on: "公開中", making: "パック番号を作っています", into: "試験準備のパック", failed: "パック番号を読めませんでした。ページを読み直してください。",
  },
};

/** BP.000004, BP.000005, BP.000006 menjadi BP.000004 – BP.000006. */
const range = (packs: string[]) => {
  const n = (s: string) => Number(s.split(".")[1]);
  return packs.length > 2 && n(packs[packs.length - 1]) - n(packs[0]) === packs.length - 1 ? `${packs[0]} – ${packs[packs.length - 1]}` : packs.join(", ");
};

/** Nomor paket soal di satu koleksi atau materi. `live` berubah setiap kali ada yang terbit atau ditarik. */
function useNumbers(id: string | null | undefined, live: string) {
  const key = `${id}|${live}`;
  const [got, setGot] = useState<{ key: string; rows: Numbers | null }>({ key: "", rows: null });
  useEffect(() => {
    if (!id || !live) return;
    let alive = true;
    api(`/admin/exam-packs/${id}/numbers`, numbersSchema, { method: "POST" }).then(
      (rows) => alive && setGot({ key, rows }),
      () => alive && setGot({ key, rows: null }),
    );
    return () => {
      alive = false;
    };
  }, [id, live, key]);
  return { rows: got.key === key ? got.rows : null, loading: !!live && got.key !== key };
}

/** Satu baris di ruang tinjau kuis dan materi impor setelah terbit. */
export function PackNumbers({ id, live, T }: { id: string | null | undefined; live: string; T: DeskText }) {
  const R = TEXT[useI18n().locale];
  const { rows } = useNumbers(id, live);
  if (!rows?.length) return null;
  return (
    <p className="t-pkn" data-testid="pack-numbers">
      {R.into}: {rows.map((r) => `${T.cls[r.category]} ${range(r.packs)}`).join(" · ")}
    </p>
  );
}

export function PackParts({ T, id, cats, count, published, parts, busy, onSet }: { T: DeskText; id: string; cats: Category[]; count: (c: Category) => number; published: boolean; parts: Category[]; busy: boolean; onSet: (c: Category, on: boolean) => void }) {
  const R = TEXT[useI18n().locale];
  const { rows, loading } = useNumbers(id, published ? "all" : parts.join(","));
  return (
    <div className="t-pkl" data-testid="pack-parts">
      <h3>{R.title}</h3>
      {!published && <p className="t-pkn">{R.note}</p>}
      <ul className="is-rows">
        {cats.map((c) => {
          const on = published || parts.includes(c);
          const packs = rows?.find((r) => r.category === c)?.packs;
          const v = { n: count(c), c: T.cls[c] };
          return (
            <li key={c} data-testid={`pack-part-row-${c}`}>
              <b>{T.cls[c]}</b>
              <span>
                {fill(R.n, { n: v.n })} · {!on ? R.off : packs ? `${R.on}, ${range(packs)}` : loading ? R.making : rows ? R.on : R.failed}
              </span>
              {!published &&
                (on ? (
                  <Sure key="pull" T={T} label={R.pull} ask={fill(R.pullAsk, v)} disabled={busy} onYes={() => onSet(c, false)} testId={`pack-part-pull-${c}`} />
                ) : (
                  <Sure key="send" T={T} className="t-kc" label={R.send} ask={fill(R.ask, v)} disabled={busy} onYes={() => onSet(c, true)} testId={`pack-part-send-${c}`} />
                ))}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
