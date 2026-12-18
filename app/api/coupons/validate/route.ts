import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/auth';
import { validateCouponDirect } from '@/lib/db/coupons';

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

    const result = await validateCouponDirect({
      code,
      orderAmount: Number(orderAmount) || 0,
      userId: session.user.id,
    });
    if (!result.ok) {
      return NextResponse.json(
        { error: result.body?.error?.message || 'Invalid coupon code' },
        { status: result.status }
      );
    }

    return NextResponse.json(result.body);
  } catch (error) {
    console.error('Error validating coupon:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
