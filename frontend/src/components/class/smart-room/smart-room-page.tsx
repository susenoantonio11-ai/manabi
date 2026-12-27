"use client";

/** /smart-classroom: halaman yang menjelaskan Smart Classroom untuk semua orang (docs/154). */
import Link from "next/link";
import { useAuth } from "@/components/auth/auth-provider";
import { ClassBackButton } from "@/components/layout/page-back";
import { SMART_CLASSROOM } from "@/lib/brand-assets";
import { PROGRAMS_HREF } from "@/lib/course-labels";
import { useI18n } from "@/lib/i18n/auth-i18n";
import { SmartRoomHero, SmartRoomStory, useWidePage } from "./smart-room";
import { SMART_ROOM_TEXT } from "./smart-room-text";

export function SmartRoomPage() {
  const { t, locale } = useI18n();
  const T = SMART_ROOM_TEXT[locale];
  const { status } = useAuth();
  useWidePage();
  const action =
    status === "authenticated" ? (
      <div className="smr-acts">
        <Link href={PROGRAMS_HREF} className="smr-cta" data-testid="smart-room-start">
          {T.pick}
        </Link>
      </div>
    ) : (
      <div className="smr-acts">
        <Link href="/register" className="smr-cta" data-testid="smart-room-start">
          {T.signUp}
        </Link>
        <Link href="/login">{T.signIn}</Link>
      </div>
    );
  return (
    <div data-testid="smart-room">
      <div className="smr-sky">
        <div className="mcl-crumbs">
          <ClassBackButton fallback="/" />
          <nav aria-label="Breadcrumb" className="mcl-crumb-list">
            <Link href="/">{t("pageBack.home")}</Link>
            <span aria-hidden>›</span>
            <strong aria-current="page">{SMART_CLASSROOM}</strong>
          </nav>
        </div>
      </div>
      <SmartRoomHero action={action} />
      <SmartRoomStory action={action} />
    </div>
  );
}
