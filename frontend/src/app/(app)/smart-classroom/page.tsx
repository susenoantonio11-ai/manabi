import type { Metadata } from "next";
import { SmartRoomPage } from "@/components/class/smart-room/smart-room-page";

export const metadata: Metadata = {
  title: "Smart Classroom",
  description: "Kelas bahasa Jepang di MANABI yang bisa kamu ajak bicara: papan interaktif, Sensei yang menjawab dan bertanya, serta subtitle dan kamus dalam 12 bahasa.",
};

/** Bisa dibuka tamu (docs/152). Belajarnya tetap di kelas masing-masing. */
export default function Page() {
  return <SmartRoomPage />;
}
