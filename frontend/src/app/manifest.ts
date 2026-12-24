import type { MetadataRoute } from "next";

// Web App Manifest MANABI. Ikon memakai lambang daun maple dari public/brand/.
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "MANABI 学び",
    short_name: "MANABI",
    description: "AI-powered platform for learning Japanese and preparing for the JLPT N5 to N1",
    lang: "en",
    start_url: "/",
    scope: "/",
    display: "standalone",
    background_color: "#FFF8F2",
    theme_color: "#E60012",
    icons: [
      { src: "/brand/favicon.svg?v=20261225", sizes: "any", type: "image/svg+xml" },
      { src: "/brand/icon-192.png?v=20261225", sizes: "192x192", type: "image/png" },
      { src: "/brand/icon-512.png?v=20261225", sizes: "512x512", type: "image/png" },
      { src: "/brand/icon-maskable-512.png?v=20261225", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
