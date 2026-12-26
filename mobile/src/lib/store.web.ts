export const read = (key: string): string | null => window.localStorage.getItem(key);
export const write = (key: string, value: string) => window.localStorage.setItem(key, value);
export const drop = (key: string) => window.localStorage.removeItem(key);
export const keys = (): string[] => Object.keys(window.localStorage);
