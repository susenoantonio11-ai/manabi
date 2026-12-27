/** Pilihan suara pembaca, berlaku untuk semua kalimat yang dibacakan mesin suara server. */
import { atom } from "./atom";

export const RATES = [0.7, 0.85, 1, 1.2] as const;
export type Voice = { who: "male" | "female"; rate: (typeof RATES)[number]; /** Kalimat yang dibaca berwarna kuning dan digulung ke tengah. */ follow: boolean; /** Mengulang satu kalimat. */ loop: boolean; /** Tetap berbunyi saat layar mati. */ dark: boolean };
export const voiceAtom = atom<Voice>("voice", { who: "female", rate: 1, follow: true, loop: false, dark: true });
