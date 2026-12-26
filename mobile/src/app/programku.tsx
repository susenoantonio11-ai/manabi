import { View } from "react-native";
import PROGRAMS from "@/content/programs.json";
import { web } from "@/lib/go";
import { pick, useSay } from "@/lib/i18n";
import { day, useNotices } from "@/lib/notices";
import { useSession } from "@/lib/session";
import { Card, Label, Row } from "@/ui/kit";
import { Page } from "@/ui/page";
import { Button, T } from "@/ui/parts";

export default function MyPrograms() {
  const { lang, t } = useSay();
  const { programs } = useNotices();
  const { student } = useSession();
  const active = programs.filter((p) => p.status === "active");
  const name = (s: string) => pick(lang, PROGRAMS[s as keyof typeof PROGRAMS]?.name ?? [s]);
  const others = (["jlpt", "jft", "daily", "business"] as const).filter((s) => !active.some((p) => p.program === s));
  return (
    <Page title={t("Program saya", "My programs", "受講中のプログラム")} foot={<Button tone="line" label={t("Tambah program di web", "Add a program on the web", "ウェブで追加する")} onPress={() => web("/program")} />}>
      <Label>{t("Sedang aktif", "Active", "受講中")}</Label>
      {active.length ? (
        <Card>{active.map((p, i) => <Row key={p.id} first={!i} title={[name(p.program), p.level].filter(Boolean).join(", ")} sub={p.expires_at ? t(`Aktif sampai ${day(p.expires_at, lang)}`, `Active until ${day(p.expires_at, lang)}`, `${day(p.expires_at, lang)}まで`) : t("Aktif", "Active", "有効")} end={<View />} />)}</Card>
      ) : <T>{t("Belum ada program aktif.", "No active programs.", "有効なプログラムはありません。")}</T>}
      {student && <T>{t(`ID Siswa ${student.student_id}`, `Student ID ${student.student_id}`, `学生ID ${student.student_id}`)}</T>}
      {others.length > 0 && <><Label>{t("Program lain", "Other programs", "ほかのプログラム")}</Label><Card>{others.map((s, i) => <Row key={s} first={!i} title={name(s)} sub={pick(lang, PROGRAMS[s].body)} onPress={() => web("/program")} />)}</Card></>}
    </Page>
  );
}
