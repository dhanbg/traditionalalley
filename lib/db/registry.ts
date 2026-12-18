import * as s from "./schema";

export type RelationDef = {
  kind: "oneToOne" | "manyToOne" | "oneToMany" | "manyToMany";
  target: string;
  linkTable: any;
  srcCol: string;
  dstCol: string;
  ordCol?: string;
};

export type MediaDef = {
  multiple: boolean;
};

export type EntityDef = {
  key: string;
  tableName: string;
  table: any;
  relatedType: string;
  /** Exact Strapi REST attribute name -> Postgres column name */
  attrs: Record<string, string>;
  /** Exact Postgres column name -> Drizzle schema field name */
  colToProp: Record<string, string>;
  media: Record<string, MediaDef>;
  relations: Record<string, RelationDef>;
  singular?: boolean;
};

const BASE_ATTRS: Record<string, string> = {
  id: "id",
  documentId: "document_id",
  createdAt: "created_at",
  updatedAt: "updated_at",
  publishedAt: "published_at",
  locale: "locale",
};

const BASE_COL_TO_PROP: Record<string, string> = {
  id: "id",
  document_id: "documentId",
  created_at: "createdAt",
  updated_at: "updatedAt",
  published_at: "publishedAt",
  locale: "locale",
};

function makeEntity(
  def: Omit<EntityDef, "attrs" | "colToProp"> & {
    attrs: Record<string, string>;
    colToProp: Record<string, string>;
  }
): EntityDef {
  return {
    ...def,
    attrs: { ...BASE_ATTRS, ...def.attrs },
    colToProp: { ...BASE_COL_TO_PROP, ...def.colToProp },
  };
}

export const ENTITIES: Record<string, EntityDef> = {
  products: makeEntity({
    key: "products",
    tableName: "products",
    table: s.products,
    relatedType: "api::product.product",
    attrs: {
      title: "title",
      price: "price",
      oldPrice: "old_price",
      discountPercentage: "discount_percentage",
      isOnSale: "is_on_sale",
      hotSale: "hot_sale",
      isActive: "is_active",
      countdown: "countdown",
      description: "description",
      weight: "weight",
      size_stocks: "size_stocks",
      product_code: "product_code",
    },
    colToProp: {
      title: "title",
      price: "price",
      old_price: "oldPrice",
      discount_percentage: "discountPercentage",
      is_on_sale: "isOnSale",
      hot_sale: "hotSale",
      is_active: "isActive",
      countdown: "countdown",
      description: "description",
      weight: "weight",
      size_stocks: "sizeStocks",
      product_code: "productCode",
    },
    media: {
      imgSrc: { multiple: false },
      imgHover: { multiple: false },
      gallery: { multiple: true },
      color: { multiple: false },
    },
    relations: {
      collection: {
        kind: "manyToOne",
        target: "collections",
        linkTable: s.productsCollectionLnk,
        srcCol: "product_id",
        dstCol: "collection_id",
        ordCol: "product_ord",
      },
      product_variants: {
        kind: "oneToMany",
        target: "product-variants",
        linkTable: s.productVariantsProductLnk,
        srcCol: "product_id",
        dstCol: "product_variant_id",
        ordCol: "product_variant_ord",
      },
      customer_reviews: {
        kind: "oneToMany",
        target: "customer-reviews",
        linkTable: s.customerReviewsProductLnk,
        srcCol: "product_id",
        dstCol: "customer_review_id",
        ordCol: "customer_review_ord",
      },
    },
  }),

  "product-variants": makeEntity({
    key: "product-variants",
    tableName: "product_variants",
    table: s.productVariants,
    relatedType: "api::product-variant.product-variant",
    attrs: {
      title: "title",
      isActive: "is_active",
      isDefault: "is_default",
      size_stocks: "size_stocks",
      product_code: "product_code",
    },
    colToProp: {
      title: "title",
      is_active: "isActive",
      is_default: "isDefault",
      size_stocks: "sizeStocks",
      product_code: "productCode",
    },
    media: {
      imgSrc: { multiple: false },
      imgHover: { multiple: false },
      gallery: { multiple: true },
      color: { multiple: false },
    },
    relations: {
      product: {
        kind: "manyToOne",
        target: "products",
        linkTable: s.productVariantsProductLnk,
        srcCol: "product_variant_id",
        dstCol: "product_id",
        ordCol: "product_variant_ord",
      },
    },
  }),

  categories: makeEntity({
    key: "categories",
    tableName: "categories",
    table: s.categories,
    relatedType: "api::category.category",
    attrs: {
      title: "title",
      alt: "alt",
      imgWidth: "img_width",
      imgHeight: "img_height",
      delay: "delay",
    },
    colToProp: {
      title: "title",
      alt: "alt",
      img_width: "imgWidth",
      img_height: "imgHeight",
      delay: "delay",
    },
    media: {
      imgSrc: { multiple: true },
    },
    relations: {
      collections: {
        kind: "oneToMany",
        target: "collections",
        linkTable: s.collectionsCategoryLnk,
        srcCol: "category_id",
        dstCol: "collection_id",
        ordCol: "collection_ord",
      },
    },
  }),

  collections: makeEntity({
    key: "collections",
    tableName: "collections",
    table: s.collections,
    relatedType: "api::collection.collection",
    attrs: {
      name: "name",
      slug: "slug",
    },
    colToProp: {
      name: "name",
      slug: "slug",
    },
    media: {
      image: { multiple: false },
    },
    relations: {
      category: {
        kind: "manyToOne",
        target: "categories",
        linkTable: s.collectionsCategoryLnk,
        srcCol: "collection_id",
        dstCol: "category_id",
        ordCol: "collection_ord",
      },
      products: {
        kind: "oneToMany",
        target: "products",
        linkTable: s.productsCollectionLnk,
        srcCol: "collection_id",
        dstCol: "product_id",
        ordCol: "product_ord",
      },
    },
  }),

  "top-picks": makeEntity({
    key: "top-picks",
    tableName: "top_picks",
    table: s.topPicks,
    relatedType: "api::top-pick.top-pick",
    attrs: {
      heading: "heading",
      subheading: "subheading",
      isActive: "is_active",
    },
    colToProp: {
      heading: "heading",
      subheading: "subheading",
      is_active: "isActive",
    },
    media: {},
    relations: {
      products: {
        kind: "oneToMany",
        target: "products",
        linkTable: s.topPicksProductsLnk,
        srcCol: "top_pick_id",
        dstCol: "product_id",
        ordCol: "product_ord",
      },
      product_variants: {
        kind: "oneToMany",
        target: "product-variants",
        linkTable: s.topPicksProductVariantsLnk,
        srcCol: "top_pick_id",
        dstCol: "product_variant_id",
        ordCol: "product_variant_ord",
      },
    },
  }),

  offers: makeEntity({
    key: "offers",
    tableName: "offers",
    table: s.offers,
    relatedType: "api::offer.offer",
    attrs: {
      title: "title",
      description: "description",
      button_text: "button_text",
      button_link: "button_link",
      discount_percentage: "discount_percentage",
      isActive: "is_active",
      start_date: "start_date",
      end_date: "end_date",
    },
    colToProp: {
      title: "title",
      description: "description",
      button_text: "buttonText",
      button_link: "buttonLink",
      discount_percentage: "discountPercentage",
      is_active: "isActive",
      start_date: "startDate",
      end_date: "endDate",
    },
    media: {
      banner_image: { multiple: true },
    },
    relations: {},
  }),

  "hero-slides": makeEntity({
    key: "hero-slides",
    tableName: "hero_slides",
    table: s.heroSlides,
    relatedType: "api::hero-slide.hero-slide",
    attrs: {
      alt: "alt",
      subheading: "subheading",
      heading: "heading",
      btnText: "btn_text",
      isActive: "is_active",
      videoName: "video_name",
    },
    colToProp: {
      alt: "alt",
      subheading: "subheading",
      heading: "heading",
      btn_text: "btnText",
      is_active: "isActive",
      video_name: "videoName",
    },
    media: {
      media: { multiple: false },
      mobileMedia: { multiple: false },
    },
    relations: {
      products: {
        kind: "oneToMany",
        target: "products",
        linkTable: s.heroSlidesProductsLnk,
        srcCol: "hero_slide_id",
        dstCol: "product_id",
        ordCol: "product_ord",
      },
    },
  }),

  instagrams: makeEntity({
    key: "instagrams",
    tableName: "instagrams",
    table: s.instagrams,
    relatedType: "api::instagram.instagram",
    attrs: {
      link: "link",
    },
    colToProp: {
      link: "link",
    },
    media: {
      media: { multiple: false },
    },
    relations: {},
  }),

  "shipping-rates": makeEntity({
    key: "shipping-rates",
    tableName: "shipping_rates",
    table: s.shippingRates,
    relatedType: "api::shipping-rate.shipping-rate",
    attrs: {
      service_type: "service_type",
      country_name: "country_name",
      country_code: "country_code",
      weight_limit: "weight_limit",
      from_0_to_0_5: "from_0_to_0_5",
      from_0_5_to_1: "from_0_5_to_1",
      from_1_to_1_5: "from_1_to_1_5",
      from_1_5_to_2: "from_1_5_to_2",
      from_2_to_2_5: "from_2_to_2_5",
      from_2_5_to_3: "from_2_5_to_3",
      from_3_to_3_5: "from_3_to_3_5",
      from_3_5_to_4: "from_3_5_to_4",
      from_4_to_4_5: "from_4_to_4_5",
      from_4_5_to_5: "from_4_5_to_5",
      from_5_to_5_5: "from_5_to_5_5",
      from_5_5_to_6: "from_5_5_to_6",
      from_6_to_6_5: "from_6_to_6_5",
      from_6_5_to_7: "from_6_5_to_7",
      from_7_to_7_5: "from_7_to_7_5",
      from_7_5_to_8: "from_7_5_to_8",
      from_8_to_8_5: "from_8_to_8_5",
      from_8_5_to_9: "from_8_5_to_9",
      from_9_to_9_5: "from_9_to_9_5",
      from_9_5_to_10: "from_9_5_to_10",
      from_10_to_20: "from_10_to_20",
      from_20_to_30: "from_20_to_30",
      from_30_to_50: "from_30_to_50",
      from_50_to_100: "from_50_to_100",
      effective_from: "effective_from",
    },
    colToProp: {
      service_type: "serviceType",
      country_name: "countryName",
      country_code: "countryCode",
      weight_limit: "weightLimit",
      from_0_to_0_5: "from0To05",
      from_0_5_to_1: "from05To1",
      from_1_to_1_5: "from1To15",
      from_1_5_to_2: "from15To2",
      from_2_to_2_5: "from2To25",
      from_2_5_to_3: "from25To3",
      from_3_to_3_5: "from3To35",
      from_3_5_to_4: "from35To4",
      from_4_to_4_5: "from4To45",
      from_4_5_to_5: "from45To5",
      from_5_to_5_5: "from5To55",
      from_5_5_to_6: "from55To6",
      from_6_to_6_5: "from6To65",
      from_6_5_to_7: "from65To7",
      from_7_to_7_5: "from7To75",
      from_7_5_to_8: "from75To8",
      from_8_to_8_5: "from8To85",
      from_8_5_to_9: "from85To9",
      from_9_to_9_5: "from9To95",
      from_9_5_to_10: "from95To10",
      from_10_to_20: "from10To20",
      from_20_to_30: "from20To30",
      from_30_to_50: "from30To50",
      from_50_to_100: "from50To100",
      effective_from: "effectiveFrom",
    },
    media: {},
    relations: {},
  }),

  coupons: makeEntity({
    key: "coupons",
    tableName: "coupons",
    table: s.coupons,
    relatedType: "api::coupon.coupon",
    attrs: {
      code: "code",
      description: "description",
      discountType: "discount_type",
      discountValue: "discount_value",
      minimumOrderAmount: "minimum_order_amount",
      maximumDiscountAmount: "maximum_discount_amount",
      usageLimit: "usage_limit",
      usedCount: "used_count",
      validFrom: "valid_from",
      validUntil: "valid_until",
      isActive: "is_active",
    },
    colToProp: {
      code: "code",
      description: "description",
      discount_type: "discountType",
      discount_value: "discountValue",
      minimum_order_amount: "minimumOrderAmount",
      maximum_discount_amount: "maximumDiscountAmount",
      usage_limit: "usageLimit",
      used_count: "usedCount",
      valid_from: "validFrom",
      valid_until: "validUntil",
      is_active: "isActive",
    },
    media: {},
    relations: {
      usedByUserData: {
        kind: "manyToMany",
        target: "user-data",
        linkTable: s.couponsUsedByUserDataLnk,
        srcCol: "coupon_id",
        dstCol: "user_data_id",
        ordCol: "user_data_ord",
      },
    },
  }),

  "customer-reviews": makeEntity({
    key: "customer-reviews",
    tableName: "customer_reviews",
    table: s.customerReviews,
    relatedType: "api::customer-review.customer-review",
    attrs: {
      comments: "comments",
      rating: "rating",
      total_reviews: "total_reviews",
    },
    colToProp: {
      comments: "comments",
      rating: "rating",
      total_reviews: "totalReviews",
    },
    media: {
      image: { multiple: true },
    },
    relations: {
      product: {
        kind: "manyToOne",
        target: "products",
        linkTable: s.customerReviewsProductLnk,
        srcCol: "customer_review_id",
        dstCol: "product_id",
        ordCol: "customer_review_ord",
      },
      user_data: {
        kind: "manyToMany",
        target: "user-data",
        linkTable: s.customerReviewsUserDataLnk,
        srcCol: "customer_review_id",
        dstCol: "user_data_id",
        ordCol: "user_data_ord",
      },
    },
  }),

  carts: makeEntity({
    key: "carts",
    tableName: "carts",
    table: s.carts,
    relatedType: "api::cart.cart",
    attrs: {
      quantity: "quantity",
      size: "size",
      variantInfo: "variant_info",
      custom_height: "custom_height",
    },
    colToProp: {
      quantity: "quantity",
      size: "size",
      variant_info: "variantInfo",
      custom_height: "customHeight",
    },
    media: {},
    relations: {
      product: {
        kind: "oneToOne",
        target: "products",
        linkTable: s.cartsProductLnk,
        srcCol: "cart_id",
        dstCol: "product_id",
      },
      product_variant: {
        kind: "oneToOne",
        target: "product-variants",
        linkTable: s.cartsProductVariantLnk,
        srcCol: "cart_id",
        dstCol: "product_variant_id",
      },
      user_bag: {
        kind: "manyToOne",
        target: "user-bags",
        linkTable: s.cartsUserBagLnk,
        srcCol: "cart_id",
        dstCol: "user_bag_id",
        ordCol: "cart_ord",
      },
      user_datum: {
        kind: "manyToOne",
        target: "user-data",
        linkTable: s.cartsUserDatumLnk,
        srcCol: "cart_id",
        dstCol: "user_data_id",
        ordCol: "cart_ord",
      },
    },
  }),

  "user-bags": makeEntity({
    key: "user-bags",
    tableName: "user_bags",
    table: s.userBags,
    relatedType: "api::user-bag.user-bag",
    attrs: {
      Name: "name",
      order_tracking: "order_tracking",
      user_orders: "user_orders",
      trackingInfo: "tracking_info",
      cod: "cod",
    },
    colToProp: {
      name: "name",
      order_tracking: "orderTracking",
      user_orders: "userOrders",
      tracking_info: "trackingInfo",
      cod: "cod",
    },
    media: {},
    relations: {
      user_datum: {
        kind: "oneToOne",
        target: "user-data",
        linkTable: s.userBagsUserDatumLnk,
        srcCol: "user_bag_id",
        dstCol: "user_data_id",
      },
      carts: {
        kind: "oneToMany",
        target: "carts",
        linkTable: s.cartsUserBagLnk,
        srcCol: "user_bag_id",
        dstCol: "cart_id",
        ordCol: "cart_ord",
      },
      wishlists: {
        kind: "oneToMany",
        target: "wishlists",
        linkTable: s.wishlistsUserBagLnk,
        srcCol: "user_bag_id",
        dstCol: "wishlist_id",
        ordCol: "wishlist_ord",
      },
    },
  }),

  "user-data": makeEntity({
    key: "user-data",
    tableName: "user_datas",
    table: s.userDatas,
    relatedType: "api::user-data.user-data",
    attrs: {
      firstName: "first_name",
      lastName: "last_name",
      avatar: "avatar",
      authUserId: "auth_user_id",
      email: "email",
      password: "password",
      otp: "otp",
      otpExpiry: "otp_expiry",
      isEmailVerified: "is_email_verified",
      resetToken: "reset_token",
      resetTokenExpiry: "reset_token_expiry",
    },
    colToProp: {
      first_name: "firstName",
      last_name: "lastName",
      avatar: "avatar",
      auth_user_id: "authUserId",
      email: "email",
      password: "password",
      otp: "otp",
      otp_expiry: "otpExpiry",
      is_email_verified: "isEmailVerified",
      reset_token: "resetToken",
      reset_token_expiry: "resetTokenExpiry",
    },
    media: {},
    relations: {
      user_bag: {
        kind: "oneToOne",
        target: "user-bags",
        linkTable: s.userBagsUserDatumLnk,
        srcCol: "user_data_id",
        dstCol: "user_bag_id",
      },
      carts: {
        kind: "oneToMany",
        target: "carts",
        linkTable: s.cartsUserDatumLnk,
        srcCol: "user_data_id",
        dstCol: "cart_id",
        ordCol: "cart_ord",
      },
      customer_reviews: {
        kind: "manyToMany",
        target: "customer-reviews",
        linkTable: s.customerReviewsUserDataLnk,
        srcCol: "user_data_id",
        dstCol: "customer_review_id",
        ordCol: "customer_review_ord",
      },
      wishlists: {
        kind: "oneToMany",
        target: "wishlists",
        linkTable: s.wishlistsUserDatumLnk,
        srcCol: "user_data_id",
        dstCol: "wishlist_id",
        ordCol: "wishlist_ord",
      },
    },
  }),

  wishlists: makeEntity({
    key: "wishlists",
    tableName: "wishlists",
    table: s.wishlists,
    relatedType: "api::wishlist.wishlist",
    attrs: {
      sizes: "sizes",
      variantInfo: "variant_info",
    },
    colToProp: {
      sizes: "sizes",
      variant_info: "variantInfo",
    },
    media: {},
    relations: {
      product: {
        kind: "oneToOne",
        target: "products",
        linkTable: s.wishlistsProductLnk,
        srcCol: "wishlist_id",
        dstCol: "product_id",
      },
      product_variant: {
        kind: "oneToOne",
        target: "product-variants",
        linkTable: s.wishlistsProductVariantLnk,
        srcCol: "wishlist_id",
        dstCol: "product_variant_id",
      },
      user_bag: {
        kind: "manyToOne",
        target: "user-bags",
        linkTable: s.wishlistsUserBagLnk,
        srcCol: "wishlist_id",
        dstCol: "user_bag_id",
        ordCol: "wishlist_ord",
      },
      user_datum: {
        kind: "manyToOne",
        target: "user-data",
        linkTable: s.wishlistsUserDatumLnk,
        srcCol: "wishlist_id",
        dstCol: "user_data_id",
        ordCol: "wishlist_ord",
      },
    },
  }),

  global: makeEntity({
    key: "global",
    tableName: "globals",
    table: s.globals,
    relatedType: "api::global.global",
    singular: true,
    attrs: { siteName: "site_name", siteDescription: "site_description" },
    colToProp: { site_name: "siteName", site_description: "siteDescription" },
    media: { favicon: { multiple: false } },
    relations: {},
  }),

  about: makeEntity({
    key: "about",
    tableName: "abouts",
    table: s.abouts,
    relatedType: "api::about.about",
    singular: true,
    attrs: { title: "title" },
    colToProp: { title: "title" },
    media: {},
    relations: {},
  }),

  articles: makeEntity({
    key: "articles",
    tableName: "articles",
    table: s.articles,
    relatedType: "api::article.article",
    attrs: { title: "title", description: "description", slug: "slug" },
    colToProp: { title: "title", description: "description", slug: "slug" },
    media: { cover: { multiple: false } },
    relations: {},
  }),

  authors: makeEntity({
    key: "authors",
    tableName: "authors",
    table: s.authors,
    relatedType: "api::author.author",
    attrs: { name: "name", email: "email" },
    colToProp: { name: "name", email: "email" },
    media: { avatar: { multiple: false } },
    relations: {},
  }),

  blogs: makeEntity({
    key: "blogs",
    tableName: "blogs",
    table: s.blogs,
    relatedType: "api::blog.blog",
    attrs: { title: "title" },
    colToProp: { title: "title" },
    media: {},
    relations: {},
  }),

  "hero-colls": makeEntity({
    key: "hero-colls",
    tableName: "hero_colls",
    table: s.heroColls,
    relatedType: "api::hero-coll.hero-coll",
    attrs: { heading: "heading", subheading: "subheading", btnText: "btn_text" },
    colToProp: { heading: "heading", subheading: "subheading", btn_text: "btnText" },
    media: { videoSrc: { multiple: false } },
    relations: {},
  }),
};

// Friendly aliases for Strapi endpoints
export const ENTITY_ALIASES: Record<string, string> = {
  "user-datas": "user-data",
  "top-pick": "top-picks",
  "product": "products",
  "product-variant": "product-variants",
  "collection": "collections",
  "category": "categories",
  "cart": "carts",
  "user-bag": "user-bags",
  "coupon": "coupons",
  "customer-review": "customer-reviews",
  "shipping-rate": "shipping-rates",
  "hero-slide": "hero-slides",
  "offer": "offers",
  "instagram": "instagrams",
  "wishlist": "wishlists",
  "globals": "global",
  "abouts": "about",
};

export function resolveEntity(segment: string): EntityDef | null {
  const key = ENTITY_ALIASES[segment] || segment;
  return ENTITIES[key] || null;
}
