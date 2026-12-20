# MANABI JLPT Integration Workflow

## Product architecture
JLPT is the exam-preparation hub. Existing MANABI Studio modules remain the single source of truth for learning content.

| JLPT dashboard item | Existing MANABI destination | Integration rule |
|---|---|---|
| Vocabulary (語彙) | Vocabulary | Filter by selected JLPT level; reuse existing items |
| Kanji (漢字) | Kanji | Preserve readings, furigana, meanings, and progress |
| Grammar (文法 / Bunpou) | Grammar | One subject/module, not two separate modules |
| Reading (読解) | Membaca / Reading | Filter existing content by level and skill |
| Choukai (聴解) | Choukai | Reuse existing audio, transcript, and exercise content |
| Mock Exam (模擬試験) | Assessment / Exam Center | Use existing exam engine and result records |

## Learner journey
1. Learner opens Course > JLPT.
2. Dashboard loads the learner's selected target level, configured exam session, existing progress, and recent activity.
3. Learner selects N5, N4, N3, N2, or N1.
4. Module cards open the matching existing module with the selected level retained.
5. Learning and practice take place in the source module; progress and history are read from the existing data service.
6. Mock Exam opens the existing Assessment/Exam Center.
7. Dashboard summarizes the learner's existing results and presents evidence-based recommendations.

## Countdown lifecycle
- Admin/Official configures an exam session only after its date has been verified from an official announcement.
- Dashboard computes remaining days from the configured date and application/user timezone.
- Notification milestones: 30, 14, 7, 3, and 1 day(s) before the exam, respecting user preferences and deduplication rules in the existing notification service.
- If there is no verified date, display “Jadwal ujian belum dikonfirmasi”.
- If the session date has passed, show the past-session state and next configured session where available.

## Data and integrity rules
- Do not create a second JLPT content library.
- Do not clone Vocabulary, Kanji, Grammar, Reading, or Choukai lessons.
- Reuse source IDs and existing level tags.
- Do not fabricate progress, scores, readiness, or lesson history.
- A missing metric must render as an explicit empty/unavailable state.
- Treat readiness as an estimate based on available assessment evidence, never as a guarantee of passing.

## UI and permanent requirements
- Preserve global MANABI sidebar, header, logo, navigation, and typography.
- White background, navy text, restrained Momiji-red accents, neutral cards.
- Avoid unnecessary icons and decorative color blocks.
- Back button and breadcrumb on every page.
- Add Material only for Teacher/Admin/Official.
- Participants, Chat (approved Manabi Sensei icon), Materials, Assignments remain available on class pages.
- Roadmap hide/unhide must reflow and expand the main learning area when hidden.
- Preserve progress, history, audio/video, furigana, and existing learning features.

## QA checklist
- [ ] Existing global sidebar/header unchanged.
- [ ] All five levels can be selected.
- [ ] Each module opens the correct existing route and retains level context.
- [ ] No duplicate content records or content tables introduced.
- [ ] Progress and history reflect source-module records.
- [ ] Countdown uses configured verified date, timezone-safe day calculation, and all milestone states.
- [ ] Missing and past exam date states work.
- [ ] Notifications use existing notification service and deduplicate reminders.
- [ ] Role permissions are enforced server-side and in UI.
- [ ] Back, breadcrumb, and class-page permanent features remain functional.
- [ ] Roadmap hide/unhide expands the content region.
- [ ] Desktop/tablet/mobile layouts pass.
- [ ] Lint, typecheck, and relevant tests pass.
