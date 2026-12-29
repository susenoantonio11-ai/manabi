/**
 * Pengenal suara browser (Web Speech API), dipakai mikrofon Chat kelas dan percakapan suara Sensei (docs/201).
 * Ucapan diubah menjadi teks oleh layanan suara browser, jadi hanya dipanggil setelah pengguna menyetujuinya (micConsent).
 */

// Web Speech API (pengenalan suara) belum ada di lib.dom TypeScript.
type RecognitionResult = { isFinal: boolean; 0: { transcript: string } };
type Recognition = {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  onresult: ((e: { resultIndex: number; results: ArrayLike<RecognitionResult> }) => void) | null;
  onerror: ((e: { error: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
};
function recognitionCtor(): (new () => Recognition) | null {
  const w = window as unknown as { SpeechRecognition?: new () => Recognition; webkitSpeechRecognition?: new () => Recognition };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

/** Kode bahasa mikrofon untuk setiap bahasa jawaban. */
export const MIC_LANG: Record<string, string> = { id: "id-ID", en: "en-US", ja: "ja-JP", zh: "zh-CN", ko: "ko-KR", vi: "vi-VN", th: "th-TH", tl: "fil-PH", my: "my-MM", km: "km-KH", ne: "ne-NP", es: "es-ES" };

const CONSENT_KEY = "manabi.vc.micConsent";
export const micConsented = () => {
  try {
    return window.localStorage.getItem(CONSENT_KEY) === "1";
  } catch {
    return false;
  }
};
export function saveMicConsent() {
  try {
    window.localStorage.setItem(CONSENT_KEY, "1");
  } catch {
    /* localStorage diblokir: ditanya lagi lain kali */
  }
}

export type HearError = "unsupported" | "denied" | "silent" | "failed";
/** done selalu selesai. text kosong tanpa error = dibatalkan. */
export type Hearing = { stop: () => void; abort: () => void; done: Promise<{ text: string; error: HearError | null }> };
/** Satu ucapan paling lama semenit. Lebih dari itu diproses apa adanya. */
const LONGEST = 60_000;

/** Dengarkan satu ucapan. Panggil di dalam klik untuk ucapan pertama. */
export function listen(lang: string, onText: (text: string) => void): Hearing {
  const Ctor = recognitionCtor();
  if (!Ctor) return { stop: () => undefined, abort: () => undefined, done: Promise.resolve({ text: "", error: "unsupported" }) };
  const r = new Ctor();
  r.lang = lang;
  r.interimResults = true;
  r.continuous = false;
  let final = "";
  let interim = "";
  let error: HearError | null = null;
  let end = () => undefined as void;
  let late = 0;
  // Safari kadang tidak mengirim onend setelah dihentikan
  const stop = () => {
    r.stop();
    late = window.setTimeout(end, 2500);
  };
  const longest = window.setTimeout(stop, LONGEST);
  const done = new Promise<{ text: string; error: HearError | null }>((resolve) => {
    end = () => {
      window.clearTimeout(longest);
      window.clearTimeout(late);
      r.onresult = r.onerror = r.onend = null;
      const text = (final || interim).trim();
      resolve({ text, error: text ? null : error });
    };
  });
  r.onresult = (e) => {
    interim = "";
    for (let i = e.resultIndex; i < e.results.length; i++) {
      if (e.results[i].isFinal) final += e.results[i][0].transcript;
      else interim += e.results[i][0].transcript;
    }
    onText(final + interim);
  };
  r.onerror = (e) => {
    if (e.error !== "aborted") error = /not-allowed/.test(e.error) ? "denied" : e.error === "no-speech" ? "silent" : "failed";
  };
  r.onend = () => end();
  try {
    r.start();
  } catch {
    error = "failed";
    end();
  }
  return {
    stop,
    abort: () => {
      final = interim = "";
      error = null;
      r.abort();
      end();
    },
    done,
  };
}
