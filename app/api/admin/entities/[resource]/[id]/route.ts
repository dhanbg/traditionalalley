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
  context: { params: Promise<{ resource: string; id: string }> }
) {
  const gate = await requireAdmin();
  if (!gate.authorized) return gate.response;

  const { resource, id } = await context.params;
  if (!ALLOWED_RESOURCES.has(resource)) {
    return NextResponse.json({ error: `Resource not allowed: ${resource}` }, { status: 400 });
  }

  try {
    const { searchParams } = new URL(request.url);
    if (!searchParams.has("status")) searchParams.set("status", "draft");
    if (!searchParams.has("publicationState")) searchParams.set("publicationState", "preview");
    if (!searchParams.has("populate")) searchParams.set("populate", "*");

    const res = await handleStrapiRequest(
      "GET",
      `/api/${resource}/${encodeURIComponent(id)}?${searchParams.toString()}`
    );
    return NextResponse.json(res.body, { status: res.status });
  } catch (error: any) {
    console.error(`[admin/entities/${resource}/${id}] GET error:`, error);
    return NextResponse.json({ error: error?.message || "Database error" }, { status: 500 });
  }
}

async function handleUpdate(
  request: NextRequest,
  context: { params: Promise<{ resource: string; id: string }> },
  method: "PUT" | "PATCH"
) {
  const gate = await requireAdmin();
  if (!gate.authorized) return gate.response;

  const { resource, id } = await context.params;
  if (!ALLOWED_RESOURCES.has(resource)) {
    return NextResponse.json({ error: `Resource not allowed: ${resource}` }, { status: 400 });
  }

  try {
    const body = await request.json();
    const { searchParams } = new URL(request.url);
    const qs = searchParams.toString();
    const endpoint = qs
      ? `/api/${resource}/${encodeURIComponent(id)}?${qs}`
      : `/api/${resource}/${encodeURIComponent(id)}?populate=*`;

    const res = await handleStrapiRequest(method, endpoint, body);
    if (res.status < 400) revalidateCatalogResource(resource);
    return NextResponse.json(res.body, { status: res.status });
  } catch (error: any) {
    console.error(`[admin/entities/${resource}/${id}] ${method} error:`, error);
    return NextResponse.json({ error: error?.message || "Database error" }, { status: 500 });
  }
}

export async function PUT(
  request: NextRequest,
  context: { params: Promise<{ resource: string; id: string }> }
) {
  return handleUpdate(request, context, "PUT");
}

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ resource: string; id: string }> }
) {
  return handleUpdate(request, context, "PATCH");
}

export async function DELETE(
  _request: NextRequest,
  context: { params: Promise<{ resource: string; id: string }> }
) {
  const gate = await requireAdmin();
  if (!gate.authorized) return gate.response;

  const { resource, id } = await context.params;
  if (!ALLOWED_RESOURCES.has(resource)) {
    return NextResponse.json({ error: `Resource not allowed: ${resource}` }, { status: 400 });
  }

  try {
    const res = await handleStrapiRequest(
      "DELETE",
      `/api/${resource}/${encodeURIComponent(id)}`
    );
    if (res.status < 400) revalidateCatalogResource(resource);
    return NextResponse.json(res.body, { status: res.status });
  } catch (error: any) {
    console.error(`[admin/entities/${resource}/${id}] DELETE error:`, error);
    return NextResponse.json({ error: error?.message || "Database error" }, { status: 500 });
  }
}
