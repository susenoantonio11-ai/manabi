/** Bel sekolah Jepang (キンコンカンコン), dibuat langsung di perangkat supaya tidak perlu berkas suara. false = perangkat tidak mendukung. */
const NOTES = [659.26, 523.25, 587.33, 392, 392, 587.33, 659.26, 523.25];
const LOUD = [0.16, 0.05, 0.02];
let ctx: AudioContext | null = null;

export function ringBell(): boolean {
  if (typeof window.AudioContext === "undefined") return false;
  void ctx?.close(); // bel yang masih berbunyi dihentikan
  const ac = (ctx = new AudioContext());
  void ac.resume();
  NOTES.forEach((note, i) => {
    const at = ac.currentTime + 0.05 + i * 0.52 + (i > 3 ? 0.45 : 0);
    LOUD.forEach((loud, h) => {
      const osc = ac.createOscillator();
      const gain = ac.createGain();
      osc.frequency.value = note * (h + 1);
      gain.gain.setValueAtTime(0.0001, at);
      gain.gain.exponentialRampToValueAtTime(loud, at + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, at + 1.3);
      osc.connect(gain).connect(ac.destination);
      osc.start(at);
      osc.stop(at + 1.35);
    });
  });
  return true;
}
export function stopBell() {
  void ctx?.close();
  ctx = null;
}
