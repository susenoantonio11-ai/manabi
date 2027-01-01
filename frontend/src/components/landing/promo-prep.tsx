"use client";

/**
 * Contoh soal Persiapan yang berjalan seperti video (docs/242, diminta user 2027-01-01 17:05 WIB): choukai N3 dengan naskah, arti, Kamus,
 * dan pembahasan, lalu dokkai N3. Setiap gambar dihitung dari detiknya lewat atribut data-*:
 * a / b = muncul / hilang, c = kelas@mulai-sampai, t = tulisan yang diketik sejak at, tuck = disembunyikan di ponsel sejak, late = baru ada di ponsel sejak.
 */
import Link from "next/link";
import { useRef, useState, type CSSProperties } from "react";
import { VoiceSources } from "@/components/sources/voice-sources";
import { INTL_LOCALE, type AuthLocale } from "@/lib/i18n/auth-i18n";
import { SMART_CLASSROOM_HREF } from "@/lib/practice-links";
import { useSounding } from "@/lib/sounding";
import { Head, Icon, Ja } from "./promo-bits";
import { clock, ramp, useShow } from "./promo-clock";
import { LISTEN, READ } from "./promo-data";
import type { PromoText } from "./promo-text";

const NARROW = "(max-width: 1100px)";
const SPEECH = LISTEN.seconds;
/** Detik siswa mulai menjawab, sesudah audionya selesai. */
const Q = 53.4;
/** Kalimat kunci diputar sekali lagi bersama naskahnya. */
const KEY = 6;
const REPLAY = Q + 2.9;
const [KEY_AT, KEY_END] = LISTEN.time[KEY + 1];
const KEY_LONG = KEY_END - KEY_AT;
/** Soal kedua. */
const R = 74.9;
const LENGTH = 91;
/** Saat setiap langkah dimulai, urutannya sama dengan prep.steps. */
const STEPS = [
  [0, Q + 1.9, Q + 9.7, Q + 11.3, Q + 15.3],
  [R, R + 3, R + 4.6, R + 6.3, R + 11.5],
];

/** Detik di berkas audio untuk detik panel t. null = tidak ada suara saat itu. */
const speechAt = (t: number) => (t >= 1 && t < 1 + SPEECH ? t - 1 : t >= REPLAY && t < REPLAY + KEY_LONG ? KEY_AT + t - REPLAY : null);

function draw(box: HTMLElement, t: number) {
  const narrow = matchMedia(NARROW).matches;
  const all = (q: string) => [...box.querySelectorAll<HTMLElement>(q)];
  const num = (v: string | undefined, or: number) => (v === undefined ? or : Number(v));
  const scene = t < R ? 0 : 1;
  for (const e of all("[data-scene]")) e.classList.toggle("is-on", Number(e.dataset.scene) === scene);
  for (const e of all("[data-tab]")) e.setAttribute("aria-pressed", String(Number(e.dataset.tab) === scene));
  for (const e of all("[data-from]")) {
    const on = t >= Number(e.dataset.from) && t < Number(e.dataset.to);
    e.classList.toggle("is-on", on);
    e.classList.toggle("is-done", t >= Number(e.dataset.to));
  }
  for (const e of all("[data-a], [data-b]")) {
    const b = num(narrow ? (e.dataset.hb ?? e.dataset.b) : e.dataset.b, 999);
    const o = ramp(t - num(e.dataset.a, -9), 0.35) * (1 - ramp(t - b, 0.2));
    e.style.opacity = String(o);
    e.style.visibility = o ? "" : "hidden";
  }
  for (const e of all("[data-c]")) {
    const [name, when] = e.dataset.c!.split("@");
    const [a, b] = when.split("-").map(Number);
    e.classList.toggle(name, t >= a && (!b || t < b));
  }
  for (const e of all("[data-tuck]")) e.classList.toggle("is-tucked", narrow && t >= Number(e.dataset.tuck));
  for (const e of all("[data-late]")) e.classList.toggle("is-tucked", !narrow || t < Number(e.dataset.late));
  for (const e of all("[data-t]")) e.textContent = e.dataset.t!.slice(0, Math.max(0, Math.floor((t - Number(e.dataset.at)) / 0.13) + 1));
  const s = speechAt(t) ?? (t < 1 ? 0 : t < REPLAY ? SPEECH : KEY_END);
  box.querySelector<HTMLElement>(".pm-bar i")!.style.width = `${(s / SPEECH) * 100}%`;
  box.querySelector("time")!.textContent = `${clock(s)} / ${clock(SPEECH)}`;
  const wave = all(".pm-wave i");
  wave.forEach((e, i) => e.classList.toggle("is-on", i / wave.length < s / SPEECH));
  // Naskah digulung ke kalimat kunci, di ponsel sekali lagi sebelum jendela Kamus menutup bagian bawahnya
  const view = box.querySelector<HTMLElement>(".pm-roll")!;
  const inner = view.firstElementChild as HTMLElement;
  const key = box.querySelector<HTMLElement>("[data-key]")!;
  const top = key.offsetTop;
  const first = Math.min(Math.max(0, inner.offsetHeight - view.offsetHeight), Math.max(0, top - (view.offsetHeight - key.offsetHeight) / 2));
  const ease = (x: number) => 1 - (1 - ramp(x, 0.7)) ** 3;
  inner.style.transform = `translateY(${-first * ease(t - Q - 2.2) - (narrow ? (top - 4 - first) * ease(t - Q - 10.6) : 0)}px)`;
}

type Mark = { n: number; text: string; c?: string; a?: number; note?: string; tuck?: number };
const Option = ({ n, text, c, a, note, tuck }: Mark) => (
  <li data-c={c && `${c}@${a}`} data-tuck={tuck}>
    <i>{n}</i>
    <span>
      <Ja of={text} />
    </span>
    {note && <em data-a={a}>{note}</em>}
  </li>
);

type TProps = { T: PromoText["prep"] };

function Dictionary({ T }: TProps) {
  return (
    <div className="pm-dict">
      <h3>
        <b>
          <span lang="ja">あ</span>/A
        </b>{" "}
        {T.dictionary}
      </h3>
      <div className="pm-type">
        <Icon name="find" />
        <b lang="ja" data-t="それより" data-at={Q + 11.8} />
        <small data-b={Q + 11.7}>{T.type}</small>
      </div>
      <div data-a={Q + 12.5}>
        <p>
          <b lang="ja">それより</b>
          <span>{T.words.soreyori}</span>
        </p>
        <Save T={T} at={Q + 14} />
      </div>
    </div>
  );
}
const Save = ({ T, at }: TProps & { at: number }) => (
  <p className="pm-save" data-c={`is-saved@${at}`}>
    <Icon name="star" />
    <span>{T.save}</span>
    <span>{T.saved}</span>
  </p>
);
const Why = ({ T, a, tuck, why, tip }: TProps & { a: number; tuck?: number; why: string; tip: string }) => (
  <div className="pm-why" data-a={a} data-tuck={tuck}>
    <div>
      <h3>{T.why}</h3>
      <p>{why}</p>
    </div>
    <div>
      <h3 lang="ja">コツ</h3>
      <p>{tip}</p>
    </div>
  </div>
);
const Words = ({ T, rows }: TProps & { rows: [string, string, number?][] }) => (
  <div className="pm-words">
    <h3>{T.marked}</h3>
    <dl>
      {rows.map(([word, mean, a]) => (
        <div key={word} data-a={a}>
          <dt lang="ja">
            <Ja of={word} />
          </dt>
          <dd>{mean}</dd>
        </div>
      ))}
    </dl>
  </div>
);
const Analysis = ({ T }: TProps) => (
  <div className="pm-analysis">
    <h3>
      {T.analysis} <small>{T.result}</small>
    </h3>
    {(
      [
        ["それは何か", 3, 7],
        ["なぜか", 2, 9],
      ] as const
    ).map(([name, a, b]) => (
      <div key={name} data-a={R + 11.5}>
        <p>
          <b lang="ja">{name}</b>
          <span>{T.wrong.replace("{a}", String(a)).replace("{b}", String(b))}</span>
        </p>
        <i style={{ "--v": `${(a / b) * 100}%` } as CSSProperties} />
      </div>
    ))}
    <p data-a={R + 12}>{T.repeat}</p>
  </div>
);
const ToRoom = ({ T }: TProps) => (
  <div className="pm-room-card">
    <h3>{T.full}</h3>
    <p>{T.fullNote}</p>
    <Link href={SMART_CLASSROOM_HREF} className="pm-go">
      {T.toRoom}
      <Icon name="arrow" />
    </Link>
  </div>
);

export function PromoPrep({ T: all, questions, locale, play, pause }: { T: PromoText; /** Jumlah soal di bank soal. null = belum terbaca. */ questions: number | null; locale: AuthLocale; play: string; pause: string }) {
  const T = all.prep;
  const box = useRef<HTMLDivElement>(null);
  const audio = useRef<HTMLAudioElement>(null);
  const [sound, setSound] = useState(false);
  const show = useShow(box, {
    draw: (t) => box.current && draw(box.current, t),
    length: LENGTH,
    still: Q + 16,
    rest: () => audio.current?.pause(),
    loop: () => setSound(false), // satu kali bersuara saja, tidak mengulang suaranya sendiri
    follow: (t) => {
      const v = audio.current;
      if (!sound || !v) return null;
      const want = speechAt(t);
      if (want === null || v.ended) {
        if (!v.paused) v.pause();
        return null;
      }
      if (v.paused) {
        v.currentTime = want;
        void v.play().catch(() => setSound(false));
        return t;
      }
      return t - want + v.currentTime;
    },
  });
  useSounding(sound && !show.paused);
  const go = (t: number) => {
    audio.current?.pause();
    if (audio.current) audio.current.currentTime = speechAt(t) ?? 0;
    show.seek(t);
  };
  const toggleSound = () => {
    if (sound) {
      audio.current?.pause();
      return setSound(false);
    }
    // Diputar langsung dari tekanan tombolnya, karena browser ponsel menolak suara yang mulai sendiri
    go(1);
    void audio.current?.play().catch(() => setSound(false));
    setSound(true);
    show.setPaused(false);
  };
  const memoAt = ([, line, part]: (typeof LISTEN.memo)[number]) => {
    const [a, b] = LISTEN.time[line];
    return 1 + a + (b - a) * part;
  };
  return (
    <section className="lp-wrap" aria-labelledby="pm-t-prep" data-testid="pm-prep">
      <Head id="pm-t-prep" title={T.title} body={T.body}>
        {questions ? (
          <p className="pm-count">
            <b>{new Intl.NumberFormat(INTL_LOCALE[locale]).format(questions)}</b> {T.count}
          </p>
        ) : null}
      </Head>
      <div className="pm-prep" ref={box} role="group" aria-label={T.label}>
        {/* Naskah dan artinya tampil di panel sesudah soalnya dijawab */}
        <audio ref={audio} src={LISTEN.src} preload="none" data-testid="pm-audio" />
        <div className="pm-prep-top">
          <div className="pm-tabs" role="group" aria-label={T.pick} lang="ja">
            {["聴解 N3", "読解 N3"].map((name, i) => (
              <button key={name} type="button" data-tab={i} aria-pressed={i === 0} onClick={() => go(STEPS[i][0])} data-testid={`pm-tab-${i}`}>
                {name}
              </button>
            ))}
          </div>
          {STEPS.map((at, i) => (
            <div key={i} className="pm-steps" data-scene={i}>
              {at.map((from, k) => (
                <button key={from} type="button" data-from={from} data-to={at[k + 1] ?? 999} onClick={() => go(from + (show.paused ? 1.5 : 0))} data-testid={`pm-step-${i}-${k}`}>
                  {T.steps[i][k]}
                </button>
              ))}
            </div>
          ))}
          <div className="pm-keys">
            <button type="button" onClick={toggleSound} aria-label={sound ? T.soundOff : T.soundOn} data-testid="pm-sound">
              <Icon name={sound ? "say" : "mute"} />
              <span>{sound ? T.soundOff : T.soundOn}</span>
            </button>
            <button type="button" onClick={() => show.setPaused(!show.paused)} aria-label={show.paused ? play : pause} data-testid="pm-prep-pause">
              <Icon name={show.paused ? "play" : "pause"} />
              <span>{show.paused ? play : pause}</span>
            </button>
          </div>
        </div>
        <div className="pm-scenes">
          <div className="pm-scene" data-scene="0" data-testid="pm-listen">
            <div className="pm-page">
              <div className="pm-player">
                <Icon name="say" />
                <div className="pm-bar">
                  <i />
                </div>
                <time />
                <small>{T.sample}</small>
              </div>
              <p className="pm-ask" lang="ja">
                <Ja of={LISTEN.question} />
              </p>
              <ol lang="ja">
                {LISTEN.options.map((text, i) => (
                  <Option key={text} n={i + 1} text={text} {...(i === 1 && { c: "is-mine", a: Q + 0.5, note: T.yours })} {...(i === 3 && { c: "is-right", a: Q + 1.3, note: T.right })} />
                ))}
              </ol>
              <div className="pm-below">
                <div className="pm-hear" data-b={Q + 1.7}>
                  <div>
                    <div className="pm-wave" aria-hidden>
                      {LISTEN.wave.map((h, i) => (
                        <i key={i} style={{ height: `${h}%` }} />
                      ))}
                    </div>
                    <p>{T.locked}</p>
                  </div>
                  <div className="pm-memo">
                    <h3>{T.memo}</h3>
                    {LISTEN.memo.map((m) => (
                      <p key={m[0]} lang="ja" data-a={memoAt(m).toFixed(2)}>
                        <Ja of={m[0]} />
                      </p>
                    ))}
                  </div>
                </div>
                <div className="pm-script" data-a={Q + 1.9} data-hb={Q + 15.3}>
                  <h3>{T.script}</h3>
                  <div className="pm-roll">
                    <div>
                      {LISTEN.script.map(([who, line], i) => (
                        <div key={line} className="pm-line" data-key={i === KEY ? "" : undefined} data-c={i === KEY ? `is-now@${REPLAY}-${REPLAY + KEY_LONG}` : undefined}>
                          <b lang="ja">{who}</b>
                          <div>
                            <p lang="ja">
                              <Ja of={line} tap={`is-tap@${Q + 11.3}`} />
                            </p>
                            <em data-a={Q + 9.7}>{T.lines[i]}</em>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
                <Why T={T} a={Q + 15.3} why={T.listenWhy} tip={T.listenTip} />
                <div className="pm-sheet" data-a={Q + 11.3} data-b={Q + 15.3} aria-hidden>
                  <Dictionary T={T} />
                </div>
              </div>
            </div>
            <div className="pm-side">
              <Dictionary T={T} />
              <Words
                T={T}
                rows={[
                  ["{準備|じゅんび}", T.words.junbi],
                  ["{並|なら}べる", T.words.naraberu],
                  ["それより", T.words.soreyori, Q + 14.2],
                ]}
              />
              <ToRoom T={T} />
            </div>
          </div>
          <div className="pm-scene" data-scene="1" data-testid="pm-read">
            <div className="pm-page">
              <div className="pm-text" lang="ja" data-c={`is-kana@${R + 1}`}>
                {READ.text.map((p) => (
                  <p key={p}>
                    <Ja of={p} tap={`is-tap@${R + 3}`} hint={`is-hint@${R + 8}`} />
                  </p>
                ))}
              </div>
              <div className="pm-word" data-a={R + 3.3} data-tuck={R + 8}>
                <b lang="ja">
                  <Ja of="{寄|よ}れる" />
                </b>
                <span>{T.words.yoreru}</span>
                <Save T={T} at={R + 4.6} />
              </div>
              <div className="pm-second">
                <p className="pm-ask" lang="ja">
                  <Ja of={READ.question} />
                </p>
                <ol lang="ja">
                  {READ.options.map((text, i) => (
                    <Option key={text} n={i + 1} text={text} {...(i === 0 && { c: "is-mine", a: R + 6.3, note: T.yours })} {...(i === 1 && { c: "is-right", a: R + 7.1, note: T.right })} tuck={i > 1 ? R + 8 : undefined} />
                  ))}
                </ol>
              </div>
              <Why T={T} a={R + 8} tuck={R + 11.5} why={T.readWhy} tip={T.readTip} />
              <div data-late={R + 11.5} aria-hidden>
                <Analysis T={T} />
              </div>
            </div>
            <div className="pm-side">
              <Words
                T={T}
                rows={[
                  ["{引|ひ}き{返|かえ}す", T.words.hikikaesu],
                  ["ありがたい", T.words.arigatai],
                  ["{寄|よ}る", T.words.yoru, R + 4.8],
                ]}
              />
              <Analysis T={T} />
              <ToRoom T={T} />
            </div>
          </div>
        </div>
      </div>
      <p className="pm-note">
        {T.note} <VoiceSources />
      </p>
    </section>
  );
}
