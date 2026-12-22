import { NextResponse } from 'next/server';
import { handleStrapiRequest } from '@/lib/db/strapiCompat';

export const dynamic = 'force-dynamic';
export const revalidate = 300;

export async function GET(request) {
  try {
    const { searchParams } = new URL(request.url);
    searchParams.delete('_t');
    const res = await handleStrapiRequest('GET', `/api/customer-reviews?${searchParams.toString()}`);
    return NextResponse.json(res.body, {
      status: res.status,
      headers: res.status < 400
        ? { 'Cache-Control': 'public, s-maxage=300, stale-while-revalidate=1800' }
        : { 'Cache-Control': 'no-store' },
    });
  } catch (error) {
    console.error('Customer reviews GET error:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500, headers: { 'Cache-Control': 'no-store' } }
    );
  }
}

export async function POST(request) {
  try {
    const body = await request.json();
    const res = await handleStrapiRequest('POST', '/api/customer-reviews', body);
    return NextResponse.json(res.body, { status: res.status });
  } catch (error) {
    console.error('Customer reviews POST error:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}
