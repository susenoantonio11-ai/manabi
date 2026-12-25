"use client";

import { useEffect, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import { usePageVideo } from "@/lib/page-videos";
import { EXAM_CHAPTERS, EXAM_VIDEO, HOME_WORDS, KANJI_STROKES, LESSON_CUES, LESSON_VIDEO, NEWS_AUDIO, NEWS_LINES } from "./home-data";
import { clock, PlayerBar, RoundButton, usePlayer } from "./home-player";
import type { HomeText } from "./home-text";

type Props = { H: HomeText; id: boolean; done: () => void };
const BY = "https://creativecommons.org/licenses/";

function reducedQuery() {
  return window.matchMedia("(prefers-reduced-motion: reduce)");
}
function useReducedMotion() {
  return useSyncExternalStore(
    (cb) => {
      const m = reducedQuery();
      m.addEventListener("change", cb);
      return () => m.removeEventListener("change", cb);
    },
    () => reducedQuery().matches,
    () => false,
  );
}

function Heading({ id, jam, title }: { id: string; jam: string; title: string }) {
  return (
    <h2 id={id} className="hm-h2">
      <span className="hm-jam" lang="ja">
        {jam}
      </span>
      {title}
    </h2>
  );
}

/** Judul di kiri, penjelasan di kanan. */
function Head({ children, body }: { children: ReactNode; body: string }) {
  return (
    <div className="hm-head">
      {children}
      <p>{body}</p>
    </div>
  );
}

/** 一時間目: Smart Classroom. Papan menulis poinnya pada detik saat diucapkan. */
export function LessonOne({ H, id, done }: Props) {
  const ref = useRef<HTMLVideoElement>(null);
  const custom = usePageVideo(["home-classroom"]);
  const p = usePlayer(ref, (t, on) => on && t > 15 && done());
  const [lang, setLang] = useState<0 | 1 | 2 | null>(null);
  const cueLang = lang ?? (id ? 0 : 1);
  const at = (s: number) => (p.fresh || p.time >= s ? undefined : "is-off");
  const cue = LESSON_CUES.findLast((c) => p.time >= c[0]);
  return (
    <section id="jam1" className="lp-wrap hm-sec" aria-labelledby="hm-t1">
      <Head body={H.lesson.body}>
        <div className="hm-sensei">
          {/* eslint-disable-next-line @next/next/no-img-element -- foto kecil dari /public */}
          <img src="/home/sensei.webp" alt={H.lesson.sensei} width={320} height={320} />
          <Heading id="hm-t1" jam="一時間目" title="Smart Classroom" />
        </div>
      </Head>
      <div className="hm-board">
        <div className={custom ? "hm-film is-custom" : `hm-film${p.fresh ? " is-fresh" : ""}`}>
          {!custom && (
            <div className="hm-pts" lang="ja">
              <div className={at(18.4)}>
                <span className="hm-pattern">〜ないでください</span>
                <span className="hm-meaning">{H.lesson.meaning}</span>
              </div>
              <div className={`hm-rule ${at(24.5) ?? ""}`}>
                <span className="is-yellow">作り方</span>
                <span className="hm-box is-blue">動詞ない形</span>
                <span>＋</span>
                <span className="hm-box is-yellow">でください</span>
              </div>
              <div className={`hm-gap ${at(37.4) ?? ""}`}>
                <span className="hm-tag is-green">1グループ</span>触る → 触<b>らない</b>
              </div>
              <div className={at(44)}>
                <span className="hm-tag is-green">2グループ</span>食べる → 食べ<b>ない</b>
              </div>
              <div className={at(46.5)}>
                <span className="hm-tag is-green">3グループ</span>する → <b>しない</b>　来る → <b>来ない</b>
              </div>
              <div className={`hm-gap ${at(13.6) ?? ""}`}>
                <span className="hm-tag is-pink">例文</span>触らないでください。
              </div>
              <div className={at(53.8)}>
                <span className="hm-tag is-pink">練習</span>ここで写真を<b>{p.fresh || p.time >= 59.8 ? "撮らないでください" : "＿＿＿＿"}</b>。
              </div>
            </div>
          )}
          <video
            ref={ref}
            src={custom === undefined ? undefined : (custom?.url ?? LESSON_VIDEO.src)}
            poster={custom?.poster ?? LESSON_VIDEO.poster}
            preload="metadata"
            playsInline
            aria-label={custom ? "Smart Classroom" : H.lesson.video}
            onClick={p.toggle}
            {...p.bind}
            data-testid="hm-lesson-video"
          />
          {p.fresh && <RoundButton label={H.lesson.playVideo} className="is-film" onClick={p.toggle} testId="hm-lesson-play" />}
        </div>
      </div>
      <PlayerBar p={p} duration={custom?.duration ?? LESSON_VIDEO.duration} T={H} />
      {!custom && (
        <div className="hm-cues">
          <p data-testid="hm-cue">{cue && !p.fresh ? cue[1 + cueLang] : H.lesson.cueHint}</p>
          <div role="group" aria-label={H.lesson.cueGroup}>
            {["Indonesia", "English", "Tiếng Việt"].map((name, i) => (
              <button key={name} type="button" className="hm-opt" aria-pressed={cueLang === i} onClick={() => setLang(i as 0 | 1 | 2)}>
                {name}
              </button>
            ))}
            <span>{H.lesson.more}</span>
          </div>
        </div>
      )}
    </section>
  );
}

/** 二時間目: animasi goresan yang berjalan sendiri dan asal-usul kanji. Hadir setelah dilihat 6 detik. */
export function LessonTwo({ H, done }: Props) {
  const ref = useRef<HTMLDivElement>(null);
  const reduced = useReducedMotion();
  const [auto, setAuto] = useState<boolean | null>(null);
  // Setelan "kurangi gerakan": kanji utuh dan diam sampai siswa menekan putar
  const still = auto === null && reduced;
  const run = auto ?? !reduced;
  const seen = useRef(done);
  useEffect(() => {
    seen.current = done;
  });
  useEffect(() => {
    let timer = 0;
    const io = new IntersectionObserver(
      ([e]) => {
        window.clearTimeout(timer);
        if (e.isIntersecting) timer = window.setTimeout(() => seen.current(), 6000);
      },
      { threshold: 0.5 },
    );
    if (ref.current) io.observe(ref.current);
    return () => {
      io.disconnect();
      window.clearTimeout(timer);
    };
  }, []);
  const K = H.kanji;
  return (
    <section id="jam2" className="lp-wrap hm-sec" aria-labelledby="hm-t2">
      <div className="hm-panel is-paper" ref={ref}>
        <Heading id="hm-t2" jam="二時間目" title={K.title} />
        <p className="hm-kword">
          <b lang="ja">行く</b> (<span lang="ja">いく</span>), {K.word}
        </p>
        <div className="hm-kan">
          <div>
            <div className="hm-write">
              <svg className={run || still ? undefined : "is-paused"} viewBox="0 0 109 109" role="img" aria-label={K.anim}>
                <path d="M.5 .5h108v108H.5z" stroke="#cf6a4a" />
                <path d="M54.5 1v107M1 54.5h107" stroke="#cf6a4a" strokeWidth=".5" strokeDasharray="2.5 2.5" />
                {KANJI_STROKES.map((d) => (
                  <path key={d} d={d} stroke="#e6dcc6" strokeWidth="6" />
                ))}
                {KANJI_STROKES.map((d, i) => (
                  <path key={d} className="hm-ink" d={d} pathLength={1} strokeWidth="6.4" strokeDasharray="1 1.2" style={{ animationName: still ? "none" : `hm-w${i}` }} />
                ))}
              </svg>
              <RoundButton on={run} label={run ? K.pause : K.resume} className="is-small" onClick={() => setAuto(!run)} testId="hm-kanji-toggle" />
            </div>
            <p className="hm-src">
              {K.strokes}: <a href="https://kanjivg.tagaini.net/">KanjiVG</a> © Ulrich Apel, <a href={`${BY}by-sa/3.0/`}>CC BY-SA 3.0</a>.
            </p>
          </div>
          <div>
            <h3>
              {K.origin} <span lang="ja">字源</span>
            </h3>
            <div className="hm-origin">
              <p>{K.originTitle}</p>
              <svg viewBox="0 0 190 190" role="img" aria-label={K.originAlt}>
                <rect width="190" height="190" rx="8" fill="#cfdcb9" />
                <path d="M95 0v190M0 95h190" stroke="#8b8478" strokeWidth="58" />
                <path d="M95 0v58M95 132v58M0 95h58M132 95h58" stroke="#fffdf7" strokeWidth="4" strokeDasharray="12 9" />
              </svg>
            </div>
            <p>{K.originBody}</p>
            <p className="hm-src">
              {H.source}: <a href="https://en.wiktionary.org/w/index.php?title=%E8%A1%8C&oldid=96348976">Wiktionary</a>, <a href={`${BY}by-sa/4.0/`}>CC BY-SA 4.0</a>.
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}

const N = HOME_WORDS.length;

/** 三時間目: kartu berbalik sendiri sampai siswa mengambil alih. */
export function LessonThree({ H, id, done }: Props) {
  const reduced = useReducedMotion();
  const [auto, setAuto] = useState<boolean | null>(null);
  const [at, setAt] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [known, setKnown] = useState<Record<number, boolean>>({});
  const swap = useRef(0);
  const run = auto ?? !reduced;
  const T = H.words;

  // Kata diganti saat kartu tegak, supaya arti kata berikutnya tidak terlihat lebih dulu
  const go = (i: number) => {
    window.clearTimeout(swap.current);
    if (!flipped) return setAt(i);
    setFlipped(false);
    swap.current = window.setTimeout(() => setAt(i), 190);
  };
  const next = useRef(go);
  useEffect(() => {
    next.current = go;
  });
  useEffect(() => () => window.clearTimeout(swap.current), []);
  useEffect(() => {
    if (!run) return;
    const timer = window.setTimeout(() => (flipped ? next.current((at + 1) % N) : setFlipped(true)), flipped ? 3800 : 2300);
    return () => window.clearTimeout(timer);
  }, [run, flipped, at]);

  const answer = (ok: boolean) => {
    setAuto(false);
    done();
    if (at === N) {
      setKnown({});
      return go(0);
    }
    const now = { ...known, [at]: ok };
    setKnown(now);
    const left = HOME_WORDS.map((_, i) => (at + 1 + i) % N).find((i) => !now[i]);
    go(left ?? N);
  };
  const w = HOME_WORDS[at];
  const [meaning, translation] = w ? (id ? w.id : w.en) : T.done;
  return (
    <section id="jam3" className="lp-wrap hm-sec is-near" aria-labelledby="hm-t3">
      <div className="hm-panel is-blue">
        <div className="hm-koto">
          <div>
            <Heading id="hm-t3" jam="三時間目" title={T.title} />
            <p className="hm-lead">{T.body}</p>
            <div className="hm-row">
              <button type="button" className="hm-btn" onClick={() => answer(false)} data-testid="hm-again">
                {T.again}
              </button>
              <button type="button" className="hm-btn is-black" onClick={() => answer(true)} data-testid="hm-know">
                {T.know}
              </button>
              <span data-testid="hm-known">{T.count.replace("{n}", String(Object.values(known).filter(Boolean).length))}</span>
            </div>
          </div>
          <div className="hm-deck">
            <button
              type="button"
              className="hm-card"
              onClick={() => {
                setAuto(false);
                setFlipped(!flipped);
              }}
              aria-label={T.flip.replace("{word}", w?.word ?? "合格")}
              data-testid="hm-card"
              data-flipped={flipped}
            >
              <span className="hm-cardin">
                <span className="hm-face">
                  <span className="hm-level">{w?.level}</span>
                  <span className="hm-word" lang="ja">
                    {w?.word ?? "合格"}
                  </span>
                </span>
                <span className="hm-face is-back">
                  <span className="hm-reading" lang="ja">
                    {w?.reading ?? "ごうかく"}
                  </span>
                  <span className="hm-gloss">{meaning}</span>
                  <span className="hm-sentence" lang="ja">
                    {w?.sentence ?? "よくできました。"}
                  </span>
                  <span>{translation}</span>
                </span>
              </span>
            </button>
            <RoundButton
              on={run}
              label={run ? T.pause : T.resume}
              className="is-small"
              onClick={() => {
                if (!run && at === N) go(0);
                setAuto(!run);
              }}
              testId="hm-card-toggle"
            />
          </div>
        </div>
        <div className="hm-words" role="group" aria-label={T.group}>
          {HOME_WORDS.map((x, i) => (
            <button
              key={x.word}
              type="button"
              lang="ja"
              className={known[i] ? "is-known" : undefined}
              aria-pressed={at === i}
              aria-label={known[i] ? T.known.replace("{word}", x.word) : x.word}
              onClick={() => {
                setAuto(false);
                go(i);
              }}
            >
              {x.word}
            </button>
          ))}
        </div>
        <p className="hm-src">
          {H.source}: <a href="https://www.edrdg.org/jmdict/j_jmdict.html">JMdict</a>, <a href={`${BY}by-sa/4.0/`}>CC BY-SA 4.0</a>. {T.example}: <a href="https://tatoeba.org/">Tatoeba</a>,{" "}
          <a href={`${BY}by/2.0/fr/`}>CC BY 2.0 FR</a>.
        </p>
      </div>
    </section>
  );
}

const SPEEDS = [0.75, 1, 1.25];

/** 四時間目: berita asli dengan hiragana, arti, dan suara. */
export function LessonFour({ H, id, done }: Props) {
  const ref = useRef<HTMLAudioElement>(null);
  const p = usePlayer(ref);
  const [furi, setFuri] = useState(true);
  const [tr, setTr] = useState(true);
  const [voice, setVoice] = useState(0);
  const [speed, setSpeed] = useState(1);
  const T = H.news;
  const audio = NEWS_AUDIO[voice];
  const reading = p.playing || p.time > 0 ? (p.time < audio.second ? 0 : 1) : null;
  const pace = (v: number) => {
    if (ref.current) ref.current.playbackRate = v;
    setSpeed(v);
  };
  return (
    <section id="jam4" className="lp-wrap hm-sec" aria-labelledby="hm-t4">
      <Head body={T.body}>
        <Heading id="hm-t4" jam="四時間目" title={T.title} />
      </Head>
      <div className="hm-news">
        <div className="hm-row" role="group" aria-label={T.tools}>
          <button
            type="button"
            className={furi ? "hm-btn is-black" : "hm-btn"}
            aria-pressed={furi}
            onClick={() => {
              setFuri(!furi);
              done();
            }}
            data-testid="hm-furi"
          >
            {T.furi[furi ? 1 : 0]}
          </button>
          <button
            type="button"
            className={tr ? "hm-btn is-black" : "hm-btn"}
            aria-pressed={tr}
            onClick={() => {
              setTr(!tr);
              done();
            }}
            data-testid="hm-meaning"
          >
            {T.meaning[tr ? 1 : 0]}
          </button>
        </div>
        <div className="hm-paper">
          <div>
            <h3 lang="ja">
              <span>2025大阪・関西万博</span>
              <span>開会式開く</span>
            </h3>
            <div className="hm-audio" role="group" aria-label={T.listen}>
              <audio
                ref={ref}
                src={audio.src}
                preload="metadata"
                {...p.bind}
                onPlay={() => {
                  if (ref.current) ref.current.playbackRate = speed;
                  p.bind.onPlay();
                  done();
                }}
                data-testid="hm-news-audio"
              />
              <div className="hm-audio-top">
                <RoundButton on={p.playing} label={p.playing ? T.pause : T.play} className="is-audio" onClick={p.toggle} testId="hm-news-play" />
                <div>
                  <b>{T.listen}</b>
                  <input type="range" min={0} max={audio.duration} step={0.1} value={Math.min(p.time, audio.duration)} onChange={(e) => p.seek(Number(e.target.value))} aria-label={T.position} />
                  <span className="hm-clock">
                    {clock(p.time)} / {clock(audio.duration)}
                  </span>
                </div>
              </div>
              <div className="hm-opts">
                {T.voices.map((v, i) => (
                  <button
                    key={v}
                    type="button"
                    className="hm-opt"
                    aria-pressed={voice === i}
                    onClick={() => {
                      if (voice === i) return;
                      p.reset();
                      setVoice(i);
                    }}
                  >
                    {v}
                  </button>
                ))}
                {SPEEDS.map((v) => (
                  <button key={v} type="button" className="hm-opt" aria-pressed={speed === v} onClick={() => pace(v)}>
                    {id ? String(v).replace(".", ",") : v}x
                  </button>
                ))}
              </div>
              <p className="hm-src">{T.machine}</p>
            </div>
          </div>
          <div>
            {NEWS_LINES.map((line, i) => (
              <div key={line.id} className={reading === i ? "hm-line is-on" : "hm-line"}>
                <p lang="ja">
                  {line.parts.map(([a, b], n) =>
                    b && furi ? (
                      <ruby key={n}>
                        {a}
                        <rt>{b}</rt>
                      </ruby>
                    ) : (
                      a
                    ),
                  )}
                </p>
                {tr && <p>{id ? line.id : line.en}</p>}
              </div>
            ))}
          </div>
        </div>
      </div>
      <p className="hm-src">
        {H.source}: <a href="https://ja.wikinews.org/w/index.php?oldid=200131">{T.source}</a>, <a href={`${BY}by/4.0/`}>CC BY 4.0</a>.
      </p>
    </section>
  );
}

/** 五時間目: video kompilasi Smart Exam Room, bisa diganti akun official (docs/106). */
export function LessonFive({ H, done }: Props) {
  const ref = useRef<HTMLVideoElement>(null);
  const custom = usePageVideo(["home-exam"]);
  const p = usePlayer(ref, (_, on) => on && done());
  const T = H.exam;
  const now = EXAM_CHAPTERS.findLastIndex((s) => p.time >= s - 0.05);
  return (
    <section id="jam5" className="lp-wrap hm-sec" aria-labelledby="hm-t5">
      <Head body={T.body}>
        <Heading id="hm-t5" jam="五時間目" title="Smart Exam Room" />
      </Head>
      <div className={custom ? undefined : "hm-exam"}>
        <div>
          <div className="hm-screen">
            <video
              ref={ref}
              src={custom === undefined ? undefined : (custom?.url ?? EXAM_VIDEO.src)}
              poster={custom?.poster ?? EXAM_VIDEO.poster}
              preload="metadata"
              playsInline
              aria-label={T.video}
              onClick={p.toggle}
              {...p.bind}
              data-testid="hm-exam-video"
            />
            {p.fresh && (
              <button type="button" className="hm-pill" onClick={p.toggle} data-testid="hm-exam-play">
                <svg viewBox="0 0 24 24" aria-hidden>
                  <path d="M7 4l14 8-14 8z" />
                </svg>
                {T.playVideo}
              </button>
            )}
          </div>
          <PlayerBar p={p} duration={custom?.duration ?? EXAM_VIDEO.duration} T={H} />
          <p className="hm-src is-notice" data-testid="hm-exam-note">{T.note}</p>
        </div>
        {!custom && (
          <div className="hm-chapters" role="group" aria-label={T.parts}>
            {T.chapters.map(([name, body], i) => (
              <button
                key={name}
                type="button"
                aria-pressed={!p.fresh && now === i}
                onClick={() => {
                  p.seek(EXAM_CHAPTERS[i]);
                  if (!p.playing) p.play();
                }}
              >
                <b>{name}</b>
                {body}
              </button>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
