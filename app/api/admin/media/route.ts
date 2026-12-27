import { NextRequest, NextResponse } from "next/server";
import { desc, eq, ilike, or, sql } from "drizzle-orm";
import { requireAdmin } from "@/lib/adminAuth";
import { getDb } from "@/lib/db";
import { files } from "@/lib/db/schema";
import { uploadFileToR2AndDb, deleteFileFromR2AndDb } from "@/lib/db/r2";
import { revalidateCatalogResource } from "@/lib/cacheRevalidate";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const gate = await requireAdmin();
  if (!gate.authorized) return gate.response;

  try {
    const { searchParams } = new URL(request.url);
    const q = (searchParams.get("q") || "").trim();
    const page = Math.max(1, Number(searchParams.get("page") || 1) || 1);
    const pageSize = Math.min(100, Math.max(1, Number(searchParams.get("pageSize") || 30) || 30));
    const offset = (page - 1) * pageSize;

    const db = getDb();
    const whereClause = q
      ? or(
          ilike(files.name, `%${q}%`),
          ilike(files.alternativeText, `%${q}%`),
          ilike(files.url, `%${q}%`),
          ilike(files.mime, `%${q}%`)
        )
      : undefined;

    const fileCols = {
      id: files.id,
      documentId: files.documentId,
      name: files.name,
      alternativeText: files.alternativeText,
      hash: files.hash,
      ext: files.ext,
      mime: files.mime,
      size: files.size,
      url: files.url,
      provider: files.provider,
      width: files.width,
      height: files.height,
      createdAt: files.createdAt,
    };

    const [rows, countRows] = await Promise.all([
      whereClause
        ? db.select(fileCols).from(files).where(whereClause).orderBy(desc(files.id)).limit(pageSize).offset(offset)
        : db.select(fileCols).from(files).orderBy(desc(files.id)).limit(pageSize).offset(offset),
      whereClause
        ? db.select({ count: sql<number>`count(*)` }).from(files).where(whereClause)
        : db.select({ count: sql<number>`count(*)` }).from(files),
    ]);

    const total = Number(countRows[0]?.count || 0);
    return NextResponse.json({
      data: rows.map((r) => ({
        id: r.id,
        documentId: r.documentId,
        name: r.name,
        alternativeText: r.alternativeText,
        hash: r.hash,
        ext: r.ext,
        mime: r.mime,
        size: r.size ? Number(r.size) : 0,
        url: r.url,
        provider: r.provider,
        width: r.width,
        height: r.height,
        createdAt: r.createdAt instanceof Date ? r.createdAt.toISOString() : r.createdAt,
      })),
      meta: {
        pagination: {
          page,
          pageSize,
          pageCount: Math.max(1, Math.ceil(total / pageSize)),
          total,
        },
      },
    });
  } catch (error: any) {
    console.error("[admin/media] GET error:", error);
    return NextResponse.json({ error: error?.message || "Failed to load media" }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  const gate = await requireAdmin();
  if (!gate.authorized) return gate.response;

  try {
    const formData = await request.formData();
    const filesInput = formData.getAll("files");
    const singleFile = formData.get("file");
    const folder = String(formData.get("folder") || "").trim() || undefined;
    const uploadList = filesInput.length > 0 ? filesInput : singleFile ? [singleFile] : [];

    if (uploadList.length === 0) {
      return NextResponse.json({ error: "No files provided" }, { status: 400 });
    }

    const uploaded: Array<{
      id: number;
      documentId: string | null;
      name: string | null;
      hash: string | null;
      ext: string | null;
      mime: string | null;
      size: number;
      url: string | null;
      provider: string | null;
      createdAt: string | Date | null;
    }> = [];
    for (const entry of uploadList) {
      if (!entry || typeof entry === "string") continue;
      const buf = Buffer.from(await entry.arrayBuffer());
      const saved = await uploadFileToR2AndDb({
        buffer: buf,
        filename: entry.name || "upload.bin",
        mimeType: entry.type || undefined,
        folder,
      });
      uploaded.push({
        id: saved.id,
        documentId: saved.documentId,
        name: saved.name,
        hash: saved.hash,
        ext: saved.ext,
        mime: saved.mime,
        size: saved.size ? Number(saved.size) : 0,
        url: saved.url,
        provider: saved.provider,
        createdAt: saved.createdAt instanceof Date ? saved.createdAt.toISOString() : saved.createdAt,
      });
    }

    return NextResponse.json({ data: uploaded });
  } catch (error: any) {
    console.error("[admin/media] POST error:", error);
    return NextResponse.json({ error: error?.message || "Upload failed" }, { status: 500 });
  }
}

export async function PATCH(request: NextRequest) {
  const gate = await requireAdmin();
  if (!gate.authorized) return gate.response;

  try {
    const body = await request.json();
    const id = Number(body?.id);
    if (!Number.isFinite(id) || id <= 0) {
      return NextResponse.json({ error: "Valid file id is required" }, { status: 400 });
    }

    const updates: { name?: string; alternativeText?: string | null; updatedAt: Date } = {
      updatedAt: new Date(),
    };
    if (body.name !== undefined) {
      const cleanName = String(body.name || "").trim();
      if (!cleanName) {
        return NextResponse.json({ error: "Filename cannot be empty" }, { status: 400 });
      }
      updates.name = cleanName;
    }
    if (body.alternativeText !== undefined) {
      const cleanAlt = String(body.alternativeText || "").trim();
      updates.alternativeText = cleanAlt || null;
    }

    const db = getDb();
    const [updated] = await db
      .update(files)
      .set(updates)
      .where(eq(files.id, id))
      .returning({
        id: files.id,
        documentId: files.documentId,
        name: files.name,
        alternativeText: files.alternativeText,
        hash: files.hash,
        ext: files.ext,
        mime: files.mime,
        size: files.size,
        url: files.url,
        provider: files.provider,
        width: files.width,
        height: files.height,
        createdAt: files.createdAt,
      });

    if (!updated) {
      return NextResponse.json({ error: "File not found" }, { status: 404 });
    }

    revalidateCatalogResource("products");
    return NextResponse.json({
      data: {
        ...updated,
        size: updated.size ? Number(updated.size) : 0,
        createdAt: updated.createdAt instanceof Date ? updated.createdAt.toISOString() : updated.createdAt,
      },
    });
  } catch (error: any) {
    console.error("[admin/media] PATCH error:", error);
    return NextResponse.json({ error: error?.message || "Update failed" }, { status: 500 });
  }
}

export async function DELETE(request: NextRequest) {
  const gate = await requireAdmin();
  if (!gate.authorized) return gate.response;

  try {
    const { searchParams } = new URL(request.url);
    const id = Number(searchParams.get("id"));
    if (!Number.isFinite(id) || id <= 0) {
      return NextResponse.json({ error: "Valid file id is required" }, { status: 400 });
    }
    const ok = await deleteFileFromR2AndDb(id);
    if (!ok) {
      return NextResponse.json({ error: "File not found" }, { status: 404 });
    }
    return NextResponse.json({ success: true, deletedId: id });
  } catch (error: any) {
    console.error("[admin/media] DELETE error:", error);
    return NextResponse.json({ error: error?.message || "Delete failed" }, { status: 500 });
  }
}
