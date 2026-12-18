import { NextResponse } from 'next/server';
import { handleStrapiRequest } from '@/lib/db/strapiCompat';

export const dynamic = 'force-dynamic';
export const revalidate = 60;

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
      headers: {
        'Cache-Control': 'public, s-maxage=60, stale-while-revalidate=300',
      },
    });
  } catch (error) {
    console.error('Error fetching offers from Neon:', error?.message || error);
    return NextResponse.json(
      { error: 'Failed to fetch offers', details: error?.message },
      { status: 500 }
    );
  }
}
