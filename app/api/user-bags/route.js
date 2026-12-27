import { NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/adminAuth';
import { handleStrapiRequest } from '@/lib/db/strapiCompat';
import { sanitizeApiBody } from '@/lib/sanitizeUser';

export const dynamic = 'force-dynamic';

export async function GET(request) {
  const gate = await requireAdmin();
  if (!gate.authorized) return gate.response;

  try {
    const { searchParams } = new URL(request.url);
    if (!searchParams.has('populate')) searchParams.set('populate', '*');
    if (!searchParams.has('sort')) searchParams.set('sort', 'updatedAt:desc');
    if (!searchParams.has('pagination[pageSize]')) searchParams.set('pagination[pageSize]', '1000');

    const res = await handleStrapiRequest('GET', `/api/user-bags?${searchParams.toString()}`);
    return NextResponse.json(sanitizeApiBody(res.body), { status: res.status });
  } catch (error) {
    console.error('Error fetching user bags from Neon:', error?.message || error);
    return NextResponse.json({ error: 'Failed to fetch user bags' }, { status: 500 });
  }
}

export async function POST(request) {
  try {
    const body = await request.json();
    const res = await handleStrapiRequest('POST', '/api/user-bags', body);
    return NextResponse.json(sanitizeApiBody(res.body), { status: res.status });
  } catch (error) {
    console.error('Error creating user bag in Neon:', error?.message || error);
    return NextResponse.json({ error: 'Failed to create user bag' }, { status: 500 });
  }
}
