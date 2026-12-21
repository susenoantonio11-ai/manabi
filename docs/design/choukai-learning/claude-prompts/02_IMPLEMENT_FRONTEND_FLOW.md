# Claude Prompt 02 — Implement Choukai

Only proceed after audit approval.

Build Choukai Learning as a practical Japanese listening center. Completely exclude JLPT Listening; it belongs to MANABI's separate JLPT area.

Use six categories: Daily Conversation, Situational Listening, Workplace Japanese, Video Listening, Practical Japanese, Listening Practice.

Use the existing MANABI shell and visual system: sidebar, header, logo, typography, momiji palette, component patterns. Follow the provided mockup. Use original illustrations or assets with verified rights, never stock/model photos without rights. Include hero, category cards, filters, continue learning, recommendations, recent activity/progress. Detail lesson: objectives, audio/video player, transcript, furigana, Indonesian translation, vocabulary, segments/chapters, comprehension exercises and explanations.

Map suitable beginner listening content to the actual `Introduce to Japanese` course/module/lesson records discovered in audit. Do not invent IDs or duplicate content.

Preserve backend, AI Worker, extraction, transcription, segmentation, queue, callback, storage, API, and document-import backend. Replace only old frontend import presentation/entry flow after verifying existing backend calls remain reachable. Reuse contracts. Do not change schema or backend unless separately approved.

Security: Teacher/Official management only within existing scope. Student cannot upload/edit/delete/publish/download/export or access Question Bank/Media Library/direct storage URLs. Backend enforcement must remain.

Test audio/video paths and existing workflows. Report exact files changed, tests and screenshots. Do not deploy without approval.
