import React from "react";
export type ChoukaiLevel = "N5"|"N4"|"N3"|"N2"|"N1";
export type ExamTrack = "JLPT"|"JFT";

/* Reference components only: map to the repository's actual design system. */
export function ChoukaiLanding(){
 return <main className="manabi-choukai">
  <header className="hero panel"><p className="eyebrow">LISTENING COMPREHENSION</p>
   <h1 className="page-title">Choukai (聴解) – Listening Studio</h1>
   <p>Latihan menyimak bahasa Jepang melalui berita, percakapan, pengumuman, dan situasi sehari-hari.</p>
  </header>
  <section className="feature-grid">
   <article className="panel"><h2>Choukai Learning</h2><p>Materi audio autentik, transkrip, kosakata, dan terjemahan.</p><a href="/learning-center/choukai/learning">Masuk ke Choukai Learning</a></article>
   <article className="panel"><h2>Choukai Practice</h2><p>Latihan soal JLPT/JFT, pembahasan, dan evaluasi.</p><a href="/learning-center/choukai/practice">Mulai Latihan</a></article>
  </section>
 </main>;
}
export function TranscriptVisibilityControl({visible,onChange}:{visible:boolean;onChange:(v:boolean)=>void}){
 return <button type="button" aria-pressed={visible} onClick={()=>onChange(!visible)}>{visible?"Sembunyikan Transkrip":"Tampilkan Transkrip"}</button>;
}
export function HiraganaVisibilityControl({visible,onChange}:{visible:boolean;onChange:(v:boolean)=>void}){
 return <button type="button" aria-pressed={visible} onClick={()=>onChange(!visible)}>{visible?"Sembunyikan Hiragana":"Tampilkan Hiragana"}</button>;
}
/* Integrate existing audio player, transcript editor, PDF/OCR, Question Bank,
   Media Library, translation, furigana and Manabi-sensei services. */
