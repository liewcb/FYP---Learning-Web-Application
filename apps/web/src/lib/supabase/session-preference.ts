import type { CookieOptions } from "@supabase/ssr";

export const rememberCookieName = "athenix-remember";

const oneYearSeconds = 365 * 24 * 60 * 60;

export function isPersistentSession(cookieValue: string | undefined): boolean {
  return cookieValue !== "0";
}

export function applySessionPreference(
  options: CookieOptions,
  persistent: boolean,
): CookieOptions {
  if (persistent || options.maxAge === 0) {
    return options;
  }

  const sessionOnly = { ...options };
  delete sessionOnly.maxAge;
  delete sessionOnly.expires;

  return sessionOnly;
}

export function rememberCookieOptions(persistent: boolean): CookieOptions {
  return {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    secure: process.env.NODE_ENV === "production",
    ...(persistent ? { maxAge: oneYearSeconds } : {}),
  };
}
