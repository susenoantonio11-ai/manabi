# QA / Acceptance Checklist

## UI/navigation
- [ ] Landing shows Choukai Learning and Choukai Practice.
- [ ] Sidebar/header/Momiji theme match approved Dokkai/ MANABI.
- [ ] Learning filters/search/favorites/history work.
- [ ] Material detail shows source, level, duration, player.
- [ ] Practice selection supports JLPT/JFT and correct levels.
- [ ] Classroom roadmap collapses/expands and progress updates.

## Audio/transcript
- [ ] Upload and existing record/import flow work.
- [ ] Waveform, trim, preview, seek, volume, speed work.
- [ ] Long audio streams without full browser-memory buffering.
- [ ] Manual transcript entry works.
- [ ] PDF import invokes existing scan/extract/OCR and supports correction.
- [ ] Transcript and Hiragana toggles are independent.
- [ ] Timestamp cue seeks correctly.
- [ ] Translation uses existing Language Switcher.
- [ ] TTS is optional; original audio remains accessible.

## Practice
- [ ] Answer choices appear below audio.
- [ ] Questions come from Question Bank.
- [ ] Feedback/explanation follows study/exam mode rules.
- [ ] Exam mode does not leak transcript/key/explanation before submit.
- [ ] Progress, attempts, score, history persist using existing systems.

## Roles/storage
- [ ] Student cannot see authoring controls.
- [ ] Student direct API calls return 403.
- [ ] Teacher/Official/Admin permissions match actual role matrix.
- [ ] Audio/PDF/image binaries stored in S3 Awan VPS.
- [ ] PostgreSQL stores metadata/relations, not large binaries.
- [ ] S3 credentials never reach browser.
- [ ] Media Library and Question Bank sync are idempotent.
- [ ] Partial sync failure is visible and retryable.
- [ ] Draft is private; published content access follows entitlement.

## Regression
- [ ] Existing Choukai audio features still work.
- [ ] Dokkai workflows unaffected.
- [ ] Hiragana hide/show unaffected.
- [ ] Language Switcher unaffected.
- [ ] Media Library and Question Bank unaffected.
- [ ] Content Studio governance and RBAC unaffected.
