import type { Metadata } from "next";
import { SmartRoomPage } from "@/components/class/smart-room/smart-room-page";

export const metadata: Metadata = {
  title: "Smart Classroom",
  description: "Pintu masuk Smart Classroom MANABI. Pilih kelas dan levelmu, lalu belajar lewat video Sensei, materi, latihan, dan catatan.",
};

/** Bisa dibuka tamu (docs/225). Belajarnya tetap di kelas masing-masing. */
export default function Page() {
  return <SmartRoomPage />;
}
