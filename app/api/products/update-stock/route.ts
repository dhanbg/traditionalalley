import { NextRequest, NextResponse } from 'next/server';
import { handleStrapiRequest } from '@/lib/db/strapiCompat';
import { sendStockAlertEmail, StockAlertItem } from '@/utils/email';
import { revalidateCatalogResource } from '@/lib/cacheRevalidate';

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const documentId = body.documentId || body.data?.documentId;
    const size_stocks = body.size_stocks !== undefined ? body.size_stocks : body.data?.size_stocks;
    const isVariant = body.isVariant || body.data?.isVariant;
    const variantDocumentId = body.variantDocumentId || body.data?.variantDocumentId;

    const targetEndpoint =
      isVariant && variantDocumentId
        ? `/api/product-variants/${encodeURIComponent(variantDocumentId)}`
        : `/api/products/${encodeURIComponent(documentId)}`;

    const res = await handleStrapiRequest('PUT', targetEndpoint, { data: { size_stocks } });
    if (res.status >= 400) {
      return NextResponse.json({ error: 'Failed to update stock', details: res.body }, { status: res.status });
    }
    revalidateCatalogResource(isVariant && variantDocumentId ? 'product-variants' : 'products');

    try {
      let parsedStocks = size_stocks;
      if (typeof parsedStocks === 'string') {
        try {
          parsedStocks = JSON.parse(parsedStocks);
        } catch {}
      }

      if (parsedStocks && typeof parsedStocks === 'object') {
        const outOfStock: StockAlertItem[] = [];
        const lowStock: StockAlertItem[] = [];
        for (const [size, qty] of Object.entries(parsedStocks)) {
          const n = parseInt(qty as string, 10);
          if (!isNaN(n)) {
            if (n <= 0) {
              outOfStock.push({
                title: body.title || res.body?.data?.title || `Product (${documentId || variantDocumentId})`,
                size,
                currentStock: 0,
                documentId: documentId || variantDocumentId,
                status: 'OUT_OF_STOCK',
              });
            } else if (n <= 2) {
              lowStock.push({
                title: body.title || res.body?.data?.title || `Product (${documentId || variantDocumentId})`,
                size,
                currentStock: n,
                documentId: documentId || variantDocumentId,
                status: 'LOW_STOCK',
              });
            }
          }
        }
        if (outOfStock.length > 0 || lowStock.length > 0) {
          sendStockAlertEmail({ outOfStockItems: outOfStock, lowStockItems: lowStock }).catch(() => {});
        }
      }
    } catch (alertError) {
      console.error('Stock alert trigger error:', alertError);
    }

    return NextResponse.json(res.body);
  } catch (error: any) {
    console.error('Error updating stock:', error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
