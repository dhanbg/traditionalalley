import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { NEON_AUTH_COOKIE_PREFIX } from "@/lib/neonAuth";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const cookieStore = await cookies();
    const hasSessionCookie = cookieStore
      .getAll()
      .some((c) => c.name.startsWith(NEON_AUTH_COOKIE_PREFIX));

    if (!hasSessionCookie) {
      return NextResponse.json(null, {
        headers: { "Cache-Control": "no-store, max-age=0" },
      });
    }

    const session = await auth();
    return NextResponse.json(session, {
      headers: { "Cache-Control": "no-store, max-age=0" },
    });
  } catch (error) {
    console.error("Session API error:", error);
    return NextResponse.json(null, { status: 500 });
  }
}
