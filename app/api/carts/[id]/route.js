import { NextResponse } from 'next/server';
import { handleStrapiRequest } from '@/lib/db/strapiCompat';

export async function PUT(request, { params }) {
  const resolvedParams = await params;
  const id = resolvedParams?.id;
  try {
    const body = await request.json();
    const res = await handleStrapiRequest('PUT', `/api/carts/${encodeURIComponent(id)}`, body);
    return NextResponse.json(res.body, { status: res.status });
  } catch (error) {
    return NextResponse.json({ error: 'Internal server error', details: error?.message }, { status: 500 });
  }
}

export async function DELETE(request, { params }) {
  const resolvedParams = await params;
  const id = resolvedParams?.id;
  try {
    const res = await handleStrapiRequest('DELETE', `/api/carts/${encodeURIComponent(id)}`);
    if (res.status === 404) {
      return NextResponse.json({ success: true, deletedId: id });
    }
    return NextResponse.json(res.body, { status: res.status });
  } catch (error) {
    return NextResponse.json({ error: 'Internal server error', details: error?.message }, { status: 500 });
  }
}
