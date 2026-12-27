import { NextResponse } from 'next/server';
import { auth } from '@/auth';
import { requireAdmin } from '@/lib/adminAuth';
import { handleStrapiRequest } from '@/lib/db/strapiCompat';
import { isAdminSession, isValidDocumentId, sanitizeApiBody } from '@/lib/sanitizeUser';

export const dynamic = 'force-dynamic';

export async function GET(request, { params }) {
  const resolvedParams = await params;
  const id = resolvedParams?.id;
  if (!isValidDocumentId(id)) {
    const session = await auth();
    if (!isAdminSession(session)) {
      return NextResponse.json({ error: 'Invalid bag identifier' }, { status: 400 });
    }
  }
  try {
    const { searchParams } = new URL(request.url);
    const populate = searchParams.get('populate') || '*';
    const res = await handleStrapiRequest(
      'GET',
      `/api/user-bags/${encodeURIComponent(id)}?populate=${encodeURIComponent(populate)}`
    );
    return NextResponse.json(sanitizeApiBody(res.body), { status: res.status });
  } catch (error) {
    console.error(`Error fetching user bag ${id}:`, error?.message || error);
    return NextResponse.json({ error: 'Failed to fetch user bag' }, { status: 500 });
  }
}

async function handleBagUpdate(request, id) {
  if (!isValidDocumentId(id)) {
    const session = await auth();
    if (!isAdminSession(session)) {
      return NextResponse.json({ error: 'Invalid bag identifier' }, { status: 400 });
    }
  }
  try {
    const body = await request.json();
    const res = await handleStrapiRequest('PUT', `/api/user-bags/${encodeURIComponent(id)}`, body);
    return NextResponse.json(sanitizeApiBody(res.body), { status: res.status });
  } catch (error) {
    console.error(`Error updating user bag ${id}:`, error?.message || error);
    return NextResponse.json({ error: 'Failed to update user bag' }, { status: 500 });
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
  const gate = await requireAdmin();
  if (!gate.authorized) return gate.response;
  const resolvedParams = await params;
  const id = resolvedParams?.id;
  try {
    const res = await handleStrapiRequest('DELETE', `/api/user-bags/${encodeURIComponent(id)}`);
    return NextResponse.json(sanitizeApiBody(res.body), { status: res.status });
  } catch (error) {
    console.error(`Error deleting user bag ${id}:`, error?.message || error);
    return NextResponse.json({ error: 'Failed to delete user bag' }, { status: 500 });
  }
}
