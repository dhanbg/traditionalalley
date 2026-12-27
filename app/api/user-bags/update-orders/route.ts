import { NextRequest, NextResponse } from 'next/server';
import { handleStrapiRequest } from '@/lib/db/strapiCompat';
import { isValidDocumentId, sanitizeApiBody } from '@/lib/sanitizeUser';

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const documentId = body.documentId || body.data?.documentId;
    const user_orders = body.user_orders !== undefined ? body.user_orders : body.data?.user_orders;

    if (!isValidDocumentId(documentId)) {
      return NextResponse.json({ error: 'Invalid or missing documentId' }, { status: 400 });
    }

    const res = await handleStrapiRequest(
      'PUT',
      `/api/user-bags/${encodeURIComponent(documentId)}`,
      { data: { user_orders } }
    );
    return NextResponse.json(sanitizeApiBody(res.body), { status: res.status });
  } catch (error: any) {
    console.error('Error in update-orders:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
