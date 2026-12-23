import { useSyncExternalStore } from "react";
import { toast } from "sonner";
import { tNow } from "@/lib/i18n/auth-i18n";

/** Layar penuh browser. Tidak semua perangkat mendukung (mis. iPhone): simulasi tetap berjalan di layar biasa. */
export function enterFullscreen() {
  const unavailable = () => toast.info(tNow("jlptSim.noFullscreen"));
  if (!document.fullscreenEnabled) return unavailable();
  document.documentElement.requestFullscreen().catch(unavailable);
}

export function exitFullscreen() {
  if (document.fullscreenElement) document.exitFullscreen().catch(() => undefined);
}

const subscribe = (cb: () => void) => {
  document.addEventListener("fullscreenchange", cb);
  return () => document.removeEventListener("fullscreenchange", cb);
};
export const useIsFullscreen = () => useSyncExternalStore(subscribe, () => !!document.fullscreenElement, () => false);
