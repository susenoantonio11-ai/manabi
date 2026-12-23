/** Berkas atau rekaman suara apa pun yang bisa dibuka browser menjadi WAV mono, supaya server tidak perlu mengenal semua format. */
const RATE = 24000;

export async function toWav(src: Blob): Promise<Blob> {
  const ctx = new OfflineAudioContext(1, 1, RATE);
  const sound = await ctx.decodeAudioData(await src.arrayBuffer()); // sekaligus disamakan ke RATE
  const n = sound.length;
  const mono = new Float32Array(n);
  for (let c = 0; c < sound.numberOfChannels; c++) {
    const d = sound.getChannelData(c);
    for (let i = 0; i < n; i++) mono[i] += d[i] / sound.numberOfChannels;
  }
  const v = new DataView(new ArrayBuffer(44 + n * 2));
  const word = (at: number, s: string) => [...s].forEach((ch, i) => v.setUint8(at + i, ch.charCodeAt(0)));
  word(0, "RIFF");
  v.setUint32(4, 36 + n * 2, true);
  word(8, "WAVEfmt ");
  v.setUint32(16, 16, true);
  v.setUint16(20, 1, true);
  v.setUint16(22, 1, true);
  v.setUint32(24, RATE, true);
  v.setUint32(28, RATE * 2, true);
  v.setUint16(32, 2, true);
  v.setUint16(34, 16, true);
  word(36, "data");
  v.setUint32(40, n * 2, true);
  for (let i = 0; i < n; i++) v.setInt16(44 + i * 2, Math.max(-1, Math.min(1, mono[i])) * 32767, true);
  return new Blob([v.buffer], { type: "audio/wav" });
}
