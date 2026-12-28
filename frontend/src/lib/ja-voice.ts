/**
 * Bacakan teks Jepang di halaman mana pun dengan dua suara tetap MANABI dari server (docs/185). Kecepatannya mengikuti level
 * halaman yang sedang dibuka (useVoicePace). Suara perangkat hanya cadangan: tamu, atau server suara sedang mati.
 */
import { guestHeaders } from "@/lib/api";
import { SenseiVoice, serverSpeaks, serverVoiceStatus, splitForVoice, type ServerVoice } from "@/lib/sensei-voice";
import { speakDeviceJa, speechSupported } from "@/lib/speech";

const VOICE_KEY = "manabi.vc.voice";
let player: SenseiVoice | null = null;
const speaker = () => (player ??= new SenseiVoice(() => undefined));

/** Suara yang dipilih siswa di Pengaturan kelas. */
export function chosenVoice(): ServerVoice {
  try {
    return window.localStorage.getItem(VOICE_KEY) === "female" ? "female" : "male";
  } catch {
    return "male";
  }
}

let turn = 0;
export function stopJa() {
  turn++;
  player?.stop();
}

/** Satu kata atau kalimat. Panggil langsung di dalam klik. */
export function speakJa(text: string) {
  void readJa([text]).then((r) => r === "failed" && speakDeviceJa(text));
}

/**
 * Baca kalimat berurutan. onIndex dipanggil saat kalimat ke-i mulai, -1 = selesai. "failed" = tidak ada suara sama sekali.
 * Suara yang sedang berjalan dihentikan.
 */
export async function readJa(sentences: string[], { voice = chosenVoice(), speed = 1, onIndex }: { voice?: ServerVoice; speed?: number; onIndex?: (i: number) => void } = {}): Promise<"done" | "stopped" | "failed"> {
  const v = speaker();
  const mine = ++turn;
  v.stop();
  v.unlock();
  const chunks = sentences.flatMap((s, i) => splitForVoice(s).map((text) => ({ text, i })));
  if (!chunks.length) return "done";
  let at = 0;
  const report = (i: number) => {
    if (mine !== turn) return;
    at = i;
    onIndex?.(i);
  };
  const server = !guestHeaders()["X-Manabi-Guest"] && serverSpeaks(await serverVoiceStatus(), "ja");
  if (mine !== turn) return "stopped";
  let result: "done" | "stopped" | "failed" = server ? await v.speakServer(chunks.map((c) => c.text), { voice, speed, onChunk: (n) => report(chunks[n].i) }) : "failed";
  // Server berhenti di tengah: dilanjutkan suara perangkat dari kalimat yang terakhir
  if (result === "failed" && sentences.length > 1 && speechSupported()) {
    result = "done";
    for (let i = at; i < sentences.length && result === "done"; i++) {
      if (mine !== turn) return "stopped";
      report(i);
      result = await v.speakDevice(sentences[i], "ja-JP", speed);
    }
  }
  if (mine !== turn) return "stopped";
  onIndex?.(-1);
  return result;
}
