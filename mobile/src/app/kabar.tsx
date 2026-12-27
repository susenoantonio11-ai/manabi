import { go } from "@/lib/go";
import { useSay } from "@/lib/i18n";
import { useNotices } from "@/lib/notices";
import { Card, Row } from "@/ui/kit";
import { Page } from "@/ui/page";
import { T } from "@/ui/parts";

export default function Notices() {
  const { t } = useSay();
  const { items } = useNotices();
  return (
    <Page title={t("Pemberitahuan", "Notifications", "お知らせ")}>
      {items.length ? <Card>{items.map((n, i) => <Row key={n.id} first={!i} sign={n.sign} color={n.color} title={n.title} sub={n.sub} onPress={() => go(n.href)} />)}</Card> : <T>{t("Belum ada pemberitahuan.", "No notifications yet.", "お知らせはまだありません。")}</T>}
    </Page>
  );
}
