import { handleStrapiRequest } from "./strapiCompat";
import { getPool } from "./index";

export async function validateCouponDirect(params: {
  code: string;
  orderAmount?: number;
  userId: string;
}): Promise<{ ok: boolean; status: number; body: any }> {
  const { code, orderAmount = 0, userId } = params;
  if (!code) {
    return { ok: false, status: 400, body: { error: { message: "Coupon code is required" } } };
  }
  if (!userId) {
    return { ok: false, status: 400, body: { error: { message: "User ID is required" } } };
  }

  const res = await handleStrapiRequest(
    "GET",
    `/api/coupons?filters[code][$eqi]=${encodeURIComponent(code)}&filters[isActive][$eq]=true&populate[usedByUserData][fields][0]=id&populate[usedByUserData][fields][1]=authUserId&populate[usedByUserData][fields][2]=email`
  );
  const couponData = res.body?.data?.[0];
  if (!couponData) {
    return { ok: false, status: 400, body: { error: { message: "Invalid coupon code" } } };
  }

  const now = new Date();
  if (couponData.validUntil && new Date(couponData.validUntil) < now) {
    return { ok: false, status: 400, body: { error: { message: "Coupon has expired" } } };
  }
  if (couponData.validFrom && new Date(couponData.validFrom) > now) {
    return { ok: false, status: 400, body: { error: { message: "Coupon is not yet valid" } } };
  }

  const userRes = await handleStrapiRequest(
    "GET",
    `/api/user-data?filters[authUserId][$eq]=${encodeURIComponent(userId)}&pagination[limit]=1`
  );
  const userData = userRes.body?.data?.[0];

  // Also check draft coupon links so legacy Strapi-applied rows are respected
  const draftRes = await handleStrapiRequest(
    "GET",
    `/api/coupons?status=draft&filters[code][$eqi]=${encodeURIComponent(code)}&populate[usedByUserData][fields][0]=id&populate[usedByUserData][fields][1]=authUserId&populate[usedByUserData][fields][2]=email`
  );
  const draftCoupon = draftRes.body?.data?.[0];
  const combinedUsed = [
    ...(couponData.usedByUserData || []),
    ...(draftCoupon?.usedByUserData || []),
  ];

  if (userData && combinedUsed.some((u: any) => u.id === userData.id || u.authUserId === userId)) {
    return { ok: false, status: 400, body: { error: { message: "You have already used this coupon" } } };
  }

  const effectiveUsedCount = Math.max(couponData.usedCount || 0, draftCoupon?.usedCount || 0);
  if (couponData.usageLimit && effectiveUsedCount >= couponData.usageLimit) {
    return { ok: false, status: 400, body: { error: { message: "Coupon usage limit has been reached" } } };
  }

  if (orderAmount && couponData.minimumOrderAmount && orderAmount < couponData.minimumOrderAmount) {
    return {
      ok: false,
      status: 400,
      body: { error: { message: `Minimum order amount of $${couponData.minimumOrderAmount} required` } },
    };
  }

  let discountAmount = 0;
  if (couponData.discountType === "percentage") {
    discountAmount = (orderAmount * (couponData.discountValue || 0)) / 100;
    if (couponData.maximumDiscountAmount && discountAmount > couponData.maximumDiscountAmount) {
      discountAmount = couponData.maximumDiscountAmount;
    }
  } else if (couponData.discountType === "fixed") {
    discountAmount = couponData.discountValue || 0;
  }

  return {
    ok: true,
    status: 200,
    body: {
      valid: true,
      coupon: {
        id: couponData.id,
        documentId: couponData.documentId,
        code: couponData.code,
        description: couponData.description,
        discountType: couponData.discountType,
        discountValue: couponData.discountValue,
        discountAmount,
      },
    },
  };
}

export async function applyCouponDirect(params: {
  couponId: string | number;
  userId: string;
}): Promise<{ ok: boolean; status: number; body: any }> {
  const { couponId, userId } = params;
  if (!couponId) {
    return { ok: false, status: 400, body: { error: { message: "Coupon ID is required" } } };
  }
  if (!userId) {
    return { ok: false, status: 400, body: { error: { message: "User ID is required" } } };
  }

  const userRes = await handleStrapiRequest(
    "GET",
    `/api/user-data?filters[authUserId][$eq]=${encodeURIComponent(userId)}&pagination[limit]=1`
  );
  const userData = userRes.body?.data?.[0];
  if (!userData) {
    return { ok: false, status: 400, body: { error: { message: "User not found" } } };
  }

  const couponRes = await handleStrapiRequest(
    "GET",
    `/api/coupons/${encodeURIComponent(String(couponId))}?populate[usedByUserData][fields][0]=id&populate[usedByUserData][fields][1]=authUserId`
  );
  const currentCoupon = couponRes.body?.data;
  if (!currentCoupon) {
    return { ok: false, status: 400, body: { error: { message: "Coupon not found" } } };
  }

  const pool = getPool();
  const alreadyLinked = await pool.query(
    `SELECT 1 FROM coupons_used_by_user_data_lnk lnk
     JOIN coupons c ON c.id = lnk.coupon_id
     WHERE c.document_id = $1 AND lnk.user_data_id = $2 LIMIT 1`,
    [currentCoupon.documentId, userData.id]
  );
  if ((alreadyLinked.rowCount || 0) > 0) {
    return { ok: false, status: 400, body: { error: { message: "You have already used this coupon" } } };
  }

  const nextCount = (currentCoupon.usedCount || 0) + 1;
  const updateRes = await handleStrapiRequest(
    "PUT",
    `/api/coupons/${encodeURIComponent(currentCoupon.documentId || String(couponId))}`,
    {
      data: {
        usedCount: nextCount,
        usedByUserData: {
          connect: [{ id: userData.id }],
        },
      },
    }
  );

  return {
    ok: true,
    status: 200,
    body: {
      success: true,
      coupon: updateRes.body?.data,
      appliedBy: {
        authUserId: userData.authUserId,
        email: userData.email,
      },
    },
  };
}
