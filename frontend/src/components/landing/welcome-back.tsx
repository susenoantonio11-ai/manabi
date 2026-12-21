"use client";

import { useEffect, useState } from "react";

/**
 * Sapaan hero untuk user yang sudah login (user 2026-12-21). SELALU bahasa Jepang dan TIDAK ikut language switcher
 * (permintaan user); teks "Welcome to MANABI" untuk pengunjung tetap diterjemahkan. Sapaan mengikuti jam lokal browser:
 * 04:00-10:59 おはようございます, 11:00-17:59 こんにちは, selain itu こんばんは. Saat logout hero kembali ke teks awal.
 */
export function greetingFor(hour: number) {
  if (hour >= 4 && hour < 11) return "おはようございます";
  if (hour >= 11 && hour < 18) return "こんにちは";
  return "こんばんは";
}

export function WelcomeBack({ name }: { name: string }) {
  const [hour, setHour] = useState(() => new Date().getHours());
  useEffect(() => {
    // Perbarui bila halaman dibiarkan terbuka melewati pergantian waktu
    const t = window.setInterval(() => setHour(new Date().getHours()), 60_000);
    return () => window.clearInterval(t);
  }, []);
  return (
    <div lang="ja" className="lp-welcome" data-testid="lp-welcome-back">
      <p className="lp-eyebrow">{greetingFor(hour)}</p>
      <h1 id="lp-hero-title">
        <span className="lp-welcome-line">
          ようこそ、<span className="lp-welcome-name">{name}</span> 様。
        </span>
        <span className="lp-welcome-line">
          <span className="lp-accent-word">MANABI</span> へお帰りなさいませ！
        </span>
      </h1>
      <p className="lp-hero-sub">共に歩み、さらなる高みと成功を目指してまいりましょう。</p>
    </div>
  );
}
