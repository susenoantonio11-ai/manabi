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
4. Keep the AI worker, the new MANABI maple emblem, and the approved campus scenery (`public/portal/campus-winter.webp`).
5. Reply to the user in Indonesian. Never print secrets or env file contents.
6. JFT Class (`/course/jft`, docs/45) follows the same class shell; its curriculum lives in `frontend/src/lib/jft-curriculum.ts`.
7. Official Manabi Sensei icon (user-approved 2026-12-20, kit `docs/design/why-manabi-refresh`): the robot in a kimono holding a red MANABI book with both hands and raising a finger. Files: `frontend/public/brand/manabi-sensei-holding-book.webp` (full figure, transparent) and `frontend/public/brand/manabi-sensei-holding-book-icon.webp` (square head + book, for avatars, Chat buttons, small icons). Always import the paths from `MANABI_SENSEI` in `frontend/src/lib/brand-assets.ts`; never hardcode them, never redraw the mascot, never bring back the old finger-only robot (`manabi-sensei-robot.webp`, removed).
8. No sakura (cherry blossom) ornaments in new or touched UI; use momiji (maple) only. The approved campus photo stays as is.
