import { NextResponse } from "next/server";
import { auth } from "@/auth";

const DEFAULT_ADMIN_EMAILS = [
  "gurungvaaiii@gmail.com",
  "traditionalley2050@gmail.com",
];

function getAllowedAdminEmails(): Set<string> {
  const extra = (process.env.ADMIN_EMAILS || "")
    .split(",")
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);
  return new Set([...DEFAULT_ADMIN_EMAILS, ...extra]);
}

export async function requireAdmin() {
  const session = await auth();
  if (!session?.user) {
    return {
      authorized: false as const,
      session: null,
      response: NextResponse.json(
        { error: "Unauthorized: Sign in required" },
        { status: 401 }
      ),
    };
  }

  const email = (session.user.email || "").trim().toLowerCase();
  const role = (session.user as any)?.role;
  const isAdmin = role === "admin" || (email && getAllowedAdminEmails().has(email));

  if (!isAdmin) {
    return {
      authorized: false as const,
      session: null,
      response: NextResponse.json(
        { error: "Forbidden: Admin access required" },
        { status: 403 }
      ),
    };
  }

  return {
    authorized: true as const,
    session,
    response: null,
  };
}
