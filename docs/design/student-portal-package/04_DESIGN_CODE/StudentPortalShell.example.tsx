import React from "react";
import "./student-portal.css";

const navigation = [
  { label: "Dashboard", icon: "house", href: "/dashboard" },
  { label: "About MANABI", icon: "info", href: "/about-manabi" },
  { label: "Program", icon: "layers", href: "/program" },
  { label: "Learning", icon: "book-open", children: [
    { label: "Student Portal", href: "/student-portal" },
    { label: "Manabi Studio", href: "/manabi-studio", children: [
      { label: "Course", href: "/manabi-studio/course" },
      { label: "Vocabulary", href: "/manabi-studio/vocabulary" },
      { label: "Kanji", href: "/manabi-studio/kanji" },
      { label: "Grammar", href: "/manabi-studio/grammar" },
      { label: "Choukai", href: "/manabi-studio/choukai" },
    ] },
  ] },
  { label: "Academic", icon: "graduation-cap", children: [
    { label: "Assessment", href: "/assessment", children: [
      { label: "Exam Class", href: "/assessment/exam-class" },
      { label: "Mock Exam Center", href: "/assessment/mock-exam-center" },
    ] },
    { label: "My Journey", href: "/my-journey" },
    { label: "Information", href: "/information" },
    { label: "Question Bank", href: "/question-bank" },
    { label: "Library Studio", href: "/library-studio" },
  ] },
  { label: "Tsunagu", icon: "users-round", children: [
    { label: "Sensei", href: "/tsunagu/sensei" },
    { label: "Students", href: "/tsunagu/students" },
    { label: "マナビ 先生", href: "/manabi-sensei", icon: "bot", badge: "AI" },
  ] },
  { label: "Setting", icon: "settings", href: "/settings" },
];

/** Example only: replace Link/Icon/Logo with the project's existing components. */
export function StudentPortalShell({ children }: { children: React.ReactNode }) {
  return <div className="manabi-app">
    <header className="manabi-header">
      <a className="brand" href="/student-portal" aria-label="MANABI Student Portal">
        <img src="/assets/manabi-logo.svg" alt="MANABI" />
        <span className="brand-copy"><strong>MANABI</strong><em>Beyond Japanese, Beyond Boundaries.</em><small>日本語のその先へ、もっと広い世界へ。</small></span>
      </a>
      <nav className="header-actions" aria-label="Utility navigation">
        <button aria-label="Search">⌕</button><button aria-label="Notifications">♧</button>
        <button aria-label="Language selector">◎ Bahasa Indonesia</button>
        <a className="login-pill" href="/login">Masuk / Daftar</a>
      </nav>
    </header>
    <div className="campus-banner" role="img" aria-label="Kampus MANABI dengan Gunung Fuji, pohon Momiji, dan prasasti batu 学び日本語学校" />
    <div className="portal-layout">
      <aside className="sidebar" aria-label="Main navigation">
        {/* Render navigation with the existing router and icon library. Do not flatten nested items. */}
        <pre className="navigation-contract">{navigation.map(item => item.label).join(" · ")}</pre>
      </aside>
      <main className="portal-content">{children}</main>
    </div>
  </div>;
}
