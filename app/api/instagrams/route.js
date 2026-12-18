import { NextResponse } from 'next/server';
import { handleStrapiRequest } from '@/lib/db/strapiCompat';

export const revalidate = 300;

export async function GET() {
  try {
    const res = await handleStrapiRequest('GET', '/api/instagrams?populate=*');
    return NextResponse.json(res.body, {
      status: res.status,
      headers: {
        'Cache-Control': 'public, s-maxage=300, stale-while-revalidate=600',
      },
    });
  } catch (error) {
    console.error('Instagram API error:', error?.message || error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
