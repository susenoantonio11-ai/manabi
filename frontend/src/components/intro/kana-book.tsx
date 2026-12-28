"use client";

/**
 * Buku latihan menulis di bagian atas Introduce to Japanese: buku terbuka dengan 46 hiragana dasar dalam susunan 五十音 (dibaca dari kanan
 * ke kiri, atas ke bawah). Setiap kolom ditulis bersamaan, goresan demi goresan menurut urutan KanjiVG, lalu lembarnya dibalik dan ditulis
 * lagi. Di ponsel tampil satu halaman, bergantian kanan dan kiri. Tanpa tulisan lain.
 */
import { Pause, Play } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { strokesOf } from "./intro-data";

/** Dua halaman, tiap halaman lima kolom dari kanan ke kiri. Spasi = kotak kosong. */
const PAGES = [
  ["あいうえお", "かきくけこ", "さしすせそ", "たちつてと", "なにぬねの"],
  ["はひふへほ", "まみむめも", "や　ゆ　よ", "らりるれろ", "わ　を　ん"],
];
const RIGHT = 0;
const LEFT = 1;
const VIEW = 109;
const SPEED = 92; // satuan KanjiVG per detik
const LIFT = 0.2;
const REST = 0.45; // jeda sebelum huruf berikutnya di kolom yang sama
const HOLD = 2.4;
const TURN = 1.3;
const START = 5.2; // saat dibuka, sebagian huruf sudah tertulis

type Dot = [x: number, y: number, r: number];
type Letter = { strokes: { dots: Dot[]; time: number }[]; total: number };
const cache = new Map<string, Letter>();

/** Goresan menjadi deretan titik kuas: masuk agak tipis, menebal, lalu menipis di ujung goresan yang melengkung. */
function letterOf(c: string): Letter {
  const known = cache.get(c);
  if (known) return known;
  const strokes = strokesOf(c).map((d) => {
    const path = document.createElementNS("http://www.w3.org/2000/svg", "path");
    path.setAttribute("d", d);
    const length = path.getTotalLength();
    const n = Math.max(8, Math.ceil(length / 0.7));
    const a = path.getPointAtLength(0);
    const z = path.getPointAtLength(length);
    const curved = length / Math.max(1, Math.hypot(z.x - a.x, z.y - a.y)) > 1.06;
    const dots = Array.from({ length: n + 1 }, (_, i): Dot => {
      const t = i / n;
      const p = path.getPointAtLength(length * t);
      const enter = 0.78 + 0.22 * Math.min(1, t / 0.1);
      const leave = t > 0.74 ? 1 - (curved ? 0.62 : 0.16) * ((t - 0.74) / 0.26) ** 1.6 : 1;
      return [p.x, p.y, 5.4 * enter * leave * (1 - 0.13 * Math.sin(Math.PI * t))];
    });
    return { dots, time: Math.max(0.28, length / SPEED) };
  });
  const letter = { strokes, total: strokes.reduce((s, x) => s + x.time + LIFT, 0) };
  cache.set(c, letter);
  return letter;
}

type Cell = { col: number; row: number; letter: Letter; from: number };
type Page = { cells: Cell[]; end: number };

/** Kapan setiap huruf mulai ditulis. Kolom mulai sedikit berselang supaya tidak serempak. */
function pageOf(side: number): Page {
  let end = 0;
  const cells = PAGES[side].flatMap((column, col) => {
    let t = ((col * 3 + side * 2) % 5) * 0.32;
    return [...column].flatMap((c, row) => {
      if (c === "　") return [];
      const cell = { col, row, letter: letterOf(c), from: t };
      t += cell.letter.total + REST;
      end = Math.max(end, t);
      return [cell];
    });
  });
  return { cells, end };
}

/** Ukuran satu halaman, dalam lebar halaman = 1. Kotaknya persegi. */
const SIDE_GAP = 0.06;
const BOX = (1 - SIDE_GAP * 2) / 5;
const RATIO = 1.12;
const TOP = (RATIO - BOX * 5) / 2;

const stamp = (g: CanvasRenderingContext2D, [x, y, r]: Dot) => {
  g.beginPath();
  g.ellipse(x, y, r, r * 0.66, -0.75, 0, 7);
  g.fill();
};

class Sheet {
  private base = document.createElement("canvas");
  constructor(private page: Page) {}

  private at(g: CanvasRenderingContext2D, w: number, c: Cell) {
    const k = (w * BOX) / VIEW;
    const pad = 0.03;
    // kolom pertama paling kanan
    g.setTransform(k * (1 - 2 * pad), 0, 0, k * (1 - 2 * pad), w * (SIDE_GAP + BOX * (4 - c.col + pad)), w * (TOP + BOX * (c.row + pad)));
  }

  /** Kertas, kotak latihan, dan bayangan huruf yang akan ditulis: digambar sekali per ukuran. */
  private paper(w: number, h: number) {
    if (this.base.width === w) return;
    this.base.width = w;
    this.base.height = h;
    const g = this.base.getContext("2d");
    if (!g) return;
    g.fillStyle = "#fffdf7";
    g.fillRect(0, 0, w, h);
    const line = Math.max(1, w / 420);
    const x0 = w * SIDE_GAP;
    const y0 = w * TOP;
    const b = w * BOX;
    g.strokeStyle = "#eddcae";
    g.lineWidth = line * 0.8;
    g.setLineDash([line * 3, line * 3]);
    g.beginPath();
    for (let i = 0; i < 5; i++) {
      g.moveTo(x0 + b * (i + 0.5), y0);
      g.lineTo(x0 + b * (i + 0.5), y0 + b * 5);
      g.moveTo(x0, y0 + b * (i + 0.5));
      g.lineTo(x0 + b * 5, y0 + b * (i + 0.5));
    }
    g.stroke();
    g.setLineDash([]);
    g.strokeStyle = "#dcb65a";
    g.lineWidth = line;
    g.beginPath();
    for (let i = 0; i <= 5; i++) {
      g.moveTo(x0 + b * i, y0);
      g.lineTo(x0 + b * i, y0 + b * 5);
      g.moveTo(x0, y0 + b * i);
      g.lineTo(x0 + b * 5, y0 + b * i);
    }
    g.stroke();
    g.fillStyle = "#e9e4d6";
    for (const c of this.page.cells) {
      this.at(g, w, c);
      for (const s of c.letter.strokes) for (const d of s.dots) stamp(g, d);
    }
  }

  /** Halaman pada detik `now`. `before` diisi = hanya kotak yang berubah sejak detik itu yang digambar lagi. */
  draw(canvas: HTMLCanvasElement, now: number, before?: number) {
    const g = canvas.getContext("2d");
    const { width: w, height: h } = canvas;
    if (!g || w < 2) return;
    this.paper(w, h);
    if (before === undefined) {
      g.setTransform(1, 0, 0, 1, 0, 0);
      g.drawImage(this.base, 0, 0);
    }
    for (const c of this.page.cells) {
      if (now <= c.from || (before !== undefined && before > c.from + c.letter.total)) continue;
      if (before !== undefined) {
        const x = Math.round(w * (SIDE_GAP + BOX * (4 - c.col)));
        const y = Math.round(w * (TOP + BOX * c.row));
        const b = Math.ceil(w * BOX);
        g.setTransform(1, 0, 0, 1, 0, 0);
        g.drawImage(this.base, x, y, b, b, x, y, b, b);
      }
      this.at(g, w, c);
      g.fillStyle = "#10131c";
      let t = now - c.from;
      for (const s of c.letter.strokes) {
        if (t <= 0) break;
        const x = Math.min(1, t / s.time);
        const last = Math.floor((x < 1 ? 0.5 - 0.5 * Math.cos(Math.PI * x) : 1) * (s.dots.length - 1));
        for (let i = 0; i <= last; i++) stamp(g, s.dots[i]);
        if (x < 1) {
          g.fillStyle = "#c71925";
          g.beginPath();
          g.arc(s.dots[last][0], s.dots[last][1], 5.4, 0, 7);
          g.fill();
        }
        t -= s.time + LIFT;
      }
    }
  }
}

export function KanaBook({ label, pause, play }: { label: string; pause: string; play: string }) {
  const book = useRef<HTMLDivElement>(null);
  const [still, setStill] = useState(false);
  const stopped = useRef(false);

  useEffect(() => {
    const root = book.current;
    if (!root) return;
    const [left, right, front, back] = root.querySelectorAll("canvas");
    const leaf = root.querySelector<HTMLElement>(".ix-leaf");
    if (!leaf) return;
    const quiet = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const pages = [pageOf(RIGHT), pageOf(LEFT)];
    const sheets = pages.map((p) => new Sheet(p));
    let single = false;
    let shown = RIGHT; // halaman yang tampil di ponsel
    let now = quiet ? 999 : START;
    let turn = -1; // -1 = sedang menulis, 0 sampai 1 = lembar sedang dibalik
    const end = () => (single ? pages[shown].end : Math.max(pages[0].end, pages[1].end)) + HOLD;

    const all = () => {
      const rest = turn < 0 ? now : 0;
      if (single) {
        sheets[turn < 0 ? shown : 1 - shown].draw(right, rest);
        if (turn >= 0) sheets[shown].draw(front, 999);
      } else {
        sheets[LEFT].draw(left, rest);
        sheets[RIGHT].draw(right, turn < 0 ? now : 999);
        if (turn >= 0) {
          sheets[LEFT].draw(front, 999);
          sheets[RIGHT].draw(back, 0);
        }
      }
    };
    const pose = () => {
      leaf.style.visibility = turn < 0 ? "hidden" : "visible";
      if (turn < 0) return;
      const e = turn < 0.5 ? 2 * turn * turn : 1 - (2 - 2 * turn) ** 2 / 2;
      leaf.style.transform = `rotateY(${e * (single ? 96 : 180)}deg)`;
      leaf.style.setProperty("--shade", String(Math.sin(Math.PI * e) * 0.12));
    };
    const size = () => {
      single = left.clientWidth === 0;
      const dpr = Math.min(2, devicePixelRatio || 1);
      const w = Math.round(right.clientWidth * dpr);
      for (const c of [left, right, front, back]) if (c.width !== w) { c.width = w; c.height = Math.round(w * RATIO); }
      all();
    };
    const step = (dt: number) => {
      if (turn >= 0) {
        turn += dt / TURN;
        if (turn >= 1) {
          turn = -1;
          now = 0;
          if (single) shown = 1 - shown;
          all();
        }
        pose();
        return;
      }
      const before = now;
      now += dt;
      if (now >= end()) {
        turn = 0;
        all();
        pose();
        return;
      }
      if (single) sheets[shown].draw(right, now, before);
      else {
        sheets[LEFT].draw(left, now, before);
        sheets[RIGHT].draw(right, now, before);
      }
    };
    size();
    pose();
    const resize = new ResizeObserver(size);
    resize.observe(root);
    let frame = 0;
    let last = 0;
    const run = (t: number) => {
      if (!stopped.current && last) step(Math.min(0.05, (t - last) / 1000));
      last = t;
      frame = requestAnimationFrame(run);
    };
    const look = new IntersectionObserver(([e]) => {
      cancelAnimationFrame(frame);
      last = 0;
      if (e.isIntersecting && !quiet) frame = requestAnimationFrame(run);
    });
    look.observe(root);
    return () => {
      cancelAnimationFrame(frame);
      resize.disconnect();
      look.disconnect();
    };
  }, []);

  return (
    <div className="ix-book-top" data-testid="intro-kana-book">
      <div ref={book} className="ix-open" role="img" aria-label={label}>
        <canvas className="is-left" width={1} height={1} />
        <canvas className="is-right" width={1} height={1} />
        <div className="ix-leaf">
          <canvas width={1} height={1} />
          <canvas width={1} height={1} />
        </div>
      </div>
      <button type="button" aria-label={still ? play : pause} title={still ? play : pause} onClick={() => { stopped.current = !still; setStill(!still); }}>
        {still ? <Play aria-hidden /> : <Pause aria-hidden />}
      </button>
    </div>
  );
}
