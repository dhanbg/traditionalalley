import fs from 'fs';
import path from 'path';
import { uploadFileToR2AndDb } from '../../lib/db/r2';

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  try {
    const { fileName, pdfBase64 } = req.body || {};

    if (!fileName || !pdfBase64) {
      return res.status(400).json({ error: 'Missing fileName or pdfBase64' });
    }

    const safeName = path.basename(String(fileName)).replace(/[^a-zA-Z0-9._-]+/g, '_') || `invoice-${Date.now()}.pdf`;
    const pdfBuffer = Buffer.from(pdfBase64, 'base64');

    // Primary: persist invoice PDF directly in Cloudflare R2 (works on Vercel & VPS)
    if (process.env.R2_ACCESS_KEY_ID && process.env.R2_SECRET_ACCESS_KEY) {
      try {
        const saved = await uploadFileToR2AndDb({
          buffer: pdfBuffer,
          filename: safeName,
          mimeType: 'application/pdf',
          folder: 'invoices',
        });
        return res.status(200).json({
          success: true,
          message: 'PDF saved to Cloudflare R2',
          downloadUrl: saved.url,
          fileName: saved.name || safeName,
          fileId: saved.id,
          fileSize: pdfBuffer.length,
          storage: 'r2',
        });
      } catch (r2Error) {
        console.warn('⚠️ R2 invoice upload failed, falling back:', r2Error?.message);
      }
    }

    // Fallback: local disk (VPS/local dev only; skipped on read-only serverless FS)
    const uploadsDir = path.join(process.cwd(), 'public', 'uploads', 'invoices');
    let savedToDisk = false;
    try {
      if (!fs.existsSync(uploadsDir)) {
        fs.mkdirSync(uploadsDir, { recursive: true });
      }
      fs.writeFileSync(path.join(uploadsDir, safeName), pdfBuffer);
      savedToDisk = true;
    } catch (fsError) {
      console.warn('⚠️ File system is read-only (expected on Vercel). Skipping disk write:', fsError.message);
    }

    return res.status(200).json({
      success: true,
      message: savedToDisk ? 'PDF saved successfully' : 'PDF generated successfully (memory fallback)',
      downloadUrl: `/uploads/invoices/${safeName}`,
      fileName: safeName,
      fileSize: pdfBuffer.length,
      storage: savedToDisk ? 'disk' : 'memory',
    });
  } catch (error) {
    console.error('❌ Error handling PDF:', error);
    return res.status(500).json({
      success: false,
      error: 'Failed to process PDF: ' + error.message,
    });
  }
}

export const config = {
  api: {
    bodyParser: {
      sizeLimit: '15mb',
    },
  },
};
