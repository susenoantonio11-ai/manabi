"use client";

import { useLayoutEffect } from "react";
import "./smart-room.css";

/** Halaman ini selebar layar selama terpasang. Penandanya di <html>, bukan :has(), karena Next menyimpan halaman sebelumnya di DOM. */
export function useWidePage() {
  useLayoutEffect(() => {
    const html = document.documentElement;
    html.dataset.classFront = "";
    return () => {
      delete html.dataset.classFront;
    };
  }, []);
}
