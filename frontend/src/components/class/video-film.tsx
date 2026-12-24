"use client";

/**
 * Menggambar papan video untuk diunduh (docs/101). Papannya komponen yang sama dengan pemutar, dipasang di bingkai tersembunyi
 * selebar layar komputer, jadi hasilnya sama walau tombolnya ditekan dari ponsel. Setiap tulisan yang muncul digambar satu
 * kali, lalu AI Worker menyusunnya menurut detiknya bersama Sensei dan suaranya.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createPortal, flushSync } from "react-dom";
import { ExplainerBoard } from "@/components/class/explainer-board";
import { PointsBoard } from "@/components/class/video-board";
import { VideoFigure } from "@/components/class/video-figure";
import { drawElement, fontsFor } from "@/lib/dom-picture";
import { activeAt, boardScene, isAsked, videoUrl, type ExplainerVideo } from "@/lib/explainer-videos";

/** Lebar papan di layar, dan lebar gambarnya di video. */
const WIDE = 1200;
const PIXELS = 1920;
/** Papan soal berubah sedikit demi sedikit selama dibahas. */
const STEPS = 14;
const WAIT = 30_000;

const share = (x: ExplainerVideo, i: number, t: number) => {
  const until = x.scenes[i + 1]?.start ?? x.duration ?? 0;
  return Math.min(1, Math.max(0, (t - x.scenes[i].start) / Math.max(0.5, (until - x.scenes[i].start) * 0.85)));
};

/** Detik saat papan mungkin berubah. */
function moments(x: ExplainerVideo): number[] {
  const end = x.duration ?? 0;
  const at = new Set([0]);
  for (const c of x.captions) if (c.role) at.add(Math.max(0, c.start - 0.05));
  x.scenes.forEach((s, i) => {
    at.add(s.start);
    const until = x.scenes[i + 1]?.start ?? end;
    if (isAsked(s)) for (let n = 1; n <= STEPS; n++) at.add(s.start + ((until - s.start) * 0.85 * n) / STEPS);
  });
  return [...at].filter((t) => t < end).sort((a, b) => a - b);
}

export function VideoFilm({ video: x, onStep, onDone, onError }: { video: ExplainerVideo; onStep: (part: number) => void; onDone: (pictures: Blob) => void; onError: () => void }) {
  const [root, setRoot] = useState<HTMLElement | null>(null);
  const [src, setSrc] = useState<string | null>(null);
  const [time, setTime] = useState(0);
  const [ready, setReady] = useState(false);
  const videoRef = useRef<HTMLVideoElement>(null);
  const screen = useRef<HTMLDivElement>(null);
  const calls = useRef({ onStep, onDone, onError });
  useEffect(() => {
    calls.current = { onStep, onDone, onError };
  });
  const points = useMemo(() => x.captions.filter((c) => c.role), [x.captions]);

  const mount = useCallback((frame: HTMLIFrameElement | null) => {
    const doc = frame?.contentDocument;
    if (!doc) return;
    doc.documentElement.className = document.documentElement.className;
    doc.documentElement.lang = document.documentElement.lang;
    doc.body.className = document.body.className;
    const base = doc.createElement("base");
    base.href = document.baseURI;
    doc.head.append(base);
    const loads: Promise<unknown>[] = [];
    for (const s of document.querySelectorAll<HTMLElement>('link[rel="stylesheet"], style')) {
      const c = doc.importNode(s, true);
      if (c.tagName === "LINK") loads.push(new Promise((r) => ["load", "error"].forEach((e) => c.addEventListener(e, r))));
      doc.head.append(c);
    }
    const still = doc.createElement("style");
    still.textContent = "*, *::before, *::after { transition: none !important; animation: none !important; } body { margin: 0; }";
    doc.head.append(still);
    void Promise.all(loads).then(() => setRoot(doc.body));
  }, []);

  useEffect(() => {
    let alive = true;
    videoUrl(x.id).then(
      (u) => alive && setSrc(u),
      () => alive && calls.current.onError(),
    );
    return () => {
      alive = false;
    };
  }, [x.id]);
  useEffect(() => {
    if (ready) return;
    const late = window.setTimeout(() => calls.current.onError(), WAIT);
    return () => window.clearTimeout(late);
  }, [ready]);

  useEffect(() => {
    const el = screen.current;
    if (!ready || !el) return;
    let alive = true;
    const tick = () => new Promise((r) => window.setTimeout(r, 34));
    /** Papan panjang bergulir halus ke poin yang baru, jadi gulungannya ditunggu sampai diam. */
    const settle = async () => {
      let before = -1;
      for (let n = 0, same = 0; n < 60 && same < 3; n++) {
        await tick();
        const now = el.querySelector(".exb")?.scrollTop ?? 0;
        same = now === before ? same + 1 : 0;
        before = now;
      }
    };
    void (async () => {
      const doc = el.ownerDocument;
      const list = moments(x);
      const canvas = document.createElement("canvas");
      const scale = PIXELS / el.offsetWidth;
      canvas.width = PIXELS;
      canvas.height = Math.round((el.offsetHeight * scale) / 2) * 2;
      const states: { start: number; size: number }[] = [];
      const pictures: Blob[] = [];
      let last = "";
      for (const [i, t] of list.entries()) {
        flushSync(() => setTime(t));
        for (const a of el.getAnimations({ subtree: true })) a.finish(); // pilihan soal yang sedang bergeser ke tempatnya
        await settle();
        const fonts = await fontsFor(el);
        await doc.fonts.ready;
        await settle();
        if (!alive) return;
        const board = el.querySelector<HTMLElement>(".exb")!;
        const now = `${board.scrollTop}|${board.outerHTML.replace(/ data-now="\w+"/g, "")}`;
        if (now !== last) {
          last = now;
          await drawElement(el, canvas, fonts);
          const blob = await new Promise<Blob | null>((r) => canvas.toBlob(r, "image/jpeg", 0.94));
          if (!blob) throw new Error("canvas");
          states.push({ start: t, size: blob.size });
          pictures.push(blob);
        }
        if (!alive) return;
        calls.current.onStep((i + 1) / list.length);
      }
      const from = el.getBoundingClientRect();
      const box = (r: { left: number; top: number; width: number; height: number }) => ({ x: (r.left - from.left) * scale, y: (r.top - from.top) * scale, w: r.width * scale, h: r.height * scale });
      const figure = el.querySelector(".exp-figure")!.getBoundingClientRect();
      const body = (x.keyed ? el.querySelector(".exp-body canvas")! : videoRef.current!).getBoundingClientRect();
      const head = new TextEncoder().encode(
        JSON.stringify({
          width: canvas.width,
          height: canvas.height,
          states,
          figure: box(body),
          // Sama dengan clip-path .exp-figure: tangan boleh sedikit keluar, kaki selalu berhenti di bingkai kayu
          clip: box(x.keyed ? { left: figure.left - figure.width * 0.08, top: figure.top - figure.height * 0.4, width: figure.width * 1.16, height: figure.height * 1.4 } : body),
          radius: x.keyed ? 0 : parseFloat(getComputedStyle(videoRef.current!).borderRadius) * scale,
        }),
      );
      const size = new DataView(new ArrayBuffer(4));
      size.setUint32(0, head.length);
      if (alive) calls.current.onDone(new Blob([size.buffer, head, ...pictures]));
    })().catch((e) => {
      console.error("Papan tidak bisa digambar", e);
      if (alive) calls.current.onError();
    });
    return () => {
      alive = false;
    };
  }, [ready, x]);

  const index = activeAt(x.scenes, time);
  const scene = x.scenes[index];
  return (
    <>
      <iframe ref={mount} title="" aria-hidden tabIndex={-1} className="exv-film" data-testid="exv-film" />
      {root &&
        createPortal(
          <div className="mcl-scope" style={{ width: WIDE }}>
            <div ref={screen} className={`exp-screen is-video is-live${x.keyed ? "" : " is-framed"}`}>
              {isAsked(scene) ? (
                <ExplainerBoard key={index} source={x.source} scene={boardScene(scene)} lang={x.lang} progress={share(x, index, time)} />
              ) : (
                <PointsBoard source={x.source} points={points} lang={x.lang} time={time} />
              )}
              <div className="exp-figure" data-shown="true">
                <video ref={videoRef} src={src ?? undefined} crossOrigin="anonymous" muted playsInline preload="auto" className={x.keyed ? "is-source" : ""} />
                <VideoFigure videoRef={videoRef} width={x.width ?? 9} height={x.height ?? 16} keyed={x.keyed} onReady={() => window.setTimeout(() => setReady(true), 300)} />
              </div>
            </div>
          </div>,
          root,
        )}
    </>
  );
}
