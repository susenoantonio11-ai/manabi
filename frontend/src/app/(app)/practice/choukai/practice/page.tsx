import { redirect } from "next/navigation";

/** Choukai Practice sudah pindah ke tab Latihan kelas Choukai (docs/116). Level, materi, dan nomor soal dari tautan lama ikut. */
export default async function Page({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const old = await searchParams;
  const to = new URLSearchParams({ tab: "practice", drill: "exam" });
  for (const [from, name] of [["level", "exam"], ["material", "em"], ["q", "eq"]] as const) {
    const v = old[from];
    if (typeof v === "string" && v) to.set(name, v);
  }
  redirect(`/practice/choukai/learning/class?${to}`);
}
