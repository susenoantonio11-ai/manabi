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
