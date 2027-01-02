"use client";

/**
 * Figur bergerak di papan: video yang latarnya sudah dihapus server (docs/65). Berkasnya MP4 biasa, separuh atas gambar
 * dan separuh bawah topeng transparansi, digabungkan di kanvas WebGL. Cara ini berjalan di semua browser, termasuk
 * Safari yang tidak mendukung video transparan WebM.
 */
import { useEffect, useRef, useState, type RefObject } from "react";
import { MANABI_SENSEI_SLEEVES as SLEEVES } from "@/lib/brand-assets";

const VERTEX = "attribute vec2 p; varying vec2 v; void main() { v = vec2(p.x, 1.0 - p.y); gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0); }";
// Setengah piksel di garis tengah dijauhi supaya gambar dan topeng tidak saling bocor
const FRAGMENT = `precision mediump float; varying vec2 v; uniform sampler2D t; uniform float e;
void main() {
  float y = clamp(v.y, e, 1.0 - e) * 0.5;
  float a = clamp((texture2D(t, vec2(v.x, y + 0.5)).g - 0.03) / 0.94, 0.0, 1.0);
  gl_FragColor = vec4(texture2D(t, vec2(v.x, y)).rgb * a, a);
}`;

function painter(canvas: HTMLCanvasElement, height: number) {
  const gl = canvas.getContext("webgl", { premultipliedAlpha: true, alpha: true });
  const program = gl?.createProgram();
  if (!gl || !program) return null;
  for (const [type, code] of [
    [gl.VERTEX_SHADER, VERTEX],
    [gl.FRAGMENT_SHADER, FRAGMENT],
  ] as const) {
    const shader = gl.createShader(type);
    if (!shader) return null;
    gl.shaderSource(shader, code);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return null;
  gl.useProgram(program);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), gl.STATIC_DRAW);
  const p = gl.getAttribLocation(program, "p");
  gl.enableVertexAttribArray(p);
  gl.vertexAttribPointer(p, 2, gl.FLOAT, false, 0, 0);
  gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
  for (const [name, value] of [
    [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE],
    [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE],
    [gl.TEXTURE_MIN_FILTER, gl.LINEAR],
    [gl.TEXTURE_MAG_FILTER, gl.LINEAR],
  ])
    gl.texParameteri(gl.TEXTURE_2D, name, value);
  gl.uniform1f(gl.getUniformLocation(program, "e"), 1 / height);
  return (video: HTMLVideoElement) => {
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, video);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  };
}

/** Kotak badan yang terlihat (0..1 dari bingkai video) dan lebar : tinggi-nya. */
type Body = { top: number; bottom: number; center: number; aspect: number };

/**
 * Sebagian rekaman menyisakan ruang kosong di bawah atau di atas badan, sehingga figurnya tampak kecil dan melayang.
 * Kotak badan dibaca dari topeng bingkai pertama, lalu video diperbesar dan digeser sampai badannya pas di panggung.
 */
function bodyBox(video: HTMLVideoElement, width: number, height: number): Body | null {
  const W = 120;
  const H = 480;
  const c = document.createElement("canvas");
  c.width = W;
  c.height = H * 2;
  const ctx = c.getContext("2d", { willReadFrequently: true });
  if (!ctx) return null;
  ctx.drawImage(video, 0, 0, W, H * 2);
  const { data } = ctx.getImageData(0, H, W, H);
  const rows = new Array<number>(H).fill(0);
  const cols = new Array<number>(W).fill(0);
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++)
      if (data[(y * W + x) * 4 + 1] > 128) {
        rows[y]++;
        cols[x]++;
      }
  const top = rows.findIndex((n) => n > W * 0.04);
  const last = rows.findLastIndex((n) => n > W * 0.2);
  const left = cols.findIndex((n) => n > H * 0.02);
  const right = cols.findLastIndex((n) => n > H * 0.02) + 1;
  if (top < 0 || last - top < H * 0.3 || right <= left) return null;
  // Satu baris terakhir dilepas supaya tidak ada celah antara badan dan bingkai kayu
  const bottom = last / H;
  return { top: top / H, bottom, center: (left + right) / 2 / W, aspect: (((right - left) / W) * width) / ((bottom - top / H) * height) };
}

/**
 * Rekaman tegak memotong bahu dan lengan di tepi gambar. Bila figurnya memang マナビ先生 dengan posisi standar itu,
 * bahu dan lengan dilengkapi dari gambar resmi yang sama, di belakang video. Hasil = geseran tegak (0..1 dari tinggi),
 * null = figur lain atau bahunya sudah utuh, jadi tidak ditambah apa pun.
 */
function sleeveShift(video: HTMLVideoElement, width: number, height: number): number | null {
  if (Math.abs(width / height / SLEEVES.ratio - 1) > 0.04) return null;
  const W = 60;
  const H = 100;
  const c = document.createElement("canvas");
  c.width = W;
  c.height = H * 2;
  const ctx = c.getContext("2d", { willReadFrequently: true });
  if (!ctx) return null;
  ctx.drawImage(video, 0, 0, W, H * 2);
  const { data } = ctx.getImageData(0, 0, W, H * 2);
  const at = (x: number, y: number) => data.subarray((y * W + x) * 4, (y * W + x) * 4 + 3);
  const side = (x: number, shoulder: number) => {
    let y = 30; // di bawah headset
    while (y < H && at(x, H + y)[1] < 128) y++;
    // Kain jas biru tua sampai ke tepi rekaman. Tangan yang terangkat boleh menutupi sebagian lengan bawah
    const navy = [57, 60, 62, 75, 90].filter((r) => {
      const [red, green, blue] = at(x, r);
      return red + green + blue < 240 && blue >= red && at(x, H + r)[1] > 128;
    }).length;
    return navy >= 2 ? y / H - shoulder : NaN;
  };
  const left = side(Math.round(W * 0.1), SLEEVES.left);
  const right = side(Math.round(W * 0.9), SLEEVES.right);
  const shift = (left + right) / 2;
  return Math.abs(left) < 0.05 && Math.abs(right) < 0.05 ? (Math.abs(shift) < 0.012 ? 0 : shift) : null;
}

/** Rekaman HeyGen bisa dibuka dengan gambar kosong 1 sampai 2 detik padahal suaranya sudah berbunyi (docs/247). */
const LEAD = 4;

function isBlank(video: HTMLVideoElement): boolean {
  const c = document.createElement("canvas");
  c.width = 12;
  c.height = 48;
  const ctx = c.getContext("2d", { willReadFrequently: true });
  if (!ctx) return false;
  try {
    ctx.drawImage(video, 0, 0, 12, 48);
    const { data } = ctx.getImageData(0, 24, 12, 24);
    let solid = 0;
    for (let i = 1; i < data.length; i += 4) if (data[i] > 128) solid++;
    return solid < 12 * 24 * 0.05;
  } catch {
    return false; // gambar tidak bisa dibaca: tampilkan apa adanya
  }
}

/** Gambar pertama yang ada Senseinya, dari pemutar terpisah supaya yang sedang ditonton tidak ikut bergeser. */
function findStill(src: string, found: (v: HTMLVideoElement) => void): () => void {
  const v = document.createElement("video");
  v.crossOrigin = "anonymous";
  v.muted = true;
  v.playsInline = true;
  v.preload = "auto";
  const stop = () => {
    v.onloadeddata = v.onseeked = null;
    v.removeAttribute("src");
    v.load();
  };
  const step = () => {
    if (v.currentTime > 0 && !isBlank(v)) {
      found(v);
      stop();
    } else if (v.currentTime + 0.5 > LEAD) stop();
    else v.currentTime += 0.5;
  };
  v.onloadeddata = v.onseeked = step;
  v.src = src;
  return stop;
}

export function VideoFigure({ videoRef, width, height, keyed, onReady, onBust, full }: { /** Seluruh badan menurut pemutar. Kosong = diukur dari bingkai pertama. */ full?: boolean; videoRef: RefObject<HTMLVideoElement | null>; width: number; height: number; keyed: boolean; /** Gambar pertama sudah tampil. */ onReady: () => void; /** Terukur setengah badan. */ onBust?: () => void }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const ready = useRef(onReady);
  const measured = useRef(false);
  const [shift, setShift] = useState<number | null>(null);
  const [body, setBody] = useState<Body | null>(null);
  useEffect(() => {
    ready.current = onReady;
  }, [onReady]);

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;
    const canvas = canvasRef.current;
    let paint = canvas ? painter(canvas, height) : null;
    let alive = true;
    let raf = 0;
    let handle = 0;
    let stopStill: (() => void) | null = null;
    let giveUp = 0;
    const draw = (from: HTMLVideoElement = video) => {
      if (!alive || from.readyState < 2) return;
      if (canvas) {
        if (!paint) return;
        // Bagian awal yang kosong tidak digambar: Sensei berdiri diam sampai gambarnya sendiri datang
        if (from === video && video.currentTime < LEAD && isBlank(video)) {
          if (!stopStill) {
            stopStill = findStill(video.currentSrc, draw);
            giveUp = window.setTimeout(() => ready.current(), 5000);
          }
          return;
        }
        try {
          paint(from);
        } catch {
          return; // bingkai belum bisa dibaca, coba lagi pada bingkai berikutnya
        }
        if (from === video) stopStill?.(); // gambar aslinya sudah datang
        if (!measured.current) {
          measured.current = true;
          try {
            const sleeves = sleeveShift(from, width, height);
            const box = bodyBox(from, width, height);
            setShift(sleeves);
            // Bahu yang dilengkapi selalu simetris terhadap bingkai video
            setBody(box && sleeves !== null ? { ...box, center: 0.5, aspect: 0.98 } : box);
          } catch {
            /* gambar tidak bisa dibaca: figur tampil apa adanya */
          }
        }
      }
      ready.current();
    };
    const next = () => {
      if (!alive) return;
      if ("requestVideoFrameCallback" in video)
        handle = video.requestVideoFrameCallback(() => {
          draw();
          next();
        });
      else
        raf = requestAnimationFrame(() => {
          draw();
          next();
        });
    };
    const lost = (e: Event) => {
      e.preventDefault();
      paint = null;
    };
    const restored = () => {
      paint = canvas ? painter(canvas, height) : null;
      draw();
    };
    const onFrame = () => draw();
    video.addEventListener("loadeddata", onFrame);
    video.addEventListener("seeked", onFrame);
    canvas?.addEventListener("webglcontextlost", lost);
    canvas?.addEventListener("webglcontextrestored", restored);
    draw();
    next();
    return () => {
      alive = false;
      cancelAnimationFrame(raf);
      if ("cancelVideoFrameCallback" in video) video.cancelVideoFrameCallback(handle);
      stopStill?.();
      window.clearTimeout(giveUp);
      video.removeEventListener("loadeddata", onFrame);
      video.removeEventListener("seeked", onFrame);
      canvas?.removeEventListener("webglcontextlost", lost);
      canvas?.removeEventListener("webglcontextrestored", restored);
    };
  }, [videoRef, width, height, keyed]);

  // Ukuran yang sama dibaca server di services/framing.py, keduanya harus diubah bersama
  const tallBody = shift === null && !!body && body.aspect < 0.62;
  const whole = keyed && (full ?? tallBody);
  const isBust = keyed && !!body && !tallBody;
  useEffect(() => {
    if (isBust) onBust?.();
  }, [isBust, onBust]);
  if (!keyed) return null;
  const box = body ?? { top: 0, bottom: 1, center: 0.5, aspect: width / height };
  // Tinggi badan = tinggi panggung. Badan yang sangat lebar dikecilkan supaya tidak keluar dari panggung.
  /** Avatar sampai paha (rekaman tidak tegak, docs/221): tinggi kepala sampai paha 69% dari seluruh badan, kepalanya di tinggi yang sama. */
  const half = whole && !!body && height <= width * 1.3;
  const scale = (Math.min(1, 1.05 / box.aspect) / (box.bottom - box.top)) * (half ? 0.69 : 1);
  return (
    <div
      className="exp-body"
      style={{
        aspectRatio: `${width} / ${height}`,
        height: `${(scale * 100).toFixed(3)}%`,
        bottom: `${(((half ? 0.31 : 0) - (1 - box.bottom) * scale) * 100).toFixed(3)}%`,
        left: "50%",
        transform: `translateX(${(-box.center * 100).toFixed(2)}%)`,
      }}
      data-testid="explainer-body"
      data-bottom={box.bottom.toFixed(3)}
      /* Seluruh badan sampai sepatu terlihat: figurnya berdiri di lantai studio (docs/220) */
      data-full={whole ? "" : undefined}
      data-half={half ? "" : undefined}
    >
      {shift !== null && (
        // eslint-disable-next-line @next/next/no-img-element -- lapisan statis /public di belakang kanvas
        <img src={SLEEVES.src} alt="" aria-hidden className="exp-sleeves" style={{ top: `${(shift * 100).toFixed(2)}%` }} data-testid="explainer-sleeves" />
      )}
      <canvas ref={canvasRef} width={width} height={height} aria-hidden data-testid="explainer-video-canvas" />
    </div>
  );
}
