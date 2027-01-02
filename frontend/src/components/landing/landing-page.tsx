"use client";

import { KanjiVocabulary } from "./kanji-vocabulary/kanji-vocabulary";
import { Frame } from "./landing-frame";
import { OffersPage } from "./offers-page";
import { PromoPage } from "./promo-page";

/**
 * Beranda MANABI "/" (docs/242, desain disetujui user 2027-01-01 17:42 WIB): halaman promosi. Isinya di promo-page.tsx.
 * Tanda #program, #paket, #jam1, #jam5, #sensei, dan #filosofi dipakai tautan di halaman lain, jangan diubah.
 */
export const LandingPage = () => <Frame testId="landing-page">{(x) => <PromoPage {...x} />}</Frame>;

/** Semua promo dan paket, dibuka dari "Lihat semua" di beranda (docs/243). */
export const OffersLanding = () => <Frame testId="offers-page">{(x) => <OffersPage start={x.start} keep={x.keep} />}</Frame>;

/** Kanji & Vocabulary Master Class, terbuka untuk semua orang (docs/244). */
export const KanjiVocabularyLanding = () => <Frame testId="kanji-vocabulary">{(x) => <KanjiVocabulary start={x.start} keep={x.keep} />}</Frame>;
