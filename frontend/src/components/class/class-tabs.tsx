"use client";

/**
 * Bagian bersama tab Latihan, Materi, dan Catatan yang ramping (docs/182). Tombol baca (あ, terjemahan, dengar) dan tombol
 * sebelumnya/berikutnya setiap kelas dipasang di ujung baris tab kecil, dan pelajarannya memakai satu kolom isi dan satu kolom sempit.
 */
import { createContext, useContext, type ReactNode } from "react";
import { createPortal } from "react-dom";

/** Tempat tombol di baris tab kecil. undefined = di luar ruang kelas, null = tempatnya belum terpasang. */
export const TabToolsSlot = createContext<HTMLElement | null | undefined>(undefined);

/** Tombol milik isi tab, tampil di ujung kanan baris tab kecil. */
export function TabTools({ children }: { children: ReactNode }) {
  const slot = useContext(TabToolsSlot);
  if (slot === undefined) return <div className="ctb-tools">{children}</div>;
  return slot && createPortal(<div className="ctb-tools">{children}</div>, slot);
}

/** Isi pelajaran di kiri, status dan tombol utamanya di kolom sempit di kanan. */
export function TabColumns({ side, children }: { side: ReactNode; children: ReactNode }) {
  return (
    <div className="ctb-cols">
      <div className="ctb-main">{children}</div>
      <aside className="ctb-side">{side}</aside>
    </div>
  );
}
