export const themes = ["light", "dark"] as const;

export type Theme = (typeof themes)[number];

export const themeCookieName = "athenix-theme";

export const themeCookieMaxAgeSeconds = 365 * 24 * 60 * 60;

export function parseTheme(value: string | undefined): Theme | null {
  return value === "light" || value === "dark" ? value : null;
}

export function oppositeTheme(theme: Theme): Theme {
  return theme === "dark" ? "light" : "dark";
}
