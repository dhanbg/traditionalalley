import {
  pgTable,
  serial,
  integer,
  varchar,
  text,
  boolean,
  doublePrecision,
  numeric,
  timestamp,
  date,
  jsonb,
} from "drizzle-orm/pg-core";

// Mapped 1:1 to existing Strapi v5 tables in Neon PostgreSQL (zero destructive DDL).

export const files = pgTable("files", {
  id: serial("id").primaryKey(),
  documentId: varchar("document_id"),
  name: varchar("name"),
  alternativeText: varchar("alternative_text"),
  caption: varchar("caption"),
  width: integer("width"),
  height: integer("height"),
  formats: jsonb("formats"),
  hash: varchar("hash"),
  ext: varchar("ext"),
  mime: varchar("mime"),
  size: numeric("size"),
  url: text("url"),
  previewUrl: text("preview_url"),
  provider: varchar("provider"),
  providerMetadata: jsonb("provider_metadata"),
  folderPath: varchar("folder_path"),
  createdAt: timestamp("created_at"),
  updatedAt: timestamp("updated_at"),
  publishedAt: timestamp("published_at"),
  createdById: integer("created_by_id"),
  updatedById: integer("updated_by_id"),
  locale: varchar("locale"),
});

export const filesRelatedMph = pgTable("files_related_mph", {
  id: serial("id").primaryKey(),
  fileId: integer("file_id"),
  relatedId: integer("related_id"),
  relatedType: varchar("related_type"),
  field: varchar("field"),
  order: doublePrecision("order"),
});

export const categories = pgTable("categories", {
  id: serial("id").primaryKey(),
  documentId: varchar("document_id"),
  title: varchar("title"),
  alt: varchar("alt"),
  imgWidth: integer("img_width"),
  imgHeight: integer("img_height"),
  delay: varchar("delay"),
  createdAt: timestamp("created_at"),
  updatedAt: timestamp("updated_at"),
  publishedAt: timestamp("published_at"),
  createdById: integer("created_by_id"),
  updatedById: integer("updated_by_id"),
  locale: varchar("locale"),
});

export const collections = pgTable("collections", {
  id: serial("id").primaryKey(),
  documentId: varchar("document_id"),
  name: varchar("name"),
  slug: varchar("slug"),
  createdAt: timestamp("created_at"),
  updatedAt: timestamp("updated_at"),
  publishedAt: timestamp("published_at"),
  createdById: integer("created_by_id"),
  updatedById: integer("updated_by_id"),
  locale: varchar("locale"),
});

export const collectionsCategoryLnk = pgTable("collections_category_lnk", {
  id: serial("id").primaryKey(),
  collectionId: integer("collection_id"),
  categoryId: integer("category_id"),
  collectionOrd: doublePrecision("collection_ord"),
});

export const products = pgTable("products", {
  id: serial("id").primaryKey(),
  documentId: varchar("document_id"),
  title: varchar("title"),
  price: doublePrecision("price"),
  oldPrice: doublePrecision("old_price"),
  discountPercentage: integer("discount_percentage"),
  isOnSale: boolean("is_on_sale"),
  hotSale: boolean("hot_sale"),
  isActive: boolean("is_active"),
  countdown: integer("countdown"),
  description: jsonb("description"),
  weight: varchar("weight"),
  sizeStocks: jsonb("size_stocks"),
  productCode: varchar("product_code"),
  createdAt: timestamp("created_at"),
  updatedAt: timestamp("updated_at"),
  publishedAt: timestamp("published_at"),
  createdById: integer("created_by_id"),
  updatedById: integer("updated_by_id"),
  locale: varchar("locale"),
});

export const productsCollectionLnk = pgTable("products_collection_lnk", {
  id: serial("id").primaryKey(),
  productId: integer("product_id"),
  collectionId: integer("collection_id"),
  productOrd: doublePrecision("product_ord"),
});

export const productVariants = pgTable("product_variants", {
  id: serial("id").primaryKey(),
  documentId: varchar("document_id"),
  title: varchar("title"),
  isActive: boolean("is_active"),
  isDefault: boolean("is_default"),
  sizeStocks: jsonb("size_stocks"),
  productCode: varchar("product_code"),
  createdAt: timestamp("created_at"),
  updatedAt: timestamp("updated_at"),
  publishedAt: timestamp("published_at"),
  createdById: integer("created_by_id"),
  updatedById: integer("updated_by_id"),
  locale: varchar("locale"),
});

export const productVariantsProductLnk = pgTable("product_variants_product_lnk", {
  id: serial("id").primaryKey(),
  productVariantId: integer("product_variant_id"),
  productId: integer("product_id"),
  productVariantOrd: doublePrecision("product_variant_ord"),
});

export const userDatas = pgTable("user_datas", {
  id: serial("id").primaryKey(),
  documentId: varchar("document_id"),
  firstName: varchar("first_name"),
  lastName: varchar("last_name"),
  avatar: varchar("avatar"),
  authUserId: varchar("auth_user_id"),
  email: varchar("email"),
  password: varchar("password"),
  otp: varchar("otp"),
  otpExpiry: timestamp("otp_expiry"),
  isEmailVerified: boolean("is_email_verified"),
  resetToken: varchar("reset_token"),
  resetTokenExpiry: timestamp("reset_token_expiry"),
  createdAt: timestamp("created_at"),
  updatedAt: timestamp("updated_at"),
  publishedAt: timestamp("published_at"),
  createdById: integer("created_by_id"),
  updatedById: integer("updated_by_id"),
  locale: varchar("locale"),
});

export const userBags = pgTable("user_bags", {
  id: serial("id").primaryKey(),
  documentId: varchar("document_id"),
  name: varchar("name"),
  orderTracking: varchar("order_tracking"),
  userOrders: jsonb("user_orders"),
  trackingInfo: jsonb("tracking_info"),
  cod: jsonb("cod"),
  createdAt: timestamp("created_at"),
  updatedAt: timestamp("updated_at"),
  publishedAt: timestamp("published_at"),
  createdById: integer("created_by_id"),
  updatedById: integer("updated_by_id"),
  locale: varchar("locale"),
});

export const userBagsUserDatumLnk = pgTable("user_bags_user_datum_lnk", {
  id: serial("id").primaryKey(),
  userBagId: integer("user_bag_id"),
  userDataId: integer("user_data_id"),
});

export const carts = pgTable("carts", {
  id: serial("id").primaryKey(),
  documentId: varchar("document_id"),
  quantity: integer("quantity"),
  size: varchar("size"),
  variantInfo: jsonb("variant_info"),
  customHeight: numeric("custom_height"),
  createdAt: timestamp("created_at"),
  updatedAt: timestamp("updated_at"),
  publishedAt: timestamp("published_at"),
  createdById: integer("created_by_id"),
  updatedById: integer("updated_by_id"),
  locale: varchar("locale"),
});

export const cartsProductLnk = pgTable("carts_product_lnk", {
  id: serial("id").primaryKey(),
  cartId: integer("cart_id"),
  productId: integer("product_id"),
});

export const cartsProductVariantLnk = pgTable("carts_product_variant_lnk", {
  id: serial("id").primaryKey(),
  cartId: integer("cart_id"),
  productVariantId: integer("product_variant_id"),
});

export const cartsUserBagLnk = pgTable("carts_user_bag_lnk", {
  id: serial("id").primaryKey(),
  cartId: integer("cart_id"),
  userBagId: integer("user_bag_id"),
  cartOrd: doublePrecision("cart_ord"),
});

export const cartsUserDatumLnk = pgTable("carts_user_datum_lnk", {
  id: serial("id").primaryKey(),
  cartId: integer("cart_id"),
  userDataId: integer("user_data_id"),
  cartOrd: doublePrecision("cart_ord"),
});

export const coupons = pgTable("coupons", {
  id: serial("id").primaryKey(),
  documentId: varchar("document_id"),
  code: varchar("code"),
  description: text("description"),
  discountType: varchar("discount_type"),
  discountValue: doublePrecision("discount_value"),
  minimumOrderAmount: doublePrecision("minimum_order_amount"),
  maximumDiscountAmount: doublePrecision("maximum_discount_amount"),
  usageLimit: integer("usage_limit"),
  usedCount: integer("used_count"),
  validFrom: timestamp("valid_from"),
  validUntil: timestamp("valid_until"),
  isActive: boolean("is_active"),
  createdAt: timestamp("created_at"),
  updatedAt: timestamp("updated_at"),
  publishedAt: timestamp("published_at"),
  createdById: integer("created_by_id"),
  updatedById: integer("updated_by_id"),
  locale: varchar("locale"),
});

export const couponsUsedByUserDataLnk = pgTable("coupons_used_by_user_data_lnk", {
  id: serial("id").primaryKey(),
  couponId: integer("coupon_id"),
  userDataId: integer("user_data_id"),
  userDataOrd: doublePrecision("user_data_ord"),
});

export const customerReviews = pgTable("customer_reviews", {
  id: serial("id").primaryKey(),
  documentId: varchar("document_id"),
  comments: text("comments"),
  rating: doublePrecision("rating"),
  totalReviews: integer("total_reviews"),
  createdAt: timestamp("created_at"),
  updatedAt: timestamp("updated_at"),
  publishedAt: timestamp("published_at"),
  createdById: integer("created_by_id"),
  updatedById: integer("updated_by_id"),
  locale: varchar("locale"),
});

export const customerReviewsProductLnk = pgTable("customer_reviews_product_lnk", {
  id: serial("id").primaryKey(),
  customerReviewId: integer("customer_review_id"),
  productId: integer("product_id"),
  customerReviewOrd: doublePrecision("customer_review_ord"),
});

export const customerReviewsUserDataLnk = pgTable("customer_reviews_user_data_lnk", {
  id: serial("id").primaryKey(),
  customerReviewId: integer("customer_review_id"),
  userDataId: integer("user_data_id"),
  userDataOrd: doublePrecision("user_data_ord"),
  customerReviewOrd: doublePrecision("customer_review_ord"),
});

export const heroSlides = pgTable("hero_slides", {
  id: serial("id").primaryKey(),
  documentId: varchar("document_id"),
  alt: varchar("alt"),
  subheading: varchar("subheading"),
  heading: varchar("heading"),
  btnText: varchar("btn_text"),
  isActive: boolean("is_active"),
  videoName: varchar("video_name"),
  createdAt: timestamp("created_at"),
  updatedAt: timestamp("updated_at"),
  publishedAt: timestamp("published_at"),
  createdById: integer("created_by_id"),
  updatedById: integer("updated_by_id"),
  locale: varchar("locale"),
});

export const heroSlidesProductsLnk = pgTable("hero_slides_products_lnk", {
  id: serial("id").primaryKey(),
  heroSlideId: integer("hero_slide_id"),
  productId: integer("product_id"),
  productOrd: doublePrecision("product_ord"),
});

export const instagrams = pgTable("instagrams", {
  id: serial("id").primaryKey(),
  documentId: varchar("document_id"),
  link: varchar("link"),
  createdAt: timestamp("created_at"),
  updatedAt: timestamp("updated_at"),
  publishedAt: timestamp("published_at"),
  createdById: integer("created_by_id"),
  updatedById: integer("updated_by_id"),
  locale: varchar("locale"),
});

export const offers = pgTable("offers", {
  id: serial("id").primaryKey(),
  documentId: varchar("document_id"),
  title: varchar("title"),
  description: varchar("description"),
  buttonText: varchar("button_text"),
  buttonLink: varchar("button_link"),
  discountPercentage: integer("discount_percentage"),
  isActive: boolean("is_active"),
  startDate: date("start_date"),
  endDate: date("end_date"),
  createdAt: timestamp("created_at"),
  updatedAt: timestamp("updated_at"),
  publishedAt: timestamp("published_at"),
  createdById: integer("created_by_id"),
  updatedById: integer("updated_by_id"),
  locale: varchar("locale"),
});

export const topPicks = pgTable("top_picks", {
  id: serial("id").primaryKey(),
  documentId: varchar("document_id"),
  heading: varchar("heading"),
  subheading: varchar("subheading"),
  isActive: boolean("is_active"),
  createdAt: timestamp("created_at"),
  updatedAt: timestamp("updated_at"),
  publishedAt: timestamp("published_at"),
  createdById: integer("created_by_id"),
  updatedById: integer("updated_by_id"),
  locale: varchar("locale"),
});

export const topPicksProductsLnk = pgTable("top_picks_products_lnk", {
  id: serial("id").primaryKey(),
  topPickId: integer("top_pick_id"),
  productId: integer("product_id"),
  productOrd: doublePrecision("product_ord"),
});

export const topPicksProductVariantsLnk = pgTable("top_picks_product_variants_lnk", {
  id: serial("id").primaryKey(),
  topPickId: integer("top_pick_id"),
  productVariantId: integer("product_variant_id"),
  productVariantOrd: doublePrecision("product_variant_ord"),
});

export const shippingRates = pgTable("shipping_rates", {
  id: serial("id").primaryKey(),
  documentId: varchar("document_id"),
  serviceType: varchar("service_type"),
  countryName: varchar("country_name"),
  countryCode: varchar("country_code"),
  weightLimit: integer("weight_limit"),
  from0To05: integer("from_0_to_0_5"),
  from05To1: integer("from_0_5_to_1"),
  from1To15: integer("from_1_to_1_5"),
  from15To2: integer("from_1_5_to_2"),
  from2To25: integer("from_2_to_2_5"),
  from25To3: integer("from_2_5_to_3"),
  from3To35: integer("from_3_to_3_5"),
  from35To4: integer("from_3_5_to_4"),
  from4To45: integer("from_4_to_4_5"),
  from45To5: integer("from_4_5_to_5"),
  from5To55: integer("from_5_to_5_5"),
  from55To6: integer("from_5_5_to_6"),
  from6To65: integer("from_6_to_6_5"),
  from65To7: integer("from_6_5_to_7"),
  from7To75: integer("from_7_to_7_5"),
  from75To8: integer("from_7_5_to_8"),
  from8To85: integer("from_8_to_8_5"),
  from85To9: integer("from_8_5_to_9"),
  from9To95: integer("from_9_to_9_5"),
  from95To10: integer("from_9_5_to_10"),
  from10To20: integer("from_10_to_20"),
  from20To30: integer("from_20_to_30"),
  from30To50: integer("from_30_to_50"),
  from50To100: integer("from_50_to_100"),
  effectiveFrom: date("effective_from"),
  createdAt: timestamp("created_at"),
  updatedAt: timestamp("updated_at"),
  publishedAt: timestamp("published_at"),
  createdById: integer("created_by_id"),
  updatedById: integer("updated_by_id"),
  locale: varchar("locale"),
});

export const wishlists = pgTable("wishlists", {
  id: serial("id").primaryKey(),
  documentId: varchar("document_id"),
  sizes: varchar("sizes"),
  variantInfo: jsonb("variant_info"),
  createdAt: timestamp("created_at"),
  updatedAt: timestamp("updated_at"),
  publishedAt: timestamp("published_at"),
  createdById: integer("created_by_id"),
  updatedById: integer("updated_by_id"),
  locale: varchar("locale"),
});

export const wishlistsProductLnk = pgTable("wishlists_product_lnk", {
  id: serial("id").primaryKey(),
  wishlistId: integer("wishlist_id"),
  productId: integer("product_id"),
});

export const wishlistsProductVariantLnk = pgTable("wishlists_product_variant_lnk", {
  id: serial("id").primaryKey(),
  wishlistId: integer("wishlist_id"),
  productVariantId: integer("product_variant_id"),
});

export const wishlistsUserBagLnk = pgTable("wishlists_user_bag_lnk", {
  id: serial("id").primaryKey(),
  wishlistId: integer("wishlist_id"),
  userBagId: integer("user_bag_id"),
  wishlistOrd: doublePrecision("wishlist_ord"),
});

export const wishlistsUserDatumLnk = pgTable("wishlists_user_datum_lnk", {
  id: serial("id").primaryKey(),
  wishlistId: integer("wishlist_id"),
  userDataId: integer("user_data_id"),
  wishlistOrd: doublePrecision("wishlist_ord"),
});

export const globals = pgTable("globals", {
  id: serial("id").primaryKey(),
  documentId: varchar("document_id"),
  siteName: varchar("site_name"),
  siteDescription: text("site_description"),
  createdAt: timestamp("created_at"),
  updatedAt: timestamp("updated_at"),
  publishedAt: timestamp("published_at"),
  createdById: integer("created_by_id"),
  updatedById: integer("updated_by_id"),
  locale: varchar("locale"),
});

export const abouts = pgTable("abouts", {
  id: serial("id").primaryKey(),
  documentId: varchar("document_id"),
  title: varchar("title"),
  createdAt: timestamp("created_at"),
  updatedAt: timestamp("updated_at"),
  publishedAt: timestamp("published_at"),
  createdById: integer("created_by_id"),
  updatedById: integer("updated_by_id"),
  locale: varchar("locale"),
});

export const articles = pgTable("articles", {
  id: serial("id").primaryKey(),
  documentId: varchar("document_id"),
  title: varchar("title"),
  description: text("description"),
  slug: varchar("slug"),
  createdAt: timestamp("created_at"),
  updatedAt: timestamp("updated_at"),
  publishedAt: timestamp("published_at"),
  createdById: integer("created_by_id"),
  updatedById: integer("updated_by_id"),
  locale: varchar("locale"),
});

export const authors = pgTable("authors", {
  id: serial("id").primaryKey(),
  documentId: varchar("document_id"),
  name: varchar("name"),
  email: varchar("email"),
  createdAt: timestamp("created_at"),
  updatedAt: timestamp("updated_at"),
  publishedAt: timestamp("published_at"),
  createdById: integer("created_by_id"),
  updatedById: integer("updated_by_id"),
  locale: varchar("locale"),
});

export const blogs = pgTable("blogs", {
  id: serial("id").primaryKey(),
  documentId: varchar("document_id"),
  title: varchar("title"),
  createdAt: timestamp("created_at"),
  updatedAt: timestamp("updated_at"),
  publishedAt: timestamp("published_at"),
  createdById: integer("created_by_id"),
  updatedById: integer("updated_by_id"),
  locale: varchar("locale"),
});

export const heroColls = pgTable("hero_colls", {
  id: serial("id").primaryKey(),
  documentId: varchar("document_id"),
  heading: varchar("heading"),
  subheading: varchar("subheading"),
  btnText: varchar("btn_text"),
  createdAt: timestamp("created_at"),
  updatedAt: timestamp("updated_at"),
  publishedAt: timestamp("published_at"),
  createdById: integer("created_by_id"),
  updatedById: integer("updated_by_id"),
  locale: varchar("locale"),
});
