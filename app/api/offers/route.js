import { NextResponse } from 'next/server';
import { handleStrapiRequest } from '@/lib/db/strapiCompat';

export const dynamic = 'force-dynamic';
export const revalidate = 300;

export async function GET(request) {
  try {
    const { searchParams } = new URL(request.url);
    const populate = searchParams.get('populate') || '*';
    const pageSize = searchParams.get('pageSize') || '100';

    const res = await handleStrapiRequest(
      'GET',
      `/api/offers?publicationState=live&pagination[pageSize]=${encodeURIComponent(pageSize)}&populate=${encodeURIComponent(populate)}`
    );

    return NextResponse.json(res.body, {
      status: res.status,
      headers: res.status < 400
        ? { 'Cache-Control': 'public, s-maxage=300, stale-while-revalidate=1800' }
        : { 'Cache-Control': 'no-store' },
    });
  } catch (error) {
    console.error('Error fetching offers from Neon:', error?.message || error);
    return NextResponse.json(
      { error: 'Failed to fetch offers' },
      { status: 500, headers: { 'Cache-Control': 'no-store' } }
    );
  }
}
