/** Membuka halaman di aplikasi, atau halaman web MANABI bila alamatnya diawali "web:". */
import { router, type Href } from "expo-router";
import * as WebBrowser from "expo-web-browser";
import { SITE } from "./api";

export const web = (path: string) => void WebBrowser.openBrowserAsync(SITE + path);
export const go = (href: string) => (href.startsWith("web:") ? web(href.slice(4)) : router.push(href as Href));
