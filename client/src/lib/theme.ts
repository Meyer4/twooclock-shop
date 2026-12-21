export type Theme = "light" | "dark";

const STORAGE_KEY = "twoclock.theme";
const THEME_COLOR: Record<Theme, string> = { light: "#faf8f4", dark: "#121110" };

export function resolveInitialTheme(saved: string | null, prefersDark: boolean): Theme {
  if (saved === "dark" || saved === "light") return saved;
  return prefersDark ? "dark" : "light";
}

export function readTheme(): Theme {
  return document.documentElement.classList.contains("dark") ? "dark" : "light";
}

export function applyTheme(theme: Theme): void {
  document.documentElement.classList.toggle("dark", theme === "dark");
  document.querySelector('meta[name="theme-color"]')?.setAttribute("content", THEME_COLOR[theme]);
  try {
    localStorage.setItem(STORAGE_KEY, theme);
  } catch {
    return;
  }
}
