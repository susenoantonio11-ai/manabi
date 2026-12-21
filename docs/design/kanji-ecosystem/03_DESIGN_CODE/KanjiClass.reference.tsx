import React from "react";

/**
 * MANABI Kanji class UI reference.
 * Adapt names/props to existing MANABI components; this is a design reference,
 * not a replacement for current data fetching, auth, video, or Question Bank logic.
 */
type Role = "student" | "teacher" | "official" | "admin";
type Props = {
  role: Role;
  mode: "learning" | "practice";
  roadmapOpen: boolean;
  onToggleRoadmap: () => void;
  onAddMaterial: () => void;
};

export function KanjiClassToolbar({
  role, mode, roadmapOpen, onToggleRoadmap, onAddMaterial
}: Props) {
  const canManage = role === "teacher" || role === "official" || role === "admin";
  return (
    <header className="manabi-class-toolbar">
      <button type="button" onClick={onToggleRoadmap} aria-expanded={roadmapOpen}>
        {roadmapOpen ? "Sembunyikan Roadmap" : "Tampilkan Roadmap"}
      </button>
      <nav aria-label="Navigasi kelas">
        <button>Class</button><button>Slide</button><button>Materi</button>
        <button>{mode === "practice" ? "Pembahasan" : "Latihan"}</button>
      </nav>
      {canManage && (
        <button className="manabi-primary" type="button" onClick={onAddMaterial}>
          + Tambah Materi
        </button>
      )}
    </header>
  );
}

export function KanjiLessonSections() {
  return (
    <main className="kanji-lesson-grid">
      <section className="kanji-stroke-video">
        <h2>Video Cara Penulisan Kanji</h2>
        {/* Mount the existing MANABI stroke-order video/player component here. */}
        <div data-component="ExistingKanjiStrokeOrderPlayer" />
      </section>
      <section><h2>Informasi Kanji</h2><p>Onyomi · Kunyomi · Arti · Radical · Jumlah goresan</p></section>
      <section><h2>Contoh Kosakata</h2><p>Gunakan data kosakata dari sumber existing.</p></section>
    </main>
  );
}
