import { NextResponse } from 'next/server';
import { auth } from '@/auth';
import { requireAdmin } from '@/lib/adminAuth';
import { handleStrapiRequest } from '@/lib/db/strapiCompat';
import { isAdminSession, sanitizeApiBody } from '@/lib/sanitizeUser';

export const dynamic = 'force-dynamic';

export async function GET(request) {
  const session = await auth();
  if (!session?.user) {
    return NextResponse.json({ error: 'Unauthorized: Sign in required' }, { status: 401 });
  }

  try {
    const { searchParams } = new URL(request.url);
    if (!isAdminSession(session)) {
      // Restrict non-admin reads strictly to the signed-in user's own record
      const scoped = new URLSearchParams();
      if (searchParams.has('populate')) {
        scoped.set('populate', searchParams.get('populate'));
      }
      for (const [k, v] of searchParams.entries()) {
        if (k.startsWith('populate[')) scoped.set(k, v);
      }
      scoped.set('filters[$or][0][authUserId][$eq]', String(session.user.id || ''));
      if (session.user.email) {
        scoped.set('filters[$or][1][email][$eqi]', String(session.user.email).trim().toLowerCase());
      }
      const res = await handleStrapiRequest('GET', `/api/user-data?${scoped.toString()}`);
      return NextResponse.json(sanitizeApiBody(res.body), { status: res.status });
    }

    const qs = searchParams.toString();
    const res = await handleStrapiRequest('GET', `/api/user-data${qs ? `?${qs}` : ''}`);
    return NextResponse.json(sanitizeApiBody(res.body), { status: res.status });
  } catch (error) {
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

export async function POST(request) {
  const gate = await requireAdmin();
  if (!gate.authorized) return gate.response;
  try {
    const body = await request.json();
    const res = await handleStrapiRequest('POST', '/api/user-data', body);
    return NextResponse.json(sanitizeApiBody(res.body), { status: res.status });
  } catch (error) {
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
