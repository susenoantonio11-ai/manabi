"use client";

/**
 * Chat マナビ先生 di ruang belajar (docs/148): mengambang di kanan bawah seperti di beranda, papannya tidak menyempit.
 * Tertutup atau dikecilkan = foto bulat Sensei. Jendelanya bisa digeser lewat kepalanya di layar lebar. Dikecilkan tidak
 * menghapus percakapan karena isinya tetap terpasang.
 */
import { useEffect, useRef, type PointerEvent, type ReactNode } from "react";
import { CLASSROOM_TEXT } from "@/components/class/classroom-text";
import { SenseiGreeting, stopGreeting } from "@/components/tutor/sensei-greeting";
import { SenseiLive } from "@/components/tutor/sensei-live";
import { useI18n } from "@/lib/i18n/auth-i18n";
import { useAnySound } from "@/lib/sounding";

export type ChatState = "closed" | "open" | "small";
const EDGE = 8;
/** Jeda sapaan setelah ruang dibuka atau suara berhenti, supaya tidak muncul di sela dua kalimat pelajaran. */
const CALM_MS = 5000;

export function ClassChat({ state, full, title, onOpen, hush = false, children }: { state: ChatState; full: boolean; title: string; onOpen: () => void; /** Siswa sedang mengerjakan soal: Sensei tidak menyapa. */ hush?: boolean; children: ReactNode }) {
  const { locale } = useI18n();
  const T = CLASSROOM_TEXT[locale];
  const box = useRef<HTMLElement>(null);
  const bubble = useRef<HTMLButtonElement>(null);
  const at = useRef({ x: 0, y: 0 });
  const grab = useRef<{ x: number; y: number } | null>(null);
  const was = useRef(state);
  const sound = useAnySound();

  // Fokus ikut pindah: ke jendela saat dibuka, kembali ke foto Sensei saat dikecilkan atau ditutup
  useEffect(() => {
    if (was.current === state) return;
    was.current = state;
    if (state === "open") stopGreeting();
    if (state === "open") box.current?.focus({ preventScroll: true });
    else bubble.current?.focus({ preventScroll: true });
  }, [state]);

  const place = (x: number, y: number) => {
    const el = box.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    const left = r.left - at.current.x;
    const top = r.top - at.current.y;
    at.current = {
      x: Math.min(Math.max(x, EDGE - left), window.innerWidth - EDGE - r.width - left),
      y: Math.min(Math.max(y, EDGE - top), window.innerHeight - EDGE - r.height - top),
    };
    el.style.translate = `${at.current.x}px ${at.current.y}px`;
  };
  // Ukuran layar berubah: jendela kembali ke pojoknya supaya tidak pernah berada di luar layar
  useEffect(() => {
    const reset = () => {
      at.current = { x: 0, y: 0 };
      if (box.current) box.current.style.translate = "";
    };
    window.addEventListener("resize", reset);
    return () => window.removeEventListener("resize", reset);
  }, []);

  const down = (e: PointerEvent<HTMLElement>) => {
    const el = e.target as HTMLElement;
    if (full || e.button !== 0 || !el.closest(".mss-head") || el.closest("button") || window.matchMedia("(max-width: 820px)").matches) return;
    grab.current = { x: e.clientX - at.current.x, y: e.clientY - at.current.y };
    e.currentTarget.setPointerCapture(e.pointerId);
  };
  const move = (e: PointerEvent<HTMLElement>) => grab.current && place(e.clientX - grab.current.x, e.clientY - grab.current.y);
  const drop = () => {
    grab.current = null;
  };

  return (
    <>
      {state !== "closed" && (
        <aside
          ref={box}
          tabIndex={-1}
          hidden={state === "small"}
          className={`scr-chat${full ? " is-full" : ""}`}
          aria-label={title}
          role={full ? "dialog" : undefined}
          aria-modal={full || undefined}
          onPointerDown={down}
          onPointerMove={move}
          onPointerUp={drop}
          onPointerCancel={drop}
          data-testid="class-chat-panel"
        >
          {children}
        </aside>
      )}
      {state === "closed" && (
        <div className="scr-greet">
          <SenseiGreeting onOpen={onOpen} hush={hush || sound} delay={CALM_MS} />
        </div>
      )}
      {state !== "open" && (
        <button ref={bubble} type="button" className="scr-bubble" onClick={onOpen} aria-label={T.openChat} title={T.openChat} data-testid="class-tool-chat">
          <SenseiLive />
        </button>
      )}
    </>
  );
}
