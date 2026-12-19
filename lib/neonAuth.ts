import { createNeonAuth } from "@neondatabase/auth/next/server";
import {
  DEFAULT_ADMIN_EMAILS,
  getNeonAuthBaseUrl,
  isAdminEmail,
  NEON_AUTH_COOKIE_PREFIX,
} from "./neonAuthShared";

export {
  DEFAULT_ADMIN_EMAILS,
  getNeonAuthBaseUrl,
  isAdminEmail,
  NEON_AUTH_COOKIE_PREFIX,
};

let cachedAuth: ReturnType<typeof createNeonAuth> | null = null;

function getCookieSecret(): string {
  const secret =
    process.env.NEON_AUTH_COOKIE_SECRET ||
    process.env.AUTH_SECRET ||
    process.env.NEXTAUTH_SECRET ||
    "";
  if (secret.length >= 32) return secret;
  // Deterministic fallback only to avoid crashing static analysis during builds without env
  return secret.padEnd(32, "0");
}

export function getNeonAuth() {
  if (cachedAuth) return cachedAuth;
  cachedAuth = createNeonAuth({
    baseUrl: getNeonAuthBaseUrl(),
    cookies: {
      secret: getCookieSecret(),
      sessionDataTtl: 300,
    },
  });
  return cachedAuth;
}
