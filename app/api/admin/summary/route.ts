import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/adminAuth";
import { getPool } from "@/lib/db";

export const dynamic = "force-dynamic";

export async function GET() {
  const gate = await requireAdmin();
  if (!gate.authorized) return gate.response;

  try {
    const pool = getPool();
    const res = await pool.query(`
      SELECT
        (SELECT COUNT(DISTINCT document_id) FROM products) AS products_total,
        (SELECT COUNT(DISTINCT document_id) FROM products WHERE published_at IS NOT NULL) AS products_published,
        (SELECT COUNT(DISTINCT document_id) FROM product_variants) AS variants_total,
        (SELECT COUNT(DISTINCT document_id) FROM collections) AS collections_total,
        (SELECT COUNT(DISTINCT document_id) FROM categories) AS categories_total,
        (SELECT COUNT(DISTINCT document_id) FROM top_picks) AS top_picks_total,
        (SELECT COUNT(DISTINCT document_id) FROM coupons WHERE published_at IS NOT NULL AND is_active = true) AS coupons_active,
        (SELECT COUNT(DISTINCT document_id) FROM offers WHERE published_at IS NOT NULL AND is_active = true) AS offers_active,
        (SELECT COUNT(DISTINCT document_id) FROM user_bags) AS orders_total,
        (SELECT COUNT(DISTINCT document_id) FROM shipping_rates) AS shipping_rates_total,
        (SELECT COUNT(*) FROM files) AS media_total
    `);

    const row = res.rows[0] || {};
    const stats = Object.fromEntries(
      Object.entries(row).map(([k, v]) => [k, Number(v) || 0])
    );

    return NextResponse.json({
      success: true,
      backend: "drizzle-neon",
      stats,
      user: {
        email: gate.session.user.email,
        name: gate.session.user.name,
      },
    });
  } catch (error: any) {
    console.error("[admin/summary] error:", error);
    return NextResponse.json(
      { success: false, error: error?.message || "Failed to load summary" },
      { status: 500 }
    );
  }
}
