"use client";

import { Settings } from "lucide-react";
import { EXAM_TYPES, LEVELS, SCALES, type Scale } from "@/lib/exam-room";
import { useI18n, type I18nKey } from "@/lib/i18n/auth-i18n";
import { CardTitle, Choices, Row, SwitchRow } from "./exam-controls";
import { useExamSettings } from "./use-exam";

/** Pilihan awal kartu ujian di Smart Exam Room, langsung tersimpan di perangkat ini. */
export function ExamSettingsPanel() {
  const { t } = useI18n();
  const [s, update] = useExamSettings();
  return (
    <section className="mcl-card exr-card" aria-labelledby="exam-settings" data-testid="exam-settings">
      <CardTitle id="exam-settings" icon={Settings} sub={t("examRoom.settingsSub")}>
        {t("examRoom.nav.settings")}
      </CardTitle>
      <Row title={t("examRoom.type")}>
        <Choices label={t("examRoom.type")} options={EXAM_TYPES} value={s.type} onPick={(type) => update({ type })} text={(x) => t(`examRoom.types.${x}` as I18nKey)} testId="set-type" />
      </Row>
      <Row title={t("practice.levelTitle")}>
        <Choices label={t("practice.levelTitle")} options={LEVELS} value={s.level} onPick={(level) => update({ level })} text={(l) => `N${l}`} testId="set-level" />
      </Row>
      <Row title={t("mock.scaleLabel")} note={t("examRoom.scaleNote")}>
        <Choices label={t("mock.scaleLabel")} options={Object.keys(SCALES) as Scale[]} value={s.scale} onPick={(scale) => update({ scale })} text={(x) => t(`mock.scale_${x}` as I18nKey)} testId="set-scale" />
      </Row>
      <SwitchRow checked={s.aiAnalysis} onChange={(aiAnalysis) => update({ aiAnalysis })} title={t("mock.aiTitle")} note={t("mock.aiNote")} />
      <SwitchRow checked={s.unverified} onChange={(unverified) => update({ unverified })} title={t("practice.aiKeyTitle")} note={t("practice.aiKeyNote")} />
    </section>
  );
}
