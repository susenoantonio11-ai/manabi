"use client";

import { Settings } from "lucide-react";
import { EXAM_TYPES, LEVELS, MAX_COUNT, SCALES, type Scale } from "@/lib/exam-room";
import { useI18n, type I18nKey } from "@/lib/i18n/auth-i18n";
import { CardTitle } from "./exam-dashboard";
import { Choices, NumberField, Row, SwitchRow } from "./exam-setup";
import { useExamSettings } from "./use-exam";

/** Pilihan awal Quick Exam dan persiapan ujian, langsung tersimpan di perangkat ini. */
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
      <Row title={t("practice.countTitle")} note={t("examRoom.countNote")}>
        <NumberField label={t("practice.countTitle")} min={1} max={MAX_COUNT} value={s.count} onChange={(count) => update({ count })} />
      </Row>
      <Row title={t("practice.timerLabel")} note={t("examRoom.zeroMinutes")}>
        <NumberField label={t("practice.timerLabel")} min={0} max={240} value={s.minutes} onChange={(minutes) => update({ minutes })} />
      </Row>
      <SwitchRow checked={s.aiAnalysis} onChange={(aiAnalysis) => update({ aiAnalysis })} title={t("mock.aiTitle")} note={t("mock.aiNote")} />
      <SwitchRow checked={s.unverified} onChange={(unverified) => update({ unverified })} title={t("practice.aiKeyTitle")} note={t("practice.aiKeyNote")} />
    </section>
  );
}
