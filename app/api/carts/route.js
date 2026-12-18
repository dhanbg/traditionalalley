import { NextResponse } from 'next/server';
import { handleStrapiRequest } from '@/lib/db/strapiCompat';

export const dynamic = 'force-dynamic';

export async function GET(request) {
  try {
    const { searchParams } = new URL(request.url);
    if (!searchParams.has('status')) searchParams.set('status', 'draft');
    if (!searchParams.has('publicationState')) searchParams.set('publicationState', 'preview');

    const res = await handleStrapiRequest('GET', `/api/carts?${searchParams.toString()}`);
    return NextResponse.json(res.body, { status: res.status });
  } catch (error) {
    return NextResponse.json({ error: 'Internal server error', details: error?.message }, { status: 500 });
  }
}

export async function POST(request) {
  try {
    const body = await request.json();
    const res = await handleStrapiRequest('POST', '/api/carts', body);
    return NextResponse.json(res.body, { status: res.status });
  } catch (error) {
    return NextResponse.json({ error: 'Internal server error', details: error?.message }, { status: 500 });
  }
}
