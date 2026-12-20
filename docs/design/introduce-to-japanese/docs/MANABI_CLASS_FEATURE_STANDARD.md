# MANABI Class Feature Standard

## Shared class shell
Every class page uses a shared layout containing:
- Back button
- Breadcrumbs and class header
- Lesson progress
- Optional Roadmap Kelas panel
- Class / Slide / Materi / Latihan tabs
- Main learning content
- Persistent quick tools: Peserta, Chat, Materi, Tugas
- Role-gated Tambah Materi action

## Roadmap
Visible by default where appropriate. Hide removes the entire roadmap column and expands the learning content. Unhide restores it without losing the current selection.

Roadmap per source (user rule 2026-12-21, docs/51): list each source material (e.g. `N1.000001`) as one collapsible entry that opens to show its content (readings or lessons, then questions). Never a long flat list of every question. Only the current source is open by default. Use `RoadmapSource` from `components/class/roadmap-source.tsx`.

## Tambah Materi
Visible only to Teacher, Admin, and Official. Enforce authorization in frontend and backend. Support drafts, publishing, editing, and permitted uploads.

## Peserta
Show class participants and roles according to privacy permissions.

## Chat
Use the existing official MANABI Sensei icon asset. Connect to existing class chat and AI Tutor services where configured.

## Materi
Show published class resources such as PDF, slides, audio, video, and reading materials.

## Tugas
Show assignment instructions, deadlines, submissions, statuses, grading, and feedback.

## Back navigation
Every class page and class-level subpage has a functioning Back button. Use router-aware navigation and preserve state where supported.
