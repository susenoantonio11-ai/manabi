"use client";

/** Halaman /promo: semua promo dan paket program (docs/243, desain disetujui user 2027-01-01 17:54 WIB). Harga hanya dari server, belum ada = "Harga segera diumumkan". */
import Link from "next/link";
import { useState } from "react";
import { fill } from "@/components/course/jlpt-text";
import { ClassBackButton } from "@/components/layout/page-back";
import { SMART_CLASSROOM_HREF } from "@/lib/practice-links";
import { EXAM_LINKS, PROGRAM_LINKS } from "./landing-menu";
import { OFFERS_TEXT } from "./offers-text";
import { Glyphs, Head, Icon, PackageCards, PriceText } from "./promo-bits";
import { usePromoPrices } from "./promo-facts";
import { useLandingText } from "./use-landing-text";
import "./promo.css";
import "./offers.css";

type Show = "all" | "packages" | "exams" | "classes";
const SHOWS: Show[] = ["all", "packages", "exams", "classes"];
/** Isi Satu Kelas, Paket Bundling, Persiapan Ujian. Baris pertama ditulis dengan kata, urutannya sama dengan compare.rows. */
const INSIDE = [
  [true, true, false],
  [false, true, true],
  [true, true, false],
  [true, true, false],
  [false, true, true],
  [false, true, true],
  [true, true, true],
];
const CLASS_GLYPHS = ["あ", "字", "文", "読", "話"];
const STEP_GLYPHS = ["選", "名", "払", "始"];

export function OffersPage({ start, keep }: { start: string; keep: () => void }) {
  const { T: L, locale } = useLandingText();
  const O = OFFERS_TEXT[locale];
  const { T, soon, jlpt, jft, exam, simulations } = usePromoPrices(locale);
  const [show, setShow] = useState<Show>("all");
  const on = (x: Show) => show === "all" || show === x;
  const packages = T.packages.list;
  const bundle = packages[1].name;
  return (
    <>
      <section className="po-top" aria-labelledby="po-title">
        <div className="lp-wrap">
          <ClassBackButton fallback="/" />
          <div className="po-intro">
            <h1 id="po-title" className="pm-brush">
              {O.title.map((x) => (
                <span key={x}>{x} </span>
              ))}
            </h1>
            <p>{O.body}</p>
            <div className="po-filter" role="group" aria-label={O.filter.label}>
              {SHOWS.map((x) => (
                <button key={x} type="button" aria-pressed={show === x} onClick={() => setShow(x)} data-testid={`po-show-${x}`}>
                  {O.filter[x]}
                </button>
              ))}
            </div>
          </div>
          <article className="po-ticket" data-testid="po-ticket">
            <div>
              <small>{O.main.tag}</small>
              <h2>{bundle}</h2>
              <p>{O.main.body}</p>
              <p className="pm-tiles" aria-hidden>
                <Glyphs of={CLASS_GLYPHS} />
                <em>+</em>
                <Glyphs of={["N1"]} />
                <em>{O.main.or}</em>
                <Glyphs of={["A2"]} />
              </p>
            </div>
            <div>
              <span>{O.main.price}</span>
              <p className="pm-price">
                <PriceText of={soon} />
              </p>
              <Link href={start} className="pm-go" onClick={keep} data-testid="po-bundle">
                {O.main.go}
                <Icon name="arrow" />
              </Link>
            </div>
          </article>
        </div>
      </section>
      {on("packages") && (
        <>
          <section className="lp-wrap" id="tiga-paket" aria-labelledby="po-t-packages">
            <Head id="po-t-packages" title={O.packages} body={T.packages.body} />
            <PackageCards T={T} prices={[soon, soon, exam]} hrefs={["#kelas", start, "#ujian"]} onPick={(i) => (i === 1 ? keep() : setShow("all"))} />
          </section>
          <section className="lp-wrap" aria-labelledby="po-t-compare">
            <Head id="po-t-compare" title={O.compare.title} body={O.compare.body} />
            <div className="pm-card po-table">
              <table>
                <thead>
                  <tr>
                    <th scope="col">
                      <span className="sr-only">{O.compare.what}</span>
                    </th>
                    {packages.map((p) => (
                      <th key={p.name} scope="col">
                        {p.name}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {O.compare.rows.map((name, r) => (
                    <tr key={name}>
                      <th scope="row">{name}</th>
                      {INSIDE[r].map((has, c) => (
                        <td key={c}>
                          {!has ? (
                            <span className="po-none">
                              <span className="sr-only">{O.compare.no}</span>
                            </span>
                          ) : r ? (
                            <>
                              <Icon name="check" />
                              <span className="sr-only">{O.compare.yes}</span>
                            </>
                          ) : c ? (
                            O.compare.every
                          ) : (
                            O.compare.one
                          )}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </>
      )}
      {on("exams") && (
        <section className="lp-wrap" id="ujian" aria-labelledby="po-t-exams">
          <Head id="po-t-exams" title={O.exams.title} body={O.exams.body} />
          <div className="po-exams">
            {EXAM_LINKS.map((p, i) => {
              const x = O.exams.list[i];
              const tags = i && simulations ? [...x.tags, fill(O.exams.simulations, { n: simulations })] : x.tags;
              return (
                <article key={p.key} className="pm-card" data-testid={`po-exam-${p.key}`}>
                  <span className="pm-tiles" aria-hidden>
                    <Glyphs of={[i ? "A2" : "N1"]} />
                  </span>
                  <div>
                    <h3>{L.links[p.key]}</h3>
                    <p>{x.body}</p>
                    <ul>
                      {tags.map((t) => (
                        <li key={t}>{t}</li>
                      ))}
                    </ul>
                  </div>
                  <div>
                    <p className="pm-price">
                      <PriceText of={i ? jft : jlpt} />
                    </p>
                    <Link href={p.href} className="pm-open" aria-label={`${O.exams.go}: ${L.links[p.key]}`}>
                      {O.exams.go}
                    </Link>
                  </div>
                </article>
              );
            })}
          </div>
        </section>
      )}
      {on("classes") && (
        <section className="lp-wrap" id="kelas" aria-labelledby="po-t-classes">
          <Head id="po-t-classes" title={O.classes.title} body={O.classes.body} />
          <div className="pm-three po-classes is-five">
            {PROGRAM_LINKS.map((p, i) => (
              <article key={p.key} className="pm-card" data-testid={`po-class-${p.key}`}>
                <div>
                  <span className="pm-tiles" aria-hidden>
                    <Glyphs of={[CLASS_GLYPHS[i]]} />
                  </span>
                  <div>
                    <h3>{L.links[p.key]}</h3>
                    <p>{O.classes.list[i][0]}</p>
                  </div>
                </div>
                <p>{O.classes.list[i][1]}</p>
                <div>
                  <p className="pm-price">
                    <PriceText of={soon} />
                  </p>
                  <Link href={p.href} className="pm-open" aria-label={`${O.classes.go}: ${L.links[p.key]}`}>
                    {O.classes.go}
                  </Link>
                </div>
              </article>
            ))}
          </div>
        </section>
      )}
      <section className="lp-wrap" aria-labelledby="po-t-how">
        <Head id="po-t-how" title={O.how.title} body={O.how.body} />
        <ol className="pm-card po-how">
          {O.how.list.map(([name, body], i) => (
            <li key={name}>
              <i lang="ja" aria-hidden>
                {STEP_GLYPHS[i]}
              </i>
              <p>
                <b>{name}</b>
                <span>{body}</span>
              </p>
            </li>
          ))}
        </ol>
      </section>
      <section className="lp-wrap" aria-labelledby="po-t-close">
        <div className="pm-card pm-close">
          <div>
            <h2 className="pm-brush" id="po-t-close">
              {O.close.title}
            </h2>
            <p>{O.close.body}</p>
          </div>
          <div className="pm-buttons">
            <Link href={SMART_CLASSROOM_HREF} className="pm-go">
              {T.hero.sample}
              <Icon name="arrow" />
            </Link>
            <Link href="/#sensei" className="pm-line-link">
              {O.close.ask}
            </Link>
          </div>
        </div>
      </section>
    </>
  );
}
