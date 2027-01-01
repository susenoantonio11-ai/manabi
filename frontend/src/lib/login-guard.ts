/** Pengaman login (docs/235): pilihan halaman login dan kode kedua akun official. */
import { z } from "zod";
import { api } from "./api";

const optionsSchema = z.object({ captcha: z.string().nullable(), reset_email: z.boolean() });
export type LoginOptions = z.infer<typeof optionsSchema>;
export const loadLoginOptions = () => api("/auth/options", optionsSchema);

const totpSchema = z.object({ on: z.boolean(), backup_left: z.number() });
export type Totp = z.infer<typeof totpSchema>;
export const loadTotp = () => api("/auth/totp", totpSchema);
export const beginTotp = (password: string) => api("/auth/totp/begin", z.object({ secret: z.string(), qr: z.string() }), { method: "POST", body: { password } });
export const confirmTotp = (code: string) => api("/auth/totp/confirm", z.object({ codes: z.array(z.string()) }), { method: "POST", body: { code } });
export const stopTotp = (password: string, code: string) => api("/auth/totp/off", null, { method: "POST", body: { password, code } });
