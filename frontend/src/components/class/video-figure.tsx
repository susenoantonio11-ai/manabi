"use client";

/**
 * Figur bergerak di papan: video yang latarnya sudah dihapus server (docs/65). Berkasnya MP4 biasa, separuh atas gambar
 * dan separuh bawah topeng transparansi, digabungkan di kanvas WebGL. Cara ini berjalan di semua browser, termasuk
 * Safari yang tidak mendukung video transparan WebM.
 */
import { useEffect, useRef, type RefObject } from "react";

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

export function VideoFigure({ videoRef, width, height, keyed, onReady }: { videoRef: RefObject<HTMLVideoElement | null>; width: number; height: number; keyed: boolean; /** Gambar pertama sudah tampil. */ onReady: () => void }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const ready = useRef(onReady);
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
    const draw = () => {
      if (!alive || video.readyState < 2) return;
      if (canvas) {
        if (!paint) return;
        try {
          paint(video);
        } catch {
          return; // bingkai belum bisa dibaca, coba lagi pada bingkai berikutnya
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
    video.addEventListener("loadeddata", draw);
    video.addEventListener("seeked", draw);
    canvas?.addEventListener("webglcontextlost", lost);
    canvas?.addEventListener("webglcontextrestored", restored);
    draw();
    next();
    return () => {
      alive = false;
      cancelAnimationFrame(raf);
      if ("cancelVideoFrameCallback" in video) video.cancelVideoFrameCallback(handle);
      video.removeEventListener("loadeddata", draw);
      video.removeEventListener("seeked", draw);
      canvas?.removeEventListener("webglcontextlost", lost);
      canvas?.removeEventListener("webglcontextrestored", restored);
    };
  }, [videoRef, height, keyed]);

  return keyed ? <canvas ref={canvasRef} width={width} height={height} aria-hidden data-testid="explainer-video-canvas" /> : null;
}
