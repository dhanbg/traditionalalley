import { NextResponse } from 'next/server';
import { handleStrapiRequest } from '@/lib/db/strapiCompat';

export const dynamic = 'force-dynamic';
export const revalidate = 60;

export async function GET(request) {
  try {
    const url = new URL(request.url);
    const searchParams = new URLSearchParams(url.searchParams);
    searchParams.delete('_t');

    const hasPopulate = Array.from(searchParams.keys()).some((k) => k.startsWith('populate'));
    if (!hasPopulate) {
      searchParams.set('populate', '*');
    }
    if (!searchParams.has('pagination[pageSize]') && !searchParams.has('pagination[limit]')) {
      searchParams.set('pagination[pageSize]', '100');
    }
    searchParams.set('publicationState', 'live');

    const res = await handleStrapiRequest('GET', `/api/products?${searchParams.toString()}`);
    return NextResponse.json(res.body, {
      status: res.status,
      headers: {
        'Cache-Control': 'public, s-maxage=60, stale-while-revalidate=300',
      },
    });
  } catch (error) {
    console.error('Error fetching products from Neon:', error?.message || error);
    return NextResponse.json({ data: [], meta: { error: error?.message || 'Database error' } });
  }
}
