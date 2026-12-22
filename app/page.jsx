import HomePage from './HomePage';
import { loadHomePageData } from '@/lib/homeData';

// ✅ PERFORMANCE: Enable ISR - cache for 5 minutes (admin writes trigger on-demand revalidation)
export const revalidate = 300;

// Metadata for the home page
export const metadata = {
  title: {
    absolute: 'Traditional Alley - Authentic Nepali Fashion & Traditional Clothing',
  },
  alternates: {
    canonical: '/',
  },
  description: 'Discover authentic Nepali traditional clothing and modern fashion at Traditional Alley. Shop premium quality ethnic wear, traditional dresses, and contemporary styles. Free shipping worldwide.',
  keywords: 'Traditional Alley, Nepali fashion, traditional clothing, ethnic wear, Nepal traditional dress, authentic Nepali clothing, traditional fashion, cultural clothing, handmade clothing Nepal',
  openGraph: {
    title: 'Traditional Alley - Authentic Nepali Fashion & Traditional Clothing',
    description: 'Discover authentic Nepali traditional clothing and modern fashion at Traditional Alley. Shop premium quality ethnic wear, traditional dresses, and contemporary styles.',
    url: 'https://traditionalalley.com.np',
    siteName: 'Traditional Alley',
    images: [
      {
        url: '/og-image.jpg',
        width: 1200,
        height: 630,
        type: 'image/jpeg',
        alt: 'Traditional Alley - Authentic Nepali Fashion & Cultural Attire',
      },
    ],
    type: 'website',
  },
  twitter: {
    card: 'summary_large_image',
    site: '@_traditional_alley',
    creator: '@_traditional_alley',
    title: 'Traditional Alley - Authentic Nepali Fashion & Traditional Clothing',
    description: 'Discover authentic Nepali traditional clothing and modern fashion at Traditional Alley. Shop premium quality ethnic wear, traditional dresses, and contemporary styles.',
    images: ['/og-image.jpg'],
  },
};

export default async function Page() {
  const homeProps = await loadHomePageData();

  const homeCollectionsJsonLd = {
    '@context': 'https://schema.org',
    '@type': 'ItemList',
    name: 'Popular Ethnic Fashion Collections',
    description: 'Explore popular Nepali traditional clothing collections at Traditional Alley',
    itemListElement: [
      {
        '@type': 'ListItem',
        position: 1,
        name: "Women's Ethnic Wear",
        url: 'https://traditionalalley.com.np/women',
      },
      {
        '@type': 'ListItem',
        position: 2,
        name: "Men's Traditional Attire & Daura Suruwal",
        url: 'https://traditionalalley.com.np/men',
      },
      {
        '@type': 'ListItem',
        position: 3,
        name: "Kids' Cultural Clothing",
        url: 'https://traditionalalley.com.np/kids',
      },
      {
        '@type': 'ListItem',
        position: 4,
        name: 'Kurtha & Tunics Collection',
        url: 'https://traditionalalley.com.np/collections/kurtha',
      },
      {
        '@type': 'ListItem',
        position: 5,
        name: 'Nepali Dhaka Collection',
        url: 'https://traditionalalley.com.np/collections/nepalidhaka',
      },
      {
        '@type': 'ListItem',
        position: 6,
        name: 'Bridal & Party Lehenga',
        url: 'https://traditionalalley.com.np/collections/lehenga',
      },
      {
        '@type': 'ListItem',
        position: 7,
        name: 'Ethnic Corsets',
        url: 'https://traditionalalley.com.np/collections/corsets',
      },
      {
        '@type': 'ListItem',
        position: 8,
        name: 'Traditional Saree Sets',
        url: 'https://traditionalalley.com.np/collections/sareesets',
      },
    ],
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(homeCollectionsJsonLd) }}
      />
      <HomePage {...homeProps} />
    </>
  );
}