import { NextResponse } from 'next/server';
import { handleStrapiRequest } from '@/lib/db/strapiCompat';

export const dynamic = 'force-dynamic';

export async function GET(request) {
  try {
    const { searchParams } = new URL(request.url);
    const qs = searchParams.toString();
    const res = await handleStrapiRequest('GET', `/api/user-data${qs ? `?${qs}` : ''}`);
    return NextResponse.json(res.body, { status: res.status });
  } catch (error) {
    return NextResponse.json({ error: 'Internal server error', details: error?.message }, { status: 500 });
  }
}

export async function POST(request) {
  try {
    const body = await request.json();
    const res = await handleStrapiRequest('POST', '/api/user-data', body);
    return NextResponse.json(res.body, { status: res.status });
  } catch (error) {
    return NextResponse.json({ error: 'Internal server error', details: error?.message }, { status: 500 });
  }
}
