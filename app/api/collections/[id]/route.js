import { NextResponse } from 'next/server';
import { handleStrapiRequest } from '@/lib/db/strapiCompat';

export const dynamic = 'force-dynamic';

export async function GET(request, { params }) {
  try {
    const resolvedParams = await params;
    const id = resolvedParams?.id;
    const { searchParams } = new URL(request.url);
    const populate = searchParams.get('populate') || '*';

    const res = await handleStrapiRequest(
      'GET',
      `/api/collections/${encodeURIComponent(id)}?publicationState=live&populate=${encodeURIComponent(populate)}`
    );

    if (res.status === 404) {
      return NextResponse.json({ error: 'Collection not found' }, { status: 404 });
    }

    return NextResponse.json(res.body, {
      status: res.status,
      headers: {
        'Cache-Control': 'public, s-maxage=60, stale-while-revalidate=300',
      },
    });
  } catch (error) {
    console.error('Error fetching collection from Neon:', error?.message || error);
    return NextResponse.json(
      { error: 'Failed to fetch collection', details: error?.message },
      { status: 500 }
    );
  }
}
