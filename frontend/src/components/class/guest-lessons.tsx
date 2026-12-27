"use client";

/**
 * Smart Classroom untuk tamu dan akun tanpa program (docs/166): materi contoh setiap level terbuka, materi lain dan fitur siswa
 * (Latihan, Materi, Catatan, Chat, Kamus) berisi ajakan mendaftar. Daftar materinya dari server, yang juga menjaganya.
 */
import Link from "next/link";
import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { Lock } from "lucide-react";
import { z } from "zod";
import { useAuth } from "@/components/auth/auth-provider";
import { useVisitor } from "@/components/portal/student-session";
import { api } from "@/lib/api";
import { useI18n } from "@/lib/i18n/auth-i18n";
import { GUEST_TEXT } from "./guest-text";

type Guest = {
  /** Pengunjung ini bukan siswa dan bukan akun official. */
  guest: boolean;
  /** Materi dengan kunci pembahasan ini boleh dibuka. Untuk siswa selalu ya. */
  open: (key: string) => boolean;
};
const STUDENT: Guest = { guest: false, open: () => true };
const GuestContext = createContext<Guest>(STUDENT);
export const useGuest = () => useContext(GuestContext);

/** Dipasang di sekeliling ruang kelas. Kelasnya baru tampil setelah jelas siapa pengunjungnya. */
export function GuestLessons({ loading, children }: { loading: ReactNode; children: ReactNode }) {
  const visitor = useVisitor();
  const [value, setValue] = useState<Guest | null>(null);
  const guest = visitor === "other";
  useEffect(() => {
    if (!guest) return;
    let alive = true;
    const put = (list: string[]) => {
      const free = new Set(list);
      if (alive) setValue({ guest: true, open: (key) => free.has(key) });
    };
    api("/study/explainers/free", z.array(z.string()))
      .then(put)
      // Gagal dimuat: semuanya terkunci, sama seperti di server
      .catch(() => put([]));
    return () => {
      alive = false;
    };
  }, [guest]);
  if (!visitor || (guest && !value)) return loading;
  return <GuestContext.Provider value={guest ? value! : STUDENT}>{children}</GuestContext.Provider>;
}

/** Tujuan ajakannya: tamu mendaftar, akun tanpa program memilih program. */
function useJoin() {
  const { status } = useAuth();
  const T = GUEST_TEXT[useI18n().locale];
  return status === "authenticated" ? { href: "/program", label: T.program } : { href: "/register", label: T.register };
}

export function JoinButton() {
  const join = useJoin();
  return (
    <Link href={join.href} className="scr-small is-join" data-testid="guest-join">
      {join.label}
    </Link>
  );
}

/** Tanda di baris roadmap: "Contoh" untuk materi yang terbuka, gembok untuk yang lain. Siswa tidak melihatnya. */
export function RowLock({ lesson }: { lesson: string | null }) {
  const { guest, open } = useGuest();
  const T = GUEST_TEXT[useI18n().locale];
  if (!guest) return null;
  return lesson && open(lesson) ? (
    <span className="scr-sample" data-testid="row-sample">
      {T.sample}
    </span>
  ) : (
    <span className="scr-locked" title={T.locked} data-testid="row-locked">
      <Lock className="size-4" aria-hidden />
      <span className="sr-only">{T.locked}</span>
    </span>
  );
}

/** Penjelasan di bawah roadmap dan di garis bawah ruang. */
export function GuestNote({ className }: { className?: string }) {
  const T = GUEST_TEXT[useI18n().locale];
  const join = useJoin();
  return (
    <p className={className} data-testid="guest-note">
      {T.note} <Link href={join.href}>{join.label}</Link>
    </p>
  );
}

/** Isi tab yang terkunci. what = nama tabnya, null = materinya sendiri yang terkunci. samples = alamat materi contoh di level ini. */
export function LockPanel({ what, samples }: { what: string | null; samples: string | null }) {
  const { status } = useAuth();
  const T = GUEST_TEXT[useI18n().locale];
  const join = useJoin();
  return (
    <section className="scr-lock" data-testid="guest-lock">
      <Lock className="size-9" aria-hidden />
      <h2>{what ? T.tabTitle.replace("{x}", what) : T.lessonTitle}</h2>
      <p>{what ? T.tabBody : T.lessonBody}</p>
      <div className="scr-actions">
        <Link href={join.href} className="scr-btn" data-testid="guest-lock-join">
          {join.label}
        </Link>
        {samples && (
          <Link href={samples} className="scr-btn is-line" data-testid="guest-lock-sample">
            {T.openSample}
          </Link>
        )}
      </div>
      {status !== "authenticated" && (
        <p>
          {T.already} <Link href="/login">{T.login}</Link>
        </p>
      )}
    </section>
  );
}
