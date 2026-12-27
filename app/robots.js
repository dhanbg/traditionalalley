export default function robots() {
  const baseUrl = 'https://traditionalalley.com.np';

  return {
    rules: [
      {
        userAgent: '*',
        allow: '/',
        disallow: [
          '/admin/',
          '/dashboard/',
          '/checkout/',
          '/shopping-cart/',
          '/payment-success/',
          '/my-account-order-details/',
          '/api/',
        ],
      },
    ],
    sitemap: `${baseUrl}/sitemap.xml`,
    host: baseUrl,
  };
}
