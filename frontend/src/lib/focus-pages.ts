/** Kelas, ujian, latihan, AI Tutor, dan alat admin: tanpa chat mengambang (docs/124) dan tanpa baris kedua header di ponsel (docs/138). */
const HIDDEN = [
  // Pintu kelas hanya mengarahkan ke ruangnya (docs/160). /grammar dan /practice/choukai tidak di sini karena punya halaman penjelasan (docs/165, docs/252).
  /^\/(vocabulary|kanji|practice\/reading)$/,
  /^\/(course\/introduce-to-japanese\/class|course\/lesson|course\/add-material|course\/jft\/[^/]+|kanji\/(learn|flashcard)|vocabulary\/(learn|flashcard)|grammar\/learn|practice\/reading\/(class|library)|practice\/choukai\/learning\/class)$/,
  /^\/(tutor|ruang-kendali)$/,
  /^\/exam\/(study|setup)$/,
  /^\/(mock-exam|practice)\/(session|start|materials|questions)(\/|$)/,
  /^\/practice\/choukai\/[^/]+\/(exam|learn|studio)$/,
  /^\/(resources|import|grammar\/import|questions|media)(\/|$)/,
];

export const isFocusPage = (pathname: string) => HIDDEN.some((r) => r.test(pathname));
