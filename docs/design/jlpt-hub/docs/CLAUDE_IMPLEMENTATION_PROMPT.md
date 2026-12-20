# Claude Code — MANABI Integrated JLPT Learning Hub

## Objective
Implement the approved MANABI JLPT dashboard as an integrated exam-preparation hub. The dashboard is a navigation, planning, progress, and evaluation layer over existing MANABI Studio modules. It is NOT a second content-management system and must NOT duplicate Vocabulary, Kanji, Grammar/Bunpou, Reading, or Choukai content.

## Mandatory first step: repository audit
Before changing code:
1. Inspect the existing frontend framework, routing, design tokens, global layout, authentication, roles, API conventions, database schema, and existing modules.
2. Locate the existing Course > JLPT entry and current page implementation.
3. Locate the existing Vocabulary, Kanji, Grammar (文法/Bunpou), Reading (Membaca/読解), Choukai (聴解), Assessment/Mock Exam modules and their routes/data services.
4. Identify existing progress, lesson history, question bank, exam results, notifications, and Manabi Sensei services.
5. Produce a short audit summary and a mapping table from JLPT dashboard elements to existing routes/services before implementation.
6. Do not replace working systems, invent new endpoints, or create duplicate content tables. Reuse established architecture and naming.

## Design reference
Use `assets/MANABI_JLPT_Dashboard_Mockup.png` as the visual reference and `styles/jlpt-dashboard.css` as the scoped styling starting point. Match the composition closely while respecting the existing framework and responsive behavior.

Visual requirements:
- Clean white dashboard; navy typography; restrained Momiji red accents; neutral grey surfaces.
- Professional, compact spacing and aligned cards. Avoid oversized empty areas and decorative icon clutter.
- Keep the existing global sidebar, header, logo, navigation, and global typography intact. Do not redesign or replace them.
- Scope new styles under `.jlpt-page`; do not use broad selectors that affect other MANABI pages.
- Keep card hierarchy and content density close to the PNG. Responsive behavior must work on desktop, tablet, and mobile.

## Main dashboard sections
1. Breadcrumb and JLPT page heading.
2. Exam countdown alert near the top, immediately below the page heading.
3. Overview: selected target level, target exam session/date, and readiness summary.
4. JLPT level selector: N5, N4, N3, N2, N1.
5. Integrated modules for the selected level:
   - Vocabulary (語彙) → existing Vocabulary module.
   - Kanji (漢字) → existing Kanji module.
   - Grammar (文法 / Bunpou) → existing Grammar module. Grammar and Bunpou are the same subject; do not create two modules.
   - Reading (読解) → existing Reading/Membaca module.
   - Choukai (聴解) → existing Choukai module.
   - Mock Exam (模擬試験) → existing Assessment / Exam Center.
6. Competency progress, last learning activity, exercise history, and Manabi Sensei recommendation.

## Integration behavior
- Selecting N5–N1 changes the active level context and filters content through existing module APIs/services using the established level taxonomy.
- Each module card deep-links to the existing module route with the selected JLPT level preserved using the application's existing routing/state pattern.
- Do not copy lessons or question records into a new JLPT database. A single source item must remain the same item in its source module and JLPT context.
- Use existing learner progress, saved history, and assessment results. If a metric is unavailable, show a clear empty state rather than fabricated values.
- Recommendations must be based on available learner performance. Do not present demo percentages as real user data.
- Ensure access control follows existing roles and permissions.

## Exam countdown requirements
- Build the countdown from a configurable exam session record or existing official schedule source, not a hard-coded date.
- Admin/Official must be able to configure or update exam session date, label, and applicable levels using existing admin conventions.
- Display milestone reminders at 30, 14, 7, 3, and 1 day(s) before the configured exam date, subject to the existing notification system and user preferences.
- Calculate remaining days using the user's configured timezone (or the application's standard timezone) and a consistent date-only calculation to avoid off-by-one errors.
- The mockup's “30 days” and “4 July 2027” are sample visual content only. Do not treat them as a confirmed official JLPT schedule. Verify the official date before publishing a real session. If no confirmed date exists, show “Jadwal ujian belum dikonfirmasi” and do not show a fabricated countdown.
- After the date passes, show a completed/past-session state and the next configured session if available.
- “Lihat Rencana Belajar” must navigate to the existing learning roadmap/planning destination. If no such route exists, report this in the audit instead of inventing a dead link.

## Permanent MANABI page requirements — preserve these
Every class/lesson page must continue to support the established global requirements:
- Back button on every page and working browser-history behavior.
- Breadcrumb navigation.
- Add Material visible only to Teacher/Admin/Official roles, respecting existing authorization.
- Participants, Chat, Materials, and Assignments access.
- Manabi Sensei chat uses the approved Manabi Sensei identity/icon asset already in the project; do not substitute a generic chat icon.
- Class Roadmap has a working hide/unhide toggle.
- When the Roadmap is hidden, the learning/class content area expands into the freed space without a blank reserved column.
- Existing learning progress, lesson history, and assessment history remain available.
- Preserve existing audio/video, kanji reading/furigana, and learning interactions where already implemented.
- Do not remove existing features during visual redesign.

These requirements must be added to or preserved in the project's permanent project memory/documentation (for example, the repository's established `AGENTS.md`, project rules, or equivalent persistent project specification). Do not claim they were saved if no such project file is updated. If project memory is maintained elsewhere, identify the exact file/location and update it.

## Implementation quality and acceptance
- Use real existing routes, services, and data; no dead buttons or dummy links.
- No duplicated content tables or copied lesson records.
- No hard-coded learner progress or readiness scores in production.
- Accessible labels, keyboard focus, semantic buttons/links, and responsive layouts.
- Countdown handles missing date, invalid date, timezone, past date, and next-session states.
- Verify the global sidebar/header are visually unchanged.
- Test level switching, module deep links, Back navigation, role-based Add Material, countdown milestones, empty states, and responsive layout.
- Run existing lint, typecheck, unit tests, and relevant integration tests.
- Report changed files, route/data mappings, tests run, known gaps, and any unavailable integration.

## Delivery sequence
1. Audit and mapping.
2. Implement the JLPT dashboard UI using the supplied PNG/CSS.
3. Connect existing module routes and data services.
4. Implement configurable exam countdown and notification integration.
5. Verify permanent page requirements and project documentation.
6. Test and report.

Do not redesign other MANABI pages. Scope this task to the Course > JLPT dashboard and the minimum routing/integration needed to connect existing modules.
