import { NextRequest, NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { getNeonAuth } from "@/lib/neonAuth";
import { getPool } from "@/lib/db";

export const dynamic = "force-dynamic";

/**
 * Seamless email/password login bridge to Neon Auth:
 * 1. First tries Neon Auth sign-in directly.
 * 2. If not yet in Neon Auth, verifies legacy bcrypt hash in public.user_datas
 *    and transparently provisions the user inside Neon Auth with the same password.
 */
export async function POST(request: NextRequest) {
  try {
    const body = await request.json().catch(() => ({}));
    const email = String(body?.email || "").trim().toLowerCase();
    const password = String(body?.password || "");

    if (!email || !password) {
      return NextResponse.json(
        { ok: false, error: "Email and password are required" },
        { status: 400 }
      );
    }

    const neonAuth = getNeonAuth();

    // 1. Try direct Neon Auth sign-in
    const direct = await neonAuth.signIn.email({ email, password });
    if (!direct?.error && direct?.data?.user) {
      return NextResponse.json({
        ok: true,
        migrated: false,
        user: {
          id: direct.data.user.id,
          email: direct.data.user.email,
          name: direct.data.user.name,
        },
      });
    }

    // 2. Fallback: verify legacy bcrypt password in public.user_datas
    const pool = getPool();
    const legacyRes = await pool.query(
      `SELECT id, document_id, first_name, last_name, email, password
       FROM user_datas
       WHERE LOWER(email) = $1 AND password IS NOT NULL AND length(password) > 0
       ORDER BY (published_at IS NOT NULL) DESC, created_at DESC NULLS LAST
       LIMIT 1`,
      [email]
    );

    const legacyUser = legacyRes.rows[0];
    if (!legacyUser || !legacyUser.password) {
      return NextResponse.json(
        { ok: false, error: "Invalid email or password" },
        { status: 401 }
      );
    }

    const validLegacy = await bcrypt.compare(password, String(legacyUser.password));
    if (!validLegacy) {
      return NextResponse.json(
        { ok: false, error: "Invalid email or password" },
        { status: 401 }
      );
    }

    // Provision into Neon Auth and create session cookie
    const fullName =
      `${legacyUser.first_name || ""} ${legacyUser.last_name || ""}`.trim() ||
      email.split("@")[0];

    const signup = await neonAuth.signUp.email({
      email,
      password,
      name: fullName,
    });

    if (signup?.error) {
      // If account already exists in Neon Auth with a different password (e.g. Google-only), fail cleanly
      const retry = await neonAuth.signIn.email({ email, password });
      if (!retry?.error && retry?.data?.user) {
        return NextResponse.json({ ok: true, migrated: false });
      }
      const errCode = String((signup.error as any)?.code || "");
      const errMsg = String(signup.error.message || "");
      if (errCode === "PASSWORD_TOO_SHORT" || /too short|at least 8/i.test(errMsg)) {
        return NextResponse.json(
          {
            ok: false,
            error:
              "Your password must be at least 8 characters for our updated sign-in system. Please reset your password to continue.",
          },
          { status: 409 }
        );
      }
      return NextResponse.json(
        {
          ok: false,
          error:
            errMsg && !/already exists/i.test(errMsg)
              ? errMsg
              : "An account with this email already exists. If you signed up with Google, continue with Google; otherwise please reset your password.",
        },
        { status: 409 }
      );
    }

    return NextResponse.json({
      ok: true,
      migrated: true,
      user: {
        id: signup.data?.user?.id,
        email,
        name: fullName,
      },
    });
  } catch (err: any) {
    console.error("[legacy-login] error:", err?.message || err);
    return NextResponse.json(
      { ok: false, error: "Sign in failed. Please try again." },
      { status: 500 }
    );
  }
}
