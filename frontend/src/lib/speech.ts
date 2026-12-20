import { toast } from "sonner";

/** Ucapkan teks Jepang dengan Text-to-Speech browser (tanpa server, tanpa biaya). */
export function speakJa(text: string) {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) {
    toast.error("Browser ini tidak mendukung suara (Text-to-Speech).");
    return;
  }
  const synth = window.speechSynthesis;
  const u = new SpeechSynthesisUtterance(text);
  u.lang = "ja-JP";
  const voice = synth.getVoices().find((v) => v.lang.toLowerCase().startsWith("ja"));
  if (voice) u.voice = voice;
  else toast.message("Suara bahasa Jepang belum terpasang di perangkat ini, hasil pelafalan bisa kurang tepat.");
  synth.cancel();
  synth.speak(u);
}

/**
 * Audio reader kelas (tab Slide): Text-to-Speech browser (Web Speech API), gratis dan tanpa server.
 * Pilihan suara perempuan/laki-laki: suara Jepang yang terpasang di perangkat dikelompokkan lewat namanya
 * (mis. Kyoko/Nanami = perempuan, Otoya/Keita/Ichiro = laki-laki). Bila perangkat tidak punya suara laki-laki,
 * suara yang ada dipakai dengan nada lebih rendah, dan UI memberi tahu hal itu.
 */
export type VoiceGender = "female" | "male";
const MALE = /otoya|keita|ichiro|daichi|naoki|hattori|\bmale\b|男/i;
const FEMALE = /kyoko|nanami|haruka|ayumi|sayaka|mizuki|o-ren|female|google 日本語|女/i;

export function jaVoices(): { female: SpeechSynthesisVoice[]; male: SpeechSynthesisVoice[]; all: SpeechSynthesisVoice[] } {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) return { female: [], male: [], all: [] };
  const all = window.speechSynthesis.getVoices().filter((v) => v.lang.toLowerCase().replace("_", "-").startsWith("ja"));
  const male = all.filter((v) => MALE.test(v.name));
  // Suara bernama perempuan dulu, lalu suara lain yang bukan laki-laki
  const female = [...all.filter((v) => FEMALE.test(v.name)), ...all.filter((v) => !FEMALE.test(v.name) && !MALE.test(v.name))];
  return { female, male, all };
}

export function speechSupported() {
  return typeof window !== "undefined" && "speechSynthesis" in window;
}

/** Bacakan daftar kalimat berurutan. onIndex dipanggil saat kalimat ke-i mulai dibaca (-1 = selesai). */
export function readSentences(
  sentences: string[],
  { gender, rate, onIndex }: { gender: VoiceGender; rate: number; onIndex: (i: number) => void },
): { emulatedMale: boolean } {
  const synth = window.speechSynthesis;
  synth.cancel();
  const v = jaVoices();
  const voice = gender === "male" ? (v.male[0] ?? v.all[0]) : (v.female[0] ?? v.all[0]);
  const emulatedMale = gender === "male" && !v.male.length;
  sentences.forEach((s, i) => {
    const u = new SpeechSynthesisUtterance(s);
    u.lang = "ja-JP";
    if (voice) u.voice = voice;
    u.rate = rate;
    u.pitch = emulatedMale ? 0.6 : 1;
    u.onstart = () => onIndex(i);
    if (i === sentences.length - 1) u.onend = () => onIndex(-1);
    synth.speak(u);
  });
  return { emulatedMale };
}
