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
// Nama suara Jepang yang umum: macOS/iOS (Kyoko, Otoya, Hattori, O-ren, Eddy, Reed, Rocko, Grandpa, Flo, Sandy,
// Shelley, Grandma), Windows/Edge (Ayumi, Haruka, Sayaka, Ichiro, Nanami, Keita, Aoi, Daichi, Mayu, Naoki, Shiori),
// Android/Chrome (Google 日本語 = perempuan).
const MALE = /otoya|hattori|eddy|reed|rocko|grandpa|ichiro|keita|daichi|naoki|takumi|kenji|\bmale\b|男/i;
const FEMALE = /kyoko|o-ren|flo\b|sandy|shelley|grandma|ayumi|haruka|sayaka|nanami|aoi|mayu|shiori|mizuki|female|google 日本語|女/i;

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
  { gender, rate, onIndex, voiceURI }: { gender: VoiceGender; rate: number; onIndex: (i: number) => void; voiceURI?: string | null },
): { emulatedMale: boolean } {
  const synth = window.speechSynthesis;
  synth.cancel();
  const v = jaVoices();
  const pool = gender === "male" ? v.male : v.female;
  const voice = pool.find((x) => x.voiceURI === voiceURI) ?? pool[0] ?? v.all[0];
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
