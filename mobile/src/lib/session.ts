/** Siapa yang sedang memakai aplikasi. Urutannya sama dengan web: akun, lalu ID Siswa, lalu program yang aktif. */
import { atom, useAtom, wipeOwn } from "./atom";
import { api, ApiError, clearSaved, offline } from "./api";
import { cancelReminders } from "./remind";

export type User = { id: string; email: string; display_name: string; role: string };
export type Student = { student_id: string; full_name: string; target_level: string };
type Status = { enrolled: boolean; signed_in: boolean; has_active_enrollment: boolean; access: boolean; student: Student | null };
export type Session = { state: "start" | "out" | "student" | "program" | "in"; user: User | null; student: Student | null };

export const sessionAtom = atom<Session>("session", { state: "start", user: null, student: null });
export const useSession = () => useAtom(sessionAtom);

export async function check(): Promise<Session> {
  try {
    const user = await api<User>("/users/me");
    const s = await api<Status>("/student-portal/me");
    const state = s.access ? "in" : s.enrolled && !s.signed_in ? "student" : "program";
    if (sessionAtom.get().user && sessionAtom.get().user!.id !== user.id) wipe();
    sessionAtom.set({ state, user, student: s.student });
  } catch (e) {
    // Tanpa internet: login terakhir tetap berlaku, supaya kartu dan pelajaran tersimpan bisa dibuka
    if (offline(e)) {
      if (sessionAtom.get().state === "start") sessionAtom.set((x) => ({ ...x, state: "out" }));
    } else if (e instanceof ApiError && e.status === 401) sessionAtom.set({ state: "out", user: null, student: null });
    else throw e;
  }
  return sessionAtom.get();
}

/** Satu isian untuk email dan ID Siswa, seperti di web. */
export const isStudentId = (s: string) => !s.includes("@") || /^MNB-/i.test(s.trim());
export async function signIn(who: string, password: string) {
  const name = who.trim();
  if (isStudentId(name)) await api("/student-portal/login", { method: "POST", body: { student_id: name.toUpperCase(), password, remember: true } });
  else await api("/auth/login", { method: "POST", body: { email: name, password, remember: true } });
  return check();
}
export async function signUp(display_name: string, email: string, password: string) {
  await api("/auth/register", { method: "POST", body: { display_name: display_name.trim(), email: email.trim(), password } });
  return check();
}

function wipe() {
  clearSaved();
  wipeOwn();
  void cancelReminders();
}
export async function signOut() {
  await api("/auth/logout", { method: "POST" });
  forget();
}
export function forget() {
  wipe();
  sessionAtom.set({ state: "out", user: null, student: null });
}
