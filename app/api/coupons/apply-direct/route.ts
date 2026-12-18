import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/auth';
import { applyCouponDirect, validateCouponDirect } from '@/lib/db/coupons';

export async function POST(request: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Authentication required' }, { status: 401 });
    }

    const body = await request.json();
    const { code, orderAmount } = body;
    if (!code) {
      return NextResponse.json({ error: 'Coupon code is required' }, { status: 400 });
    }

    const val = await validateCouponDirect({
      code,
      orderAmount: Number(orderAmount) || 0,
      userId: session.user.id,
    });
    if (!val.ok || !val.body?.valid) {
      return NextResponse.json(
        { error: val.body?.error?.message || 'Invalid coupon code' },
        { status: val.status }
      );
    }

    const app = await applyCouponDirect({
      couponId: val.body.coupon.documentId || val.body.coupon.id,
      userId: session.user.id,
    });
    if (!app.ok) {
      return NextResponse.json(
        { error: app.body?.error?.message || 'Failed to apply coupon' },
        { status: app.status }
      );
    }

    return NextResponse.json({
      success: true,
      coupon: val.body.coupon,
      application: app.body,
      message: 'Coupon validated and applied successfully',
    });
  } catch (error) {
    console.error('Error applying coupon directly:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
