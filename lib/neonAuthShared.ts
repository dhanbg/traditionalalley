export const NEON_AUTH_COOKIE_PREFIX = "__Secure-neon-auth";

export const DEFAULT_ADMIN_EMAILS = [
  "gurungvaaiii@gmail.com",
  "traditionalley2050@gmail.com",
];

export function isAdminEmail(email?: string | null): boolean {
  if (!email) return false;
  const normalized = email.trim().toLowerCase();
  if (DEFAULT_ADMIN_EMAILS.includes(normalized)) return true;
  const extra = (process.env.ADMIN_EMAILS || "")
    .split(",")
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);
  return extra.includes(normalized);
}

export function getNeonAuthBaseUrl(): string {
  return (
    process.env.NEON_AUTH_BASE_URL ||
    "https://ep-polished-wildflower-bec0onxx.neonauth.c-9.us-east-2.aws.neon.tech/neondb/auth"
  ).replace(/\/+$/, "");
}
