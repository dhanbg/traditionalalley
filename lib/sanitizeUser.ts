import { isAdminEmail } from "@/lib/neonAuthShared";

const SENSITIVE_USER_FIELDS = [
  "password",
  "otp",
  "otpExpiry",
  "resetToken",
  "resetTokenExpiry",
];

export const DOCUMENT_ID_RE = /^[a-z0-9]{20,32}$/i;

export function isValidDocumentId(id: unknown): id is string {
  return typeof id === "string" && DOCUMENT_ID_RE.test(id);
}

export function isAdminSession(session: any): boolean {
  if (!session?.user) return false;
  const email = String(session.user.email || "").trim().toLowerCase();
  return session.user.role === "admin" || (Boolean(email) && isAdminEmail(email));
}

export function sanitizeUserRecord<T>(record: T): T {
  if (!record || typeof record !== "object") return record;
  if (Array.isArray(record)) {
    return record.map((item) => sanitizeUserRecord(item)) as unknown as T;
  }
  const clone: Record<string, any> = { ...(record as Record<string, any>) };
  for (const field of SENSITIVE_USER_FIELDS) {
    if (field in clone) delete clone[field];
  }
  if (clone.user_datum && typeof clone.user_datum === "object") {
    clone.user_datum = sanitizeUserRecord(clone.user_datum);
  }
  if (Array.isArray(clone.user_data)) {
    clone.user_data = clone.user_data.map((u: any) => sanitizeUserRecord(u));
  }
  return clone as T;
}

export function sanitizeApiBody(body: any): any {
  if (!body || typeof body !== "object") return body;
  if ("data" in body) {
    return {
      ...body,
      data: sanitizeUserRecord(body.data),
    };
  }
  return sanitizeUserRecord(body);
}
