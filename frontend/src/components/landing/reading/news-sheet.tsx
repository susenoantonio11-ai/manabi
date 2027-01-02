"use client";

import Link from "next/link";
import { Fragment, useEffect, useRef } from "react";
import { fill } from "@/components/course/jlpt-text";
import { newsHref } from "@/lib/news-reading";
import { useLandingText } from "../use-landing-text";
import type { SheetNews } from "./rc-data";
import { RC_TEXT } from "./rc-text";

/** Angka satu atau dua digit berdiri tegak di tulisan tegak. */
const upright = (text: string) => text.split(/(?<![0-9])([0-9]{1,2})(?![0-9])/).map((x, i) => (i % 2 ? <u key={i}>{x}</u> : <Fragment key={i}>{x}</Fragment>));

/** Judul dikecilkan sampai muat, lalu lebar isinya dibulatkan ke baris penuh supaya tidak ada baris yang terbelah. */
function fit(art: HTMLElement) {
  const box = art.firstElementChild as HTMLElement;
  const head = box.querySelector("h3")!;
  const body = box.querySelector("p")!;
  head.style.fontSize = body.style.width = "";
  let size = parseFloat(getComputedStyle(head).fontSize);
  while (head.scrollHeight > box.clientHeight && size > 11) head.style.fontSize = `${(size -= 0.5)}px`;
  const line = parseFloat(getComputedStyle(body).lineHeight);
  const room = head.getBoundingClientRect().left - box.getBoundingClientRect().left - parseFloat(getComputedStyle(head).marginLeft);
  body.style.width = `${Math.floor(room / line) * line}px`;
}

/** Satu lembar koran tegak berisi awal lima berita asli. Teksnya tidak diubah. */
export function NewsSheet({ news }: { news: SheetNews[] }) {
  const { locale } = useLandingText();
  const T = RC_TEXT[locale].news;
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const sheet = ref.current!;
    const all = () => sheet.querySelectorAll<HTMLElement>(".rc-art").forEach(fit);
    const watch = new ResizeObserver(all);
    watch.observe(sheet);
    document.fonts.addEventListener("loadingdone", all);
    return () => {
      watch.disconnect();
      document.fonts.removeEventListener("loadingdone", all);
    };
  }, [locale]);
  const day = (d: string) => new Intl.DateTimeFormat(locale === "id" ? "id-ID" : locale === "en" ? "en-GB" : "ja-JP", { dateStyle: "medium", timeZone: "UTC" }).format(new Date(`${d}T00:00:00Z`));
  return (
    <div className="rc-sheet" ref={ref} data-testid="rc-sheet">
      <p className="rc-name" lang="ja" aria-hidden>
        ニュース
      </p>
      {news.map((n) => (
        <Link key={n.id} href={newsHref(n.id)} className="rc-art" data-testid="rc-news">
          <div lang="ja">
            <h3>
              {n.headline.map((x) => (
                <span key={x}>{x}</span>
              ))}
            </h3>
            <p aria-hidden>{upright(n.text)}</p>
          </div>
          <b lang={locale}>{n.title[locale]}</b>
          <small>
            {n.topic[locale]}, {fill(T.minutes, { n: n.minutes })}
            <time dateTime={n.date}>, {day(n.date)}</time>
          </small>
        </Link>
      ))}
    </div>
  );
}
