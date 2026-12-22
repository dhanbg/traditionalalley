import { revalidatePath } from "next/cache";

const CATALOG_RESOURCES = new Set([
  "products",
  "product-variants",
  "collections",
  "categories",
  "top-picks",
  "offers",
  "hero-slides",
  "instagrams",
  "customer-reviews",
]);

/**
 * Invalidates cached storefront ISR pages immediately after admin or stock edits,
 * allowing longer CDN/ISR TTLs without serving stale updates to shoppers.
 */
export function revalidateCatalogResource(resource: string) {
  if (!CATALOG_RESOURCES.has(resource)) return;
  try {
    revalidatePath("/");
    revalidatePath("/shop-default-grid");
    revalidatePath("/collections");
    revalidatePath("/collections/[slug]", "page");
    revalidatePath("/product-detail/[id]", "page");
    revalidatePath("/sitemap.xml");
    if (resource === "products" || resource === "product-variants") {
      revalidatePath("/women");
      revalidatePath("/men");
      revalidatePath("/kids");
    }
  } catch (err) {
    console.warn(`[cacheRevalidate] Failed for ${resource}:`, err);
  }
}
