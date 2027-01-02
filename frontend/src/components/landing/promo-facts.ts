import { useEffect, useState } from "react";
import { z } from "zod";
import { api } from "@/lib/api";
import { fill } from "@/components/course/jlpt-text";
import { catalogSchema, type Program } from "@/lib/programs";
import type { AuthLocale } from "@/lib/i18n/auth-i18n";
import type { Price } from "./promo-bits";
import { PROMO_TEXT } from "./promo-text";

const stockSchema = z.object({ rows: z.array(z.object({ room: z.string(), questions: z.record(z.string(), z.number()), simulations: z.number() })) });

/** Angka di beranda hanya dari server: harga dari program_packages, jumlah soal dan simulasi dari bank soal. null = belum terbaca, tidak ditampilkan. */
function usePromoFacts() {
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

/** Harga siap tampil di beranda dan /promo. Yang belum punya harga memakai soon. */
export function usePromoPrices(locale: AuthLocale) {
  const T = PROMO_TEXT[locale];
  const { price, stock } = usePromoFacts();
  const soon: Price = { text: T.packages.soon, soon: true };
  const money = (...slugs: string[]): Price => {
    const n = price(...slugs);
    return n ? { soon: false, text: fill(T.packages.from, { x: `Rp${new Intl.NumberFormat("id-ID").format(n)}` }) } : soon;
  };
  return { T, soon, jlpt: money("jlpt"), jft: money("jft"), exam: money("jlpt", "jft"), classPrice: money("kanji"), simulations: stock?.jft ?? 0, questions: stock?.questions ?? null };
}
