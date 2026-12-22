import { NextResponse } from 'next/server';
import { handleStrapiRequest } from '@/lib/db/strapiCompat';

export const revalidate = 900;

export async function GET() {
  try {
    const res = await handleStrapiRequest('GET', '/api/instagrams?populate=*');
    return NextResponse.json(res.body, {
      status: res.status,
      headers: res.status < 400
        ? { 'Cache-Control': 'public, s-maxage=900, stale-while-revalidate=3600' }
        : { 'Cache-Control': 'no-store' },
    });
  } catch (error) {
    console.error('Instagram API error:', error?.message || error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500, headers: { 'Cache-Control': 'no-store' } }
    );
  }
}
