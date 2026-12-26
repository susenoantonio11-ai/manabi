/** Kabar yang benar-benar dari akun siswa, sama dengan lonceng di web: kartu yang waktunya diulang dan masa aktif program. */
import PROGRAMS from "@/content/programs.json";
import { useLoad } from "./api";
import { useAtom } from "./atom";
import { cardsAtom, dueCards } from "./cards";
import { LOCALE, pick, useSay } from "./i18n";
import { useSession } from "./session";

export type Enrollment = { id: string; program: string; level: string | null; status: string; expires_at: string | null };
export type Notice = { id: string; sign: string; color: string; title: string; sub: string; href: string };
const SOON = 14 * 86_400_000;

export function useNotices(): { items: Notice[]; programs: Enrollment[] } {
  const { lang, t } = useSay();
  const on = useSession().state === "in";
  const cards = useAtom(cardsAtom);
  const { data: stats } = useLoad<{ due_now: number }>(on ? "/cards/stats" : null);
  const { data: programs } = useLoad<{ enrollments: Enrollment[] }>(on ? "/programs/enrollments" : null);
  const due = Math.max(dueCards(cards).length, stats?.due_now ?? 0);
  const name = (e: Enrollment) => pick(lang, PROGRAMS[e.program as keyof typeof PROGRAMS]?.name ?? [e.program]);
  const list = programs?.enrollments ?? [];
  const items: Notice[] = [
    ...(on && due ? [{ id: "due", sign: "復", color: "#ffd45e", title: t(`${due} kartu perlu diulang`, `${due} cards to review`, `復習カードが${due}枚あります`), sub: t("Buka kartu ulangan", "Open the review cards", "復習カードを開く"), href: "/kartu?ulang=1" }] : []),
    ...list.filter((e) => e.status === "payment_pending").map((e) => ({ id: e.id, sign: "払", color: "#ffb68a", title: name(e), sub: t("Menunggu pembayaran, buka di web", "Waiting for payment, open on the web", "お支払い待ちです"), href: "web:/program" })),
    ...list
      .filter((e) => e.status === "active" && e.expires_at && Date.parse(e.expires_at) > Date.now() && Date.parse(e.expires_at) - Date.now() < SOON)
      .map((e) => ({ id: e.id, sign: "続", color: "#cfe6f8", title: name(e), sub: t(`Aktif sampai ${day(e.expires_at!, lang)}`, `Active until ${day(e.expires_at!, lang)}`, `${day(e.expires_at!, lang)}まで`), href: "/profil" })),
  ];
  return { items, programs: list };
}
export const day = (iso: string, lang: "id" | "en" | "ja") => new Date(iso).toLocaleDateString(LOCALE[lang], { day: "numeric", month: "long", year: "numeric" });
