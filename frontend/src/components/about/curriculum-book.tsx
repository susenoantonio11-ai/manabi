"use client";

/**
 * Buku kurikulum di halaman Kurikulum (docs/139): satu bagian per layar, pemutar tetap di bawah. Judul bagian selalu tampil walau
 * isinya terkunci, supaya yang memindai QR tahu bahwa ia sudah di tempat yang benar.
 */
import Link from "next/link";
import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { ChevronLeft, ChevronRight, List, Pause, Play } from "lucide-react";
import { useAuth } from "@/components/auth/auth-provider";
import { useStudyPresence } from "@/components/my-learning/presence";
import { SourceLink } from "@/components/sources/source-link";
import { VoiceSources } from "@/components/sources/voice-sources";
import { fill } from "@/components/course/jlpt-text";
import { ApiError } from "@/lib/api";
import { PROGRAMS_HREF } from "@/lib/course-labels";
import { studentLoginHref } from "@/lib/student-login";
import { BookPlayer, mainAction, type BookPart, type PlayerNote } from "./book-player";
import { BookQuiz } from "./book-quiz";
import { bookPart, bookSound, bookStyle, type CurriculumInfo } from "./curriculum-api";
import { CURRICULUM_PATH, type Book, type Group, type Section } from "./curriculum-data";
import { sectionLabel } from "./curriculum-page";
import type { CurriculumText } from "./curriculum-text";

/** Lebar satu halaman buku. Dua halaman berdampingan bila tempatnya cukup, mulai dari halaman kiri seperti buku cetaknya. */
const PAGE = 665;

type Props = { T: CurriculumText; book: Book; section: Section; target: string; info: CurriculumInfo | null | undefined; onReload: () => void; onRead: (id: string) => void };
type Loaded = { id: string; css: string; part: BookPart };

export function CurriculumBook({ T, book, section, target, info, onReload, onRead }: Props) {
  const { user } = useAuth();
  const [loaded, setLoaded] = useState<Loaded | null>(null);
  const [failed, setFailed] = useState<string | null>(null);
  const [round, setRound] = useState(0);
  const version = info && !info.blocked ? info.version : null;
  const top = useRef<HTMLDivElement>(null);
  const label = sectionLabel(section, T);

  useEffect(() => {
    if (!version) return;
    let alive = true;
    Promise.all([bookStyle(version), bookPart(version, section.id)])
      .then(([css, part]) => {
        if (!alive) return;
        setFailed(null);
        setLoaded({ id: section.id, css, part });
        const next = book.sections[book.sections.indexOf(section) + 1];
        if (next) bookPart(version, next.id).catch(() => undefined);
      })
      .catch((e: ApiError) => {
        if (!alive) return;
        setFailed(section.id);
        // Edisi baru tayang atau hak aksesnya berubah selagi halaman terbuka
        if (e.code === "book_changed" || e.status === 401 || e.status === 403) onReload();
      });
    return () => {
      alive = false;
    };
  }, [version, book, section, round, onReload]);

  const ready = version && loaded?.id === section.id ? loaded : null;
  // Belajar dari buku dihitung hadir, hanya selama isinya benar-benar terbuka
  useStudyPresence(ready && user && section.kind !== "part" ? "class" : null);
  useEffect(() => {
    if (ready) onRead(section.id);
  }, [ready, section.id, onRead]);
  useLayoutEffect(() => {
    top.current?.scrollIntoView({ block: "start" });
  }, [section.id]);

  return (
    <div className="cu-book" ref={top} data-testid="cu-book" data-section={section.id} data-ready={!!ready}>
      <h1 className="sr-only">{label}</h1>
      {ready ? (
        <Pages key={section.id} T={T} book={book} section={section} target={target} loaded={ready} version={version!} />
      ) : (
        <>
          <div className="cu-wait">
            <Waiting T={T} book={book} section={section} label={label} info={info} failed={failed === section.id} onRetry={() => (info ? setRound((n) => n + 1) : onReload())} />
          </div>
          <Bar T={T}>
            <PartNav T={T} book={book} section={section} />
          </Bar>
        </>
      )}
    </div>
  );
}

function Waiting({ T, book, section, label, info, failed, onRetry }: { T: CurriculumText; book: Book; section: Section; label: string; info: CurriculumInfo | null | undefined; failed: boolean; onRetry: () => void }) {
  const back = `${CURRICULUM_PATH}#${section.id}`;
  const next = encodeURIComponent(back);
  if (info === undefined || (info?.version && !info.blocked && !failed)) return <p role="status">{T.loading}</p>;
  if (info === null || failed)
    return (
      <div className="cu-card" role="alert">
        <h2>{label}</h2>
        <p>{T.failed}</p>
        <button type="button" className="jh-btn is-black" onClick={onRetry}>
          {T.retry}
        </button>
      </div>
    );
  // Buku yang belum ada tidak bisa dibuka dengan masuk, jadi jangan menyuruh orang masuk dulu
  const why = info.version ? info.blocked! : "empty";
  const [title, body] = T.locked[why];
  return (
    <div className="cu-card" data-testid={`cu-locked-${why}`}>
      <p className="cu-here">{label}</p>
      <h2 className="jh-serif">{title}</h2>
      <p>{body}</p>
      <div className="jh-row">
        {why === "login_required" && (
          <>
            <Link className="jh-btn is-red" href={`/login?next=${next}`} data-testid="cu-login">
              {T.login}
            </Link>
            <Link className="jh-btn" href="/register">
              {T.register}
            </Link>
          </>
        )}
        {why === "student_login_required" && (
          <Link className="jh-btn is-red" href={studentLoginHref(back)}>
            {T.studentLogin}
          </Link>
        )}
        {why === "enrollment_required" && (
          <Link className="jh-btn is-red" href={PROGRAMS_HREF}>
            {T.choose}
          </Link>
        )}
        <Link className="jh-btn" href={CURRICULUM_PATH + book.home}>
          {T.overview}
        </Link>
      </div>
    </div>
  );
}

/** Tinggi tombol chat mengambang beserta jaraknya dari tepi bawah layar. */
const CHAT_HEIGHT = 96;

/** Pemutar yang menempel di bawah layar. Selama buku terbuka chat mengambang naik di atasnya, tanpa balon sapaan. */
function Bar({ T, children }: { T: CurriculumText; children: ReactNode }) {
  const bar = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = bar.current!;
    // Di ujung halaman pemutarnya ikut naik, jadi yang dihitung letaknya, bukan hanya tingginya.
    const lift = () => {
      const { top, bottom } = el.getBoundingClientRect();
      const inTheWay = bottom > window.innerHeight - CHAT_HEIGHT;
      document.body.style.setProperty("--snf-lift", `${inTheWay ? Math.max(0, Math.round(window.innerHeight - top)) : 0}px`);
    };
    document.body.classList.add("snf-quiet");
    const watch = new ResizeObserver(lift);
    watch.observe(el);
    watch.observe(document.body);
    window.addEventListener("scroll", lift, { passive: true });
    window.addEventListener("resize", lift);
    return () => {
      watch.disconnect();
      window.removeEventListener("scroll", lift);
      window.removeEventListener("resize", lift);
      document.body.classList.remove("snf-quiet");
      document.body.style.removeProperty("--snf-lift");
    };
  }, []);
  return (
    <div className="cu-bar" ref={bar} role="group" aria-label={T.player}>
      {children}
    </div>
  );
}

/** Pilih, mundur, dan maju satu bagian. */
function PartNav({ T, book, section }: { T: CurriculumText; book: Book; section: Section }) {
  const { sections, groups } = book;
  const at = sections.indexOf(section);
  const go = (s?: Section) => {
    if (s) window.location.hash = s.id;
  };
  const groupName = (k: Group["key"]) => (typeof k === "number" ? `${k}. ${T.stages[k]}` : k === "open" || k === "end" ? T.groups[k] : fill(book.slug === "jft-a2" ? T.bookPart : T.week, { n: Number(k.slice(1)) }));
  return (
    <div className="cu-nav">
      <Link href={CURRICULUM_PATH + book.home} aria-label={T.overview} title={T.overview} data-testid="cu-overview">
        <List aria-hidden />
      </Link>
      <button type="button" onClick={() => go(sections[at - 1])} disabled={!at} aria-label={T.previous} title={T.previous}>
        <ChevronLeft aria-hidden />
      </button>
      <select value={section.id} onChange={(e) => go(sections.find((s) => s.id === e.target.value))} aria-label={T.part} data-testid="cu-part">
        {groups.map((g) => (
          <optgroup key={g.key} label={groupName(g.key)}>
            {g.sections.map((s) => (
              <option key={s.id} value={s.id}>
                {s.kind === "letters" ? "\u2003" : ""}
                {sectionLabel(s, T)}
              </option>
            ))}
          </optgroup>
        ))}
      </select>
      <button type="button" onClick={() => go(sections[at + 1])} disabled={at === sections.length - 1} aria-label={T.next} title={T.next} data-testid="cu-next">
        <ChevronRight aria-hidden />
      </button>
    </div>
  );
}

/** Halaman buku di dalam shadow root beserta pemutarnya. Dipakai pembaca di halaman Kurikulum dan tab Materi di Smart Classroom. */
export function useBookPages(css: string, part: BookPart, version: string, label: string) {
  const host = useRef<HTMLDivElement>(null);
  const audio = useRef<HTMLAudioElement>(null);
  const player = useRef<BookPlayer | null>(null);
  const [playing, setPlaying] = useState(false);
  const [note, setNote] = useState<PlayerNote>(null);
  const [slow, setSlowState] = useState(false);
  useLayoutEffect(() => {
    const el = host.current!;
    const root = el.shadowRoot ?? el.attachShadow({ mode: "open" });
    root.innerHTML = `<style>${css}[id]{scroll-margin-top:calc(var(--mnb-bar) + 1rem)}</style><svg width="0" height="0" style="position:absolute" aria-hidden="true">${part.symbols}</svg><div id="buku" lang="id" data-collect-zone>${part.html}</div>`;
    const book = root.getElementById("buku")!;
    book.dataset.collectLabel = label;
    root.querySelectorAll<HTMLAnchorElement>('a[href^="http"]').forEach((a) => {
      a.target = "_blank";
      a.rel = "noopener";
    });
    const fit = () => {
      el.style.setProperty("--z", String(el.clientWidth / PAGE));
      book.toggleAttribute("data-berdampingan", el.clientWidth >= PAGE * 2);
    };
    fit();
    const watch = new ResizeObserver(fit);
    watch.observe(el);
    const p = new BookPlayer(root, part, audio.current!, (file) => bookSound(version, file), { playing: setPlaying, note: setNote });
    player.current = p;
    return () => {
      watch.disconnect();
      p.destroy();
    };
  }, [css, part, version, label]);

  const setSlow = (v: boolean) => {
    setSlowState(v);
    player.current?.setSlow(v);
  };
  return { host, audio, player, playing, note, slow, setSlow };
}

function Pages({ T, book: edition, section, target, loaded, version }: { T: CurriculumText; book: Book; section: Section; target: string; loaded: Loaded; version: string }) {
  const { css, part } = loaded;
  const [quiz, setQuiz] = useState(false);
  const { host, audio, player, playing, note, slow, setSlow } = useBookPages(css, part, version, `${edition.name}, ${sectionLabel(section, T)}`);

  // Tujuan di dalam bagian ini, misalnya #latihan-16 atau #ref-12
  useEffect(() => {
    if (target === section.id) return;
    const go = () => host.current?.shadowRoot?.getElementById(target)?.scrollIntoView({ block: "start" });
    go();
    const again = setTimeout(go, 350); // tinggi halaman yang belum terlihat baru pasti setelah digambar
    return () => clearTimeout(again);
  }, [target, section.id, host]);

  const action = mainAction(part);
  return (
    <>
      <div ref={host} className="cu-host" data-testid="cu-pages" data-collect-shadow />
      <p className="cu-credit">
        {T.rights} <VoiceSources machine /> <SourceLink />
      </p>
      <audio ref={audio} preload="auto" />
      <Bar T={T}>
        {note && (
          <p role="status" className="cu-msg">
            {T.notes[note]}
          </p>
        )}
        {action && (
          <button type="button" className="cu-main" onClick={() => (playing ? player.current?.stop() : void player.current?.main())} data-testid="cu-main">
            {playing ? <Pause aria-hidden /> : <Play aria-hidden />}
            {playing ? T.stop : T.play[action]}
          </button>
        )}
        {part.day > 0 && (
          <button
            type="button"
            aria-pressed={slow}
            onClick={() => setSlow(!slow)}
            data-testid="cu-slow"
          >
            {T.slow}
          </button>
        )}
        {part.words.length > 1 && (
          <button
            type="button"
            onClick={() => {
              player.current?.stop();
              setQuiz(true);
            }}
            data-testid="cu-quiz-open"
          >
            {T.quiz}
          </button>
        )}
        <PartNav T={T} book={edition} section={section} />
      </Bar>
      {quiz && (
        <BookQuiz
          T={T}
          words={part.words}
          say={async (clip) => (await player.current?.say(clip)) ?? false}
          onClose={() => {
            player.current?.stop();
            setQuiz(false);
          }}
        />
      )}
    </>
  );
}
