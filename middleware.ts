import { NextResponse, type NextRequest } from "next/server";
import {
  getNeonAuthBaseUrl,
  isAdminEmail,
  NEON_AUTH_COOKIE_PREFIX,
} from "@/lib/neonAuthShared";

const VERIFIER_PARAM = "neon_auth_session_verifier";

function extractNeonCookieHeader(cookieHeader: string | null): string {
  if (!cookieHeader) return "";
  return cookieHeader
    .split(";")
    .map((p) => p.trim())
    .filter((p) => p.startsWith(NEON_AUTH_COOKIE_PREFIX))
    .join("; ");
}

function getUpstreamSetCookies(headers: Headers): string[] {
  const anyHeaders = headers as Headers & { getSetCookie?: () => string[] };
  if (typeof anyHeaders.getSetCookie === "function") {
    return anyHeaders.getSetCookie();
  }
  const single = headers.get("set-cookie");
  return single ? [single] : [];
}

function rewriteCookieForAppOrigin(rawCookie: string): string {
  // Strip upstream Domain (e.g. *.neonauth.*.neon.tech) so the browser stores a host-only cookie on our domain
  return rawCookie.replace(/;\s*Domain=[^;]*/gi, "");
}

async function exchangeVerifierToken(request: NextRequest): Promise<NextResponse | null> {
  const verifier = request.nextUrl.searchParams.get(VERIFIER_PARAM);
  if (!verifier) return null;

  const cookieStr = extractNeonCookieHeader(request.headers.get("cookie"));
  const cleanUrl = request.nextUrl.clone();
  cleanUrl.searchParams.delete(VERIFIER_PARAM);

  if (!cookieStr) {
    // Missing challenge cookie — strip verifier param cleanly instead of looping
    return NextResponse.redirect(cleanUrl);
  }

  try {
    const upstreamUrl = new URL(`${getNeonAuthBaseUrl()}/get-session`);
    upstreamUrl.searchParams.set(VERIFIER_PARAM, verifier);

    const headers: Record<string, string> = {
      cookie: cookieStr,
      accept: "application/json",
      origin: request.nextUrl.origin,
      "x-neon-auth-middleware": "true",
    };
    const ua = request.headers.get("user-agent");
    if (ua) headers["user-agent"] = ua;
    const xff = request.headers.get("x-forwarded-for");
    if (xff) headers["x-forwarded-for"] = xff;

    const upstreamRes = await fetch(upstreamUrl.toString(), {
      method: "GET",
      headers,
      cache: "no-store",
    });

    const redirectRes = NextResponse.redirect(cleanUrl);
    if (upstreamRes.ok) {
      for (const sc of getUpstreamSetCookies(upstreamRes.headers)) {
        redirectRes.headers.append("Set-Cookie", rewriteCookieForAppOrigin(sc));
      }
    }
    return redirectRes;
  } catch {
    return NextResponse.redirect(cleanUrl);
  }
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

  // Exchange Neon Auth OAuth verifier token on ANY route (including "/" after Google OAuth callback)
  if (nextUrl.searchParams.has(VERIFIER_PARAM)) {
    const exchangeRes = await exchangeVerifierToken(request);
    if (exchangeRes) return exchangeRes;
  }

  const protectedRoutes = ["/order", "/forum", "/wish-list", "/my-account"];
  const isProtectedRoute = protectedRoutes.some((route) =>
    nextUrl.pathname.startsWith(route)
  );

  const adminRoutes = ["/dashboard", "/admin"];
  const isAdminRoute = adminRoutes.some((route) =>
    nextUrl.pathname.startsWith(route)
  );

  // Zero-overhead fast path for all public pages without an OAuth verifier param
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
    "/((?!api/|_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico|css|js|woff2?|ttf|glb|mp4|xml|txt|json)$).*)",
  ],
};
