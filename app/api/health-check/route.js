import { NextResponse } from 'next/server';
import { getPool } from '@/lib/db/index';

export const dynamic = 'force-dynamic';

export async function GET() {
  const t0 = Date.now();
  try {
    const pool = getPool();
    const r = await pool.query('SELECT count(*)::int AS products FROM products WHERE published_at IS NOT NULL');
    return NextResponse.json({
      status: 'ok',
      backend: 'drizzle-neon',
      publishedProducts: r.rows[0]?.products ?? 0,
      latencyMs: Date.now() - t0,
      timestamp: new Date().toISOString(),
    });
  } catch (error) {
    return NextResponse.json(
      { status: 'error', backend: 'drizzle-neon', error: error?.message || 'DB error' },
      { status: 500 }
    );
  }
}
