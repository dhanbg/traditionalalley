import crypto from "crypto";
import path from "path";
import { S3Client, PutObjectCommand, DeleteObjectCommand } from "@aws-sdk/client-s3";
import mime from "mime-types";
import { eq } from "drizzle-orm";
import { getDb } from "./index";
import { files } from "./schema";

function normalizeEndpoint(raw: string, bucket: string): string {
  const trimmed = (raw || "").replace(/\/+$/, "");
  const suffix = `/${bucket}`;
  return trimmed.endsWith(suffix) ? trimmed.slice(0, -suffix.length) : trimmed;
}

function getR2Client() {
  const bucket = process.env.R2_BUCKET || "ta-bucket";
  const endpoint = normalizeEndpoint(
    process.env.R2_ENDPOINT || "https://344d1acdd02c589ece4931eb4c967f89.us.r2.cloudflarestorage.com",
    bucket
  );
  const accessKeyId = process.env.R2_ACCESS_KEY_ID || "";
  const secretAccessKey = process.env.R2_SECRET_ACCESS_KEY || "";
  const publicUrl = (
    process.env.R2_PUBLIC_URL || "https://pub-981d3734e71641a38f5b88f620aefb35.r2.dev"
  ).replace(/\/+$/, "");

  if (!accessKeyId || !secretAccessKey) {
    throw new Error("R2_ACCESS_KEY_ID and R2_SECRET_ACCESS_KEY are required for uploads.");
  }

  const s3 = new S3Client({
    region: process.env.R2_REGION || "auto",
    endpoint,
    forcePathStyle: true,
    credentials: { accessKeyId, secretAccessKey },
  });

  return { s3, bucket, publicUrl };
}

function makeDocumentId(): string {
  return crypto.randomBytes(12).toString("base64url").toLowerCase().replace(/[^a-z0-9]/g, "").slice(0, 24) || crypto.randomBytes(12).toString("hex");
}

export async function uploadFileToR2AndDb(opts: {
  buffer: Buffer;
  filename: string;
  mimeType?: string;
  folder?: string;
}) {
  const { s3, bucket, publicUrl } = getR2Client();
  const ext = path.extname(opts.filename || "").toLowerCase() || ".bin";
  const baseName = path
    .basename(opts.filename || "upload", ext)
    .replace(/[^a-zA-Z0-9_-]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .slice(0, 64) || "file";
  const shortHash = crypto.randomBytes(5).toString("hex");
  const hash = `${baseName}_${shortHash}`;
  const key = opts.folder
    ? `${opts.folder.replace(/^\/+|\/+$/g, "")}/${hash}${ext}`
    : `${hash}${ext}`;
  const contentType = opts.mimeType || (mime.lookup(ext) as string) || "application/octet-stream";

  await s3.send(
    new PutObjectCommand({
      Bucket: bucket,
      Key: key,
      Body: opts.buffer,
      ContentType: contentType,
      CacheControl: "public, max-age=31536000, immutable",
    })
  );

  const url = `${publicUrl}/${key}`;
  const now = new Date();
  const db = getDb();
  const [inserted] = await db
    .insert(files)
    .values({
      documentId: makeDocumentId(),
      name: opts.filename || `${hash}${ext}`,
      hash,
      ext,
      mime: contentType,
      size: (opts.buffer.length / 1024).toFixed(2),
      url,
      provider: "aws-s3",
      folderPath: opts.folder ? `/${opts.folder.replace(/^\/+|\/+$/g, "")}` : "/",
      createdAt: now,
      updatedAt: now,
      publishedAt: now,
    })
    .returning();

  return inserted;
}

export async function deleteFileFromR2AndDb(fileId: number) {
  const db = getDb();
  const [row] = await db.select().from(files).where(eq(files.id, fileId));
  if (!row) return false;
  if (row.provider === "aws-s3" && row.hash && row.ext) {
    try {
      const { s3, bucket } = getR2Client();
      const folderPrefix =
        row.folderPath && row.folderPath !== "/"
          ? `${row.folderPath.replace(/^\/+|\/+$/g, "")}/`
          : "";
      await s3.send(new DeleteObjectCommand({ Bucket: bucket, Key: `${folderPrefix}${row.hash}${row.ext}` }));
    } catch (e) {
      console.warn("R2 delete warning:", (e as Error)?.message);
    }
  }
  await db.delete(files).where(eq(files.id, fileId));
  return true;
}
