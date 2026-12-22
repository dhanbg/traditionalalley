import { NextRequest, NextResponse } from "next/server";
import { requireAdmin } from "@/lib/adminAuth";
import { handleStrapiRequest } from "@/lib/db/strapiCompat";
import { revalidateCatalogResource } from "@/lib/cacheRevalidate";

export const dynamic = "force-dynamic";

const ALLOWED_RESOURCES = new Set([
  "products",
  "product-variants",
  "collections",
  "categories",
  "top-picks",
  "offers",
  "coupons",
  "hero-slides",
  "shipping-rates",
  "customer-reviews",
  "instagrams",
  "user-bags",
]);

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ resource: string }> }
) {
  const gate = await requireAdmin();
  if (!gate.authorized) return gate.response;

  const { resource } = await context.params;
  if (!ALLOWED_RESOURCES.has(resource)) {
    return NextResponse.json({ error: `Resource not allowed: ${resource}` }, { status: 400 });
  }

  try {
    const { searchParams } = new URL(request.url);
    if (!searchParams.has("status")) searchParams.set("status", "draft");
    if (!searchParams.has("publicationState")) searchParams.set("publicationState", "preview");

    const res = await handleStrapiRequest(
      "GET",
      `/api/${resource}?${searchParams.toString()}`
    );
    return NextResponse.json(res.body, { status: res.status });
  } catch (error: any) {
    console.error(`[admin/entities/${resource}] GET error:`, error);
    return NextResponse.json({ error: error?.message || "Database error" }, { status: 500 });
  }
}

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ resource: string }> }
) {
  const gate = await requireAdmin();
  if (!gate.authorized) return gate.response;

  const { resource } = await context.params;
  if (!ALLOWED_RESOURCES.has(resource)) {
    return NextResponse.json({ error: `Resource not allowed: ${resource}` }, { status: 400 });
  }

  try {
    const body = await request.json();
    const { searchParams } = new URL(request.url);
    const qs = searchParams.toString();
    const endpoint = qs ? `/api/${resource}?${qs}` : `/api/${resource}?populate=*`;

    const res = await handleStrapiRequest("POST", endpoint, body);
    if (res.status < 400) revalidateCatalogResource(resource);
    return NextResponse.json(res.body, { status: res.status });
  } catch (error: any) {
    console.error(`[admin/entities/${resource}] POST error:`, error);
    return NextResponse.json({ error: error?.message || "Database error" }, { status: 500 });
  }
}
