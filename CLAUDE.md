# MANABI – permanent project rules

Read these before changing any page. They are user-approved and apply to all existing and future pages.

- `docs/design/introduce-to-japanese/docs/MANABI_PROJECT_MEMORY.md` – permanent decisions (scope, visual language, Back Button Standard, text color rule).
- `docs/design/introduce-to-japanese/docs/MANABI_CLASS_FEATURE_STANDARD.md` – shared class shell for every class page.
- `docs/design/introduce-to-japanese/docs/MANABI_ROLE_PERMISSION_SPEC.md` – roles, enforced server-side.
- `docs/design/introduce-to-japanese/docs/MANABI_STROKE_ORDER_VIDEO_SPEC.md` – stroke-order playback rules.

Summary:
1. All font colors are black. No red text on any page; red is a non-text accent only.
2. Every class page uses `frontend/src/components/class/class-shell.tsx`: Back button (router back, fallback to the parent course), breadcrumbs, progress, Roadmap Kelas with Hide/Unhide (content expands, no blank column), tabs Class/Slide/Materi/Latihan, tools Peserta, Chat (official MANABI Sensei asset), Materi, Tugas, and Tambah Materi for admins only.
3. Stroke order for Hiragana, Katakana and Kanji reuses the existing StrokeOrder player (`components/cards/stroke-order.tsx`, KanjiVG data). Missing data shows an "unavailable" state, never a fake.
4. Keep the AI worker and the approved campus scenery (`public/portal/campus-winter.webp`). Official MANABI emblem (user decision 2026-12-20, replaces the maple + gold wheat emblem of PR 109): the OLD red rounded square with a white momiji leaf and 学び, `frontend/public/brand/manabi-mark.svg`, used through `ManabiMark`/`ManabiLogo` (`components/brand/manabi-logo.tsx`) and the old favicon/PWA icon set. Never bring back `manabi-emblem.webp` (removed) and never redraw the emblem.
5. Reply to the user in Indonesian. Never print secrets or env file contents.
6. JFT Class (`/course/jft`, docs/45) follows the same class shell; its curriculum lives in `frontend/src/lib/jft-curriculum.ts`.
7. Official Manabi Sensei icon (user-approved 2026-12-20, kit `docs/design/why-manabi-refresh`): the robot in a kimono holding a red MANABI book with both hands and raising a finger. Files: `frontend/public/brand/manabi-sensei-holding-book.webp` (full figure, transparent) and `frontend/public/brand/manabi-sensei-holding-book-icon.webp` (square head + book, for avatars, Chat buttons, small icons). Always import the paths from `MANABI_SENSEI` in `frontend/src/lib/brand-assets.ts`; never hardcode them, never redraw the mascot, never bring back the old finger-only robot (`manabi-sensei-robot.webp`, removed).
8. No sakura (cherry blossom) ornaments in new or touched UI; use momiji (maple) only. The approved campus photo stays as is.
9. Sidebar (user-approved 2026-12-20, kit `docs/design/sidebar-refresh`): white background, black text, no icons on items, very light grey dividers, red only as a thin accent (active item left border + soft tint), no leaf ornaments. Header lockup (sidebar only, 2026-12-20): official emblem | thin divider | MANABI serif caps with wide letter-spacing, then small English tagline "Beyond Japanese, Beyond Boundaries." and an even smaller Japanese line 日本語のその先へ、もっと広い世界へ。. Section headings small uppercase dark grey. Sections Learning, Academic, Tsunagu as headings; Manabi Studio (Course, Vocabulary, Kanji, Grammar, Choukai, Membaca 読解) and Assessment collapse. Labels follow the EN/ID/JA switcher. Component `frontend/src/components/layout/sidebar-nav.tsx`, styles `.mnb-sb-*` in globals.css.
10. JLPT Hub (`/course/jlpt`, docs/46) is a navigation/progress layer over the existing modules; never copy content into it. Countdown only from the date the learner picks freely on the calendar (no admin schedule, user decision 2026-12-20), otherwise "Tanggal ujian belum diatur". Never show mockup sample numbers.
