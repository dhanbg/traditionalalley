import { NextRequest, NextResponse } from 'next/server';
import { handleStrapiRequest } from '@/lib/db/strapiCompat';

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const documentId = body.documentId || body.data?.documentId;
    const cod = body.cod !== undefined ? body.cod : body.data?.cod;

    if (!documentId) {
      return NextResponse.json({ error: 'Missing documentId' }, { status: 400 });
    }

    const res = await handleStrapiRequest(
      'PUT',
      `/api/user-bags/${encodeURIComponent(documentId)}`,
      { data: { cod } }
    );
    return NextResponse.json(res.body, { status: res.status });
  } catch (error: any) {
    console.error('Error in update-cod:', error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
