import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/auth';
import { getStrapiInternalUrl, getStrapiToken, STRAPI_API_TOKEN } from '@/utils/urls';

export const dynamic = 'force-dynamic';

interface StrapiUserDatum {
  id: number;
  authUserId?: string | null;
  email?: string | null;
}

interface StrapiCoupon {
  id: number;
  documentId?: string;
  code?: string;
  description?: string | null;
  discountType?: string;
  discountValue?: number;
  minimumOrderAmount?: number | null;
  maximumDiscountAmount?: number | null;
  usageLimit?: number | null;
  usedCount?: number | null;
  validFrom?: string | null;
  validUntil?: string | null;
  isActive?: boolean;
  publishedAt?: string | null;
  usedByUserData?: StrapiUserDatum[];
}

function isCouponCurrentlyValid(coupon: StrapiCoupon | null, effectiveUsedCount: number): boolean {
  if (!coupon || !coupon.isActive) {
    return false;
  }

  const now = new Date();
  if (coupon.validFrom) {
    const validFrom = new Date(coupon.validFrom);
    if (!Number.isNaN(validFrom.getTime()) && now < validFrom) {
      return false;
    }
  }

  if (coupon.validUntil) {
    const validUntil = new Date(coupon.validUntil);
    if (!Number.isNaN(validUntil.getTime()) && now > validUntil) {
      return false;
    }
  }

  if (typeof coupon.usageLimit === 'number' && coupon.usageLimit > 0 && effectiveUsedCount >= coupon.usageLimit) {
    return false;
  }

  return true;
}

async function fetchWelcomeCouponByStatus(
  baseUrl: string,
  token: string,
  status: 'published' | 'draft'
): Promise<StrapiCoupon | null> {
  const params = new URLSearchParams({
    status,
    'filters[code][$eqi]': 'WELCOMETOTA',
    'populate[usedByUserData][fields][0]': 'id',
    'populate[usedByUserData][fields][1]': 'authUserId',
    'populate[usedByUserData][fields][2]': 'email',
  });

  const response = await fetch(`${baseUrl}/api/coupons?${params.toString()}`, {
    method: 'GET',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    cache: 'no-store',
  });

  if (!response.ok) {
    throw new Error(`Strapi returned ${response.status} for ${status} welcome coupon lookup`);
  }

  const json = await response.json();
  const list: StrapiCoupon[] = Array.isArray(json?.data) ? json.data : [];
  return list[0] ?? null;
}

export async function GET(request: NextRequest) {
  try {
    const session = await auth();

    if (!session?.user?.id) {
      return NextResponse.json(
        { error: 'Authentication required' },
        { status: 401 }
      );
    }

    const requestedUserId = request.nextUrl.searchParams.get('userId')?.trim();
    const isAdmin = session.user.role === 'admin';
    const targetIdentifier =
      isAdmin && requestedUserId ? requestedUserId : session.user.id;
    const targetEmail =
      isAdmin && requestedUserId
        ? requestedUserId.includes('@')
          ? requestedUserId.toLowerCase()
          : null
        : session.user.email?.toLowerCase() || null;

    const strapiBaseUrl = getStrapiInternalUrl();
    const strapiToken = getStrapiToken() || STRAPI_API_TOKEN;
    if (!strapiToken) {
      return NextResponse.json(
        { error: 'Strapi API token is not configured' },
        { status: 500 }
      );
    }

    const [publishedCoupon, draftCoupon] = await Promise.all([
      fetchWelcomeCouponByStatus(strapiBaseUrl, strapiToken, 'published'),
      fetchWelcomeCouponByStatus(strapiBaseUrl, strapiToken, 'draft'),
    ]);

    // Require an active published coupon (fall back to draft only if published check is unavailable)
    const activeCoupon = publishedCoupon;
    if (!activeCoupon) {
      return NextResponse.json({
        hasUsed: false,
        isActive: false,
        isValid: false,
        couponData: null,
      });
    }

    // Merge usage tracking across published and draft rows because Strapi's applyCoupon
    // updates the draft row ID returned by entityService.findMany.
    const combinedUsedUsers = [
      ...(publishedCoupon?.usedByUserData || []),
      ...(draftCoupon?.usedByUserData || []),
    ];

    const hasUsed = combinedUsedUsers.some((userData) => {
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
    const isValid = isCouponCurrentlyValid(activeCoupon, effectiveUsedCount);

    // Return sanitized coupon metadata without exposing other users' PII
    return NextResponse.json({
      hasUsed,
      isActive: Boolean(activeCoupon.isActive),
      isValid,
      couponData: {
        id: activeCoupon.id,
        documentId: activeCoupon.documentId,
        code: activeCoupon.code,
        description: activeCoupon.description ?? null,
        discountType: activeCoupon.discountType,
        discountValue: activeCoupon.discountValue,
        minimumOrderAmount: activeCoupon.minimumOrderAmount ?? null,
        maximumDiscountAmount: activeCoupon.maximumDiscountAmount ?? null,
        validFrom: activeCoupon.validFrom ?? null,
        validUntil: activeCoupon.validUntil ?? null,
        usageLimit: activeCoupon.usageLimit ?? null,
        usedCount: effectiveUsedCount,
        isActive: Boolean(activeCoupon.isActive),
      },
    });
  } catch (error) {
    console.error('Error checking welcome coupon status:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}
