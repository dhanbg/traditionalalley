import { NextResponse } from 'next/server';
import { handleStrapiRequest } from '@/lib/db/strapiCompat';
import { requireAdmin } from '@/lib/adminAuth';

export const dynamic = 'force-dynamic';

export async function GET(request) {
  try {
    const { searchParams } = new URL(request.url);
    const populate = searchParams.get('populate') || '*';
    const pageSize = searchParams.get('pagination[pageSize]') || '1000';
    const page = searchParams.get('pagination[page]') || '1';

    const queryParams = new URLSearchParams({
      populate,
      'pagination[pageSize]': pageSize,
      'pagination[page]': page,
    });
    for (const [key, value] of searchParams.entries()) {
      if (key.startsWith('filters[')) queryParams.set(key, value);
    }

    const res = await handleStrapiRequest('GET', `/api/shipping-rates?${queryParams.toString()}`);
    return NextResponse.json(res.body, {
      status: res.status,
      headers: res.status < 400
        ? { 'Cache-Control': 'public, s-maxage=900, stale-while-revalidate=3600' }
        : { 'Cache-Control': 'no-store' },
    });
  } catch (error) {
    console.error('Shipping rates API error:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500, headers: { 'Cache-Control': 'no-store' } }
    );
  }
}

export async function POST(request) {
  const gate = await requireAdmin();
  if (!gate.authorized) return gate.response;
  try {
    const body = await request.json();
    const res = await handleStrapiRequest('POST', '/api/shipping-rates', body);
    return NextResponse.json(res.body, { status: res.status });
  } catch (error) {
    console.error('Shipping rates POST API error:', error?.message || error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

export async function DELETE(request) {
  const gate = await requireAdmin();
  if (!gate.authorized) return gate.response;
  try {
    const { searchParams } = new URL(request.url);
    const id = searchParams.get('id') || searchParams.get('documentId');
    const body = await request.json().catch(() => ({}));
    const targetId = id || body?.documentId || body?.id;

    if (!targetId && !body?.documentIds) {
      return NextResponse.json({ error: 'Missing documentId or documentIds' }, { status: 400 });
    }

    if (body?.documentIds && Array.isArray(body.documentIds)) {
      let deletedCount = 0;
      for (const docId of body.documentIds) {
        const delRes = await handleStrapiRequest('DELETE', `/api/shipping-rates/${encodeURIComponent(docId)}`);
        if (delRes.status < 300) deletedCount++;
      }
      return NextResponse.json({ success: true, deletedCount });
    }

    const res = await handleStrapiRequest('DELETE', `/api/shipping-rates/${encodeURIComponent(targetId)}`);
    return NextResponse.json(res.body, { status: res.status });
  } catch (error) {
    console.error('Shipping rates DELETE API error:', error);
    return NextResponse.json({ error: 'Internal server error', message: error?.message }, { status: 500 });
  }
}
