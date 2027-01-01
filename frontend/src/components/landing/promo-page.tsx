"use client";

/** Isi beranda "/" sebagai halaman promosi (docs/242, desain disetujui user 2027-01-01 17:42 WIB). Teks di promo-text.ts dan home-text.ts, harga dan jumlah soal dari server (promo-facts.ts). */
import Link from "next/link";
import { useState, type PointerEvent, type ReactNode } from "react";
import { fill } from "@/components/course/jlpt-text";
import { SourceLink } from "@/components/sources/source-link";
import { MANABI_SENSEI } from "@/lib/brand-assets";
import { PROGRAMS_HREF } from "@/lib/course-labels";
import type { AuthLocale } from "@/lib/i18n/auth-i18n";
import { SMART_CLASSROOM_HREF } from "@/lib/practice-links";
import { HOME_TEXT, type HomeText } from "./home-text";
import { EXAM_LINKS, PROGRAM_LINKS } from "./landing-menu";
import { Head, Icon, PriceText, type Price } from "./promo-bits";
import { A_STROKES, TALK_SENTENCES } from "./promo-data";
import { usePromoFacts } from "./promo-facts";
import { PromoPrep } from "./promo-prep";
import { PromoScreen } from "./promo-screen";
import { PROMO_TEXT, type PromoText } from "./promo-text";
import { PromoTrain } from "./promo-train";
import { useLandingText } from "./use-landing-text";
import "./promo.css";

type Texts = { T: PromoText; H: HomeText };
/** start = halaman belajar siswa atau pendaftaran tamu. keep = simpan bahasa aktif sebelum pindah halaman. */
type Props = { start: string; keep: () => void; /** Sapaan siswa yang sudah masuk. */ welcome: ReactNode };

export function PromoPage({ start, keep, welcome }: Props) {
  const { T: L, locale } = useLandingText();
  const H = HOME_TEXT[locale];
  const T = PROMO_TEXT[locale];
  const { price, stock } = usePromoFacts();
  const soon: Price = { text: T.packages.soon, soon: true };
  const money = (n: number | null): Price => (n ? { soon: false, text: fill(T.packages.from, { x: `Rp${new Intl.NumberFormat("id-ID").format(n)}` }) } : soon);
  const [jlpt, jft] = [money(price("jlpt")), money(price("jft"))];
  return (
    <>
      <Hero T={T} H={H} start={start} keep={keep} welcome={welcome} />
      <Trial T={T} H={H} />
      <Classroom T={T} />
      <PromoTrain
        T={T}
        names={[L.links.jft, L.links.jlpt, L.links.intro, L.links.grammar, T.train.bundle]}
        prices={[jft, jlpt, soon, soon, soon]}
        hrefs={["/course/jft", "/course/jlpt", "/course/introduce-to-japanese", "/grammar", "#paket"]}
        simulations={stock?.jft ?? 0}
        play={H.play}
        pause={H.pause}
      />
      <Packages T={T} start={start} keep={keep} prices={[soon, soon, money(price("jlpt", "jft"))]} />
      <Programs T={T} names={L.links} />
      <PromoPrep T={T} questions={stock?.questions ?? null} locale={locale as AuthLocale} play={H.play} pause={H.pause} />
      <Questions T={T} />
      <Closing T={T} H={H} />
    </>
  );
}

function Hero({ T, H, start, keep, welcome }: Texts & Props) {
  const X = T.hero;
  return (
    <section className="pm-hero" id="beranda" aria-labelledby="lp-hero-title">
      <div className="pm-room" aria-hidden>
        {/* eslint-disable @next/next/no-img-element -- gambar dari /public */}
        <img src="/home/promo-ruang.webp" alt="" width={2880} height={1388} fetchPriority="high" />
        <img src="/home/promo-sensei.webp" alt="" width={941} height={1150} fetchPriority="high" />
        {/* eslint-enable @next/next/no-img-element */}
      </div>
      <div className="lp-wrap">
        <div className="pm-hero-text">
          {welcome ?? (
            <>
              <h1 id="lp-hero-title" className="pm-brush">
                {X.title.map((x) => (
                  <span key={x}>{x} </span>
                ))}
              </h1>
              <p>{X.body}</p>
            </>
          )}
          <div className="pm-buttons">
            <Link href={welcome ? start : "#paket"} className="pm-go" onClick={keep} data-testid="lp-hero-start">
              {welcome ? X.start : X.packages}
              <Icon name="arrow" />
            </Link>
            <Link href={welcome ? "#paket" : SMART_CLASSROOM_HREF} className="pm-line-link" onClick={keep} data-testid="ht-see-classroom">
              {welcome ? X.packages : X.sample}
            </Link>
          </div>
          {!welcome && <small>{X.note}</small>}
        </div>
        <PromoScreen H={H} still={T.room.alt} />
      </div>
    </section>
  );
}

type Point = [number, number];
const BOX = 109; // kanvas KanjiVG
const STEPS = 12;
/** Rata-rata jarak (satuan kanvas) yang masih dianggap mengikuti garis. */
const LIMIT = 13;

/** Titik-titik berjarak sama di sepanjang goresan contoh. */
function sample(d: string): Point[] {
  const p = document.createElementNS("http://www.w3.org/2000/svg", "path");
  p.setAttribute("d", d);
  const length = p.getTotalLength();
  return Array.from({ length: STEPS + 1 }, (_, i) => {
    const q = p.getPointAtLength((length * i) / STEPS);
    return [q.x, q.y];
  });
}

/** Goresan pas bila arah dan tempatnya mengikuti contoh: titik ke-n dibandingkan dengan titik ke-n. */
function follows(d: string, drawn: Point[]) {
  const far = [0];
  for (let i = 1; i < drawn.length; i++) far.push(far[i - 1] + Math.hypot(drawn[i][0] - drawn[i - 1][0], drawn[i][1] - drawn[i - 1][1]));
  const total = far[far.length - 1];
  if (total < 4) return false;
  const gap = sample(d).reduce((sum, q, k) => {
    const at = drawn[Math.max(0, far.findIndex((v) => v >= (total * k) / STEPS - 1e-6))];
    return sum + Math.hypot(at[0] - q[0], at[1] - q[1]);
  }, 0);
  return gap / (STEPS + 1) < LIMIT;
}

/** Titik awal goresan, dibaca dari "M x,y" di datanya. */
const startOf = (d: string) => d.slice(1).match(/[\d.]+/g)!.slice(0, 2).map(Number) as Point;

/** Kotak menulis: setiap goresan あ langsung dinilai. */
function Writing({ H }: { H: HomeText }) {
  const T = H.board;
  const n = A_STROKES.length;
  const [ok, setOk] = useState(0);
  const [ink, setInk] = useState<Point[]>([]);
  const [missed, setMissed] = useState(false);
  const done = ok >= n;
  const [x, y] = done ? [0, 0] : startOf(A_STROKES[ok]);
  const at = (e: PointerEvent<HTMLDivElement>): Point => {
    const r = e.currentTarget.getBoundingClientRect();
    return [((e.clientX - r.left) / r.width) * BOX, ((e.clientY - r.top) / r.height) * BOX];
  };
  const down = (e: PointerEvent<HTMLDivElement>) => {
    if (done) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    setInk([at(e)]);
    setMissed(false);
  };
  const move = (e: PointerEvent<HTMLDivElement>) => {
    const q = at(e);
    setInk((s) => (s.length ? [...s, q] : s));
  };
  const up = () => {
    if (!ink.length) return;
    const pass = follows(A_STROKES[ok], ink);
    setInk([]);
    setMissed(!pass);
    if (pass) setOk(ok + 1);
  };
  return (
    <>
      <div className="pm-pad">
        <div onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={() => setInk([])} data-testid="ht-pad">
          <svg viewBox={`0 0 ${BOX} ${BOX}`} role="img" aria-label={T.area}>
            <path d="M54.5 4V105M4 54.5H105" className="is-guide" />
            {A_STROKES.map((d, i) => (
              <path key={d} d={d} className={i < ok ? "is-done" : i === ok ? "is-now" : undefined} />
            ))}
            {ink.length > 1 && <path className="is-ink" d={`M${ink.map((q) => q.map((v) => v.toFixed(1)).join(" ")).join("L")}`} />}
            {!done && !ink.length && (
              <g>
                <circle cx={x} cy={y} r="4.6" />
                <text x={x} y={y + 2.1}>
                  {ok + 1}
                </text>
              </g>
            )}
          </svg>
        </div>
      </div>
      <p className="pm-say" aria-live="polite" data-testid="ht-say">
        {done ? T.done : fill(missed ? T.miss : ok ? T.next : T.begin, { i: ok + 1, n })}
      </p>
      <p className="pm-foot">
        <button
          type="button"
          onClick={() => {
            setOk(0);
            setInk([]);
            setMissed(false);
          }}
          data-testid="ht-redo"
        >
          {T.redo}
        </button>
        <SourceLink to="kanjivg" />
      </p>
    </>
  );
}

const OPTIONS = ["たおれて", "おくれて", "はなれて", "わすれて"];
const ANSWER = 1;

function Question({ H }: { H: HomeText }) {
  const T = H.exam;
  const [picked, setPicked] = useState<number | null>(null);
  return (
    <>
      <p className="pm-q" lang="ja">
        約束の時間に<u>遅れて</u>すみません。
      </p>
      <div className="pm-options" lang="ja">
        {OPTIONS.map((o, i) => (
          <button key={o} type="button" className={picked === null ? undefined : i === ANSWER ? "is-right" : i === picked ? "is-wrong" : undefined} aria-pressed={picked === i} onClick={() => setPicked(i)}>
            <i>{i + 1}</i>
            {o}
          </button>
        ))}
      </div>
      <p className="pm-say" aria-live="polite" data-testid="ht-why">
        <b>{picked === null ? T.ask : picked === ANSWER ? T.right : T.wrong}</b> {picked === null ? T.question : T.why[picked]}
      </p>
      <p className="pm-foot">{T.sample}</p>
    </>
  );
}

function Talk({ H }: { H: HomeText }) {
  const T = H.sensei;
  const [i, setI] = useState(0);
  const [question, answer, meaning] = T.talks[i];
  return (
    <>
      <p className="pm-me">{question}</p>
      <div className="pm-reply" aria-live="polite" data-testid="ht-answer">
        {/* eslint-disable-next-line @next/next/no-img-element -- foto kecil dari /public */}
        <img src={MANABI_SENSEI.icon} alt={T.alt} width={MANABI_SENSEI.iconSize} height={MANABI_SENSEI.iconSize} loading="lazy" />
        <div>
          <p>{answer}</p>
          <p>
            <b lang="ja">{TALK_SENTENCES[i]}</b>
            {meaning}
          </p>
        </div>
      </div>
      <div className="pm-asks" role="group" aria-label={T.pick}>
        {T.talks.map(([q], k) => (
          <button key={q} type="button" aria-pressed={k === i} onClick={() => setI(k)}>
            {q}
          </button>
        ))}
      </div>
      <p className="pm-foot">{T.note}</p>
    </>
  );
}

function Trial({ T, H }: Texts) {
  const X = T.trial;
  return (
    <section className="lp-wrap" id="jam1" aria-labelledby="pm-t-try">
      <Head id="pm-t-try" title={X.title} body={X.body} />
      <div className="pm-three">
        {(
          [
            ["書く", X.write, undefined, <Writing key="w" H={H} />],
            ["解く", X.solve, "jam5", <Question key="q" H={H} />],
            ["聞く", X.ask, "sensei", <Talk key="t" H={H} />],
          ] as const
        ).map(([ja, title, id, body]) => (
          <article key={ja} id={id} className="pm-card pm-try">
            <h3>
              <b lang="ja">{ja}</b>
              {title}
            </h3>
            {body}
          </article>
        ))}
      </div>
    </section>
  );
}

const Checks = ({ items }: { items: string[] }) => (
  <ul className="pm-checks">
    {items.map((x) => (
      <li key={x}>
        <Icon name="check" />
        {x}
      </li>
    ))}
  </ul>
);

function Classroom({ T }: { T: PromoText }) {
  const X = T.room;
  return (
    <section className="lp-wrap" aria-labelledby="pm-t-room">
      <Head id="pm-t-room" title={X.title} body={X.body} />
      <div className="pm-card pm-class">
        {/* eslint-disable-next-line @next/next/no-img-element -- gambar dari /public */}
        <img src="/home/promo-kelas.webp" srcSet="/home/promo-kelas-800.webp 800w, /home/promo-kelas.webp 1600w" sizes="(max-width: 1100px) 100vw, 1000px" alt={X.alt} width={1600} height={826} loading="lazy" />
        <div>
          <h3>{X.gives}</h3>
          <Checks items={X.list} />
          <Link href={SMART_CLASSROOM_HREF} className="pm-dark">
            {T.hero.sample}
            <Icon name="arrow" />
          </Link>
          <small>{X.note}</small>
        </div>
      </div>
    </section>
  );
}

function Packages({ T, start, keep, prices }: { T: PromoText; start: string; keep: () => void; prices: Price[] }) {
  const X = T.packages;
  // Siswa yang sudah masuk membuka programnya, tamu mendaftar
  const hrefs = [PROGRAMS_HREF, start, "/course/jlpt"];
  return (
    <section className="lp-wrap" id="paket" aria-labelledby="pm-t-packages">
      <Head id="pm-t-packages" title={X.title} body={X.body} />
      <div className="pm-three">
        {X.list.map((p, i) => (
          <article key={p.name} className={i === 1 ? "pm-card pm-pack is-main" : "pm-card pm-pack"} data-testid={`pm-pack-${i}`}>
            <h3>{p.name}</h3>
            <p>{p.lead}</p>
            <p className="pm-price">
              <PriceText of={prices[i]} />
            </p>
            <Link href={hrefs[i]} className={i === 1 ? "pm-go" : "pm-open"} onClick={keep}>
              {p.go}
            </Link>
            <Checks items={p.items} />
          </article>
        ))}
      </div>
    </section>
  );
}

const GLYPHS = ["あ", "語", "字", "文", "読", "話", "N1", "A2"];

function Programs({ T, names }: { T: PromoText; names: ReturnType<typeof useLandingText>["T"]["links"] }) {
  const X = T.programs;
  return (
    <section className="lp-wrap" id="program" aria-labelledby="pm-t-programs">
      <Head id="pm-t-programs" title={X.title} body={X.body} />
      <div className="pm-four">
        {[...PROGRAM_LINKS, ...EXAM_LINKS].map((p, i) => (
          <Link key={p.key} href={p.href} className="pm-card pm-program" data-testid={`ht-class-${p.key}`}>
            <i lang="ja" aria-hidden>
              {GLYPHS[i]}
            </i>
            <span>
              <b>{names[p.key]}</b>
              <span>{X.about[i]}</span>
            </span>
          </Link>
        ))}
      </div>
    </section>
  );
}

function Questions({ T }: { T: PromoText }) {
  return (
    <section className="lp-wrap" aria-labelledby="pm-t-faq">
      <Head id="pm-t-faq" title={T.faq.title} body={T.faq.body} />
      <dl className="pm-two">
        {T.faq.list.map(([q, a]) => (
          <div key={q} className="pm-card">
            <dt>{q}</dt>
            <dd>{a}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

/** #filosofi = tujuan tautan Tsunagu dan "Mengapa MANABI hadir". */
function Closing({ T, H }: Texts) {
  return (
    <section className="lp-wrap" id="filosofi" aria-labelledby="pm-t-why">
      <div className="pm-reason">
        <h2 id="pm-t-why">{H.why.title}</h2>
        <p>{H.why.body}</p>
      </div>
      <div className="pm-card pm-close">
        <div>
          <h2 className="pm-brush">
            {H.close.title.map((x) => (
              <span key={x}>{x} </span>
            ))}
          </h2>
          <p>{T.close}</p>
        </div>
        <div className="pm-buttons">
          <Link href="#paket" className="pm-go" data-testid="lp-cta">
            {T.hero.packages}
            <Icon name="arrow" />
          </Link>
          <Link href={SMART_CLASSROOM_HREF} className="pm-line-link">
            {T.hero.sample}
          </Link>
        </div>
      </div>
    </section>
  );
}
