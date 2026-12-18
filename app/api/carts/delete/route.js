import { NextResponse } from 'next/server';
import { handleStrapiRequest } from '@/lib/db/strapiCompat';

export async function POST(request) {
  try {
    const body = await request.json();
    const { id } = body;
    if (!id) {
      return NextResponse.json({ error: 'Missing cart item id' }, { status: 400 });
    }
    const res = await handleStrapiRequest('DELETE', `/api/carts/${encodeURIComponent(id)}`);
    if (res.status >= 400 && res.status !== 404) {
      return NextResponse.json({ error: 'Failed to delete cart item', details: res.body }, { status: res.status });
    }
    return NextResponse.json({ success: true, deletedId: id });
  } catch (error) {
    return NextResponse.json({ error: 'Internal server error', details: error?.message }, { status: 500 });
  }
}
