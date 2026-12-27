"use client";

/**
 * Ukuran tulisan di papan Smart Classroom (docs/149). Tulisannya selalu dibuat muat satu layar dulu, lalu siswa bisa memperbesar
 * atau memperkecilnya dengan tombol + dan −. Pilihannya diingat di perangkat dan sama untuk semua papan.
 */
import { useLayoutEffect, useRef, useSyncExternalStore, type ReactNode } from "react";
import { Minus, Plus } from "lucide-react";
import { CLASSROOM_TEXT } from "@/components/class/classroom-text";
import { useI18n } from "@/lib/i18n/auth-i18n";

const KEY = "manabi.board.zoom";
const [MIN, MAX, STEP] = [60, 200, 10];
const watchers = new Set<() => void>();
let memory: number | null = null;

function read(): number {
  if (memory === null) {
    try {
      const v = Number(window.localStorage.getItem(KEY));
      memory = v >= MIN && v <= MAX ? v : 100;
    } catch {
      memory = 100;
    }
  }
  return memory;
}

/** Persen besar tulisan, 100 = muat satu layar. */
export function useBoardZoom() {
  const zoom = useSyncExternalStore(
    (cb) => {
      watchers.add(cb);
      return () => watchers.delete(cb);
    },
    read,
    () => 100,
  );
  const set = (v: number) => {
    memory = Math.min(MAX, Math.max(MIN, v));
    try {
      window.localStorage.setItem(KEY, String(memory));
    } catch {
      /* hanya diingat selama halaman terbuka */
    }
    watchers.forEach((cb) => cb());
  };
  return { zoom, set };
}

export function BoardZoom() {
  const { locale } = useI18n();
  const T = CLASSROOM_TEXT[locale];
  const { zoom, set } = useBoardZoom();
  return (
    <div className="scr-zoom" role="group" aria-label={T.zoom} data-testid="board-zoom">
      <button type="button" onClick={() => set(zoom - STEP)} disabled={zoom <= MIN} aria-label={T.zoomOut} title={T.zoomOut} data-testid="board-zoom-out">
        <Minus aria-hidden />
      </button>
      <button type="button" className="is-value" onClick={() => set(100)} aria-label={`${zoom}%, ${T.zoomReset}`} title={T.zoomReset} data-testid="board-zoom-value">
        {zoom}%
      </button>
      <button type="button" onClick={() => set(zoom + STEP)} disabled={zoom >= MAX} aria-label={T.zoomIn} title={T.zoomIn} data-testid="board-zoom-in">
        <Plus aria-hidden />
      </button>
    </div>
  );
}

/** Isi papan yang tingginya tetap (komputer): dikecilkan sampai muat. Yang diperbesar siswa bergulir di dalam papan. */
export function BoardFit({ children, min = 0.55 }: { children: ReactNode; /** Paling kecil sebelum isinya digulung di dalam papan. */ min?: number }) {
  const outer = useRef<HTMLDivElement>(null);
  const inner = useRef<HTMLDivElement>(null);
  const { zoom } = useBoardZoom();
  useLayoutEffect(() => {
    const box = outer.current;
    const el = inner.current;
    if (!box || !el) return;
    const fit = () => {
      const bounded = window.matchMedia("(min-width: 821px)").matches;
      box.removeAttribute("data-big"); // ukuran 100% selalu dihitung dari susunan dua kolom
      let n = 1;
      for (; ; n -= 0.03) {
        el.style.zoom = n.toFixed(2);
        if (!bounded || n <= min || (box.scrollHeight <= box.clientHeight && box.scrollWidth <= box.clientWidth)) break;
      }
      el.style.zoom = ((n * zoom) / 100).toFixed(3);
      box.dataset.fit = n.toFixed(2);
      if (zoom > 110) box.dataset.big = "true";
    };
    fit();
    const size = new ResizeObserver(fit);
    size.observe(box);
    const text = new MutationObserver(fit);
    text.observe(el, { childList: true, subtree: true, characterData: true });
    void document.fonts?.ready.then(fit);
    return () => {
      size.disconnect();
      text.disconnect();
    };
  }, [zoom, min]);
  return (
    <div className="scr-fit" ref={outer} data-testid="board-fit">
      <div ref={inner}>{children}</div>
    </div>
  );
}
