import { NextResponse } from 'next/server';
import { handleStrapiRequest } from '@/lib/db/strapiCompat';

export const dynamic = 'force-dynamic';

export async function GET(request, { params }) {
  const resolvedParams = await params;
  const id = resolvedParams?.id;
  try {
    const { searchParams } = new URL(request.url);
    const qs = searchParams.toString();
    const res = await handleStrapiRequest('GET', `/api/user-data/${encodeURIComponent(id)}${qs ? `?${qs}` : ''}`);
    return NextResponse.json(res.body, { status: res.status });
  } catch (error) {
    return NextResponse.json({ error: 'Internal server error', details: error?.message }, { status: 500 });
  }
}

export async function PUT(request, { params }) {
  const resolvedParams = await params;
  const id = resolvedParams?.id;
  try {
    const body = await request.json();
    const res = await handleStrapiRequest('PUT', `/api/user-data/${encodeURIComponent(id)}`, body);
    return NextResponse.json(res.body, { status: res.status });
  } catch (error) {
    return NextResponse.json({ error: 'Internal server error', details: error?.message }, { status: 500 });
  }
}

export async function DELETE(request, { params }) {
  const resolvedParams = await params;
  const id = resolvedParams?.id;
  try {
    const res = await handleStrapiRequest('DELETE', `/api/user-data/${encodeURIComponent(id)}`);
    return NextResponse.json(res.body, { status: res.status });
  } catch (error) {
    return NextResponse.json({ error: 'Internal server error', details: error?.message }, { status: 500 });
  }
}
