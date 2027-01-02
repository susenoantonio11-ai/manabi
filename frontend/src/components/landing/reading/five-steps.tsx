"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { fill } from "@/components/course/jlpt-text";
import { mixed, say, textOf, translate } from "@/components/reading/reading-lessons";
import { READING_MASTER_TEXT } from "@/components/reading/reading-master-text";
import { CLASS_DOORS } from "@/lib/class-doors";
import { readJa, stopJa } from "@/lib/ja-voice";
import { Head, Icon, Ja } from "../promo-bits";
import { useLandingText } from "../use-landing-text";
import { POINTS, STEP_JA, TALE, TALE_ASK, TALE_LINES, TALE_OPTIONS, type Mark } from "./rc-data";
import { RC_TEXT } from "./rc-text";

const ROOM = CLASS_DOORS["/practice/reading"];
const MIXED_WORDS = mixed(TALE.words.length, TALE.id);
const MIXED_TITLES = mixed(TALE.titles.length, TALE.title);
const MIXED_EVENTS = mixed(TALE.events.length, TALE.id);

/** Panah dari それ ke かさ, mengikuti letak keduanya di layar. */
function Arrow({ story }: { story: React.RefObject<HTMLDivElement | null> }) {
  const ref = useRef<SVGSVGElement>(null);
  useEffect(() => {
    const box = story.current!;
    const draw = () => {
      const o = box.getBoundingClientRect();
      const at = (mark: Mark) => {
        const b = box.querySelector(`[data-mark="${mark}"]`)!.getBoundingClientRect();
        return { x: b.left - o.left + b.width / 2, top: b.top - o.top, bottom: b.bottom - o.top };
      };
      const [a, z] = [at("sore"), at("umbrella")];
      const mid = (a.top + z.bottom) / 2 - 1;
      const turn = Math.sign(a.x - z.x) * 6;
      const [line, tip] = ref.current!.querySelectorAll("path");
      line.setAttribute("d", `M${a.x} ${a.top - 2}V${mid + 6}Q${a.x} ${mid} ${a.x - turn} ${mid}H${z.x + turn}Q${z.x} ${mid} ${z.x} ${mid - 6}V${z.bottom + 4}`);
      tip.setAttribute("d", `M${z.x - 4.5} ${z.bottom + 8}L${z.x} ${z.bottom + 3}L${z.x + 4.5} ${z.bottom + 8}`);
    };
    const watch = new ResizeObserver(draw);
    watch.observe(box);
    return () => watch.disconnect();
  }, [story]);
  return (
    <svg className="rc-link" ref={ref} aria-hidden data-testid="rc-arrow">
      <path />
      <path />
    </svg>
  );
}

/** Lima langkah kelasnya, dicoba langsung dengan satu cerita N4. */
export function FiveSteps() {
  const { locale } = useLandingText();
  const T = RC_TEXT[locale].steps;
  const M = READING_MASTER_TEXT[locale];
  const story = useRef<HTMLDivElement>(null);
  const [step, setStep] = useState(0);
  const [word, setWord] = useState(0);
  const [mine, setMine] = useState<number | null>(null);
  const [placed, setPlaced] = useState(0);
  const [kana, setKana] = useState(true);
  const [meaning, setMeaning] = useState(false);
  const [reading, setReading] = useState<number | null>(null);
  const [silent, setSilent] = useState(false);
  useEffect(() => () => stopJa(), []);

  const open = (n: number) => {
    setStep(n);
    setMine(null);
    setWord(0);
    setPlaced(0);
  };
  const listen = () => {
    if (reading !== null) {
      stopJa();
      setReading(null);
      return;
    }
    setSilent(false);
    setReading(0);
    void readJa(textOf(TALE), { onIndex: (i) => setReading(i < 0 ? null : i) }).then((r) => {
      if (r !== "failed") return;
      setReading(null);
      setSilent(true);
    });
  };

  const words = TALE.words[word];
  const sets = [
    { ask: <Ja of={TALE_ASK} />, lang: "ja", right: TALE.quiz[0].answer, options: TALE_OPTIONS.map((of, i) => ({ id: i, ja: of })), good: say(TALE.quiz[0].why, locale), bad: T.no },
    {
      ask: <Around text={T.word} word={words[0]} />,
      right: word,
      options: MIXED_WORDS.map((i) => (locale === "ja" ? { id: i, ja: TALE.words[i][1] } : { id: i, text: translate([TALE.words[i][2], TALE.words[i][3]], locale) })),
      good: `${words[0]}（${words[1]}）${locale === "ja" ? "" : ` = ${translate([words[2], words[3]], locale)}`}`,
      bad: T.no,
    },
    { ask: <Around text={T.sore} word="それ" />, right: 1, options: POINTS.map(([, of], i) => ({ id: i, ja: of })), good: say(TALE.point.why, locale), bad: say(TALE.point.hint, locale) },
    null,
    { ask: M.gistAsk, right: 0, options: MIXED_TITLES.map((i) => ({ id: i, ja: TALE.titles[i][0], text: locale === "ja" ? undefined : translate([TALE.titles[i][1], TALE.titles[i][2]], locale) })), good: say(TALE.gist, locale), bad: M.gistWrong },
  ];
  const q = sets[step];
  const solved = q ? mine === q.right : placed === TALE.events.length;
  const lit = (mark: Mark) => (step === 1 && mark === String(word)) || (step === 2 && (mark === "sore" || (mark === "umbrella" && solved)));

  return (
    <section className="lp-wrap" id="langkah" aria-labelledby="rc-t-steps">
      <Head id="rc-t-steps" title={T.title} body={T.body} />
      <div className="pm-card rc-read" data-testid="rc-steps" data-step={step}>
        <div className="kv-rail" role="group" aria-label={T.title}>
          {STEP_JA.map((ja, i) => (
            <button key={ja} type="button" aria-pressed={i === step} onClick={() => open(i)} data-testid={`rc-step-${i}`}>
              <b lang="ja">{ja}</b>
              {T.list[i][0] && <span>{T.list[i][0]}</span>}
              <small>{T.list[i][1]}</small>
            </button>
          ))}
        </div>
        <div className="rc-text">
          <div className="rc-tools">
            <h3 lang="ja">{TALE.title}</h3>
            <div>
              <button type="button" aria-pressed={kana} onClick={() => setKana(!kana)} lang="ja" data-testid="rc-kana">
                {T.kana}
              </button>
              {locale !== "ja" && (
                <button type="button" aria-pressed={meaning} onClick={() => setMeaning(!meaning)} data-testid="rc-meaning">
                  {T.meaning}
                </button>
              )}
              <button type="button" aria-pressed={reading !== null} onClick={listen} data-testid="rc-listen">
                <Icon name={reading === null ? "say" : "pause"} />
                {reading === null ? T.listen : T.stop}
              </button>
            </div>
          </div>
          {silent && (
            <p className="rc-silent" role="status">
              {T.silent}
            </p>
          )}
          <div className="rc-story" ref={story} data-kana={kana} data-testid="rc-story">
            {step === 2 && solved && <Arrow story={story} />}
            {TALE_LINES.map((line, i) => (
              <p key={i} data-on={reading === i || undefined}>
                <span lang="ja">
                  {line.map((x, j) =>
                    typeof x === "string" ? (
                      <Ja key={j} of={x} />
                    ) : (
                      <i key={j} data-mark={x[0]} data-lit={lit(x[0]) || undefined}>
                        <Ja of={x[1]} />
                      </i>
                    ),
                  )}
                </span>
                {meaning && locale !== "ja" && <small>{translate([TALE.lines[i][1], TALE.lines[i][2]], locale)}</small>}
              </p>
            ))}
          </div>
        </div>
        <div className="rc-ans" data-testid="rc-panel">
          <small>{T.list[step][0] || STEP_JA[step]}</small>
          <h3 lang={q?.lang}>{q ? q.ask : M.orderAsk}</h3>
          <div className={step === 3 ? "is-list" : step === 4 || step === 0 ? "is-wide" : undefined}>
            {q
              ? q.options.map((o) => (
                  <button key={o.id} type="button" className={mine === o.id ? (o.id === q.right ? "is-right" : "is-wrong") : undefined} aria-pressed={mine === o.id} onClick={() => setMine(o.id)} data-right={o.id === q.right || undefined} data-testid="rc-option">
                    {"ja" in o && o.ja && (
                      <span lang="ja">
                        <Ja of={o.ja} />
                      </span>
                    )}
                    {"text" in o && o.text && <span>{o.text}</span>}
                  </button>
                ))
              : MIXED_EVENTS.map((i) => (
                  <button key={i} type="button" className={i < placed ? "is-right" : mine === i ? "is-wrong" : undefined} aria-pressed={i < placed} onClick={() => { if (i === placed) { setPlaced(i + 1); setMine(null); } else if (i > placed) setMine(i); }} data-order={i} data-testid="rc-option">
                    <b>{i < placed ? i + 1 : ""}</b>
                    <span>{say(TALE.events[i], locale)}</span>
                  </button>
                ))}
          </div>
          <p aria-live="polite" data-testid="rc-result">
            {q ? (mine === null ? (step === 0 ? T.read : "") : solved ? q.good : q.bad) : solved ? M.orderDone : mine !== null ? M.orderWrong : placed ? M.orderGo : M.orderStart}
          </p>
          {step === 1 && solved && word < TALE.words.length - 1 ? (
            <button
              type="button"
              className="pm-dark"
              onClick={() => {
                setWord(word + 1);
                setMine(null);
              }}
              data-testid="rc-next-word"
            >
              {T.nextWord}
              <Icon name="arrow" />
            </button>
          ) : step < 4 ? (
            <button type="button" className="pm-dark" onClick={() => open(step + 1)} data-testid="rc-next">
              {T.next}
              <Icon name="arrow" />
            </button>
          ) : (
            <Link href={`${ROOM}?level=4`} className="pm-dark" data-testid="rc-more">
              {T.finish}
              <Icon name="arrow" />
            </Link>
          )}
        </div>
      </div>
    </section>
  );
}

/** Kalimat dengan satu kata Jepang di tempat {w}. */
function Around({ text, word }: { text: string; word: string }) {
  const [before, after] = text.split("{w}");
  return (
    <>
      {before}
      <span lang="ja">{word}</span>
      {fill(after, {})}
    </>
  );
}
