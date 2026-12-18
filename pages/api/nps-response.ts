import type { NextApiRequest, NextApiResponse } from 'next';
import { handleStrapiRequest } from '@/lib/db/strapiCompat';

async function recoverBagIdFromDb(merchantTxnId: string): Promise<string | null> {
  try {
    const res = await handleStrapiRequest('GET', '/api/user-bags?pagination[pageSize]=100&sort=updatedAt:desc');
    const bags = res.body?.data || [];
    for (const bag of bags) {
      const orders = bag.user_orders;
      if (!orders?.payments) continue;
      for (const payment of orders.payments) {
        if (payment.merchantTxnId === merchantTxnId && payment.provider === 'nps') {
          return bag.documentId;
        }
      }
    }
    return null;
  } catch (error) {
    console.error('[NPS-RESPONSE] Error recovering bag ID:', error);
    return null;
  }
}

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== 'GET') {
    return res.status(405).send('Method not allowed');
  }
  try {
    const merchantTxnId = (req.query.MerchantTxnId || req.query.merchantTxnId) as string;
    if (!merchantTxnId) {
      return res.redirect('/payment-error?reason=missing-parameters');
    }
    const recoveredBagId = await recoverBagIdFromDb(merchantTxnId);
    const queryParams = new URLSearchParams();
    for (const [key, value] of Object.entries(req.query)) {
      if (value) queryParams.set(key, Array.isArray(value) ? value[0] : value);
    }
    if (recoveredBagId) queryParams.set('bagId', recoveredBagId);
    return res.redirect(`/nps-callback?${queryParams.toString()}`);
  } catch {
    return res.redirect('/payment-error?reason=processing-error');
  }
}
