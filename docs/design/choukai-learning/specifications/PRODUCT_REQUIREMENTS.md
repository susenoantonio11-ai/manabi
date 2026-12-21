# Product Requirements

## Positioning
Choukai Learning (聴解) adalah pusat pembelajaran listening praktis untuk komunikasi, kehidupan sehari-hari, dan lingkungan kerja. Bukan pusat simulasi JLPT.

## Kategori
1. Daily Conversation (日常会話): salam, perkenalan, keluarga, hobi, belanja, restoran, membuat janji.
2. Situational Listening (場面別聴解): stasiun, rumah sakit, minimarket, sekolah, kantor pos, transportasi, layanan publik.
3. Workplace Japanese (職場の日本語): instruksi kerja, briefing, meminta bantuan, keselamatan, jadwal, komunikasi kerja.
4. Video Listening (動画聴解): video percakapan, demonstrasi, pengumuman, situasi nyata, budaya.
5. Practical Japanese (実用日本語): bahasa untuk kehidupan sehari-hari, tempat tinggal, administrasi, belanja, layanan.
6. Listening Practice (聴解練習): latihan pemahaman audio/video non-JLPT.

## Mapping awal ke Course Introduce to Japanese
Course: Introduce to Japanese.
Contoh module: Japanese Basics & Everyday Communication (gunakan module aktual jika namanya berbeda).
Topik lesson: あいさつ (Greetings), 自己紹介 (Self-introduction), 趣味 (Hobbies), 時間・予定 (Time and plans), 買い物 (Shopping), レストラン (Restaurant), 道を聞く (Asking directions).
Claude wajib menemukan ID course/module/lesson aktual dari repository/database/API. Jangan mengarang ID atau membuat duplikasi. Teacher/Official meninjau kecocokan sebelum publish.

## Paket lesson universal
Title, description, objectives, category, destination course/module/lesson, level, duration, audio/video asset, transcript Jepang, furigana, terjemahan Indonesia, vocabulary, timestamps/segments, comprehension questions, answer key, explanation, source/license/attribution, publication status, version.

## Learner experience
Filter kategori/course/level/durasi/media; player audio/video; speed and repeat if supported; transcript/translation reveal by teacher setting; vocabulary; comprehension exercise; progress/resume. Student tidak memperoleh direct source-file download URL.

## Teacher/Official workflow
Create/import → classify → map destination → existing processing → edit transcript/segments → add vocabulary/questions → rights validation → preview → publish.
