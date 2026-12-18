import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/auth";
import { handleStrapiRequest } from "@/lib/db/strapiCompat";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    const { searchParams } = new URL(request.url);
    const authUserId = searchParams.get("authUserId") || session.user.id;
    const res = await handleStrapiRequest(
      "GET",
      `/api/user-bags?filters[user_datum][authUserId][$eq]=${encodeURIComponent(authUserId)}&populate=*`
    );
    return NextResponse.json(res.body, { status: res.status });
  } catch (error) {
    console.error("Error in user-orders GET:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    const body = await request.json();
    const { data: orderData } = body;
    if (!orderData) {
      return NextResponse.json({ error: "Order data is required" }, { status: 400 });
    }
    if (orderData.authUserId && orderData.authUserId !== session.user.id) {
      return NextResponse.json({ error: "Unauthorized - order user mismatch" }, { status: 403 });
    }
    const bagRes = await handleStrapiRequest(
      "GET",
      `/api/user-bags?filters[user_datum][authUserId][$eq]=${encodeURIComponent(session.user.id)}&pagination[limit]=1`
    );
    const bag = bagRes.body?.data?.[0];
    if (!bag) {
      return NextResponse.json({ error: "User bag not found" }, { status: 404 });
    }
    const currentOrders = bag.user_orders || {};
    const list = Array.isArray(currentOrders.orders) ? currentOrders.orders : [];
    const nextOrders = { ...currentOrders, orders: [...list, orderData] };
    const upd = await handleStrapiRequest("PUT", `/api/user-bags/${encodeURIComponent(bag.documentId)}`, {
      data: { user_orders: nextOrders },
    });
    return NextResponse.json(upd.body, { status: upd.status });
  } catch (error) {
    console.error("Error in user-orders POST:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}

export async function PUT(request: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    const { searchParams } = new URL(request.url);
    const orderId = searchParams.get("id");
    if (!orderId) {
      return NextResponse.json({ error: "Order ID is required" }, { status: 400 });
    }
    const body = await request.json();
    const { data: updateData } = body;
    const upd = await handleStrapiRequest("PUT", `/api/user-bags/${encodeURIComponent(orderId)}`, {
      data: updateData,
    });
    return NextResponse.json(upd.body, { status: upd.status });
  } catch (error) {
    console.error("Error in user-orders PUT:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
