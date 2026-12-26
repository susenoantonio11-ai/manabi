"use client";

/** Unduh PDF lewat jendela cetak browser: hanya lembar kertasnya yang dicetak, ukuran A4 tanpa pinggiran. */
import { useCallback, useEffect, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";

export function usePrint(sheets: () => ReactNode, title: string) {
  const [on, setOn] = useState(false);
  useEffect(() => {
    if (!on) return;
    const before = document.title;
    let alive = true;
    const done = () => setOn(false);
    // Dua bingkai supaya lembarnya selesai digambar dan hurufnya selesai diunduh
    requestAnimationFrame(() =>
      requestAnimationFrame(async () => {
        await document.fonts.ready;
        if (!alive) return;
        document.title = title;
        window.addEventListener("afterprint", done, { once: true });
        window.print();
      }),
    );
    return () => {
      alive = false;
      window.removeEventListener("afterprint", done);
      document.title = before;
    };
  }, [on, title]);
  const print = useCallback(() => setOn(true), []);
  return { print, printing: on, sheet: on ? createPortal(<div className="mlp-print">{sheets()}</div>, document.body) : null };
}
