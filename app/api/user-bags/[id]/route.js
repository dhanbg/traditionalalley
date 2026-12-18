import { NextResponse } from 'next/server';
import { handleStrapiRequest } from '@/lib/db/strapiCompat';

export const dynamic = 'force-dynamic';

export async function GET(request, { params }) {
  const resolvedParams = await params;
  const id = resolvedParams?.id;
  try {
    const { searchParams } = new URL(request.url);
    const populate = searchParams.get('populate') || '*';
    const res = await handleStrapiRequest(
      'GET',
      `/api/user-bags/${encodeURIComponent(id)}?populate=${encodeURIComponent(populate)}`
    );
    return NextResponse.json(res.body, { status: res.status });
  } catch (error) {
    console.error(`Error fetching user bag ${id}:`, error?.message || error);
    return NextResponse.json({ error: 'Failed to fetch user bag', details: error?.message }, { status: 500 });
  }
}

async function handleBagUpdate(request, id) {
  try {
    const body = await request.json();
    const res = await handleStrapiRequest('PUT', `/api/user-bags/${encodeURIComponent(id)}`, body);
    return NextResponse.json(res.body, { status: res.status });
  } catch (error) {
    console.error(`Error updating user bag ${id}:`, error?.message || error);
    return NextResponse.json({ error: 'Failed to update user bag', details: error?.message }, { status: 500 });
  }
}

export async function PUT(request, { params }) {
  const resolvedParams = await params;
  return handleBagUpdate(request, resolvedParams?.id);
}

export async function POST(request, { params }) {
  const resolvedParams = await params;
  return handleBagUpdate(request, resolvedParams?.id);
}

export async function DELETE(request, { params }) {
  const resolvedParams = await params;
  const id = resolvedParams?.id;
  try {
    const res = await handleStrapiRequest('DELETE', `/api/user-bags/${encodeURIComponent(id)}`);
    return NextResponse.json(res.body, { status: res.status });
  } catch (error) {
    console.error(`Error deleting user bag ${id}:`, error?.message || error);
    return NextResponse.json({ error: 'Failed to delete user bag', details: error?.message }, { status: 500 });
  }
}
