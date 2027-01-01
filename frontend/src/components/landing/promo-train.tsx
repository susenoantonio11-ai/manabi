"use client";

/** Promo yang datang dan berlalu seperti shinkansen (docs/242, diminta user 2027-01-01 17:20 WIB): satu program 30 detik. Setiap gambar dihitung dari detiknya, tanpa timer terpisah. */
import Link from "next/link";
import { useRef, type CSSProperties, type ReactNode } from "react";
import { A_STROKES, COUNTS } from "./promo-data";
import { Head, Icon, PriceText, type Price } from "./promo-bits";
import { ramp, useShow } from "./promo-clock";
import type { PromoText } from "./promo-text";

/** Lama satu program, saat keretanya berhenti, dan saat berangkat lagi. */
const EACH = 30;
const ARRIVE = 3.2;
const LEAVE = 27.7;
/** Saat ketiga jendela menyala. */
const LIGHT = [3.3, 9.5, 16];
/** Layar sempit: satu jendela bergantian di bawah tulisannya. Sama dengan promo.css. */
const NARROW = "(max-width: 1240px)";

const COLORS = ["#1668c7", "#c71925", "#1b8a5a", "#d99a00", "#0a2a72"];
const WAVE = [18, 40, 72, 55, 90, 62, 34, 70, 100, 58, 30, 64, 84, 46, 22, 52, 76, 38, 60, 28];

const List = ({ of }: { of: string[] }) => (
  <ul className={of.length === 3 ? "pm-list is-tall" : "pm-list"} lang="ja">
    {of.map((x) => (
      <li key={x}>{x}</li>
    ))}
  </ul>
);
const Num = ({ n, unit }: { n: number; unit?: string }) => (
  <p className="pm-num">
    <b data-n={n} />
    <span>{unit}</span>
  </p>
);

function draw(box: HTMLElement, t: number, names: string[]) {
  const narrow = matchMedia(NARROW).matches;
  const trains = [...box.querySelectorAll<HTMLElement>(".pm-train")];
  const all = <E extends Element = HTMLElement>(q: string, from: Element = box) => [...from.querySelectorAll<E & ElementCSSInlineStyle>(q)];
  const one = (q: string) => box.querySelector<HTMLElement>(q)!;
  const k = Math.floor(t / EACH) % trains.length;
  const u = t % EACH;
  const width = box.clientWidth;
  const far = width + (narrow ? 260 : 60);
  const gone = width + 60;
  let x = 0;
  let size = 1;
  let speed = 0;
  if (u < ARRIVE) {
    const p = 1 - u / ARRIVE;
    x = far * p ** 3;
    speed = (3 * p * p * far) / ARRIVE;
    size = 1 - 0.16 * p * p;
  } else if (u >= LEAVE) {
    const p = (u - LEAVE) / (EACH - LEAVE);
    x = -gone * 1.06 * p ** 2.6;
    speed = (2.6 * p ** 1.6 * gone) / (EACH - LEAVE);
  }
  trains.forEach((e, i) => (e.style.visibility = i === k ? "visible" : "hidden"));
  const e = trains[k];
  const blur = Math.min(9, speed / 260);
  e.style.transform = `translateX(${x}px) scale(${size})`;
  e.style.filter = blur > 0.35 ? `blur(${(blur * 0.28).toFixed(2)}px)` : "";
  // Saat berangkat badan kereta berakhir di tepi panggung, supaya tidak ada gerbong kosong yang tertinggal
  e.classList.toggle("is-leaving", u >= LEAVE);
  const now = LIGHT.filter((a) => u >= a).length - 1;
  const shown = Math.max(0, now);
  all(".pm-win", e).forEach((w, j) => {
    const q = Math.max(0, u - LIGHT[j]);
    const on = ramp(q, 0.45);
    w.classList.toggle("is-on", on > 0);
    w.classList.toggle("is-now", j === (narrow ? shown : now));
    for (const c of w.children) (c as HTMLElement).style.opacity = String(on);
    all("[data-n]", w).forEach((b) => (b.textContent = String(Math.round(Number(b.dataset.n) * (1 - (1 - ramp(q, 1.1)) ** 3)))));
    all<SVGPathElement>(".pm-ink path", w).forEach((p, i) => {
      const r = ramp(q - 0.3 - i * 0.9, 0.8);
      p.style.strokeDashoffset = String(1.02 - 1.02 * r);
      p.style.opacity = r ? "1" : "0";
    });
    all(".pm-bars i", w).forEach((p, i) => (p.style.clipPath = `inset(0 ${100 - 100 * ramp(q - 0.2 - i * 0.25, 0.7)}% 0 0)`));
    all(".pm-waves i", w).forEach((p, i) => (p.style.opacity = q * 6 > i ? "1" : "0.25"));
    all(".pm-list li, .pm-glyphs i", w).forEach((p, i) => (p.style.opacity = String(ramp(q - 0.25 - i * 0.22, 0.25))));
  });
  all(".pm-dots i", e).forEach((d, j) => d.classList.toggle("is-on", j === shown));
  const wind = one(".pm-wind");
  wind.style.opacity = String(Math.min(0.8, speed / 900));
  wind.style.backgroundPositionX = `${x}px`;
  one("[data-next]").textContent = names[(k + 1) % names.length];
  one("time").textContent = `0:${String(Math.ceil(EACH - u)).padStart(2, "0")}`;
  all("nav button").forEach((b, i) => {
    if (i === k) b.setAttribute("aria-current", "true");
    else b.removeAttribute("aria-current");
    (b.firstChild as HTMLElement).style.transform = `scaleX(${i === k ? u / EACH : 0})`;
  });
}

/** Kepala kereta, digambar sendiri tanpa merek. */
const Nose = ({ color, id }: { color: string; id: string }) => (
  <svg className="pm-nose" viewBox="0 0 300 350" preserveAspectRatio="none" aria-hidden>
    <defs>
      <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor="#dfe7f3" />
        <stop offset=".16" stopColor="#fff" />
        <stop offset=".7" stopColor="#f6f9fd" />
        <stop offset="1" stopColor="#c9d4e6" />
      </linearGradient>
    </defs>
    <path d="M301 0C226 2 186 20 150 62 112 108 44 168 14 226 2 250 2 280 20 300 36 318 62 322 96 322H301Z" fill={`url(#${id})`} />
    <path d="M205 44C176 54 158 72 142 94c-4 6-1 10 6 10h62c12 0 18-6 18-18V52c0-8-10-12-23-8Z" fill="#0b1f4d" />
    <path d="M196 54c-16 7-28 18-38 32l22 0 26-34z" fill="#5f86c9" opacity=".55" />
    <path d="M78 178c-14 14-24 26-30 38 14 2 30-4 38-16 6-10 4-22-8-22Z" fill="#fff6c9" stroke="#8fa3c7" strokeWidth="1.5" />
    <path className="pm-stripe" d="M8 262C60 246 150 250 301 250V268C150 268 70 266 9 284Z" fill={color} />
    <path d="M20 300C36 318 62 322 96 322H301V300Z" fill="#7f8fae" />
  </svg>
);

type Props = {
  T: PromoText;
  /** Nama program berurutan dengan T.train.stops. */
  names: string[];
  prices: Price[];
  hrefs: string[];
  /** Simulasi JFT yang siap dikerjakan. 0 = belum terbaca, angkanya tidak ditampilkan. */
  simulations: number;
  play: string;
  pause: string;
};

export function PromoTrain({ T, names, prices, hrefs, simulations, play, pause }: Props) {
  const R = T.train;
  const box = useRef<HTMLDivElement>(null);
  const show = useShow(box, { draw: (t) => box.current && draw(box.current, t, names), length: EACH * names.length, still: 22 });
  const unit = (stop: number, win: number) => R.stops[stop].windows[win].unit;
  const art: ReactNode[][] = [
    [
      <Num key="n" n={COUNTS.jft} unit={unit(0, 0)} />,
      <List key="l" of={["文字と語彙", "会話と表現", "聴解", "読解"]} />,
      simulations ? <Num key="s" n={simulations} unit={unit(0, 2)} /> : <List key="s" of={["本番形式", "時間つき"]} />,
    ],
    [
      <List key="l" of={["文字・語彙", "文法・読解", "聴解"]} />,
      <div key="w" className="pm-waves">
        {WAVE.map((h, i) => (
          <i key={i} style={{ height: `${h}%` }} />
        ))}
      </div>,
      <div key="b" className="pm-bars">
        <small>{R.sample}</small>
        {(
          [
            ["文字・語彙", 82],
            ["文法・読解", 46],
            ["聴解", 68],
          ] as const
        ).map(([name, v]) => (
          <p key={name}>
            <b lang="ja">{name}</b>
            <i style={{ "--v": `${v}%` } as CSSProperties} />
          </p>
        ))}
      </div>,
    ],
    [
      <svg key="a" className="pm-ink" viewBox="0 0 109 109">
        <line x1="54.5" y1="4" x2="54.5" y2="105" />
        <line x1="4" y1="54.5" x2="105" y2="54.5" />
        {A_STROKES.map((d) => (
          <path key={d} d={d} pathLength={1} />
        ))}
      </svg>,
      <Num key="n" n={COUNTS.letters} unit={unit(2, 1)} />,
      <Num key="d" n={COUNTS.days} unit={unit(2, 2)} />,
    ],
    [
      <Num key="n" n={COUNTS.patterns} unit={unit(3, 0)} />,
      // eslint-disable-next-line @next/next/no-img-element -- gambar dari /public
      <img key="i" src="/home/promo-kelas-800.webp" alt="" width={800} height={413} loading="lazy" />,
      <List key="l" of={["意味", "作り方", "例文", "コツ"]} />,
    ],
    [
      <div key="g" className="pm-glyphs" lang="ja">
        {[..."あ語字文読話"].map((g) => (
          <i key={g}>{g}</i>
        ))}
      </div>,
      <List key="l" of={["JLPT", "JFT"]} />,
      <Num key="n" n={1} unit={unit(4, 2)} />,
    ],
  ];
  return (
    <section className="lp-wrap" aria-labelledby="pm-t-train" data-testid="pm-promo">
      <Head id="pm-t-train" title={R.title} body={R.body}>
        <button type="button" className="pm-pause" onClick={() => show.setPaused(!show.paused)} data-testid="pm-train-pause">
          <Icon name={show.paused ? "play" : "pause"} />
          {show.paused ? play : pause}
        </button>
      </Head>
      <div className="pm-card pm-station" ref={box}>
        <div className="pm-sign">
          <b lang="ja">次は</b>
          <span>{R.next}</span>
          <strong data-next />
          <time />
        </div>
        <div className="pm-stage">
          <div className="pm-rays" />
          <div className="pm-wind" />
          <div className="pm-track" />
          {R.stops.map((s, k) => (
            <article key={k} className="pm-train" style={{ "--c": COLORS[k] } as CSSProperties} data-testid={`pm-train-${k}`}>
              <Nose color={COLORS[k]} id={`pm-nose-${k}`} />
              <div className="pm-body">
                <div className="pm-offer">
                  <h3>{names[k]}</h3>
                  <p>{s.lead}</p>
                  <p className="pm-price">
                    {!prices[k].soon && <span>{R.price}</span>}
                    <PriceText of={prices[k]} />
                  </p>
                  <Link href={hrefs[k]} className="pm-go">
                    {s.go}
                    <Icon name="arrow" />
                  </Link>
                </div>
                <div className="pm-wins">
                  {s.windows.map((w, j) => (
                    <div key={j} className="pm-win">
                      <div className="pm-view">{art[k][j]}</div>
                      <h4>{w.title}</h4>
                      <p>{w.note}</p>
                    </div>
                  ))}
                </div>
                <div className="pm-dots" aria-hidden>
                  <i />
                  <i />
                  <i />
                </div>
              </div>
              <div className="pm-wheels" aria-hidden>
                <i />
                <i />
                <i />
                <i />
              </div>
            </article>
          ))}
          <div className="pm-platform" />
        </div>
        <nav aria-label={R.title}>
          {R.stops.map((s, k) => (
            <button key={k} type="button" onClick={() => show.seek(k * EACH + (show.paused ? 22 : 0))} data-testid={`pm-stop-${k}`}>
              <i />
              {s.tab}
            </button>
          ))}
        </nav>
      </div>
    </section>
  );
}
