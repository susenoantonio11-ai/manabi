import { redirect } from "next/navigation";
import { choukaiExamHref, materialHref } from "@/lib/practice-links";

/** Choukai Practice lama: satu level ke Ruang Belajar, satu bahan ke halaman bahannya (docs/128). */
export default async function Page({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const { level, material } = await searchParams;
  if (typeof material === "string" && material) redirect(materialHref(encodeURIComponent(material)));
  redirect(choukaiExamHref(level === "jft" ? "jft" : Number(level) || 5));
}
