import { NextRequest, NextResponse } from 'next/server';
import { handleStrapiRequest } from '@/lib/db/strapiCompat';

export const dynamic = 'force-dynamic';
export const revalidate = 300;

export async function GET(request: NextRequest) {
  try {
    const url = new URL(request.url);
    const searchParams = new URLSearchParams(url.searchParams);
    searchParams.delete('_t');

    const hasPopulate = Array.from(searchParams.keys()).some((k) => k.startsWith('populate'));
    if (!hasPopulate) {
      searchParams.set('populate[products][populate]', '*');
      searchParams.set('populate[product_variants][populate]', '*');
    }

    const res = await handleStrapiRequest('GET', `/api/top-picks?${searchParams.toString()}`);
    return NextResponse.json(res.body, {
      status: res.status,
      headers: res.status < 400
        ? { 'Cache-Control': 'public, s-maxage=300, stale-while-revalidate=1800' }
        : { 'Cache-Control': 'no-store' },
    });
  } catch (error) {
    console.error('Error in top-picks API route:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500, headers: { 'Cache-Control': 'no-store' } }
    );
  }
}
