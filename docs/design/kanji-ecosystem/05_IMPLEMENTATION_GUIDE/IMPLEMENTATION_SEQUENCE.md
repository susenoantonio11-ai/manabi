# Implementation Sequence

1. Audit repository and capture existing Kanji routes/components.
2. Identify and test the current Kanji stroke-order video feature before any edits.
3. Map existing roles and server-side authorization.
4. Reuse shared Class layout, roadmap collapse, right panel, toolbar, language switcher, furigana toggle, Audio Reader, and Manabi-sensei.
5. Implement Kanji Hub.
6. Implement Kanji Learning Class and verify stroke-order video.
7. Implement Kanji Practice Class with JLPT N5–N1/JFT filters and existing Question Bank.
8. Add role-gated `+ Tambah Materi` to both Learning and Practice class toolbars.
9. Implement the shared add-material workflow and S3/Media Library/Question Bank integrations.
10. Run security and regression tests across Hiragana, Dokkai, Choukai, Grammar, and Kanji.

Do not deploy or change VPS infrastructure until the user approves the audited plan.
