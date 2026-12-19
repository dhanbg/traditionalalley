import { NextRequest, NextResponse } from "next/server";
import { requireAdmin } from "@/lib/adminAuth";
import { getPool } from "@/lib/db";

export const dynamic = "force-dynamic";

export async function GET() {
  const gate = await requireAdmin();
  if (!gate.authorized) return gate.response;

  try {
    const pool = getPool();

    const [sessionsRes, neonUsersRes, legacyRes] = await Promise.all([
      pool.query(`
        SELECT
          s.id,
          s."userId" AS user_id,
          s."ipAddress" AS ip_address,
          s."userAgent" AS user_agent,
          s."createdAt" AS created_at,
          s."updatedAt" AS updated_at,
          s."expiresAt" AS expires_at,
          u.email,
          u.name,
          u.image,
          u.role
        FROM neon_auth.session s
        JOIN neon_auth."user" u ON u.id = s."userId"
        WHERE s."expiresAt" > NOW()
        ORDER BY s."updatedAt" DESC
        LIMIT 200
      `),
      pool.query(`
        SELECT
          u.id,
          u.email,
          u.name,
          u.image,
          u.role,
          u."emailVerified" AS email_verified,
          u."createdAt" AS created_at,
          (
            SELECT string_agg(DISTINCT a."providerId", ',')
            FROM neon_auth.account a
            WHERE a."userId" = u.id
          ) AS providers,
          (
            SELECT MAX(s."updatedAt")
            FROM neon_auth.session s
            WHERE s."userId" = u.id
          ) AS last_active
        FROM neon_auth."user" u
        ORDER BY u."createdAt" DESC
        LIMIT 500
      `),
      // Never select password, otp, or reset_token
      pool.query(`
        SELECT DISTINCT ON (LOWER(email))
          document_id,
          email,
          first_name,
          last_name,
          avatar,
          auth_user_id,
          is_email_verified,
          created_at
        FROM user_datas
        WHERE email IS NOT NULL AND length(trim(email)) > 0
        ORDER BY LOWER(email), (published_at IS NOT NULL) DESC, created_at DESC NULLS LAST
      `),
    ]);

    const neonEmails = new Set(
      neonUsersRes.rows.map((u) => String(u.email || "").trim().toLowerCase())
    );

    const legacyOnly = legacyRes.rows
      .filter((r) => !neonEmails.has(String(r.email || "").trim().toLowerCase()))
      .map((r) => ({
        id: r.document_id,
        email: r.email,
        name: `${r.first_name || ""} ${r.last_name || ""}`.trim() || r.email,
        image: r.avatar || null,
        role: "user",
        emailVerified: Boolean(r.is_email_verified),
        createdAt: r.created_at,
        providers: String(r.auth_user_id || "").startsWith("google_") ? "google" : "legacy-email",
        lastActive: null,
        source: "legacy",
      }));

    const neonUsers = neonUsersRes.rows.map((u) => ({
      id: u.id,
      email: u.email,
      name: u.name || u.email,
      image: u.image || null,
      role: u.role || "user",
      emailVerified: Boolean(u.email_verified),
      createdAt: u.created_at,
      providers: u.providers || "email",
      lastActive: u.last_active,
      source: "neon_auth",
    }));

    return NextResponse.json({
      success: true,
      counts: {
        activeSessions: sessionsRes.rows.length,
        neonUsers: neonUsers.length,
        legacyOnly: legacyOnly.length,
      },
      sessions: sessionsRes.rows,
      users: [...neonUsers, ...legacyOnly],
    });
  } catch (error: any) {
    console.error("[admin/users] GET error:", error);
    return NextResponse.json(
      { success: false, error: error?.message || "Failed to load users" },
      { status: 500 }
    );
  }
}

export async function DELETE(request: NextRequest) {
  const gate = await requireAdmin();
  if (!gate.authorized) return gate.response;

  try {
    const { searchParams } = new URL(request.url);
    const sessionId = (searchParams.get("sessionId") || "").trim();
    if (!sessionId) {
      return NextResponse.json({ error: "sessionId is required" }, { status: 400 });
    }
    const pool = getPool();
    const res = await pool.query(
      `DELETE FROM neon_auth.session WHERE id = $1 RETURNING id`,
      [sessionId]
    );
    if (res.rowCount === 0) {
      return NextResponse.json({ error: "Session not found" }, { status: 404 });
    }
    return NextResponse.json({ success: true, revokedSessionId: sessionId });
  } catch (error: any) {
    console.error("[admin/users] DELETE error:", error);
    return NextResponse.json(
      { error: error?.message || "Failed to revoke session" },
      { status: 500 }
    );
  }
}
