import type { Metadata } from "next";
import { PublicReport } from "@/components/my-learning/public-pages";

export const metadata: Metadata = { title: "Rapor Belajar", robots: { index: false, follow: false } };

/** Rapor yang dibagikan pemiliknya, dibuka dari tautan atau kode QR (docs/136). */
export default async function Page({ params, searchParams }: PageProps<"/rapor/[code]">) {
  const { code } = await params;
  const { month } = await searchParams;
  return <PublicReport code={code} month={typeof month === "string" ? month : null} />;
}
