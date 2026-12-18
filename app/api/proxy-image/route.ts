import { NextRequest, NextResponse } from "next/server";

const ALLOWED_EXACT_HOSTS = new Set([
  "admin.traditionalalley.com.np",
  "admin-staging.traditionalalley.com.np",
  "82.25.105.70",
  "localhost",
  "127.0.0.1",
]);

function isAllowedHost(hostname: string): boolean {
  const host = hostname.toLowerCase();
  if (ALLOWED_EXACT_HOSTS.has(host)) return true;
  if (host.endsWith(".r2.dev")) return true;
  if (host.endsWith(".ucarecd.net")) return true;
  if (host.endsWith(".ucarecdn.com")) return true;
  if (host.endsWith(".image2url.com")) return true;
  return false;
}

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const imageUrl = searchParams.get("url");

  if (!imageUrl) {
    return NextResponse.json({ error: "URL parameter is required" }, { status: 400 });
  }

  let parsed: URL;
  try {
    parsed = new URL(imageUrl);
  } catch {
    return NextResponse.json({ error: "Invalid URL" }, { status: 400 });
  }

  if (
    (parsed.protocol !== "https:" && parsed.protocol !== "http:") ||
    !isAllowedHost(parsed.hostname)
  ) {
    return NextResponse.json({ error: "Disallowed image host" }, { status: 403 });
  }

  try {
    const response = await fetch(parsed.toString(), {
      headers: {
        "User-Agent": "TraditionalAlley-ImageProxy/1.0",
      },
      next: { revalidate: 86400 },
    });

    if (!response.ok) {
      return NextResponse.json(
        { error: `Upstream returned ${response.status}` },
        { status: response.status }
      );
    }

    const contentType = response.headers.get("content-type") || "image/jpeg";
    if (!contentType.startsWith("image/")) {
      return NextResponse.json({ error: "Upstream is not an image" }, { status: 400 });
    }

    const buffer = await response.arrayBuffer();
    return new NextResponse(buffer, {
      status: 200,
      headers: {
        "Content-Type": contentType,
        "Cache-Control": "public, max-age=86400, s-maxage=86400, stale-while-revalidate=604800",
        "Access-Control-Allow-Origin": "*",
      },
    });
  } catch (error) {
    console.error("Error proxying image:", error);
    return NextResponse.json({ error: "Failed to fetch image" }, { status: 500 });
  }
}
