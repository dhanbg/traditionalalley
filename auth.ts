import { cookies } from "next/headers";
import { getNeonAuth, isAdminEmail, NEON_AUTH_COOKIE_PREFIX } from "@/lib/neonAuth";
import { getPool } from "@/lib/db";

export interface AppSessionUser {
  id: string;
  neonUserId?: string;
  email: string;
  name: string;
  image?: string;
  role: string;
}

export interface AppSession {
  user: AppSessionUser;
  sessionId?: string;
  expiresAt?: string;
}

export async function auth(): Promise<AppSession | null> {
  try {
    const cookieStore = await cookies();
    const hasNeonCookie = cookieStore
      .getAll()
      .some((c) => c.name.startsWith(NEON_AUTH_COOKIE_PREFIX));
    if (!hasNeonCookie) return null;

    const { data, error } = await getNeonAuth().getSession();
    if (error || !data?.user?.email) return null;

    const neonUser = data.user as any;
    const email = String(neonUser.email).trim().toLowerCase();
    let stableId = String(neonUser.id);
    let displayName = String(neonUser.name || "").trim();
    let image = String(neonUser.image || "");

    // Seamless bridge: keep existing user_datas.auth_user_id so orders, carts, and coupons stay linked
    try {
      const pool = getPool();
      const res = await pool.query(
        `SELECT auth_user_id, first_name, last_name, avatar
         FROM user_datas
         WHERE LOWER(email) = $1
         ORDER BY (published_at IS NOT NULL) DESC, created_at DESC NULLS LAST
         LIMIT 1`,
        [email]
      );
      if (res.rows[0]) {
        const row = res.rows[0];
        if (row.auth_user_id) stableId = String(row.auth_user_id);
        if (!displayName) {
          displayName = `${row.first_name || ""} ${row.last_name || ""}`.trim();
        }
        if (!image && row.avatar) image = String(row.avatar);
      }
    } catch (dbErr) {
      console.warn("[auth] legacy user_datas lookup warning:", (dbErr as Error)?.message);
    }

    const role = isAdminEmail(email)
      ? "admin"
      : String(neonUser.role || "user");

    return {
      user: {
        id: stableId,
        neonUserId: String(neonUser.id),
        email: String(neonUser.email),
        name: displayName || email.split("@")[0],
        image,
        role,
      },
      sessionId: (data as any)?.session?.id ? String((data as any).session.id) : undefined,
      expiresAt: (data as any)?.session?.expiresAt
        ? new Date((data as any).session.expiresAt).toISOString()
        : undefined,
    };
  } catch (err) {
    console.warn("[auth] getSession error:", (err as Error)?.message);
    return null;
  }
}

export const handlers = {
  GET: () => new Response("Use /api/auth/[...path]", { status: 404 }),
  POST: () => new Response("Use /api/auth/[...path]", { status: 404 }),
};
