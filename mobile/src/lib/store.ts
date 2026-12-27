/** Penyimpanan di ponsel (SQLite). Versi web untuk pengujian ada di store.web.ts. */
import Storage from "expo-sqlite/kv-store";

export const read = (key: string): string | null => Storage.getItemSync(key);
export const write = (key: string, value: string) => Storage.setItemSync(key, value);
export const drop = (key: string) => void Storage.removeItemSync(key);
export const keys = (): string[] => Storage.getAllKeysSync();
