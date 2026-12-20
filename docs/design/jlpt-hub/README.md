# MANABI Integrated JLPT Learning Hub — Design & Integration Package

## Contents
- `assets/MANABI_JLPT_Dashboard_Mockup.png` — approved dashboard visual reference (1672 × 941).
- `styles/jlpt-dashboard.css` — scoped responsive CSS starter for the JLPT content area.
- `docs/CLAUDE_IMPLEMENTATION_PROMPT.md` — complete Claude Code implementation instructions.
- `docs/INTEGRATION_WORKFLOW.md` — module mapping, learner flow, countdown lifecycle, and QA checklist.

## Important schedule note
The mockup uses “30 Hari Lagi” and “4 Juli 2027” as illustrative visual content. The date is not asserted to be an official JLPT session date. Production must use a verified, configurable exam session date. If no verified date is available, show “Jadwal ujian belum dikonfirmasi”.

## Implementation boundary
Only redesign Course > JLPT dashboard and the minimum routing/integration required. Preserve the existing MANABI global sidebar/header and all previously agreed permanent class-page features. Existing Vocabulary, Kanji, Grammar/Bunpou, Reading, Choukai, and Assessment modules remain the single source of truth.

## Suggested use
1. Give this ZIP to Claude Code with access to the MANABI repository.
2. Ask Claude to read `docs/CLAUDE_IMPLEMENTATION_PROMPT.md` first.
3. Require a repository audit and route/data mapping before edits.
4. Use the PNG as the visual reference and CSS as a scoped starting point, adapting to the existing stack.
5. Review the QA checklist and implementation report before accepting changes.
