import type { Metadata } from "next";
import { PublicCertificate } from "@/components/my-learning/public-pages";

export const metadata: Metadata = { title: "Sertifikat Kelulusan", robots: { index: false, follow: false } };

/** Pemeriksaan keaslian sertifikat dari kode QR (docs/136). */
export default async function Page({ params }: PageProps<"/sertifikat/[code]">) {
  return <PublicCertificate code={(await params).code} />;
}
