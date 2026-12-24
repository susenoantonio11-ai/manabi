import type { Metadata } from "next";
import { SourceList } from "@/components/sources/source-list";

export const metadata: Metadata = { title: "Sumber & Lisensi" };

/** Sumber dan lisensi isi yang dipakai MANABI (docs/107), terbuka untuk tamu. */
export default function Page() {
  return <SourceList />;
}
