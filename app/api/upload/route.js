import { NextResponse } from 'next/server';
import { auth } from '@/auth';
import { uploadFileToR2AndDb } from '@/lib/db/r2';

const MAX_FILES = 10;
const MAX_FILE_BYTES = 10 * 1024 * 1024; // 10 MB
const ALLOWED_MIME_TYPES = new Set([
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
  'image/gif',
  'image/avif',
]);

export async function POST(request) {
  const session = await auth();
  if (!session?.user) {
    return NextResponse.json({ error: 'Unauthorized: Sign in required' }, { status: 401 });
  }

  try {
    const formData = await request.formData();
    const filesInput = formData.getAll('files');
    const singleFile = formData.get('file');
    const uploadList = filesInput.length > 0 ? filesInput : singleFile ? [singleFile] : [];

    if (uploadList.length === 0) {
      return NextResponse.json({ error: 'No files provided' }, { status: 400 });
    }
    if (uploadList.length > MAX_FILES) {
      return NextResponse.json({ error: `Too many files (max ${MAX_FILES})` }, { status: 400 });
    }

    const results = [];
    for (const entry of uploadList) {
      if (!entry || typeof entry === 'string') continue;
      const mime = String(entry.type || '').toLowerCase();
      if (!ALLOWED_MIME_TYPES.has(mime)) {
        return NextResponse.json({ error: `Unsupported file type: ${mime || 'unknown'}` }, { status: 400 });
      }
      if (typeof entry.size === 'number' && entry.size > MAX_FILE_BYTES) {
        return NextResponse.json({ error: 'File exceeds 10 MB limit' }, { status: 400 });
      }
      const arrayBuf = await entry.arrayBuffer();
      if (arrayBuf.byteLength > MAX_FILE_BYTES) {
        return NextResponse.json({ error: 'File exceeds 10 MB limit' }, { status: 400 });
      }
      const buffer = Buffer.from(arrayBuf);
      const saved = await uploadFileToR2AndDb({
        buffer,
        filename: entry.name || 'upload.bin',
        mimeType: mime,
      });
      results.push({
        id: saved.id,
        documentId: saved.documentId,
        name: saved.name,
        hash: saved.hash,
        ext: saved.ext,
        mime: saved.mime,
        size: saved.size ? Number(saved.size) : 0,
        url: saved.url,
        provider: saved.provider,
        createdAt: saved.createdAt,
        updatedAt: saved.updatedAt,
      });
    }

    return NextResponse.json(results);
  } catch (error) {
    console.error('File upload error:', error);
    return NextResponse.json(
      { error: 'Internal server error', details: error?.message },
      { status: 500 }
    );
  }
}
