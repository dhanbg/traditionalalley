import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/auth';
import { applyCouponDirect } from '@/lib/db/coupons';

export async function POST(request: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Authentication required' }, { status: 401 });
    }

    const body = await request.json();
    const { couponId } = body;
    if (!couponId) {
      return NextResponse.json({ error: 'Coupon ID is required' }, { status: 400 });
    }

    const result = await applyCouponDirect({ couponId, userId: session.user.id });
    if (!result.ok) {
      return NextResponse.json(
        { error: result.body?.error?.message || 'Failed to apply coupon' },
        { status: result.status }
      );
    }

    return NextResponse.json(result.body);
  } catch (error) {
    console.error('Error applying coupon:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
