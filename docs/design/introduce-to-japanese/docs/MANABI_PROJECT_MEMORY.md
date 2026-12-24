# MANABI Project Memory – Permanent Decisions

Status: User-approved requirements; apply to future implementation unless the user explicitly changes them.

## Approved scope
- The current redesign scope is ONLY the main dashboard page of Introduce to Japanese and reusable class-level components.
- Do not redesign unrelated MANABI pages or change global sidebar/header without explicit authorization.
- Keep the approved MANABI visual language: clean white dashboard, navy headings, MANABI red accents, soft gray surfaces, restrained borders and shadows.
- Keep the approved Japanese school scenery: school building, Mount Fuji, snow, momiji, and the MANABI JAPANESE LANGUAGE SCHOOL name engraved on the stone monument. Use the exact approved image asset when available.

## Permanent class-level features
Every class page must include:
1. Tambah Materi (Teacher/Admin/Official only)
2. Peserta
3. Chat using the existing official MANABI Sensei asset
4. Materi
5. Tugas

These must be reusable class-level components, not one-off features for Hiragana.

## Roadmap behavior
- Roadmap Kelas supports Hide/Unhide.
- When hidden, the main Class content expands to use the freed width; no blank column remains.
- When shown again, restore the roadmap and preserve selected module/lesson state where possible.

## Stroke-order media
- Hiragana, Katakana, and Kanji writing-order demonstrations must use actual video playback.
- Reuse the existing Kanji stroke-order video implementation and data architecture.
- Do not substitute static images or decorative overlays for video.

## Back Button Standard (NEW – mandatory)
- Every class page and every class-level subpage must include a clearly visible Back button.
- Place it consistently near the top of the page, before or alongside breadcrumb navigation.
- It must navigate to the actual previous logical page/route. Prefer router navigation or browser history when appropriate, with a safe fallback to the parent class/course route.
- Do not use a dead button or a placeholder action.
- Preserve relevant navigation state when returning where the application supports it.
- This requirement applies to all existing and future class pages, including Introduce to Japanese, JFT, JLPT, Intermediate Japanese, Advanced Japanese, Kanji, Vocabulary, Grammar, Dokkai, and Choukai class experiences.
- Add the Back Button Standard to shared class layout components so it is implemented once and reused everywhere.

## Persistence
Keep these requirements in this file and reference them from the root `CLAUDE.md`. Update this file when the user approves new permanent project standards.

## Text Color Rule (NEW – mandatory, antonio 2026-12-20)
- Every font color on every MANABI page is black (`var(--manabi-ink)`, #111111; light text in dark mode for readability).
- No red text anywhere. Red is only a non-text accent: borders, indicators, icons, progress bars, button fills.
- Implemented globally in `frontend/src/app/globals.css` (section "Aturan permanen MANABI").

## Official Manabi Sensei icon (NEW – mandatory, antonio 2026-12-20)
- The official Manabi Sensei icon is the robot in a red-cream kimono holding a red MANABI book with both hands and raising a finger (kit `docs/design/why-manabi-refresh`).
- Assets: `frontend/public/brand/manabi-sensei-holding-book.webp` (full figure) and `frontend/public/brand/manabi-sensei-holding-book-icon.webp` (square icon). Use them through `MANABI_SENSEI` in `frontend/src/lib/brand-assets.ts` on every page (Why MANABI card, class Chat tool, avatars, future chat entries).
- The old finger-only robot is retired. Do not redraw the mascot.
- No sakura decoration on touched UI; momiji only.
- 2026-12-23 (replaces all earlier emblem decisions): official MANABI emblem = red rounded square with a white maple leaf (`public/brand/manabi-maple.svg`), black MANABI wordmark, Japanese tagline only. See `docs/74-lambang-dan-tagline-baru.md`.
- 2026-12-25 (replaces the 2026-12-23 emblem, wordmark and tagline stay): official emblem = Daun MANABI, a white leaf growing from an open book on a red rounded square (`public/brand/manabi-daun.svg`). See `docs/108-lambang-daun-manabi.md`.
- 2026-12-20 (docs/47): FIXED scene banner template for every page with scenery = `SceneBanner` (title left, right half of the official autumn campus `public/portal/campus-momiji.webp` with the school building and momiji, crop `campus-momiji-school.webp`). The winter/sakura panorama is retired.
- 2026-12-20: layouts must be precise, never tilted or misaligned, especially top panels (shared 1rem grid, equal card heights, shared baselines).
- 2026-12-20: the header has no tagline next to the search; the tagline lives only inside the logo lockup.
- 2026-12-20 21:27 WIB (docs/47, replaces the earlier banner note): the scene banner uses `public/portal/campus-autumn-school.webp` ("Autumn at Manabi Japanese School") and reaches the top of the screen behind a transparent header; no separate white top panel.
