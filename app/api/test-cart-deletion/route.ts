import { NextResponse } from 'next/server';
import { auth } from "@/auth";
import { handleStrapiRequest } from '@/lib/db/strapiCompat';

export async function GET() {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Not authenticated' }, { status: 401 });
    }
    const results: string[] = [];
    const currentUserData = await handleStrapiRequest(
      'GET',
      `/api/user-data?filters[authUserId][$eq]=${encodeURIComponent(session.user.id)}&populate=*`
    );
    const userData = currentUserData.body?.data?.[0];
    if (!userData) {
      return NextResponse.json({ results: ['User data not found in Neon'] });
    }
    const cartResponse = await handleStrapiRequest(
      'GET',
      `/api/carts?filters[user_datum][documentId][$eq]=${encodeURIComponent(userData.documentId)}&populate=*`
    );
    results.push(`Found ${cartResponse.body?.data?.length || 0} cart items`);
    return NextResponse.json({ results });
  } catch (error: any) {
    return NextResponse.json({ error: 'Test failed', details: error.message }, { status: 500 });
  }
}
