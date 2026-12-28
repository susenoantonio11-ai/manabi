"use client";

/**
 * Buku terbuka di bagian atas Grammar Master Class: kumpulan pola kalimat dengan tulisan tegak, satu lembar per level dari N1 sampai N5,
 * lalu lembarnya dibalik ke level berikutnya. Tulisannya tinta hitam berhuruf kuas, tanpa stabilo. Di ponsel tampil satu halaman per level.
 * Nama pola N1 sampai N4 dari curriculum-data.ts, N5 dari daftar pola di Tambah Materi (docs/80), karena bukunya belum ada.
 */
import { Pause, Play } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { grammarBookOf } from "@/components/about/curriculum-data";

const N5 =
  "～は～です ～があります ～がいます ～たい ～ている ～てください ～てから ～ましょう ～ましょうか ～ませんか ～前に ～後で ～とき ～だけ ～から～まで ～に行く ～方 もう～ました あまり～ない ～でしょう ～がほしい ～ないでください ～たり～たりする ～くなる ～になる ～はどうですか ～ください ～てくださいませんか ～がいちばん～ ～から ～ないで ～ながら ～と思う ～より～のほうが".split(" ");
const LEVELS = [1, 2, 3, 4, 5] as const;
type Level = (typeof LEVELS)[number];
/** Banyaknya kolom di halaman kanan dan kiri, lalu panjang satu kolom dalam huruf. N5 lebih sedikit polanya, jadi tulisannya lebih besar. */
const ROOM = { page: [10, 12, 19.2], n5: [7, 7, 14.4] } as const;
/** Jarak ke pola berikutnya, dalam huruf. */
const AROUND = 0.7;
const HOLD = 3.6;
const TURN = 1.3;

/** Nama yang pendek dan utuh saja, tanpa keterangan dalam kurung, supaya mudah dibaca di halaman kecil. */
const patternsOf = (level: Level) =>
  level === 5 ? N5 : [...new Set(grammarBookOf(level)!.lessons.filter((x) => x.k === "p" && /^[^（）／、]{2,8}$/.test(x.p) && x.p.includes("～")).map((x) => x.p))];
/** Mengisi kolom sampai penuh: pola berikutnya, lalu pola terpanjang yang masih muat, supaya halamannya rapat seperti koran. */
function columnsOf(level: Level) {
  const [right, left, long] = level === 5 ? ROOM.n5 : ROOM.page;
  const rest = patternsOf(level);
  const columns = Array.from({ length: right + left }, () => {
    const column: string[] = [];
    let free: number = long;
    for (let next = rest[0]; next; ) {
      column.push(next);
      rest.splice(rest.indexOf(next), 1);
      free -= next.length + AROUND;
      const fits = rest.filter((x) => x.length + AROUND <= free);
      const most = Math.max(...fits.map((x) => x.length));
      next = fits.find((x) => x.length === most) ?? "";
    }
    return column;
  });
  return { level, right: columns.slice(0, right), left: columns.slice(right) };
}
const SHEETS = LEVELS.map(columnsOf);

function Page({ at, side }: { at: number; side: "right" | "left" }) {
  const s = SHEETS[at];
  return (
    <div className={`gb-page is-${side} is-n${s.level}`}>
      {side === "right" && <b><i>N{s.level}</i>文型</b>}
      {s[side].map((column) => <p key={column[0]}>{column.map((x) => <span key={x}>{x}</span>)}</p>)}
    </div>
  );
}

export function GrammarPatternBook({ label, pause, play }: { label: string; pause: string; play: string }) {
  const book = useRef<HTMLDivElement>(null);
  const stopped = useRef(false);
  const [still, setStill] = useState(false);
  const [at, setAt] = useState(0);
  const [turning, setTurning] = useState(false);
  const next = (at + 1) % SHEETS.length;

  useEffect(() => {
    const root = book.current;
    const leaf = root?.querySelector<HTMLElement>(".ix-leaf");
    if (!root || !leaf || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const long = turning ? TURN : HOLD;
    let past = 0;
    let last = 0;
    let frame = 0;
    const run = (t: number) => {
      if (!stopped.current && last) past += Math.min(0.05, (t - last) / 1000);
      last = t;
      const x = Math.min(1, past / long);
      if (turning) {
        const e = x < 0.5 ? 2 * x * x : 1 - (2 - 2 * x) ** 2 / 2;
        const single = root.querySelector<HTMLElement>(".is-left")?.clientWidth === 0;
        leaf.style.transform = `rotateY(${e * (single ? 96 : 180)}deg)`;
        leaf.style.setProperty("--shade", String(Math.sin(Math.PI * e) * 0.12));
      }
      if (x < 1) {
        frame = requestAnimationFrame(run);
        return;
      }
      if (turning) setAt(next);
      setTurning(!turning);
    };
    const look = new IntersectionObserver(([e]) => {
      cancelAnimationFrame(frame);
      last = 0;
      if (e.isIntersecting) frame = requestAnimationFrame(run);
    });
    look.observe(root);
    return () => {
      cancelAnimationFrame(frame);
      look.disconnect();
    };
  }, [turning, next]);

  return (
    <div className="ix-book-top gb" data-testid="grammar-pattern-book">
      <div ref={book} className="ix-open" role="img" aria-label={label} lang="ja" translate="no">
        <Page at={turning ? next : at} side="left" />
        <div className="gb-under">
          <Page at={at} side="right" />
          {/* ponsel: satu halaman, jadi di bawah lembar yang dibalik sudah level berikutnya */}
          {turning && <div className="gb-next"><Page at={next} side="right" /></div>}
        </div>
        <div className="ix-leaf" style={turning ? { visibility: "visible" } : { transform: "none" }}>
          {turning && (
            <>
              <div className="gb-front"><Page at={at} side="left" /></div>
              <div className="gb-front is-phone"><Page at={at} side="right" /></div>
              <div className="gb-back"><Page at={next} side="right" /></div>
            </>
          )}
        </div>
      </div>
      <button type="button" aria-label={still ? play : pause} title={still ? play : pause} onClick={() => { stopped.current = !still; setStill(!still); }}>
        {still ? <Play aria-hidden /> : <Pause aria-hidden />}
      </button>
    </div>
  );
}
