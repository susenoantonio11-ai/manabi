# Claude Implementation Prompt — MANABI JFT Class

You are the senior frontend engineer for the existing MANABI learning platform. Implement the approved JFT Class dashboard redesign using the supplied assets and source files. This is a focused JFT Class implementation; do not redesign or disturb the global MANABI header, sidebar, logo, typography system, navigation structure, or other existing course pages.

## Required visual fidelity
- Treat `assets/MANABI_JFT_Complete_Design_Board.png` as the visual reference. Reproduce the JFT dashboard hierarchy, spacing, proportions, card style, color system, and content order as closely as possible.
- Use the five supplied card images individually: Grammar, Vocabulary, Reading, Choukai, and Kanji. Do not substitute unrelated stock imagery.
- The hero scenery should show the MANABI Japanese Language School building, the carved school name, Mount Fuji, and Japanese momiji. Use the supplied `jft-school-scenery.png` as the visual reference/placeholder. If the production repository already contains the approved full-resolution school scenery asset, use that asset instead.
- Preserve the white dashboard surface, MANABI red/momiji accents, and deep navy headings. Avoid high-contrast neon colors, heavy gradients, or oversized empty spaces.

## Dashboard content and order
1. Global header and existing MANABI sidebar (reuse current components; do not duplicate them).
2. Back button and breadcrumb. Back must work and return to the previous page or the JFT parent route.
3. JFT-Basic Course hero, Japanese subtitle `国際交流基金日本語基礎テスト対策`, English subtitle, and Indonesian description.
4. Summary strip: learning progress, total modules, total meetings, estimated completion.
5. Five focus cards in this order: Grammar JFT (文法), Vocabulary JFT (語彙), Reading JFT (読解), Choukai JFT (聴解), Kanji JFT (漢字). Each card shows short description, supplied image, progress bar, and functional start button.
6. Bottom row: JFT Mock Examination, Recent Learning Activity, and JFT Targets.

## Class page standard (apply to all five categories)
Every class page must include a visible Back button and breadcrumb. Keep the established class workspace structure: Class, Slide, Materi, Latihan; collapsible Roadmap Kelas; and the persistent class utilities Peserta, Chat, Materi, and Tugas. The `Tambah Materi` action must be visible only to Teacher/Admin/Official roles. Use the existing patented MANABI Sensei icon/mascot for Chat; do not create a replacement mascot.

## Roadmap behavior
Provide a real hide/unhide toggle. When hidden, remove the roadmap column from layout and let the class workspace expand into the freed width; do not leave an empty column or blank gap. When shown, restore the original two-column layout. Persist the user's preference if the application already has a preference mechanism.

## Learning interactions
- Grammar: lesson explanations, examples, exercises, answer review.
- Vocabulary: thematic vocabulary, Japanese reading, Indonesian/English meaning, examples, audio where available, memorization and quiz.
- Reading: short practical texts, notices, messages, questions, explanations.
- Choukai: audio playback, transcript, replay, speed controls, questions, answer explanations.
- Kanji: kanji meaning/readings and stroke-order VIDEO. Reuse the existing MANABI Kanji stroke-order video component; never replace it with static step images.
- All card and utility buttons must connect to real routes/actions. Do not leave `alert()` placeholders in production.

## Engineering constraints
- First inspect the existing repository and reuse its framework, routing, design tokens, components, auth, and data models. Do not create a second app shell.
- Keep all CSS scoped to JFT Class (for example `.jft-course-*`) to avoid changing Introduce to Japanese, JLPT, JFT class workspaces, or global navigation.
- Make the page responsive for desktop, tablet, and mobile.
- Preserve accessibility: semantic headings, keyboard-operable controls, visible focus states, alt text, and appropriate contrast.
- Do not invent backend data. Use existing APIs and show an honest empty/loading state when data is unavailable.
- Respect role-based access and the existing Teacher/Admin/Official permissions.
- Do not overwrite unrelated files. Provide a concise summary of changed files and any required environment variables or API dependencies.

## Acceptance checklist
- Dashboard visually matches the supplied reference board.
- Five cards appear in the exact approved order and use their matching image assets.
- Header and sidebar remain unchanged.
- Every class page has a working Back button.
- Roadmap hide/unhide expands the workspace without a blank gap.
- Teacher/Admin/Official-only Add Material control is enforced by authorization, not merely hidden by CSS.
- Kanji stroke order uses the existing video feature.
- Chat uses the existing MANABI Sensei icon.
- No placeholder alert actions remain in production.
