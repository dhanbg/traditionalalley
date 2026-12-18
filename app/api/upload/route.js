import { NextResponse } from 'next/server';
import { uploadFileToR2AndDb } from '@/lib/db/r2';

export async function POST(request) {
  try {
    const formData = await request.formData();
    const filesInput = formData.getAll('files');
    const singleFile = formData.get('file');
    const uploadList = filesInput.length > 0 ? filesInput : singleFile ? [singleFile] : [];

    if (uploadList.length === 0) {
      return NextResponse.json({ error: 'No files provided' }, { status: 400 });
    }

    const results = [];
    for (const entry of uploadList) {
      if (!entry || typeof entry === 'string') continue;
      const arrayBuf = await entry.arrayBuffer();
      const buffer = Buffer.from(arrayBuf);
      const saved = await uploadFileToR2AndDb({
        buffer,
        filename: entry.name || 'upload.bin',
        mimeType: entry.type || undefined,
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
