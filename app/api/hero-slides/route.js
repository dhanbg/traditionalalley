import { NextResponse } from 'next/server';
import { handleStrapiRequest } from '@/lib/db/strapiCompat';

export const dynamic = 'force-dynamic';
export const revalidate = 60;

export async function GET(request) {
  try {
    const { searchParams } = new URL(request.url);
    searchParams.delete('_t');
    const populate = searchParams.get('populate') || '*';
    const params = new URLSearchParams();

    if (searchParams.has('populate[media]')) {
      params.append('populate[media]', '*');
      params.append('populate[mobileMedia]', '*');
    } else {
      params.append('populate', populate);
    }

    for (const [key, value] of searchParams.entries()) {
      if (key === 'populate' || key === 'populate[media]') continue;
      params.append(key, value);
    }

    const res = await handleStrapiRequest('GET', `/api/hero-slides?${params.toString()}`);
    return NextResponse.json(res.body, {
      status: res.status,
      headers: {
        'Cache-Control': 'public, s-maxage=60, stale-while-revalidate=300',
      },
    });
  } catch (error) {
    console.error('Error fetching hero slides:', error);
    return NextResponse.json(
      { error: 'Failed to fetch hero slides', details: error?.message },
      { status: 500 }
    );
  }
}
