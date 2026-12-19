import { localHeroSlides } from '@/data/localHeroSlides';
import { fetchDataFromApi } from '@/utils/api';
import { fetchTopPicksItems } from '@/utils/productVariantUtils';

/**
 * Loads initial homepage props concurrently so both `/` and `/product-detail/[id]`
 * render the exact same storefront homepage without duplicating queries.
 */
export async function loadHomePageData() {
  const isMobileInitial = false;

  const [offersResult, topPicksMetaResult, topPicksItemsResult] = await Promise.allSettled([
    fetchDataFromApi('/api/offers?populate=*'),
    fetchDataFromApi('/api/top-picks?fields=heading,subheading,isActive'),
    fetchTopPicksItems(),
  ]);

  const offersRes = offersResult.status === 'fulfilled' ? offersResult.value : null;
  const topPicksMetaRes = topPicksMetaResult.status === 'fulfilled' ? topPicksMetaResult.value : null;
  const initialTopPicks =
    topPicksItemsResult.status === 'fulfilled' && Array.isArray(topPicksItemsResult.value)
      ? topPicksItemsResult.value
      : [];

  const initialHeroSlidesRaw = Array.isArray(localHeroSlides) ? localHeroSlides : [];
  const initialOfferData =
    Array.isArray(offersRes?.data) && offersRes.data.length > 0 ? offersRes.data[0] : null;
  const initialTopPicksMeta =
    Array.isArray(topPicksMetaRes?.data) && topPicksMetaRes.data.length > 0
      ? topPicksMetaRes.data[0]?.isActive === false
        ? null
        : {
            heading: topPicksMetaRes.data[0]?.heading,
            subheading: topPicksMetaRes.data[0]?.subheading,
          }
      : null;

  return {
    initialHeroSlidesRaw,
    initialOfferData,
    initialTopPicks,
    initialTopPicksMeta,
    initialInstagramPosts: [],
    isMobileInitial,
  };
}
