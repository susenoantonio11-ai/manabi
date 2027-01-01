import type { ReactNode } from "react";
import Link from "next/link";
import type { PromoText } from "./promo-text";

/** Ikon garis kecil beranda. */
const ICONS = {
  arrow: "M5 12h14M13 6l6 6-6 6",
  check: "m5 12.5 4.5 4.5L19 7.5",
  find: "M17.5 11a6.5 6.5 0 1 1-13 0 6.5 6.5 0 0 1 13 0zM16 16l4.5 4.5",
  say: "M4 9v6h4l5 4V5L8 9zM16.5 9a4 4 0 0 1 0 6",
  mute: "M4 9v6h4l5 4V5L8 9zM17 9.5l5 5M22 9.5l-5 5",
  pause: "M9 5v14M15 5v14",
  play: "M8 5.5v13l10.5-6.5z",
  star: "m12 3.5 2.6 5.4 5.9.8-4.3 4.1 1 5.9-5.2-2.8-5.2 2.8 1-5.9-4.3-4.1 5.9-.8z",
};
export const Icon = ({ name }: { name: keyof typeof ICONS }) => (
  <svg className={`pm-ic is-${name}`} viewBox="0 0 24 24" aria-hidden>
    <path d={ICONS[name]} />
  </svg>
);

/** {漢字|よみ} = furigana, [kata] = kata yang ditekan, <kalimat> = kalimat petunjuk, *kata* = tebal, ~kata~ = dicoret. tap dan hint = detik sorotannya. */
export function Ja({ of, tap, hint }: { of: string; tap?: string; hint?: string }): ReactNode {
  const parts = of.match(/\[[^\]]+\]|<[^>]+>|\*[^*]+\*|~[^~]+~|\{[^}]+\}|[^[<*~{]+/g) ?? [];
  return parts.map((p, i) => {
    const inside = <Ja of={p.slice(1, -1)} />;
    if (p[0] === "{") {
      const [word, kana] = p.slice(1, -1).split("|");
      return (
        <ruby key={i}>
          {word}
          <rt>{kana}</rt>
        </ruby>
      );
    }
    if (p[0] === "[") return <mark key={i} data-c={tap}>{inside}</mark>;
    if (p[0] === "<") return <u key={i} data-c={hint}>{inside}</u>;
    if (p[0] === "*") return <b key={i}>{inside}</b>;
    if (p[0] === "~") return <s key={i}>{inside}</s>;
    return p;
  });
}

/** Judul bagian dengan satu kalimat penjelasan. */
export const Head = ({ id, title, body, children }: { id: string; title: string; body: string; children?: ReactNode }) => (
  <header className="pm-head">
    <div>
      <h2 id={id}>{title}</h2>
      <p>{body}</p>
    </div>
    {children}
  </header>
);

/** Harga dari server, atau keterangan bahwa harganya belum ada. */
export type Price = { text: string; soon: boolean };
export const PriceText = ({ of }: { of: Price }) => <b className={of.soon ? "is-soon" : undefined}>{of.text}</b>;

/** Kotak huruf kecil penanda program. */
export const Glyphs = ({ of }: { of: string[] }) => of.map((g) => <i key={g} lang="ja">{g}</i>);

export const Checks = ({ items }: { items: string[] }) => (
  <ul className="pm-checks">
    {items.map((x) => (
      <li key={x}>
        <Icon name="check" />
        {x}
      </li>
    ))}
  </ul>
);

/** Tiga paket, sama di beranda dan /promo. hrefs dan prices berurutan dengan T.packages.list. */
export const PackageCards = ({ T, prices, hrefs, onPick }: { T: PromoText; prices: Price[]; hrefs: string[]; onPick: (i: number) => void }) => (
  <div className="pm-three">
    {T.packages.list.map((p, i) => (
      <article key={p.name} className={i === 1 ? "pm-card pm-pack is-main" : "pm-card pm-pack"} data-testid={`pm-pack-${i}`}>
        <h3>{p.name}</h3>
        <p>{p.lead}</p>
        <p className="pm-price">
          <PriceText of={prices[i]} />
        </p>
        <Link href={hrefs[i]} className={i === 1 ? "pm-go" : "pm-open"} onClick={() => onPick(i)}>
          {p.go}
        </Link>
        <Checks items={p.items} />
      </article>
    ))}
  </div>
);
