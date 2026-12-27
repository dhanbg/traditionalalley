import { NextResponse } from 'next/server';
import { handleStrapiRequest } from '@/lib/db/strapiCompat';
import { requireAdmin } from '@/lib/adminAuth';

export async function DELETE(request, { params }) {
  const gate = await requireAdmin();
  if (!gate.authorized) return gate.response;
  try {
    const resolvedParams = await params;
    const id = resolvedParams?.id;
    if (!id) {
      return NextResponse.json({ error: 'Missing shipping rate id' }, { status: 400 });
    }

    const res = await handleStrapiRequest('DELETE', `/api/shipping-rates/${encodeURIComponent(id)}`);
    return NextResponse.json(res.body, { status: res.status });
  } catch (error) {
    console.error('Shipping rate DELETE API error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
