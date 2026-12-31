import { useSyncExternalStore } from "react";

export type Theme = "dark" | "light";
const KEY = "hirely-theme";
const listeners = new Set<() => void>();

// index.html sets the class before first paint; this only reads and changes it.
const read = (): Theme => (document.documentElement.classList.contains("dark") ? "dark" : "light");

export function setTheme(theme: Theme) {
  document.documentElement.classList.toggle("dark", theme === "dark");
  document.querySelector('meta[name="theme-color"]')?.setAttribute("content", theme === "dark" ? "#0c0f15" : "#f3f4f7");
  try { localStorage.setItem(KEY, theme); } catch { /* storage blocked: the choice lasts for this visit */ }
  listeners.forEach((fn) => fn());
}

export function useTheme() {
  const theme = useSyncExternalStore((fn) => { listeners.add(fn); return () => listeners.delete(fn); }, read);
  return { theme, toggle: () => setTheme(theme === "dark" ? "light" : "dark") };
}
