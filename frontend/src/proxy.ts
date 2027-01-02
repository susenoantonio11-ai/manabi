import { NextResponse, type NextRequest } from "next/server";
import { doorTarget, isClassDoor, isOpenPage, isStandalone } from "@/lib/class-doors";

// Pengecekan OPTIMISTIS saja (hanya keberadaan cookie penanda sesi). Otorisasi sebenarnya
// dilakukan backend FastAPI di setiap request API.
const PUBLIC_PATHS = ["/login", "/register"];
// Bisa dibuka dengan atau tanpa sesi. Samakan dengan OPEN_APP_PATHS di components/auth/auth-provider.tsx.
// Dashboard dan About MANABI mengalihkan ke beranda.
// /promo = semua promo dan paket (docs/243).
// /exam = Smart Exam Room (Exam Simulation): boleh dilihat tamu, memulai ujian tetap butuh login.
// /sertifikat = pemeriksaan keaslian dari kode QR, dibuka orang tua atau perusahaan tanpa akun.
// /kanji-vocabulary = penjelasan program Kanji & Vocabulary Master Class (docs/244).
const OPEN_PATHS = ["/promo", "/kanji-vocabulary", "/dashboard", "/about-manabi", "/exam", "/smart-classroom", "/sources", "/about", "/sertifikat", "/reset-password"];
// /reset-password = tautan dari email, juga untuk perangkat yang masih masuk (docs/235).
// Halaman utama = landing page "/" (Student Portal lama dihapus, user 2026-12-21)
const HOME_PATH = "/";
// Link lama ke Student Portal dialihkan ke beranda
const RETIRED_PATHS = ["/student-portal"];

// Rahasia bersama dengan backend (server-only, JANGAN diberi prefix NEXT_PUBLIC_). Ditempelkan ke setiap
// request /api/* yang diteruskan ke FastAPI lewat rewrites di next.config.ts, sehingga backend
// menolak akses langsung yang tidak melewati frontend.
const PROXY_SECRET_HEADER = "x-proxy-secret";
const CLIENT_IP_HEADER = "x-client-ip";

function forwardApi(request: NextRequest) {
  const headers = new Headers(request.headers);
  // Jangan percaya nilai kiriman browser
  headers.delete(PROXY_SECRET_HEADER);
  headers.delete(CLIENT_IP_HEADER);
  const secret = process.env.PROXY_SHARED_SECRET;
  if (secret) headers.set(PROXY_SECRET_HEADER, secret);
  // IP pengunjung untuk rate limit di backend. Vercel dan Caddy menimpa X-Forwarded-For dengan IP asli,
  // jadi entri pertama bisa dipercaya di sini.
  const ip = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  if (ip) headers.set(CLIENT_IP_HEADER, ip);
  return NextResponse.next({ request: { headers } });
}

export function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl;
  if (pathname === "/api" || pathname.startsWith("/api/")) return forwardApi(request);

  const hasSession = request.cookies.has("jlpt_session");
  const isPublic = PUBLIC_PATHS.some((p) => pathname === p || pathname.startsWith(`${p}/`));
  const isOpen = (isOpenPage(pathname) && !isClassDoor(pathname)) || OPEN_PATHS.some((p) => pathname === p || pathname.startsWith(`${p}/`));

  // "/" = landing page untuk semua pengunjung. Yang sudah login melihat header dengan My Learning dan menu profil,
  // dan setelah login tetap di sini (user 2026-12-21).
  if (pathname === "/") return NextResponse.next();
  if (RETIRED_PATHS.some((p) => pathname === p || pathname.startsWith(`${p}/`))) {
    return NextResponse.redirect(new URL(HOME_PATH, request.url));
  }
  if (isOpen) return NextResponse.next();
  // Menu kelas untuk tamu membuka ruang kelas dengan materi contohnya (docs/166) atau penjelasan programnya (docs/165), bukan /login.
  // Yang punya sesi diarahkan di ClassDoor, kecuali halaman program yang tidak memakainya (docs/252).
  if ((!hasSession && isClassDoor(pathname)) || isStandalone(pathname)) {
    const target = doorTarget(pathname, "other", search.slice(1));
    return target ? NextResponse.redirect(new URL(target, request.url)) : NextResponse.next();
  }

  if (!hasSession && !isPublic) {
    const url = new URL("/login", request.url);
    if (pathname !== "/") url.searchParams.set("next", pathname + search);
    return NextResponse.redirect(url);
  }
  // /login?student=1 tetap terbuka untuk akun yang sudah masuk lewat email: di sana akun menambahkan login ID Siswa
  // (pengganti kartu login Student Portal lama).
  const studentLogin = pathname === "/login" && request.nextUrl.searchParams.get("student") === "1";
  if (hasSession && isPublic && !studentLogin) {
    return NextResponse.redirect(new URL(HOME_PATH, request.url));
  }
  return NextResponse.next();
}

export const config = {
  matcher: [
    "/api/:path*",
    {
      // home/ = video dan suara beranda (public/home). Suara, video, dan huruf di folder lain (mis. choukai/) juga harus terbuka untuk tamu
      source: "/((?!api|home/|_next/static|_next/image|favicon.ico|robots.txt|sitemap.xml|.*\\.(?:svg|png|jpg|jpeg|webp|avif|ico|webmanifest|json|mp3|m4a|mp4|woff2)$).*)",
      // Prefetch tidak di-redirect: halaman app tidak memuat data sensitif di payload RSC
      // (semua data diambil lewat API yang diotorisasi backend).
      missing: [
        { type: "header", key: "next-router-prefetch" },
        { type: "header", key: "purpose", value: "prefetch" },
      ],
    },
  ],
};
