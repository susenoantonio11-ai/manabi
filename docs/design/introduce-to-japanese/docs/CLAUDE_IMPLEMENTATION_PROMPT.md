# Claude Code – Implementation Prompt

Implement the approved MANABI Introduce to Japanese main dashboard redesign using this package as the visual and interaction specification.

## Scope lock
Redesign ONLY the main Introduce to Japanese dashboard and reusable class-level components. Do not redesign global header, global sidebar, portal dashboard, or unrelated program pages.

## Mandatory audit before coding
1. Inspect project structure, routes, current class layout, CSS tokens, and component conventions.
2. Find and inspect the existing Kanji stroke-order video component and media model.
3. Find the official MANABI Sensei mascot/icon asset.
4. Find the existing authentication and role permission system.
5. Find existing navigation/back behavior and router conventions.
6. Identify exact approved scenery asset if already in the repository.

Do not create duplicates when an existing implementation can be reused.

## Required implementation
- Match the approved design and this package's color/spacing hierarchy.
- Implement Roadmap Hide/Unhide. When hidden, expand Class content; leave no blank column.
- Every class page and class-level subpage must have a functioning Back button near the top, consistent with breadcrumbs.
- Every class page must have Tambah Materi (Teacher/Admin/Official only), Peserta, Chat, Materi, and Tugas.
- Chat must use the existing official MANABI Sensei icon asset.
- Hiragana, Katakana, and Kanji stroke order must use actual video playback, reusing the existing Kanji video architecture.
- Enforce role checks server-side, not only by hiding frontend controls.
- Keep current selected module/lesson and relevant state when toggling roadmap or navigating back where supported.

## Project memory
Read and update:
- `docs/MANABI_PROJECT_MEMORY.md`
- `docs/MANABI_CLASS_FEATURE_STANDARD.md`
- `docs/MANABI_ROLE_PERMISSION_SPEC.md`
- `docs/MANABI_STROKE_ORDER_VIDEO_SPEC.md`

Update the root `CLAUDE.md` to reference these files and summarize the permanent rules. Do not overwrite unrelated existing project instructions.

## Assets
Use the exact approved school background and official MANABI Sensei asset already in the repository. Do not invent replacements. If absent, report the missing asset and keep the asset path configurable.

## Verification
Test:
- Back button on every class page and class subpage.
- Roadmap hide/unhide and responsive expansion.
- All five permanent class tools.
- Role visibility and backend authorization.
- Video playback integration.
- No regressions in unrelated pages.

## Final report
List files changed, components reused, tests performed, missing assets/integrations, and confirm that project memory documentation was updated.
