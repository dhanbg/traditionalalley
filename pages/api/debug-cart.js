import { handleStrapiRequest } from '@/lib/db/strapiCompat';

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ message: 'Method not allowed' });
  }
  try {
    const { action, userId, cartId } = req.body;
    if (action === 'link-cart-direct') {
      if (!userId || !cartId) {
        return res.status(400).json({ message: 'userId and cartId are required' });
      }
      const r = await handleStrapiRequest('PUT', `/api/carts/${encodeURIComponent(cartId)}`, {
        data: { user_datum: parseInt(userId, 10) },
      });
      return res.status(r.status).json({ success: r.status < 300, result: r.body });
    }
    if (action === 'get-current-state') {
      const [carts, users] = await Promise.all([
        handleStrapiRequest('GET', '/api/carts?populate=*'),
        handleStrapiRequest('GET', '/api/user-data?populate=*'),
      ]);
      return res.status(200).json({ success: true, carts: carts.body?.data, users: users.body?.data });
    }
    return res.status(400).json({ message: 'Invalid action' });
  } catch (error) {
    return res.status(500).json({ success: false, message: 'Internal server error', error: error.message });
  }
}
