import { useEffect, useState } from "react";
import { z } from "zod";
import { api } from "@/lib/api";
import { catalogSchema, type Program } from "@/lib/programs";

const stockSchema = z.object({ rows: z.array(z.object({ room: z.string(), questions: z.record(z.string(), z.number()), simulations: z.number() })) });

/** Angka di beranda hanya dari server: harga dari program_packages, jumlah soal dan simulasi dari bank soal. null = belum terbaca, tidak ditampilkan. */
export function usePromoFacts() {
  const [programs, setPrograms] = useState<Program[]>([]);
  const [stock, setStock] = useState<{ questions: number; jft: number } | null>(null);
  useEffect(() => {
    let alive = true;
    api("/programs", catalogSchema)
      .then((r) => alive && setPrograms(r))
      .catch(() => undefined);
    api("/site/exam-stock", stockSchema)
      .then(({ rows }) => alive && setStock({ questions: rows.flatMap((r) => Object.values(r.questions)).reduce((a, b) => a + b, 0), jft: rows.find((r) => r.room === "jft")?.simulations ?? 0 }))
      .catch(() => undefined);
    return () => {
      alive = false;
    };
  }, []);
  /** Harga termurah dari paket berbayar di program ini. */
  const price = (...slugs: string[]) => {
    const all = programs.filter((p) => slugs.includes(p.slug)).flatMap((p) => p.packages.flatMap((x) => (x.price_idr ? [x.price_idr] : [])));
    return all.length ? Math.min(...all) : null;
  };
  return { price, stock };
}
