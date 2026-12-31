import { useSyncExternalStore } from "react";
import { toast } from "sonner";
import { tNow } from "@/lib/i18n/auth-i18n";

/** Layar penuh browser. Tidak semua perangkat mendukung (mis. iPhone): simulasi tetap berjalan di layar biasa. */
export function enterFullscreen() {
  const unavailable = () => toast.info(tNow("jlptSim.noFullscreen"));
  if (!document.fullscreenEnabled) return unavailable();
  document.documentElement.requestFullscreen().catch(unavailable);
}

/** Selama penjaga ujian aktif, tombol layar penuh di ruang hanya mengubah tampilan dan tidak keluar dari layar penuh browser (docs/225). */
let held = false;
export const holdFullscreen = (on: boolean) => {
  held = on;
};
export const isFullscreenHeld = () => held;

export function exitFullscreen() {
  if (document.fullscreenElement) document.exitFullscreen().catch(() => undefined);
}

/** Ruangnya bisa langsung dipasang lagi (soal dimuat ulang), jadi layar penuh ditutup hanya bila benar-benar ditinggalkan. */
let leaving = 0;
export const leaveFullscreen = () => {
  window.clearTimeout(leaving);
  leaving = window.setTimeout(() => isFullscreenHeld() || exitFullscreen(), 300);
};
/** Pasang di ruang ujian: layar penuh ditutup saat halamannya ditinggalkan. */
export const stayFullscreen = () => {
  window.clearTimeout(leaving);
  return leaveFullscreen;
};

const subscribe = (cb: () => void) => {
  document.addEventListener("fullscreenchange", cb);
  return () => document.removeEventListener("fullscreenchange", cb);
};
export const useIsFullscreen = () => useSyncExternalStore(subscribe, () => !!document.fullscreenElement, () => false);
