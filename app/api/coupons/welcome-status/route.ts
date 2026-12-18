import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/auth';
import { handleStrapiRequest } from '@/lib/db/strapiCompat';

export const dynamic = 'force-dynamic';

function isCouponCurrentlyValid(coupon: any, effectiveUsedCount: number): boolean {
  if (!coupon || !coupon.isActive) return false;
  const now = new Date();
  if (coupon.validFrom) {
    const validFrom = new Date(coupon.validFrom);
    if (!Number.isNaN(validFrom.getTime()) && now < validFrom) return false;
  }
  if (coupon.validUntil) {
    const validUntil = new Date(coupon.validUntil);
    if (!Number.isNaN(validUntil.getTime()) && now > validUntil) return false;
  }
  if (typeof coupon.usageLimit === 'number' && coupon.usageLimit > 0 && effectiveUsedCount >= coupon.usageLimit) {
    return false;
  }
  return true;
}

export async function GET(request: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Authentication required' }, { status: 401 });
    }

    const requestedUserId = request.nextUrl.searchParams.get('userId')?.trim();
    const isAdmin = session.user.role === 'admin';
    const targetIdentifier = isAdmin && requestedUserId ? requestedUserId : session.user.id;
    const targetEmail =
      isAdmin && requestedUserId
        ? requestedUserId.includes('@')
          ? requestedUserId.toLowerCase()
          : null
        : session.user.email?.toLowerCase() || null;

    const qsBase =
      'filters[code][$eqi]=WELCOMETOTA&populate[usedByUserData][fields][0]=id&populate[usedByUserData][fields][1]=authUserId&populate[usedByUserData][fields][2]=email';

    const [pubRes, draftRes] = await Promise.all([
      handleStrapiRequest('GET', `/api/coupons?status=published&${qsBase}`),
      handleStrapiRequest('GET', `/api/coupons?status=draft&${qsBase}`),
    ]);

    const publishedCoupon = pubRes.body?.data?.[0] ?? null;
    const draftCoupon = draftRes.body?.data?.[0] ?? null;

    if (!publishedCoupon) {
      return NextResponse.json({
        hasUsed: false,
        isActive: false,
        isValid: false,
        couponData: null,
      });
    }

    const combinedUsedUsers = [
      ...(publishedCoupon?.usedByUserData || []),
      ...(draftCoupon?.usedByUserData || []),
    ];

    const hasUsed = combinedUsedUsers.some((userData: any) => {
      const matchesAuthId = Boolean(
        targetIdentifier && userData.authUserId && userData.authUserId === targetIdentifier
      );
      const matchesEmail = Boolean(
        targetEmail && userData.email && userData.email.toLowerCase() === targetEmail
      );
      const matchesSessionIdAsEmail = Boolean(
        targetIdentifier &&
          userData.email &&
          userData.email.toLowerCase() === targetIdentifier.toLowerCase()
      );
      return matchesAuthId || matchesEmail || matchesSessionIdAsEmail;
    });

    const effectiveUsedCount = Math.max(
      publishedCoupon?.usedCount || 0,
      draftCoupon?.usedCount || 0
    );
    const isValid = isCouponCurrentlyValid(publishedCoupon, effectiveUsedCount);

    return NextResponse.json({
      hasUsed,
      isActive: Boolean(publishedCoupon.isActive),
      isValid,
      couponData: {
        id: publishedCoupon.id,
        documentId: publishedCoupon.documentId,
        code: publishedCoupon.code,
        description: publishedCoupon.description ?? null,
        discountType: publishedCoupon.discountType,
        discountValue: publishedCoupon.discountValue,
        minimumOrderAmount: publishedCoupon.minimumOrderAmount ?? null,
        maximumDiscountAmount: publishedCoupon.maximumDiscountAmount ?? null,
        validFrom: publishedCoupon.validFrom ?? null,
        validUntil: publishedCoupon.validUntil ?? null,
        usageLimit: publishedCoupon.usageLimit ?? null,
        usedCount: effectiveUsedCount,
        isActive: Boolean(publishedCoupon.isActive),
      },
    });
  } catch (error) {
    console.error('Error checking welcome coupon status:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
