import { NextResponse } from 'next/server';
import { auth } from '@/auth';
import { requireAdmin } from '@/lib/adminAuth';
import { handleStrapiRequest } from '@/lib/db/strapiCompat';
import { isAdminSession, sanitizeApiBody } from '@/lib/sanitizeUser';

export const dynamic = 'force-dynamic';

export async function GET(request, { params }) {
  const session = await auth();
  if (!session?.user) {
    return NextResponse.json({ error: 'Unauthorized: Sign in required' }, { status: 401 });
  }

  const resolvedParams = await params;
  const id = resolvedParams?.id;
  try {
    const { searchParams } = new URL(request.url);
    const qs = searchParams.toString();
    const res = await handleStrapiRequest('GET', `/api/user-data/${encodeURIComponent(id)}${qs ? `?${qs}` : ''}`);
    if (res.status < 400 && !isAdminSession(session)) {
      const rec = res.body?.data;
      const matchesId = rec?.authUserId && String(rec.authUserId) === String(session.user.id);
      const matchesEmail =
        rec?.email &&
        session.user.email &&
        String(rec.email).trim().toLowerCase() === String(session.user.email).trim().toLowerCase();
      if (!matchesId && !matchesEmail) {
        return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
      }
    }
    return NextResponse.json(sanitizeApiBody(res.body), { status: res.status });
  } catch (error) {
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

export async function PUT(request, { params }) {
  const gate = await requireAdmin();
  if (!gate.authorized) return gate.response;
  const resolvedParams = await params;
  const id = resolvedParams?.id;
  try {
    const body = await request.json();
    const res = await handleStrapiRequest('PUT', `/api/user-data/${encodeURIComponent(id)}`, body);
    return NextResponse.json(sanitizeApiBody(res.body), { status: res.status });
  } catch (error) {
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

export async function DELETE(request, { params }) {
  const gate = await requireAdmin();
  if (!gate.authorized) return gate.response;
  const resolvedParams = await params;
  const id = resolvedParams?.id;
  try {
    const res = await handleStrapiRequest('DELETE', `/api/user-data/${encodeURIComponent(id)}`);
    return NextResponse.json(sanitizeApiBody(res.body), { status: res.status });
  } catch (error) {
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
