# MANABI JFT Class — Design & Feature Specification

## Brand tokens
- Primary navy: `#172B4D`
- MANABI red: `#C92332`
- Deep red: `#A91B27`
- Soft red: `#FFF0F0`
- White: `#FFFFFF`
- Surface: `#F5F6F8`
- Border: `#E5E7EB`
- Body font: Inter / Noto Sans JP
- Display font: Playfair Display

## Dashboard modules
1. Grammar JFT — 文法
2. Vocabulary JFT — 語彙
3. Reading JFT — 読解
4. Choukai JFT — 聴解
5. Kanji JFT — 漢字

## Per-class persistent utilities
- Back and breadcrumb
- Class / Slide / Materi / Latihan tabs
- Roadmap Kelas hide/unhide toggle
- Peserta
- Chat (existing MANABI Sensei icon)
- Materi
- Tugas
- Tambah Materi (Teacher/Admin/Official only)

## Roadmap toggle specification
Visible state: workspace uses the standard roadmap + lesson-content split. Hidden state: roadmap is removed from the layout and the lesson workspace expands to the available width. The transition should be smooth and must not reserve a blank column.

## Permission rule
The Add Material action is restricted to authenticated Teacher, Admin, and Official roles. Enforce this in frontend routing/UI and backend authorization. Hiding the button alone is not security.

## Kanji stroke order
Use the existing MANABI Kanji stroke-order video implementation. Every stroke-order learning item should load a real video or existing video sequence. A static image is not an acceptable replacement.

## Navigation
Every page must provide a working Back control. Prefer browser history when safe; otherwise route to the correct parent page. Preserve intended query/state when possible.

## Scope
This package is a JFT dashboard and UI implementation starter. Integrate it into the current MANABI repository rather than replacing the platform shell or backend.
