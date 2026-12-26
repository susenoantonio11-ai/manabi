"use client";

/** Satu bagian buku kurikulum di dalam Smart Classroom, lengkap dengan suara dan soalnya (docs/143). Isinya sama dengan halaman QR. */
import Link from "next/link";
import { useEffect, useState } from "react";
import { BookOpenText, Pause, Play } from "lucide-react";
import { SourceLink } from "@/components/sources/source-link";
import { VoiceSources } from "@/components/sources/voice-sources";
import { useI18n } from "@/lib/i18n/auth-i18n";
import { mainAction, type BookPart } from "./book-player";
import { useBookPages } from "./curriculum-book";
import { bookPart, bookStyle } from "./curriculum-api";
import { CURRICULUM_PATH } from "./curriculum-data";
import { CURRICULUM_TEXT, type CurriculumText } from "./curriculum-text";
import "./book-lesson.css";

export function BookLesson({ version, id, label }: { version: string; id: string; label: string }) {
  const { locale } = useI18n();
  const T = CURRICULUM_TEXT[locale];
  const key = `${version}/${id}`;
  const [got, setGot] = useState<{ key: string; css: string; part: BookPart } | { key: string; failed: true } | null>(null);
  const [round, setRound] = useState(0);
  useEffect(() => {
    let alive = true;
    Promise.all([bookStyle(version), bookPart(version, id)])
      .then(([css, part]) => alive && setGot({ key, css, part }))
      .catch(() => alive && setGot({ key, failed: true }));
    return () => {
      alive = false;
    };
  }, [version, id, key, round]);
  const now = got?.key === key ? got : null;
  if (!now) return <p role="status">{T.loading}</p>;
  if ("failed" in now)
    return (
      <div role="alert">
        <p>{T.failed}</p>
        <button type="button" className="mcl-outline-btn" onClick={() => setRound((n) => n + 1)}>
          {T.retry}
        </button>
      </div>
    );
  return <Lesson key={key} T={T} css={now.css} part={now.part} version={version} id={id} label={label} />;
}

function Lesson({ T, css, part, version, id, label }: { T: CurriculumText; css: string; part: BookPart; version: string; id: string; label: string }) {
  const { host, audio, player, playing, note, slow, setSlow } = useBookPages(css, part, version, label);
  const action = mainAction(part);
  return (
    <section className="bkl" aria-label={label} data-testid="book-lesson" data-section={id}>
      <div className="bkl-bar" role="group" aria-label={T.player}>
        {action && (
          <button type="button" className="is-main" onClick={() => (playing ? player.current?.stop() : void player.current?.main())} data-testid="book-lesson-play">
            {playing ? <Pause aria-hidden /> : <Play aria-hidden />}
            {playing ? T.stop : T.play[action]}
          </button>
        )}
        {part.day > 0 && (
          <button type="button" aria-pressed={slow} onClick={() => setSlow(!slow)}>
            {T.slow}
          </button>
        )}
        <Link href={`${CURRICULUM_PATH}#${id}`} target="_blank">
          <BookOpenText aria-hidden /> {T.openPage}
        </Link>
        {note && <p role="status">{T.notes[note]}</p>}
      </div>
      <div ref={host} className="bkl-host" data-testid="book-lesson-pages" data-collect-shadow />
      <p className="bkl-credit">
        {T.rights} <VoiceSources machine /> <SourceLink />
      </p>
      <audio ref={audio} preload="auto" />
    </section>
  );
}
