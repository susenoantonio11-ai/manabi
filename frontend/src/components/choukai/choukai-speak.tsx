"use client";

/**
 * Latihan bicara 話す di papan Percakapan Interaktif (docs/249): kelas sekitar 15 menit dengan Sensei dan dua teman virtual.
 * Sensei dan teman sekelas tampil sebagai tokoh bergambar, kalimatnya di balon di atas kepala yang berbicara, dan hanya mulut
 * yang sedang berbicara yang bergerak. Siswa menjawab lewat mikrofon (pengenal suara browser, setelah disetujui) atau
 * menekan salah satu arah jawaban, lalu percakapannya bercabang. Tanpa AI dan tanpa nilai. Tidak ada yang disimpan.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Mic } from "lucide-react";
import { JoinButton, useGuest } from "@/components/class/guest-lessons";
import { fill } from "@/components/course/jlpt-text";
import { useI18n } from "@/lib/i18n/auth-i18n";
import { listen, micConsented, saveMicConsent, type HearError, type Hearing } from "@/lib/listen";
import { useSounding } from "@/lib/sounding";
import type { TalkId } from "./choukai-master-data";
import { FIRST, fixesIn, glyphs, lessonOf, matchTurn, PARTS, plain, WHO_JA, type Glyph, type Who } from "./speak-data";
import { CAST, CAST_BOX } from "./speak-cast";
import { speakText } from "./speak-text";
import "./choukai-speak.css";

/** Satu kalimat yang sudah terucap. said = tulisan ucapan siswa dari mikrofon (tanpa furigana). */
type Line = { who: Who; part: number; key: string; ja: string; said?: string; knot: number };
type Help = "sound" | "text" | "mean";
const HELPS: Help[] = ["sound", "text", "mean"];
const SLOW = 0.75;

function Ruby({ glyphs: list }: { glyphs: Glyph[] }) {
  return (
    <>
      {list.map((g, i) =>
        g.ruby ? (
          <ruby key={i}>
            {g.text}
            <rt>{g.ruby}</rt>
          </ruby>
        ) : g.mark ? (
          <mark key={i}>{g.text}</mark>
        ) : (
          <span key={i}>{g.text}</span>
        ),
      )}
    </>
  );
}

/** Satu tokoh bergambar. Hanya mulut yang sedang berbicara yang bergerak, badan dan kepalanya diam. */
function Figure({ who, talking, left }: { who: Who; talking?: boolean; left?: boolean }) {
  return <svg className={`sp-fig${talking ? " is-talking" : ""}${left ? " is-left" : ""}`} viewBox={CAST_BOX} role="img" aria-label={WHO_JA[who]} dangerouslySetInnerHTML={{ __html: CAST[who] }} />;
}

/** talk = percakapan yang kelas bicaranya dibuka. next = tombol ke percakapan berikutnya di akhir kelas, bila ada. */
export function ChoukaiSpeak({ talk: talkId, next: nextTalk }: { talk: TalkId; next?: { label: string; go: () => void } }) {
  const { locale } = useI18n();
  const T = useMemo(() => speakText(locale, talkId), [locale, talkId]);
  const lesson = useMemo(() => lessonOf(talkId), [talkId]);
  const { said: SAID, turns: TURNS, fixes: FIXES } = lesson;
  const { guest } = useGuest();
  const [at, setAt] = useState<string>("lobby");
  const [log, setLog] = useState<Line[]>([]);
  const [help, setHelp] = useState<Help>(locale === "ja" ? "text" : "mean");
  // Kalimat saran selalu terlihat sejak awal (user 2027-01-02 13:59 WIB), siswa boleh menutupnya sendiri
  const [shown, setShown] = useState(true);
  const [slow, setSlow] = useState(false);
  const [sound, setSound] = useState(false);
  const [soundFailed, setSoundFailed] = useState(false);
  const [rec, setRec] = useState(false);
  const [heard, setHeard] = useState("");
  const [note, setNote] = useState<string | null>(null);
  const [useMic, setUseMic] = useState(false);
  useSounding(sound);

  const audio = useRef<HTMLAudioElement | null>(null);
  const timer = useRef(0);
  const ear = useRef<Hearing | null>(null);
  const slowRef = useRef(false);
  const srcRef = useRef(lesson.src);
  useEffect(() => {
    srcRef.current = lesson.src;
  }, [lesson]);
  const alive = useRef(true);

  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
      window.clearTimeout(timer.current);
      audio.current?.pause();
      ear.current?.abort();
    };
  }, []);

  const quiet = useCallback(() => {
    window.clearTimeout(timer.current);
    audio.current?.pause();
    ear.current?.abort();
    ear.current = null;
    setSound(false);
    setRec(false);
    setHeard("");
  }, []);

  /** Putar satu rekaman, lalu jalankan after. Suara gagal = tertulis, percakapan menunggu tombol Ulangi. */
  const play = useCallback((key: string, seconds: number, after?: () => void) => {
    window.clearTimeout(timer.current);
    const el = (audio.current ??= new Audio());
    let over = false;
    const end = (ok: boolean) => {
      if (over || !alive.current) return;
      over = true;
      window.clearTimeout(timer.current);
      el.onended = el.onerror = null;
      setSound(false);
      if (!ok) return setSoundFailed(true);
      if (after) timer.current = window.setTimeout(after, 550);
    };
    setSoundFailed(false);
    setSound(true);
    el.onended = () => end(true);
    el.onerror = () => end(false);
    el.src = srcRef.current(key);
    el.defaultPlaybackRate = el.playbackRate = slowRef.current ? SLOW : 1;
    el.play().catch((e: unknown) => {
      if (!(e instanceof DOMException && e.name === "AbortError")) end(false);
    });
    // Penjaga bila onended tidak datang
    timer.current = window.setTimeout(() => end(true), (seconds / (slowRef.current ? SLOW : 1) + 2.5) * 1000);
  }, []);

  const go = (id: string) => {
    setNote(null);
    if (id === "end" || id in TURNS) return setAt(id);
    const s = SAID[id];
    setAt(id);
    setLog((l) => [...l, { who: s.who, part: s.part, key: id, ja: s.ja, knot: 0 }]);
    play(id, s.seconds, () => next.current(s.next));
  };
  const next = useRef(go);
  useEffect(() => {
    next.current = go;
  });

  const start = (id: string, keep: Line[] = []) => {
    quiet();
    setLog(keep);
    setSoundFailed(false);
    if (id === "lobby") setAt(id);
    else go(id);
  };

  const turn = TURNS[at];
  const answer = (index: number, said?: string) => {
    if (!turn) return;
    const o = turn.options[index];
    quiet();
    setNote(null);
    setLog((l) => [...l, { who: "r", part: turn.part, key: `${at}-${index}`, ja: o.ja, said, knot: o.knot }]);
    setAt(`${at}>`);
    timer.current = window.setTimeout(() => next.current(o.next), 900);
  };

  const micError = (e: HearError) => setNote(T.micError[e]);
  const talk = () => {
    if (!turn) return;
    if (rec) return ear.current?.stop();
    audio.current?.pause();
    setNote(null);
    setHeard("");
    setRec(true);
    const h = (ear.current = listen("ja-JP", setHeard));
    void h.done.then((r) => {
      if (ear.current !== h || !alive.current) return;
      ear.current = null;
      setRec(false);
      setHeard("");
      if (r.error) return micError(r.error);
      if (!r.text) return;
      const index = matchTurn(r.text, turn);
      if (index === null) {
        return setNote(fill(T.notCaught, { t: r.text }));
      }
      answer(index, r.text);
    });
  };

  const lobby = at === "lobby";
  const end = at === "end";
  const waiting = at.endsWith(">");
  const part = lobby ? -1 : end ? 4 : turn ? turn.part : waiting ? (log[log.length - 1]?.part ?? 0) : SAID[at].part;
  const lines = log.filter((l) => l.part === part);
  const last = lines[lines.length - 1];
  const other = [...lines].reverse().find((l) => l.who !== "r");
  const peer: Who = part === 2 ? "a" : (other?.who ?? "s");
  const now: Who = rec || waiting || turn ? "r" : (SAID[at]?.who ?? "s");
  const seats: Who[] = part === 2 ? ["a", "r"] : part === 3 ? ["s", "r"] : ["s", "m", "a", "r"];
  // Mulut yang bergerak: yang rekamannya sedang berbunyi, atau siswa selama mikrofonnya mendengar
  const voice: Who | null = rec ? "r" : sound ? (SAID[at]?.who ?? other?.who ?? null) : null;
  const agreed = log.some((l) => l.part === 2 && ["a10", "a11", "a12"].includes(l.key));
  const knots = new Set(log.filter((l) => l.who === "r").map((l) => l.knot));
  const missing = T.knots.findIndex((_, i) => !knots.has(i + 1));
  const mine = log.filter((l) => l.who === "r");
  const fixes = [...new Set(mine.flatMap((l) => fixesIn(FIXES, l.said ?? plain(l.ja))))];
  const status = rec ? T.talkNow : waiting ? T.heardOk : turn ? fill(T.waits, { n: WHO_JA[peer] }) : SAID[at] ? fill(T.speaking, { n: WHO_JA[SAID[at].who] }) : "";
  const meanOf = (l: Line) => {
    if (l.who !== "r") return T.mean[l.key] ?? "";
    const [t, n] = l.key.split("-");
    return T.optionMean[t]?.[Number(n)] ?? T.intent[t]?.[Number(n)] ?? "";
  };
  const replay = () => {
    const l = [...log].reverse().find((x) => x.who !== "r");
    if (!l || rec) return;
    const s = SAID[l.key];
    // Sedang giliran siswa: hanya mengulang. Suara sebelumnya gagal: lanjutkan percakapannya sesudah terdengar.
    play(l.key, s.seconds, turn || waiting ? undefined : () => next.current(s.next));
  };

  const partsBar = (
    <ol className="sp-parts" data-testid="speak-parts">
      {PARTS.map((ja, i) => (
        <li key={ja} aria-current={i === part ? "step" : undefined}>
          <span lang="ja" translate="no">
            {ja}
          </span>
          {locale !== "ja" && <small>{T.parts[i]}</small>}
        </li>
      ))}
    </ol>
  );

  if (lobby)
    return (
      <div className="sp" data-testid="choukai-speak" data-at="lobby">
        <div className="sp-lobby">
          <div>
            <p className="sp-tag" lang="ja" translate="no">
              {T.tag}
            </p>
            <h3 className="sp-big" lang="ja" translate="no">
              <Ruby glyphs={glyphs(lesson.big)} />
            </h3>
            <p className="sp-sub">{T.title}</p>
            <ol>
              {T.plan.map(([time, what]) => (
                <li key={what}>
                  <b>{time}</b>
                  <span>{what}</span>
                </li>
              ))}
            </ol>
          </div>
          <Figure who="s" />
        </div>
        <div className="sp-go">
          {guest ? (
            <>
              <p>
                <b>{T.guest}</b>
              </p>
              <div>
                <JoinButton />
              </div>
            </>
          ) : (
            <>
              <p>
                <b>{T.micNote[0]}</b> {T.micNote[1]} {T.role}
              </p>
              <div>
                <button
                  type="button"
                  className="sp-alt"
                  onClick={() => {
                    setUseMic(false);
                    start(FIRST);
                  }}
                  data-testid="speak-enter-tap"
                >
                  {T.enterTap}
                </button>
                <button
                  type="button"
                  className="sp-cta"
                  onClick={() => {
                    saveMicConsent();
                    setUseMic(true);
                    start(FIRST);
                  }}
                  data-testid="speak-enter-mic"
                >
                  {T.enterMic}
                </button>
              </div>
            </>
          )}
        </div>
      </div>
    );

  if (end)
    return (
      <div className="sp" data-testid="choukai-speak" data-at="end">
        <div className="sp-head">
          <div>
            <h3 lang="ja" translate="no">
              {T.sumTitle}
            </h3>
            <p>{T.sumLead}</p>
          </div>
          <div>{partsBar}</div>
        </div>
        <div className="sp-sum">
          <div>
            <h4>{fixes.length ? T.fixTitle : T.fixNone}</h4>
            {fixes.map((id) => {
              const f = FIXES.find((x) => x.id === id)!;
              return (
                <div key={id} className="sp-fix" data-testid={`speak-fix-${id}`}>
                  <p className="sp-fixed" lang="ja" translate="no">
                    <Ruby glyphs={glyphs(f.ja)} />
                  </p>
                  <p>{T.fixWhy[id]}</p>
                  <button type="button" onClick={() => play(f.clip, f.seconds)}>
                    {T.hear}
                  </button>
                </div>
              );
            })}
            <p className="sp-scope">{T.fixScope}</p>
            <h4>{T.yours}</h4>
            <ul className="sp-mine mnb-scroll" data-testid="speak-mine">
              {mine.map((l) => (
                <li key={l.key} lang="ja" translate="no">
                  {l.said ?? <Ruby glyphs={glyphs(l.ja.replace(/\//g, ""))} />}
                </li>
              ))}
            </ul>
          </div>
          <div>
            <h4>{T.knotsTitle}</h4>
            <ol className="sp-knots">
              {T.knots.map(([name, what], i) => (
                <li key={name} data-on={knots.has(i + 1)}>
                  <i />
                  <span>
                    {name} <small>{what}</small>
                  </span>
                </li>
              ))}
            </ol>
            <p className="sp-next">{missing < 0 ? T.allKnots : T.tryNext[missing]}</p>
          </div>
        </div>
        <div className="sp-go">
          <p>
            <b>{T.endNote[0]}</b> {T.endNote[1]}
          </p>
          <div>
            <button type="button" className="sp-alt" onClick={() => start("t4", log.filter((l) => l.part < 2))} data-testid="speak-redo-call">
              {T.redoCall}
            </button>
            <button type="button" className={nextTalk ? "sp-alt" : "sp-cta"} onClick={() => start("lobby")} data-testid="speak-restart">
              {T.done}
            </button>
            {nextTalk && (
              <button type="button" className="sp-cta" onClick={nextTalk.go} data-testid="choukai-board-next-talk">
                {nextTalk.label}
              </button>
            )}
          </div>
        </div>
      </div>
    );

  return (
    <div className="sp" data-testid="choukai-speak" data-at={at} data-part={part}>
      <div className="sp-head">
        <div>
          <h3>{T.partTitle[part][0]}</h3>
          <p>{T.partTitle[part][1]}</p>
        </div>
        <div>
          {partsBar}
        </div>
      </div>
      <div className={`sp-talk${part === 2 ? " is-call" : ""}`}>
        {part === 2 && (
          <div className="sp-card">
            <b>{T.card[0]}</b>
            <span>{T.card[1]}</span>
            <ul>
              <li>
                <i>{agreed ? "✓" : ""}</i>
                {T.card[2]}
              </li>
              <li>
                <i>{agreed ? "✓" : ""}</i>
                {T.card[3]}
              </li>
            </ul>
          </div>
        )}
        <ul className="sp-seats" data-count={seats.length}>
          {seats.map((w, i) => {
            const l = last?.who === w ? last : null;
            const hush = help === "sound" && w !== "r";
            return (
              <li key={w} data-who={w} data-side={i === 0 ? "start" : i === seats.length - 1 ? "end" : undefined} aria-current={w === now ? "true" : undefined}>
                {l && (
                  <div key={l.key} className={`sp-strip${hush ? " is-hush" : ""}`}>
                    <p lang="ja" translate="no" aria-hidden={hush || undefined}>
                      {l.said ? <span>{l.said}</span> : <Ruby glyphs={glyphs(l.ja.replace(/\//g, ""))} />}
                    </p>
                    {help === "mean" && <small className="sp-mean">{meanOf(l)}</small>}
                  </div>
                )}
                <Figure who={w} talking={w === voice} left={i >= seats.length / 2} />
                <p className="sp-who">
                  <span lang="ja" translate="no">
                    {WHO_JA[w]}
                  </span>
                  {w !== "s" && <small>{w === "r" ? T.you : T.virtual}</small>}
                </p>
              </li>
            );
          })}
        </ul>
      </div>
      <div className="sp-ctl">
        <div>
          <p className="sp-status" data-testid="speak-status">
            {status}
          </p>
          <p className="sp-acts">
            <button type="button" onClick={replay} disabled={rec || sound || !other} data-testid="speak-replay">
              {T.again}
            </button>
            <button
              type="button"
              aria-pressed={slow}
              onClick={() => {
                slowRef.current = !slow;
                setSlow(!slow);
                if (audio.current) audio.current.playbackRate = slow ? 1 : SLOW;
              }}
            >
              {slow ? T.normal : T.slower}
            </button>
          </p>
          <div className="sp-seg" role="group" aria-label={T.helpLabel}>
            {HELPS.filter((h) => h !== "mean" || locale !== "ja").map((h) => (
              <button key={h} type="button" aria-pressed={help === h} onClick={() => setHelp(h)} data-testid={`speak-help-${h}`}>
                {T.help[HELPS.indexOf(h)]}
              </button>
            ))}
          </div>
        </div>
        {turn && !rec ? (
          useMic ? (
            <button type="button" className="sp-mic" onClick={talk} data-testid="speak-mic">
              <Mic aria-hidden />
              {T.mic}
            </button>
          ) : (
            <button
              type="button"
              className="sp-mic is-off"
              onClick={() => {
                if (!micConsented()) saveMicConsent();
                setUseMic(true);
              }}
              data-testid="speak-mic-on"
            >
              <Mic aria-hidden />
              {locale === "en" ? "Allow microphone" : locale === "ja" ? "マイクを許可" : "Izinkan mikrofon"}
            </button>
          )
        ) : rec ? (
          <button type="button" className="sp-mic is-on" onClick={talk} data-testid="speak-mic">
            <span className="sp-wave" aria-hidden>
              <i />
              <i />
              <i />
              <i />
              <i />
              <i />
            </span>
            {T.micOn}
          </button>
        ) : (
          <button type="button" className="sp-mic is-wait" disabled>
            {sound && (
              <span className="sp-wave" aria-hidden>
                <i />
                <i />
                <i />
                <i />
                <i />
                <i />
              </span>
            )}
            {T.listen}
          </button>
        )}
        <div className="sp-cue">
          {turn ? (
            <>
              <div>
                <span>{T.stuck}</span>
                <button type="button" onClick={() => setShown(!shown)} aria-expanded={shown} data-testid="speak-show">
                  {shown ? T.hide : T.show}
                </button>
              </div>
              {turn.options.map((o, i) => (
                <button key={o.ja} type="button" className="sp-hint" onClick={() => answer(i)} data-testid={`speak-option-${i}`}>
                  {T.intent[at]?.[i]}
                  {(shown || !T.intent[at]) && (
                    <span lang="ja" translate="no">
                      <Ruby glyphs={glyphs(o.ja.replace(/\//g, ""))} />
                    </span>
                  )}
                </button>
              ))}
              {rec && <p data-testid="speak-heard">{heard ? `「${heard}」` : T.noteMic}</p>}
            </>
          ) : (
            <p>{part === 3 ? T.noteFree : part === 2 ? T.noteCall : T.noteTurn}</p>
          )}
          {(note || soundFailed) && (
            <p className="sp-note" role="status" data-testid="speak-note">
              {note ?? T.soundFailed}
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
