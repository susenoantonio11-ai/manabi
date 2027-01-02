"use client";

/**
 * Halaman utama Daily Conversation Class di /practice/choukai (docs/252, disuruh kerjakan user 2027-01-02 12:48 WIB, dirampingkan dari
 * gambarnya). Semua contohnya benar-benar bersuara dan bisa dijawab. Ruang kelasnya tetap /practice/choukai/learning/class.
 */
import Link from "next/link";
import { memo, useEffect, useState } from "react";
import { Mic } from "lucide-react";
import { useVoicePlayer, Wave, type VoicePlayer } from "@/components/choukai/choukai-play";
import { QUICK, SPOKEN, TALKS } from "@/components/choukai/choukai-master-data";
import { CHOUKAI_MASTER_TEXT } from "@/components/choukai/choukai-master-text";
import { glyphs, PARTS, WHO_JA, type Who } from "@/components/choukai/speak-data";
import { Figure, Ruby } from "@/components/choukai/speak-figure";
import { SPEAK_TEXT } from "@/components/choukai/speak-text";
import { fill } from "@/components/course/jlpt-text";
import { ClassBackButton } from "@/components/layout/page-back";
import { VoiceSources } from "@/components/sources/voice-sources";
import { CLASS_DOORS } from "@/lib/class-doors";
import { PROGRAMS_HREF } from "@/lib/course-labels";
import { Checks, Head, Icon, PriceText } from "../promo-bits";
import { usePromoPrices } from "../promo-facts";
import { useLandingText } from "../use-landing-text";
import { FORMS, PLACES, QUICK_HERE, STEP_JA } from "./dc-data";
import { DC_TEXT } from "./dc-text";
import SCENES from "./scenes.json";
import { useSpeakDemo } from "./use-speak-demo";
import "../promo.css";
import "../offers.css";
import "../kanji-vocabulary/kanji-vocabulary.css";
import "./conversation.css";

const ROOM = CLASS_DOORS["/practice/choukai"];
const SPEAK_ROOM = `${ROOM}?view=class&talk=store&tab=board&step=form&do=speak`;

const ja = (s: string) => <Ruby glyphs={glyphs(s.replace(/\//g, ""))} />;
const useTexts = () => {
  const { locale, T: L } = useLandingText();
  return { locale, L, T: DC_TEXT[locale], C: CHOUKAI_MASTER_TEXT[locale], S: SPEAK_TEXT[locale] };
};

function PlayButton({ player, series, cuts, label, testId, tone }: { player: VoicePlayer; series: string; cuts: Parameters<VoicePlayer["toggle"]>[1]; label: string; testId: string; tone?: "navy" | "red" }) {
  const { C } = useTexts();
  const on = player.now?.series === series;
  return (
    <button type="button" className={`dc-play${tone ? ` is-${tone}` : ""}`} aria-label={`${on ? C.stop : C.play}: ${label}`} data-playing={on} onClick={() => player.toggle(series, cuts)} data-testid={testId}>
      <Icon name={on ? "pause" : "play"} />
    </button>
  );
}

/** Gambar tempatnya. Tokoh yang sedang terdengar menggerakkan mulutnya, yang lain diam. */
const Scene = memo(function Scene({ id, label }: { id: keyof typeof SCENES; label: string }) {
  return <svg viewBox="0 44 1000 496" preserveAspectRatio="xMidYMin slice" role="img" aria-label={label} dangerouslySetInnerHTML={{ __html: SCENES[id] }} />;
});

/** Lima tempat: dengarkan percakapannya, lalu jawab satu pertanyaan. */
function Places({ player, done, reset }: { player: VoicePlayer; done: Set<string>; reset: (series: string) => void }) {
  const { T, C, locale } = useTexts();
  const [n, setN] = useState(0);
  const [mine, setMine] = useState<number | null>(null);
  const place = PLACES[n];
  const talk = TALKS[place.id];
  const text = C.talk[place.id];
  const series = `talk-${place.id}`;
  const now = player.now?.series === series ? player.now.index : null;
  const heard = done.has(series) && now === null;
  const pick = (k: number) => {
    player.stop();
    reset(`talk-${PLACES[k].id}`);
    setMine(null);
    setN(k);
  };
  return (
    <div className="dc-side">
      <div className="dc-scene" data-testid="dc-scene" data-place={place.id} data-talking={now === null ? undefined : place.who[now]}>
        <Scene id={place.id as keyof typeof SCENES} label={text.place} />
        <div className="dc-caption" style={now === null ? undefined : ({ "--x": `${place.x[place.who[now]]}%` } as React.CSSProperties)} data-on={now !== null || undefined}>
          <PlayButton player={player} series={series} cuts={talk.cuts} label={text.place} testId="dc-scene-play" />
          <div aria-live="polite" data-testid="dc-caption">
            {now !== null ? (
              <>
                <p lang="ja">{ja(place.lines[now])}</p>
                {locale !== "ja" && <small>{text.lines[now]}</small>}
              </>
            ) : mine !== null ? (
              <>
                <b>{mine === talk.answer ? C.right : fill(C.wrong, { a: talk.options[talk.answer] })}</b>
                <small>{text.why}</small>
              </>
            ) : (
              <>
                <b>{text.ask}</b>
                {heard ? (
                  <span className="dc-answers" lang="ja">
                    {talk.options.map((o, i) => (
                      <button key={o} type="button" onClick={() => setMine(i)} data-testid={`dc-answer-${i}`}>
                        {o}
                      </button>
                    ))}
                  </span>
                ) : (
                  <small>{player.failed === series ? C.failed : T.first}</small>
                )}
              </>
            )}
          </div>
        </div>
      </div>
      <div className="dc-places" role="group" aria-label={T.pick}>
        {PLACES.map((p, k) => (
          <button key={p.id} type="button" aria-pressed={k === n} onClick={() => pick(k)} data-testid={`dc-place-${p.id}`}>
            <b>N{TALKS[p.id].level}</b>
            <span>{T.places[k]}</span>
          </button>
        ))}
      </div>
    </div>
  );
}

function Steps() {
  const { T } = useTexts();
  return (
    <section className="lp-wrap" aria-labelledby="dc-t-steps">
      <div className="pm-card dc-steps">
        <h2 id="dc-t-steps">{T.steps.title}</h2>
        <ol>
          {T.steps.list.map(([name, body], i) => (
            <li key={STEP_JA[i]}>
              <p>
                <b lang="ja">{STEP_JA[i]}</b> {name}
              </p>
              <small>{body}</small>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}

const SEATS: Who[] = ["s", "m", "a", "r"];

/** Awal kelas bicara, berjalan sungguhan: bersuara, mulutnya bergerak, dan jawabannya mengubah percakapan. */
function Speak({ player }: { player: VoicePlayer }) {
  const { T, S, locale } = useTexts();
  const X = T.speak;
  const d = useSpeakDemo(player.stop);
  const { at, line, turn, rec, trouble } = d;
  const busy = player.now !== null;
  const { running, pause, quiet } = d;
  // Suara lain di halaman ini diputar: percakapannya menunggu
  useEffect(() => {
    if (!busy) return;
    if (running) pause();
    else quiet();
  }, [busy, running, pause, quiet]);
  const talking: Who | null = rec ? "r" : d.sound ? line.who : at.endsWith(">") && !d.held ? "r" : null;
  const part = at === "idle" ? 0 : at === "end" ? 2 : ["s1", "s2", "s3", "t1", "t1>"].includes(at) ? 0 : 1;
  const [key, option] = line.key.split("-");
  const mean = locale === "ja" ? "" : option === undefined ? S.mean[key] : S.optionMean[key][Number(option)];
  const status = at === "idle" ? X.ready : at === "end" ? X.endTitle : rec ? S.talkNow : turn ? fill(S.waits, { n: WHO_JA[line.who] }) : fill(S.speaking, { n: WHO_JA[line.who] });
  const sub = at === "idle" ? X.readySub : at === "end" ? X.endSub : turn ? X.turnSub : X.playSub;
  const note = !trouble ? null : trouble.kind === "sound" ? S.soundFailed : trouble.kind === "miss" ? fill(S.notCaught, { t: trouble.heard }) : S.micError[trouble.kind];
  return (
    <section className="lp-wrap" id="bicara" aria-labelledby="dc-t-speak">
      <Head id="dc-t-speak" title={X.title} body={X.body} />
      <div className="pm-card dc-speak" data-testid="dc-speak" data-at={at} data-sound={d.sound}>
        <div>
          <ul className="dc-stage">
            {SEATS.map((w, i) => (
              <li key={w} data-who={w} aria-current={(turn || rec ? "r" : line.who) === w ? "true" : undefined}>
                {line.who === w && at !== "end" && (
                  <div key={line.key} className="dc-say" data-testid="dc-say">
                    <p lang="ja">{line.said ?? ja(line.ja)}</p>
                    {mean && <small>{mean}</small>}
                  </div>
                )}
                <Figure who={w} talking={talking === w} left={i > 1} />
                <p className="dc-name">
                  <b lang="ja">{WHO_JA[w]}</b>
                  {w === "r" && <small>{S.you}</small>}
                </p>
              </li>
            ))}
          </ul>
          <div className="dc-ctl">
            <div>
              <p data-testid="dc-status">
                <b>{status}</b>
              </p>
              <p>{sub}</p>
              {turn && !rec && (
                <button type="button" className="dc-link" onClick={d.again} disabled={d.sound} data-testid="dc-again">
                  {S.again}
                </button>
              )}
            </div>
            {turn ? (
              <button type="button" className={`dc-main${rec ? " is-rec" : ""}`} onClick={d.talk} data-testid="dc-mic">
                <Mic aria-hidden />
                {rec ? S.micOn : S.mic}
              </button>
            ) : running ? (
              <button type="button" className="dc-main is-plain" onClick={pause} data-testid="dc-pause">
                <Icon name="pause" />
                {X.pause}
              </button>
            ) : (
              <button type="button" className={at === "end" ? "dc-main is-plain" : "dc-main"} onClick={d.held ? d.resume : d.start} data-testid="dc-start">
                <Icon name="play" />
                {d.held ? X.resume : at === "end" ? S.done : X.begin}
              </button>
            )}
            <div className="dc-options" aria-live="polite">
              {note && <p className="dc-trouble" role="status" data-testid="dc-trouble">{note}</p>}
              {turn && !rec ? (
                turn.options.map((o, i) => (
                  <button key={o.ja} type="button" onClick={() => d.answer(i)} data-testid={`dc-option-${i}`}>
                    <span lang="ja">{ja(o.ja)}</span>
                    {locale !== "ja" && <small>{S.intent[at][i]}</small>}
                  </button>
                ))
              ) : at === "end" ? (
                <Link href={SPEAK_ROOM} className="pm-go" data-testid="dc-continue">
                  {X.go}
                  <Icon name="arrow" />
                </Link>
              ) : (
                !note && <p className="dc-wait">{rec ? d.heard || S.noteMic : X.wait}</p>
              )}
            </div>
          </div>
        </div>
        <div className="dc-plan">
          <h3>{X.plan}</h3>
          <ol>
            {PARTS.map((p, i) => (
              <li key={p} aria-current={i === part ? "step" : undefined}>
                <b lang="ja">{p}</b>
                <span>{X.parts[i]}</span>
                <em>{S.plan[i][0]}</em>
              </li>
            ))}
          </ol>
          <Link href={SPEAK_ROOM} className="pm-dark" data-testid="dc-speak-room">
            {X.go}
            <Icon name="arrow" />
          </Link>
        </div>
      </div>
      <p className="pm-note">{X.note}</p>
    </section>
  );
}

function Forms({ player }: { player: VoicePlayer }) {
  const { T, C } = useTexts();
  const [n, setN] = useState(0);
  const f = SPOKEN[n];
  const rows = [
    [C.longForm, FORMS[n][0], f.longClip, "navy"],
    [C.shortForm, FORMS[n][1], f.shortClip, "red"],
  ] as const;
  return (
    <div className="pm-card dc-half" data-testid="dc-forms">
      <h2>{T.forms.title}</h2>
      <p>
        {C.spoken[n][1]} {C.spoken[n][0]}
      </p>
      <div className="dc-chips" role="group" aria-label={T.forms.pick} lang="ja">
        {SPOKEN.map((x, i) => (
          <button
            key={x.name}
            type="button"
            aria-pressed={i === n}
            onClick={() => {
              player.stop();
              setN(i);
            }}
            data-testid={`dc-form-${i}`}
          >
            {x.name}
          </button>
        ))}
      </div>
      {rows.map(([name, line, clip, tone]) => (
        <div key={clip} className="dc-row" data-tone={tone}>
          <PlayButton player={player} series={clip} cuts={[{ clip }]} label={name} testId={`dc-${tone === "navy" ? "long" : "short"}`} tone={tone} />
          <div>
            <small>{player.failed === clip ? C.failed : name}</small>
            <p lang="ja">{ja(line)}</p>
          </div>
          <Wave player={player} cut={{ clip }} bars={34} />
        </div>
      ))}
    </div>
  );
}

function Quick({ player }: { player: VoicePlayer }) {
  const { T, C } = useTexts();
  const [n, setN] = useState(0);
  const [mine, setMine] = useState<number | null>(null);
  const q = QUICK[QUICK_HERE[n]];
  const shown = mine !== null;
  return (
    <div className="pm-card dc-half" data-testid="dc-quick">
      <h2>{T.quick.title}</h2>
      <p>{T.quick.body}</p>
      <div className="dc-row">
        <PlayButton player={player} series={q.clip} cuts={[{ clip: q.clip }]} label={C.quickListen} testId="dc-quick-play" tone="navy" />
        {shown ? (
          <p lang="ja" data-testid="dc-quick-ask">
            {q.ask}
          </p>
        ) : (
          <>
            <div>
              <small>{player.failed === q.clip ? C.failed : C.quickHint}</small>
            </div>
            <Wave player={player} cut={{ clip: q.clip }} bars={34} />
          </>
        )}
      </div>
      <ul className="dc-replies">
        {q.replies.map((r, i) => (
          <li key={r.clip} data-state={!shown ? undefined : i === q.answer ? "right" : i === mine ? "wrong" : undefined}>
            <PlayButton player={player} series={r.clip} cuts={[{ clip: r.clip }]} label={fill(C.answerN, { n: i + 1 })} testId={`dc-reply-${i}`} />
            {shown ? (
              <span lang="ja">{r.ja}</span>
            ) : (
              <button type="button" onClick={() => setMine(i)} aria-label={`${C.quickPick}: ${i + 1}`} data-testid={`dc-pick-${i}`}>
                {C.quickPick}
              </button>
            )}
          </li>
        ))}
      </ul>
      <p className="dc-why" aria-live="polite" data-testid="dc-why">
        {shown && (
          <>
            <b>{mine === q.answer ? C.right : C.notYet}</b> {C.quick[QUICK_HERE[n]][q.answer]}{" "}
          </>
        )}
        {shown ? (
          <button
            type="button"
            className="dc-link"
            onClick={() => {
              player.stop();
              setMine(null);
              setN((n + 1) % QUICK_HERE.length);
            }}
            data-testid="dc-quick-next"
          >
            {T.quick.next}
          </button>
        ) : (
          T.quick.made
        )}
      </p>
    </div>
  );
}

function Close({ start, keep }: { start: string; keep: () => void }) {
  const { T, L, locale } = useTexts();
  const X = T.close;
  const { classPrice } = usePromoPrices(locale);
  return (
    <section className="lp-wrap" aria-labelledby="dc-t-close">
      <div className="pm-card pm-close kv-close">
        <div>
          <h2 id="dc-t-close" className="pm-brush">
            {X.title.map((x) => (
              <span key={x}>{x} </span>
            ))}
          </h2>
          <p>{X.body}</p>
          <Link href={`${ROOM}?talk=store`} className="pm-dark">
            {T.enter}
            <Icon name="arrow" />
          </Link>
        </div>
        <article className="po-ticket" data-testid="dc-ticket">
          <div>
            <small>{X.tag}</small>
            <h3>{L.links.conversation}</h3>
            <Checks items={X.items} />
          </div>
          <div>
            <span>{X.price}</span>
            <p className="pm-price">
              <PriceText of={classPrice} />
            </p>
            <Link href={start} className="pm-go" onClick={keep} data-testid="dc-take">
              {X.take}
            </Link>
            <Link href="/promo" className="pm-line-link" onClick={keep}>
              {X.all}
            </Link>
          </div>
        </article>
      </div>
      <p className="pm-note">
        {X.level} <VoiceSources />
      </p>
    </section>
  );
}

export function Conversation({ start, keep }: { start: string; keep: () => void }) {
  const { T } = useTexts();
  const [done, setDone] = useState<Set<string>>(new Set());
  const player = useVoicePlayer((series) => setDone((s) => new Set(s).add(series)));
  const reset = (series: string) => setDone((s) => new Set([...s].filter((x) => x !== series)));
  return (
    <div className="kv dc">
      <section className="kv-hero dc-hero" aria-labelledby="dc-title">
        <div className="lp-wrap">
          <div className="kv-intro">
            <ClassBackButton fallback={PROGRAMS_HREF} />
            <h1 id="dc-title" className="pm-brush">
              {T.title.map((x) => (
                <span key={x}>{x} </span>
              ))}
            </h1>
            <p>{T.body}</p>
            <div className="pm-buttons">
              <Link href={ROOM} className="pm-go" data-testid="dc-enter">
                {T.enter}
                <Icon name="arrow" />
              </Link>
              <a href="#bicara" className="pm-dark">
                {T.trySpeak}
              </a>
            </div>
            <small>
              {T.sample}{" "}
              <Link href="/promo" className="pm-line-link" onClick={keep}>
                {T.packages}
              </Link>
            </small>
          </div>
          <Places player={player} done={done} reset={reset} />
        </div>
      </section>
      <Steps />
      <Speak player={player} />
      <section className="lp-wrap dc-pair">
        <Forms player={player} />
        <Quick player={player} />
      </section>
      <Close start={start} keep={keep} />
    </div>
  );
}
