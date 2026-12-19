import { NextResponse, type NextRequest } from "next/server";
import {
  getNeonAuthBaseUrl,
  isAdminEmail,
  NEON_AUTH_COOKIE_PREFIX,
} from "@/lib/neonAuthShared";

function extractNeonCookieHeader(cookieHeader: string | null): string {
  if (!cookieHeader) return "";
  return cookieHeader
    .split(";")
    .map((p) => p.trim())
    .filter((p) => p.startsWith(NEON_AUTH_COOKIE_PREFIX))
    .join("; ");
}

async function getEdgeSession(request: NextRequest) {
  const cookieStr = extractNeonCookieHeader(request.headers.get("cookie"));
  if (!cookieStr) return null;

  try {
    const res = await fetch(`${getNeonAuthBaseUrl()}/get-session`, {
      method: "GET",
      headers: {
        cookie: cookieStr,
        accept: "application/json",
      },
      cache: "no-store",
    });
    if (!res.ok) return null;
    const json = await res.json().catch(() => null);
    if (!json?.user?.email) return null;
    return json;
  } catch {
    return null;
  }
}

export default async function middleware(request: NextRequest) {
  const { nextUrl } = request;

  // Skip middleware for NPS webhooks
  if (nextUrl.pathname === "/api/nps-webhook" || nextUrl.pathname === "/api/webhooks/nps") {
    return NextResponse.next();
  }

  const protectedRoutes = ["/order", "/forum", "/wish-list", "/my-account"];
  const isProtectedRoute = protectedRoutes.some((route) =>
    nextUrl.pathname.startsWith(route)
  );

  const adminRoutes = ["/dashboard", "/admin"];
  const isAdminRoute = adminRoutes.some((route) =>
    nextUrl.pathname.startsWith(route)
  );

  if (!isProtectedRoute && !isAdminRoute) {
    return NextResponse.next();
  }

  const session = await getEdgeSession(request);
  const isLoggedIn = Boolean(session?.user?.email);

  if (!isLoggedIn) {
    return NextResponse.redirect(new URL("/login", nextUrl));
  }

  if (isAdminRoute) {
    const userEmail = String(session.user.email || "").trim().toLowerCase();
    const userRole = session.user.role;
    const isAdmin = userRole === "admin" || isAdminEmail(userEmail);

    if (!isAdmin) {
      return NextResponse.redirect(new URL("/", nextUrl));
    }
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    "/dashboard/:path*",
    "/admin/:path*",
    "/order/:path*",
    "/forum/:path*",
    "/wish-list/:path*",
    "/my-account/:path*",
    "/my-account",
  ],
};
