import { localHeroSlides } from '@/data/localHeroSlides';
import { fetchDataFromApi } from '@/utils/api';
import { fetchTopPicksData } from '@/utils/productVariantUtils';

/**
 * Loads initial homepage props concurrently so both `/` and `/product-detail/[id]`
 * render the exact same storefront homepage without duplicating queries.
 */
export async function loadHomePageData() {
  const isMobileInitial = false;

  const [offersResult, topPicksResult] = await Promise.allSettled([
    fetchDataFromApi('/api/offers?populate=*'),
    fetchTopPicksData(),
  ]);

  const offersRes = offersResult.status === 'fulfilled' ? offersResult.value : null;
  const topPicksData =
    topPicksResult.status === 'fulfilled' && topPicksResult.value
      ? topPicksResult.value
      : { meta: null, items: [] };

  const initialHeroSlidesRaw = Array.isArray(localHeroSlides) ? localHeroSlides : [];
  const initialOfferData =
    Array.isArray(offersRes?.data) && offersRes.data.length > 0 ? offersRes.data[0] : null;

  return {
    initialHeroSlidesRaw,
    initialOfferData,
    initialTopPicks: Array.isArray(topPicksData.items) ? topPicksData.items : [],
    initialTopPicksMeta: topPicksData.meta || null,
    initialInstagramPosts: [],
    isMobileInitial,
  };
}
