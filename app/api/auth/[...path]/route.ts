import { getNeonAuth } from "@/lib/neonAuth";

export const dynamic = "force-dynamic";

const getHandlers = () => getNeonAuth().handler();

export async function GET(req: Request, ctx: { params: Promise<{ path: string[] }> }) {
  return getHandlers().GET(req, ctx);
}

export async function POST(req: Request, ctx: { params: Promise<{ path: string[] }> }) {
  return getHandlers().POST(req, ctx);
}

export async function PUT(req: Request, ctx: { params: Promise<{ path: string[] }> }) {
  return getHandlers().PUT(req, ctx);
}

export async function DELETE(req: Request, ctx: { params: Promise<{ path: string[] }> }) {
  return getHandlers().DELETE(req, ctx);
}

export async function PATCH(req: Request, ctx: { params: Promise<{ path: string[] }> }) {
  return getHandlers().PATCH(req, ctx);
}
