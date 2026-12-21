# Design code map — one screen at a time

| Urutan | Screen | Component boundary | Behaviour |
|---|---|---|---|
| 1 | Landing | `ChoukaiLandingPage` | route to Learning / Practice |
| 2 | Learning list | `ChoukaiLibraryPage`, `MaterialFilters`, `MaterialCard` | source + JLPT filters, search, favorites |
| 3 | Material detail | `ChoukaiMaterialDetail`, `ChoukaiAudioPlayer`, `TranscriptPanel` | audio, cues, transcript, translation, vocabulary |
| 4 | Practice selection | `ChoukaiPracticeSelect` | JLPT/JFT and level selection |
| 5 | Classroom | `ChoukaiClassroom`, `ClassRoadmap`, `ListeningQuestion` | collapse roadmap, audio, answers below |
| 6 | Teacher form | `ChoukaiMaterialWizard` | metadata/audio/transcript/questions/review |
| 7 | AI tutor | `ManabiSenseiPanel` | contextual explanation and Q&A |

Nama komponen di atas adalah batas desain yang diusulkan, bukan klaim bahwa komponen tersebut sudah ada. Petakan ke nama komponen aktual setelah audit repository. Reuse audio, PDF/OCR, editor, auth, translation, Question Bank, dan Media Library existing.
