"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { X, Link2, ChevronLeft, ChevronRight, ChevronDown, ShoppingBag, Check, Sparkles, ShieldCheck, Truck, RefreshCw } from "lucide-react";
import { useAppSheetStore } from "@/store/useAppSheetStore";
import { useContextElement } from "@/context/Context";
import { fetchDataFromApi } from "@/utils/api";
import { PRODUCT_BY_DOCUMENT_ID_API } from "@/utils/urls";
import { getBestImageUrl } from "@/utils/imageUtils";
import { calculateDiscountedPricing } from "@/utils/productVariantUtils";
import { calculatePrice, getDualPriceDisplay } from "@/utils/currency";
import { calculateInStock } from "@/utils/stockUtils";

const DEFAULT_IMG = "/logo.png";
const DEFAULT_HOME_TITLE = "Traditional Alley - Authentic Nepali Fashion & Traditional Clothing";

function cleanColorLabel(raw) {
  if (!raw) return "";
  return String(raw)
    .trim()
    .replace(/\.(jpe?g|png|webp|gif|avif|svg)$/i, "")
    .replace(/[_-]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

const GENERIC_SWATCH_NAME_RE =
  /^(?:\d+|color|swatch|image|img|photo|file|media(?:\s+\d[\d\s\w]*)?)$/i;

function resolveSwatchLabel(colorMedia, fallbackTitle, parentTitle, defaultLabel = "Variant") {
  const alt = cleanColorLabel(colorMedia?.alternativeText);
  if (alt) return alt;

  const fileLabel = cleanColorLabel(colorMedia?.name);
  const cleanFallback = fallbackTitle ? String(fallbackTitle).trim() : "";
  const cleanParent = parentTitle ? String(parentTitle).trim().toLowerCase() : "";
  const fallbackUsable = cleanFallback && cleanFallback.toLowerCase() !== cleanParent;

  if (fileLabel && !GENERIC_SWATCH_NAME_RE.test(fileLabel)) {
    return fileLabel;
  }
  if (fallbackUsable) return cleanFallback;
  return fileLabel || cleanFallback || defaultLabel;
}

function normalizeDescription(input) {
  if (!input) return "";
  if (typeof input === "string") return input;
  if (Array.isArray(input)) {
    return input
      .map((block) => {
        if (typeof block === "string") return block;
        if (Array.isArray(block?.children)) {
          return block.children.map((c) => c?.text || "").join("");
        }
        return block?.text || "";
      })
      .filter(Boolean)
      .join("\n");
  }
  if (typeof input === "object") {
    return input.value || input.text || input.description || "";
  }
  return "";
}

function parseSizeOptions(sizeStocks, fallbackSizes) {
  try {
    if (sizeStocks) {
      const parsed = typeof sizeStocks === "string" ? JSON.parse(sizeStocks) : sizeStocks;
      if (Array.isArray(parsed) && parsed.length > 0) {
        return parsed.map((item, idx) => ({
          id: `sz-${item.size || idx}`,
          value: String(item.size || `Size ${idx + 1}`),
          quantity: Number(item.quantity ?? 0),
          disabled: Number(item.quantity ?? 0) <= 0,
        }));
      }
      if (parsed && typeof parsed === "object" && Object.keys(parsed).length > 0) {
        return Object.entries(parsed).map(([size, qty]) => {
          const n = typeof qty === "number" ? qty : Number(qty) || 0;
          return {
            id: `sz-${size}`,
            value: String(size),
            quantity: n,
            disabled: n <= 0,
          };
        });
      }
    }
  } catch {
    // ignore malformed size_stocks JSON
  }

  if (Array.isArray(fallbackSizes) && fallbackSizes.length > 0) {
    return fallbackSizes.map((s, idx) => {
      if (typeof s === "object" && s !== null) {
        const val = s.value || s.size || s.name || `Size ${idx + 1}`;
        const qty = s.quantity !== undefined ? Number(s.quantity) : 10;
        return {
          id: `sz-${val}-${idx}`,
          value: String(val),
          quantity: qty,
          disabled: Boolean(s.disabled) || qty <= 0,
        };
      }
      return {
        id: `sz-${String(s)}-${idx}`,
        value: String(s),
        quantity: 10,
        disabled: false,
      };
    });
  }

  return [];
}

function stripLeadingSymbols(text) {
  return String(text || "")
    .replace(/^[\p{Extended_Pictographic}\uFE0F\u200D•·▪▸\-–—\s]+/gu, "")
    .trim();
}

function parseDescriptionSections(input, productTitle = "") {
  const raw = normalizeDescription(input);
  if (!raw) return { intro: "", sections: [] };

  const normalizedTitle = String(productTitle || "")
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "");

  const lines = raw
    .split(/\r?\n/)
    .map((l) => stripLeadingSymbols(l))
    .filter(Boolean)
    .filter((l) => {
      const lower = l.toLowerCase().replace(/[:–—\-]+$/g, "").trim();
      if (lower === "product details" || lower === "description" || lower === "overview") {
        return false;
      }
      const norm = l.toLowerCase().replace(/[^a-z0-9]/g, "");
      if (normalizedTitle && norm && (norm === normalizedTitle || norm === `${normalizedTitle}details`)) {
        return false;
      }
      // Drop pure title-echo lines like "ZARI Brocade Corset – Traditional..." right before body? Keep informative lines.
      return true;
    });

  const SECTION_PATTERNS = [
    { key: "features", match: /^(design features?|design highlights?|highlights?|features?|details?|key features?)[:\s]*$/i, title: "Design Highlights" },
    { key: "why", match: /^(why you['’]ll love it|why we love it|highlights to love)[:\s]*$/i, title: "Why You’ll Love It" },
    { key: "fit", match: /^(size\s*&?\s*fit|fit\s*&?\s*sizing|measurements?|sizing)[:\s]*$/i, title: "Size & Fit" },
    { key: "care", match: /^(care|fabric\s*&?\s*care|wash care|garment care)[:\s]*$/i, title: "Fabric & Care" },
    { key: "occasion", match: /^(occasion|styling|perfect for)[:\s]*$/i, title: "Occasion" },
  ];

  const introParts = [];
  const sections = [];
  let current = null;

  for (const line of lines) {
    // Check inline "Occasion: Ideal for..." or "Care: Dry clean..."
    const inlineMatch = line.match(/^(occasion|fabric\s*&?\s*care|size\s*&?\s*fit|care)\s*[:–—-]\s*(.+)$/i);
    if (inlineMatch) {
      const headingRaw = inlineMatch[1].trim();
      const title = /^occasion$/i.test(headingRaw)
        ? "Occasion"
        : /^size/i.test(headingRaw)
        ? "Size & Fit"
        : "Fabric & Care";
      sections.push({
        id: `sec-${sections.length}`,
        title,
        items: [{ label: "", text: inlineMatch[2].trim() }],
      });
      current = null;
      continue;
    }

    const headerDef = SECTION_PATTERNS.find((p) => p.match.test(line));
    if (headerDef) {
      current = {
        id: `sec-${headerDef.key}-${sections.length}`,
        title: headerDef.title,
        items: [],
      };
      sections.push(current);
      continue;
    }

    // Split "Label – description" lines cleanly when inside a section, and merge hard-wrapped continuation lines
    if (current) {
      const pair = line.match(/^([^:–—]{2,34})\s*[–—:]\s+(.+)$/);
      if (pair) {
        current.items.push({ label: pair[1].trim(), text: pair[2].trim() });
      } else if (current.items.length > 0) {
        const prev = current.items[current.items.length - 1];
        const prevEndsOpen = !/[.!?]["'”’)]?$/.test(prev.text.trim());
        const startsContinuation = /^[a-z]/.test(line) || prevEndsOpen;
        if (startsContinuation) {
          prev.text = `${prev.text.trim()} ${line}`.replace(/\s+/g, " ");
        } else {
          current.items.push({ label: "", text: line });
        }
      } else {
        current.items.push({ label: "", text: line });
      }
    } else {
      introParts.push(line);
    }
  }

  // Merge fragmented intro lines created by manual line breaks inside Strapi rich-text paragraphs
  const joinedIntro = introParts
    .filter((l, i) => {
      // Drop short echoed subtitle like "Layla by Traditional Alley" if another longer intro line follows
      if (i === 0 && introParts.length > 1 && l.length < 48 && l.includes(":")) return false;
      return true;
    })
    .join(" ")
    .replace(/\s+/g, " ")
    .trim();

  // Keep sections that actually contain content
  const cleanSections = sections.filter((s) => s.items.length > 0);
  if (cleanSections.length === 0 && joinedIntro.length > 260) {
    return {
      intro: "",
      sections: [
        {
          id: "sec-details",
          title: "Product Details",
          items: [{ label: "", text: joinedIntro }],
        },
      ],
    };
  }

  return {
    intro: joinedIntro,
    sections: cleanSections,
  };
}

function getMainProductId(item) {
  if (!item) return null;
  if (item.parentProductId) return item.parentProductId;
  if (item.product?.documentId) return item.product.documentId;
  if (item.product?.id) return item.product.id;
  if (item.main_product?.documentId) return item.main_product.documentId;
  return item.documentId || item.id || null;
}

function buildOptionFromRawVariant(rawVariant, mainProduct) {
  const imgSrc = getBestImageUrl(rawVariant.imgSrc, "large") || getBestImageUrl(mainProduct?.imgSrc, "large") || DEFAULT_IMG;
  const imgHover = getBestImageUrl(rawVariant.imgHover, "large") || imgSrc;
  const gallery = Array.isArray(rawVariant.gallery)
    ? rawVariant.gallery
        .map((g) => getBestImageUrl(g, "large"))
        .filter(Boolean)
    : [];
  const rawPrice = mainProduct?.price || rawVariant.price || 0;
  const pricing = calculateDiscountedPricing(
    rawPrice,
    mainProduct?.discountPercentage,
    mainProduct?.oldPrice || rawVariant.oldPrice
  );
  const colorName = resolveSwatchLabel(
    rawVariant.color,
    rawVariant.design || rawVariant.title,
    mainProduct?.title,
    "Variant"
  );

  return {
    id: rawVariant.id || rawVariant.documentId,
    documentId: rawVariant.documentId,
    variantId: rawVariant.documentId,
    isCurrentProduct: false,
    title:
      rawVariant.title && String(rawVariant.title).trim() !== ""
        ? rawVariant.title
        : mainProduct?.title || "Product",
    colorName,
    colorSwatchUrl: getBestImageUrl(rawVariant.color, "thumbnail") || null,
    design: rawVariant.design || null,
    price: pricing.price,
    oldPrice: pricing.oldPrice,
    isOnSale: pricing.isOnSale,
    discountPercentage: pricing.discountPercentage,
    imgSrc,
    imgHover,
    gallery,
    sizes: rawVariant.sizes || mainProduct?.sizes || [],
    size_stocks: rawVariant.size_stocks || mainProduct?.size_stocks,
    quantity: rawVariant.quantity ?? mainProduct?.quantity ?? 0,
    isActive: rawVariant.isActive !== false,
    product_code: rawVariant.product_code || mainProduct?.product_code || null,
  };
}

export default function ProductSheet() {
  const { productSheet, closeProductSheet, openCart } = useAppSheetStore();
  const { open, product, initialColorIndex } = productSheet;
  const { addProductToCart, userCurrency, exchangeRate } = useContextElement();

  const [fullProduct, setFullProduct] = useState(null);
  const [variantOptions, setVariantOptions] = useState([]);
  const [selectedOptionIdx, setSelectedOptionIdx] = useState(0);
  const [selectedSize, setSelectedSize] = useState("");
  const [quantity, setQuantity] = useState(1);
  const [activeImgIdx, setActiveImgIdx] = useState(0);
  const [sizeError, setSizeError] = useState("");
  const [loadingDetails, setLoadingDetails] = useState(false);
  const [openDescSection, setOpenDescSection] = useState(null);
  const [isMobileViewport, setIsMobileViewport] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const trackedViewIdRef = useRef(null);
  const prevUrlRef = useRef(null);
  const prevTitleRef = useRef(null);
  const wasOpenRef = useRef(false);
  const copyTimerRef = useRef(null);
  const touchStartXRef = useRef(0);

  useEffect(() => {
    const updateViewport = () => {
      setIsMobileViewport(window.innerWidth < 768);
    };
    updateViewport();
    window.addEventListener("resize", updateViewport, { passive: true });
    return () => window.removeEventListener("resize", updateViewport);
  }, []);

  // Reset modal state and hydrate full product + variants from Strapi when opened
  useEffect(() => {
    if (!open || !product) {
      trackedViewIdRef.current = null;
      setFullProduct(null);
      setVariantOptions([]);
      setSelectedOptionIdx(0);
      setActiveImgIdx(0);
      return;
    }

    setFullProduct(product);
    setVariantOptions([]);
    setSelectedOptionIdx(0);
    setSelectedSize("");
    setQuantity(1);
    setActiveImgIdx(0);
    setSizeError("");
    setOpenDescSection(null);

    const mainId = getMainProductId(product);
    if (!mainId) return;

    let cancelled = false;
    setLoadingDetails(true);

    fetchDataFromApi(PRODUCT_BY_DOCUMENT_ID_API(mainId))
      .then((res) => {
        if (cancelled) return;
        const rawMain = res?.data?.[0];
        if (!rawMain) {
          setLoadingDetails(false);
          return;
        }

        const pricing = calculateDiscountedPricing(
          rawMain.price,
          rawMain.discountPercentage,
          rawMain.oldPrice
        );
        const mainImg = getBestImageUrl(rawMain.imgSrc, "large") || getBestImageUrl(product.imgSrc, "large") || DEFAULT_IMG;
        const mainHover = getBestImageUrl(rawMain.imgHover, "large") || mainImg;
        const mainGallery = Array.isArray(rawMain.gallery)
          ? rawMain.gallery.map((g) => getBestImageUrl(g, "large")).filter(Boolean)
          : [];

        const normalizedMain = {
          ...rawMain,
          id: rawMain.documentId || rawMain.id,
          documentId: rawMain.documentId,
          collection:
            rawMain.collection?.name ||
            rawMain.collection?.title ||
            (typeof rawMain.collection === "string" ? rawMain.collection : null),
          category:
            rawMain.collection?.category?.title ||
            rawMain.category?.title ||
            (typeof rawMain.category === "string" ? rawMain.category : null),
          price: pricing.price,
          oldPrice: pricing.oldPrice,
          isOnSale: pricing.isOnSale || rawMain.isOnSale === true,
          discountPercentage: pricing.discountPercentage,
          imgSrc: mainImg,
          imgHover: mainHover,
          gallery: mainGallery,
          isCurrentProduct: true,
          colorName:
            cleanColorLabel(
              rawMain.color?.alternativeText ||
                rawMain.color?.name ||
                (Array.isArray(rawMain.colors) && rawMain.colors[0]
                  ? typeof rawMain.colors[0] === "string"
                    ? rawMain.colors[0]
                    : rawMain.colors[0].name
                  : null)
            ) || "Classic",
          colorSwatchUrl: getBestImageUrl(rawMain.color, "thumbnail") || null,
        };

        setFullProduct(normalizedMain);

        const rawVariants = Array.isArray(rawMain.product_variants)
          ? rawMain.product_variants.filter((v) => v && v.isActive !== false)
          : [];

        const options = [
          normalizedMain,
          ...rawVariants.map((v) => buildOptionFromRawVariant(v, normalizedMain)),
        ];
        setVariantOptions(options);

        // Select matching variant if user tapped a variant card or a specific swatch
        const clickedVariantId =
          product.variantId ||
          (product.itemType === "variant" ? product.documentId : null) ||
          product.preferredVariantId ||
          null;
        const preferredTitle = product.preferredVariantTitle
          ? String(product.preferredVariantTitle).toLowerCase()
          : null;

        let initialIdx = 0;
        if (clickedVariantId) {
          const foundIdx = options.findIndex(
            (o) => o.documentId === clickedVariantId || o.variantId === clickedVariantId || o.id === clickedVariantId
          );
          if (foundIdx >= 0) initialIdx = foundIdx;
        } else if (preferredTitle) {
          const byTitle = options.findIndex(
            (o) =>
              String(o.title || "").toLowerCase().includes(preferredTitle) ||
              String(o.colorName || "").toLowerCase().includes(preferredTitle) ||
              String(o.design || "").toLowerCase().includes(preferredTitle)
          );
          if (byTitle >= 0) initialIdx = byTitle;
        } else if (typeof initialColorIndex === "number" && initialColorIndex > 0 && initialColorIndex < options.length) {
          initialIdx = initialColorIndex;
        }

        setSelectedOptionIdx(initialIdx);
        setLoadingDetails(false);
      })
      .catch(() => {
        if (!cancelled) setLoadingDetails(false);
      });

    return () => {
      cancelled = true;
    };
  }, [open, product, initialColorIndex]);

  // Body scroll lock & Escape key
  useEffect(() => {
    if (!open) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKeyDown = (e) => {
      if (e.key === "Escape") closeProductSheet();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [open, closeProductSheet]);

  const activeOption = useMemo(() => {
    if (variantOptions.length > 0 && variantOptions[selectedOptionIdx]) {
      return variantOptions[selectedOptionIdx];
    }
    return product || fullProduct || null;
  }, [variantOptions, selectedOptionIdx, fullProduct, product]);

  const requestedVariantId =
    product?.variantId ||
    (product?.itemType === "variant" ? product?.documentId : null) ||
    product?.preferredVariantId ||
    null;

  const hasPendingInitialSelection = Boolean(
    requestedVariantId ||
      product?.preferredVariantTitle ||
      (typeof initialColorIndex === "number" && initialColorIndex > 0)
  );
  const awaitingInitialVariant =
    loadingDetails && hasPendingInitialSelection && variantOptions.length === 0;

  const sheetMainId =
    fullProduct?.parentProductId ||
    fullProduct?.product?.documentId ||
    (fullProduct?.isCurrentProduct ? fullProduct.documentId : null) ||
    getMainProductId(product);

  const isNonMainVariantActive = Boolean(
    activeOption &&
      !activeOption.isCurrentProduct &&
      (activeOption.variantId ||
        (activeOption.documentId && sheetMainId && activeOption.documentId !== sheetMainId))
  );

  const activeVariantId = isNonMainVariantActive
    ? activeOption.variantId || activeOption.documentId || null
    : null;

  const targetProductPath = sheetMainId
    ? activeVariantId
      ? `/product-detail/${sheetMainId}?variant=${encodeURIComponent(activeVariantId)}`
      : `/product-detail/${sheetMainId}`
    : null;

  // Keep browser address bar synced to /product-detail/<id>[?variant=<vid>] with zero navigation
  // (no NextTopLoader flash), and restore the prior page URL when the sheet closes.
  useEffect(() => {
    if (typeof window === "undefined") return;

    if (open) {
      if (!wasOpenRef.current) {
        const current = window.location.pathname + window.location.search;
        const landedOnProductLink = window.location.pathname.startsWith("/product-detail/");
        prevUrlRef.current = landedOnProductLink ? "/" : current;
        prevTitleRef.current = landedOnProductLink
          ? DEFAULT_HOME_TITLE
          : document.title || DEFAULT_HOME_TITLE;
        wasOpenRef.current = true;
        setCopiedLink(false);
      }

      if (!awaitingInitialVariant && targetProductPath) {
        const current = window.location.pathname + window.location.search;
        if (current !== targetProductPath) {
          window.history.replaceState(window.history.state, "", targetProductPath);
        }
      }

      if (!awaitingInitialVariant) {
        const activeTitle = activeOption?.title || fullProduct?.title;
        if (activeTitle) {
          const nextTitle = `${activeTitle} | Traditional Alley`;
          if (document.title !== nextTitle) {
            document.title = nextTitle;
          }
        }
      }
      return;
    }

    if (wasOpenRef.current) {
      wasOpenRef.current = false;
      const restoreUrl = prevUrlRef.current;
      const restoreTitle = prevTitleRef.current;
      prevUrlRef.current = null;
      prevTitleRef.current = null;
      setCopiedLink(false);
      if (restoreUrl) {
        const current = window.location.pathname + window.location.search;
        if (current !== restoreUrl) {
          window.history.replaceState(window.history.state, "", restoreUrl);
        }
      }
      if (restoreTitle && document.title !== restoreTitle) {
        document.title = restoreTitle;
      }
    }
  }, [open, awaitingInitialVariant, targetProductPath, activeOption?.title, fullProduct?.title]);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current) {
        window.clearTimeout(copyTimerRef.current);
      }
    };
  }, []);

  const handleCopyProductLink = async () => {
    if (typeof window === "undefined") return;
    const shareUrl = targetProductPath
      ? `${window.location.origin}${targetProductPath}`
      : window.location.href;
    let copied = false;
    try {
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(shareUrl);
        copied = true;
      }
    } catch {
      copied = false;
    }
    if (!copied) {
      try {
        const ta = document.createElement("textarea");
        ta.value = shareUrl;
        ta.setAttribute("readonly", "");
        ta.style.position = "fixed";
        ta.style.opacity = "0";
        document.body.appendChild(ta);
        ta.select();
        copied = document.execCommand("copy");
        document.body.removeChild(ta);
      } catch {
        copied = false;
      }
    }
    if (copied) {
      setCopiedLink(true);
      if (copyTimerRef.current) window.clearTimeout(copyTimerRef.current);
      copyTimerRef.current = window.setTimeout(() => setCopiedLink(false), 2000);
    }
  };

  // Meta Pixel ViewContent + GA4 view_item (preserves Details1.jsx tracking inside single-page sheet)
  useEffect(() => {
    if (!open || !activeOption || awaitingInitialVariant) return;
    const currentId =
      !activeOption.isCurrentProduct && activeOption.variantId
        ? activeOption.variantId
        : activeOption.documentId || activeOption.id;
    if (!currentId || trackedViewIdRef.current === currentId) return;

    const activeCurrency = userCurrency || "NPR";
    const priceVal = calculatePrice(
      parseFloat(activeOption.price) || 0,
      activeCurrency,
      exchangeRate
    ).price;
    const titleVal = activeOption.title || fullProduct?.title || "Product";

    if (typeof window !== "undefined") {
      if (window.fbq) {
        window.fbq("track", "ViewContent", {
          content_name: titleVal,
          content_ids: [currentId],
          content_type: "product",
          value: priceVal,
          currency: activeCurrency,
        });
      }
      if (window.dataLayer) {
        window.dataLayer.push({
          event: "view_item",
          ecommerce: {
            currency: activeCurrency,
            value: priceVal,
            items: [
              {
                item_id: currentId,
                item_name: titleVal,
                price: priceVal,
                quantity: 1,
              },
            ],
          },
        });
      }
    }
    trackedViewIdRef.current = currentId;
  }, [open, activeOption, awaitingInitialVariant, fullProduct?.title, userCurrency, exchangeRate]);

  const galleryImages = useMemo(() => {
    if (!activeOption) return [DEFAULT_IMG];
    const candidates = [
      getBestImageUrl(activeOption.imgSrc, "large"),
      getBestImageUrl(activeOption.imgHover, "large"),
      ...(Array.isArray(activeOption.gallery)
        ? activeOption.gallery.map((g) => (typeof g === "string" ? g : g?.url || getBestImageUrl(g, "large")))
        : []),
    ].filter((u) => u && u !== DEFAULT_IMG);

    const unique = Array.from(new Set(candidates));
    return unique.length > 0 ? unique : [DEFAULT_IMG];
  }, [activeOption]);

  useEffect(() => {
    setActiveImgIdx(0);
    setSelectedSize("");
    setSizeError("");
  }, [selectedOptionIdx]);

  const sizes = useMemo(() => {
    if (!activeOption) return [];
    return parseSizeOptions(
      activeOption.size_stocks ?? fullProduct?.size_stocks,
      activeOption.sizes ?? fullProduct?.sizes
    );
  }, [activeOption, fullProduct?.size_stocks, fullProduct?.sizes]);

  useEffect(() => {
    if (sizes.length === 1 && !sizes[0].disabled && !selectedSize) {
      setSelectedSize(sizes[0].value);
    }
  }, [sizes, selectedSize]);

  const inStock = useMemo(() => {
    if (!activeOption) return true;
    if (sizes.length > 0) return sizes.some((s) => !s.disabled);
    return calculateInStock(activeOption);
  }, [activeOption, sizes]);

  const selectedSizeInfo = useMemo(() => {
    return sizes.find((s) => s.value === selectedSize) || null;
  }, [sizes, selectedSize]);

  const priceDisplay = useMemo(() => {
    if (!activeOption) return null;
    const curr = getDualPriceDisplay(activeOption.price || 0, userCurrency || "NPR", exchangeRate);
    const old = activeOption.oldPrice
      ? getDualPriceDisplay(activeOption.oldPrice, userCurrency || "NPR", exchangeRate)
      : null;
    return { curr, old };
  }, [activeOption, userCurrency, exchangeRate]);

  const descriptionData = useMemo(() => {
    return parseDescriptionSections(
      activeOption?.description || fullProduct?.description || product?.description,
      activeOption?.title || fullProduct?.title || product?.title
    );
  }, [
    activeOption?.description,
    fullProduct?.description,
    product?.description,
    activeOption?.title,
    fullProduct?.title,
    product?.title,
  ]);

  const handleAddToBag = () => {
    if (!activeOption) return;
    if (sizes.length > 0 && !selectedSize) {
      setSizeError("Choose a size first");
      return;
    }

    const mainTarget = fullProduct || product;
    const baseId = mainTarget.documentId || mainTarget.id;
    const isVariant =
      !activeOption.isCurrentProduct &&
      (activeOption.variantId || (activeOption.documentId && activeOption.documentId !== baseId));

    let uniqueCartId;
    let variantInfo = null;

    if (isVariant) {
      const variantDocId = activeOption.variantId || activeOption.documentId || activeOption.id;
      const baseVariantId = `${baseId}-variant-${variantDocId}`;
      uniqueCartId = selectedSize ? `${baseVariantId}-size-${selectedSize}` : baseVariantId;
      variantInfo = {
        id: activeOption.id,
        documentId: variantDocId,
        variantId: variantDocId,
        isVariant: true,
        color: activeOption.colorName,
        imgSrc: activeOption.imgSrc,
        imgHover: activeOption.imgHover,
        title: activeOption.title || mainTarget.title,
        price: activeOption.price || mainTarget.price,
        oldPrice: activeOption.oldPrice,
        sizes: activeOption.sizes,
        gallery: activeOption.gallery,
        product_code: activeOption.product_code,
      };
    } else {
      uniqueCartId = selectedSize ? `${baseId}-size-${selectedSize}` : baseId;
    }

    closeProductSheet();
    addProductToCart(uniqueCartId, quantity, true, variantInfo, selectedSize || null, mainTarget);
    openCart("bag");
  };

  return (
    <AnimatePresence>
      {open && activeOption && (
        <>
          <motion.div
            key="product-sheet-backdrop"
            className="ta-sheet-backdrop"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.25 }}
            onClick={closeProductSheet}
          />

          <motion.div
            key="product-sheet-dialog"
            role="dialog"
            aria-modal="true"
            aria-label={activeOption.title || "Product Details"}
            className="ta-product-sheet"
            initial={isMobileViewport ? { y: "100%" } : { opacity: 0, scale: 0.96, y: 20 }}
            animate={isMobileViewport ? { y: 0 } : { opacity: 1, scale: 1, y: 0 }}
            exit={isMobileViewport ? { y: "100%" } : { opacity: 0, scale: 0.96, y: 16 }}
            transition={{ type: "spring", stiffness: 330, damping: 32 }}
            drag={isMobileViewport ? "y" : false}
            dragConstraints={{ top: 0, bottom: 0 }}
            dragElastic={{ top: 0, bottom: 0.4 }}
            onDragEnd={(_, info) => {
              if (info.offset.y > 110 || info.velocity.y > 500) {
                closeProductSheet();
              }
            }}
          >
            <div className="ta-sheet-drag-handle-wrap d-md-none">
              <div className="ta-sheet-drag-handle" />
            </div>

            <div className="ta-product-sheet-actions">
              <button
                type="button"
                onClick={handleCopyProductLink}
                aria-label={copiedLink ? "Link copied" : "Copy product link"}
                title={copiedLink ? "Copied!" : "Copy link for Instagram Story / share"}
                className={`ta-product-sheet-close ta-product-sheet-copy ${copiedLink ? "is-copied" : ""}`}
              >
                {copiedLink ? <Check size={16} /> : <Link2 size={16} />}
                {copiedLink && <span className="ta-product-sheet-copy-label">Copied</span>}
              </button>
              <button
                type="button"
                onClick={closeProductSheet}
                aria-label="Close product details"
                className="ta-product-sheet-close"
              >
                <X size={18} />
              </button>
            </div>

            <div className="ta-product-sheet-scroll">
              <div className="ta-product-sheet-grid">
                {/* Swipeable Gallery */}
                <div
                  className="ta-product-sheet-gallery"
                  onTouchStart={(e) => {
                    touchStartXRef.current = e.touches[0].clientX;
                  }}
                  onTouchEnd={(e) => {
                    const diff = e.changedTouches[0].clientX - touchStartXRef.current;
                    if (Math.abs(diff) > 36 && galleryImages.length > 1) {
                      setActiveImgIdx((prev) =>
                        diff < 0
                          ? (prev + 1) % galleryImages.length
                          : (prev - 1 + galleryImages.length) % galleryImages.length
                      );
                    }
                  }}
                >
                  {galleryImages[activeImgIdx] === DEFAULT_IMG && loadingDetails ? (
                    <div
                      style={{
                        width: "100%",
                        height: "100%",
                        background: "linear-gradient(120deg, #efeae0 25%, #f7f3eb 50%, #efeae0 75%)",
                      }}
                    />
                  ) : (
                    <img
                      src={galleryImages[activeImgIdx] || DEFAULT_IMG}
                      alt={activeOption.title || "Product photo"}
                      style={{
                        width: "100%",
                        height: "100%",
                        objectFit: galleryImages[activeImgIdx] === DEFAULT_IMG ? "contain" : "cover",
                        objectPosition: galleryImages[activeImgIdx] === DEFAULT_IMG ? "center" : "center top",
                        padding: galleryImages[activeImgIdx] === DEFAULT_IMG ? "32px" : 0,
                        display: "block",
                      }}
                      onError={(e) => {
                        e.currentTarget.src = DEFAULT_IMG;
                      }}
                    />
                  )}

                  {galleryImages.length > 1 && (
                    <>
                      <button
                        type="button"
                        aria-label="Previous photo"
                        className="ta-gallery-nav-btn ta-gallery-nav-btn--prev"
                        onClick={() =>
                          setActiveImgIdx((prev) => (prev - 1 + galleryImages.length) % galleryImages.length)
                        }
                      >
                        <ChevronLeft size={18} />
                      </button>
                      <button
                        type="button"
                        aria-label="Next photo"
                        className="ta-gallery-nav-btn ta-gallery-nav-btn--next"
                        onClick={() => setActiveImgIdx((prev) => (prev + 1) % galleryImages.length)}
                      >
                        <ChevronRight size={18} />
                      </button>

                      <div
                        style={{
                          position: "absolute",
                          bottom: "12px",
                          left: "50%",
                          transform: "translateX(-50%)",
                          display: "flex",
                          gap: "6px",
                          padding: "5px 10px",
                          borderRadius: "9999px",
                          background: "rgba(20, 17, 15, 0.45)",
                          backdropFilter: "blur(6px)",
                        }}
                      >
                        {galleryImages.map((_, idx) => (
                          <button
                            key={idx}
                            type="button"
                            aria-label={`View image ${idx + 1}`}
                            className={`ta-gallery-dot ${activeImgIdx === idx ? "is-active" : ""}`}
                            onClick={() => setActiveImgIdx(idx)}
                          />
                        ))}
                      </div>
                    </>
                  )}
                </div>

                {/* Details Column (5174 QuickView layout, NO wishlist) */}
                <div className="ta-product-sheet-body">
                  <div>
                    <div
                      style={{
                        fontSize: "11px",
                        fontWeight: 600,
                        letterSpacing: "0.2em",
                        textTransform: "uppercase",
                        color: "#8b1e24",
                        marginBottom: "6px",
                      }}
                    >
                      {(typeof activeOption?.collection === "string"
                        ? activeOption.collection
                        : activeOption?.collection?.name || activeOption?.collection?.title) ||
                        (typeof fullProduct?.collection === "string"
                          ? fullProduct.collection
                          : fullProduct?.collection?.name || fullProduct?.collection?.title) ||
                        "Traditional Alley Atelier"}
                    </div>
                    <h2
                      style={{
                        fontSize: "clamp(22px, 3vw, 28px)",
                        fontWeight: 600,
                        lineHeight: 1.18,
                        margin: "0 0 8px",
                        color: "#14110f",
                      }}
                    >
                      {activeOption.title || fullProduct?.title}
                    </h2>

                    {priceDisplay && (
                      <div style={{ display: "flex", alignItems: "baseline", gap: "10px", flexWrap: "wrap" }}>
                        <span style={{ fontSize: "20px", fontWeight: 700, color: "#14110f" }}>
                          {priceDisplay.curr.primary.formatted}
                        </span>
                        {priceDisplay.old && (
                          <span
                            style={{
                              fontSize: "14px",
                              color: "#7a7268",
                              textDecoration: "line-through",
                            }}
                          >
                            {priceDisplay.old.primary.formatted}
                          </span>
                        )}
                        {activeOption.discountPercentage && (
                          <span
                            style={{
                              fontSize: "11px",
                              fontWeight: 700,
                              padding: "2px 8px",
                              borderRadius: "9999px",
                              background: "#fef2f2",
                              color: "#8b1e24",
                            }}
                          >
                            -{activeOption.discountPercentage}%
                          </span>
                        )}
                      </div>
                    )}
                  </div>

                  {/* Variant / Color Selector */}
                  {variantOptions.length > 1 && (
                    <div>
                      <div
                        style={{
                          fontSize: "12px",
                          fontWeight: 600,
                          letterSpacing: "0.1em",
                          textTransform: "uppercase",
                          color: "#5b534b",
                          marginBottom: "8px",
                        }}
                      >
                        Edition / Color:{" "}
                        <span style={{ color: "#14110f" }}>
                          {cleanColorLabel(activeOption.colorName || activeOption.design || activeOption.title)}
                        </span>
                      </div>
                      <div style={{ display: "flex", flexWrap: "wrap", gap: "8px" }}>
                        {variantOptions.map((opt, idx) => {
                          const isSelected = idx === selectedOptionIdx;
                          return (
                            <button
                              key={opt.documentId || opt.id || idx}
                              type="button"
                              onClick={() => setSelectedOptionIdx(idx)}
                              style={{
                                display: "inline-flex",
                                alignItems: "center",
                                gap: "7px",
                                padding: "6px 12px",
                                borderRadius: "9999px",
                                border: isSelected
                                  ? "1.5px solid #14110f"
                                  : "1px solid rgba(20, 17, 15, 0.16)",
                                background: isSelected ? "#14110f" : "#ffffff",
                                color: isSelected ? "#fbf9f4" : "#14110f",
                                fontSize: "12px",
                                fontWeight: 500,
                                cursor: "pointer",
                              }}
                            >
                              {(opt.colorSwatchUrl || opt.imgSrc) && (
                                <img
                                  src={opt.colorSwatchUrl || opt.imgSrc}
                                  alt={opt.colorName || "Variant"}
                                  style={{
                                    width: "18px",
                                    height: "18px",
                                    borderRadius: "9999px",
                                    objectFit: "cover",
                                  }}
                                />
                              )}
                              <span>{cleanColorLabel(opt.colorName) || `Option ${idx + 1}`}</span>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {/* Size Selector */}
                  {sizes.length > 0 && (
                    <div>
                      <div
                        style={{
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "space-between",
                          marginBottom: "8px",
                        }}
                      >
                        <span
                          style={{
                            fontSize: "12px",
                            fontWeight: 600,
                            letterSpacing: "0.1em",
                            textTransform: "uppercase",
                            color: "#5b534b",
                          }}
                        >
                          Size {selectedSize ? `: ${selectedSize}` : ""}
                        </span>
                        {selectedSizeInfo && (
                          <span
                            style={{
                              fontSize: "12px",
                              fontWeight: 500,
                              color: selectedSizeInfo.quantity <= 5 ? "#b45309" : "#15803d",
                            }}
                          >
                            {selectedSizeInfo.quantity <= 5
                              ? `Only ${selectedSizeInfo.quantity} left`
                              : `${selectedSizeInfo.quantity} in stock`}
                          </span>
                        )}
                      </div>
                      <div className="ta-size-grid">
                        {sizes.map((s) => (
                          <button
                            key={s.id}
                            type="button"
                            disabled={s.disabled}
                            onClick={() => {
                              setSelectedSize(s.value);
                              setSizeError("");
                            }}
                            className={`ta-size-pill ${selectedSize === s.value ? "is-selected" : ""} ${
                              s.disabled ? "is-soldout" : ""
                            }`}
                          >
                            {s.value}
                          </button>
                        ))}
                      </div>
                      {sizeError && (
                        <div style={{ color: "#8b1e24", fontSize: "12px", marginTop: "6px", fontWeight: 500 }}>
                          {sizeError}
                        </div>
                      )}
                    </div>
                  )}

                  {/* Quantity + Primary Add to Bag CTA (NO Wishlist) */}
                  <div style={{ display: "flex", alignItems: "center", gap: "10px", marginTop: "4px" }}>
                    <div
                      style={{
                        display: "inline-flex",
                        alignItems: "center",
                        height: "48px",
                        borderRadius: "9999px",
                        border: "1px solid rgba(20, 17, 15, 0.16)",
                        background: "#ffffff",
                        padding: "0 6px",
                        flexShrink: 0,
                      }}
                    >
                      <button
                        type="button"
                        aria-label="Decrease quantity"
                        className="ta-qty-btn"
                        onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                      >
                        -
                      </button>
                      <span
                        style={{
                          minWidth: "24px",
                          textAlign: "center",
                          fontSize: "14px",
                          fontWeight: 600,
                        }}
                      >
                        {quantity}
                      </span>
                      <button
                        type="button"
                        aria-label="Increase quantity"
                        className="ta-qty-btn"
                        onClick={() => setQuantity((q) => q + 1)}
                      >
                        +
                      </button>
                    </div>

                    <button
                      type="button"
                      className="ta-cta-btn"
                      disabled={!inStock || (sizes.length > 0 && !selectedSize)}
                      onClick={handleAddToBag}
                    >
                      <ShoppingBag size={16} />
                      <span>
                        {!inStock
                          ? "Sold Out"
                          : sizes.length > 0 && !selectedSize
                          ? "Choose size first"
                          : loadingDetails
                          ? "Add to bag"
                          : "Add to bag"}
                      </span>
                    </button>
                  </div>

                  {/* Refined Editorial Product Description & Accordions */}
                  {(descriptionData.intro || descriptionData.sections.length > 0) && (
                    <div
                      style={{
                        display: "flex",
                        flexDirection: "column",
                        gap: "12px",
                        paddingTop: "14px",
                        borderTop: "1px solid rgba(20, 17, 15, 0.1)",
                      }}
                    >
                      {descriptionData.intro && (
                        <p
                          style={{
                            fontSize: "13.5px",
                            lineHeight: 1.65,
                            color: "#4a433c",
                            margin: 0,
                            paddingLeft: "12px",
                            borderLeft: "2px solid rgba(139, 30, 36, 0.35)",
                          }}
                        >
                          {descriptionData.intro}
                        </p>
                      )}

                      {descriptionData.sections.length > 0 && (
                        <div
                          style={{
                            display: "flex",
                            flexDirection: "column",
                            borderTop: "1px solid rgba(20, 17, 15, 0.08)",
                          }}
                        >
                          {descriptionData.sections.map((section) => {
                            const isExpanded = openDescSection === section.id;
                            return (
                              <div
                                key={section.id}
                                style={{
                                  borderBottom: "1px solid rgba(20, 17, 15, 0.08)",
                                }}
                              >
                                <button
                                  type="button"
                                  aria-expanded={isExpanded}
                                  onClick={() =>
                                    setOpenDescSection(isExpanded ? null : section.id)
                                  }
                                  style={{
                                    width: "100%",
                                    display: "flex",
                                    alignItems: "center",
                                    justifyContent: "space-between",
                                    padding: "12px 2px",
                                    border: 0,
                                    background: "transparent",
                                    color: "#14110f",
                                    fontSize: "12px",
                                    fontWeight: 600,
                                    letterSpacing: "0.14em",
                                    textTransform: "uppercase",
                                    cursor: "pointer",
                                    textAlign: "left",
                                  }}
                                >
                                  <span>{section.title}</span>
                                  <ChevronDown
                                    size={15}
                                    style={{
                                      color: "#7a7268",
                                      transform: isExpanded ? "rotate(180deg)" : "rotate(0deg)",
                                      transition: "transform 0.2s ease",
                                      flexShrink: 0,
                                    }}
                                  />
                                </button>
                                <AnimatePresence initial={false}>
                                  {isExpanded && (
                                    <motion.div
                                      initial={{ height: 0, opacity: 0 }}
                                      animate={{ height: "auto", opacity: 1 }}
                                      exit={{ height: 0, opacity: 0 }}
                                      transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
                                      style={{ overflow: "hidden" }}
                                    >
                                      <ul
                                        style={{
                                          margin: "0 0 14px",
                                          padding: "0 0 0 16px",
                                          display: "flex",
                                          flexDirection: "column",
                                          gap: "8px",
                                          fontSize: "13px",
                                          lineHeight: 1.55,
                                          color: "#4a433c",
                                          listStyle: "disc",
                                        }}
                                      >
                                        {section.items.map((item, idx) => (
                                          <li key={idx}>
                                            {item.label ? (
                                              <>
                                                <strong style={{ color: "#14110f", fontWeight: 600 }}>
                                                  {item.label}:
                                                </strong>{" "}
                                                {item.text}
                                              </>
                                            ) : (
                                              item.text
                                            )}
                                          </li>
                                        ))}
                                      </ul>
                                    </motion.div>
                                  )}
                                </AnimatePresence>
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  )}

                  {/* 5174 Trust Bullets */}
                  <div
                    style={{
                      display: "grid",
                      gridTemplateColumns: "1fr",
                      gap: "9px",
                      paddingTop: "14px",
                      borderTop: "1px solid rgba(20, 17, 15, 0.1)",
                      fontSize: "13px",
                      color: "#4a433c",
                    }}
                  >
                    <div style={{ display: "flex", alignItems: "center", gap: "9px" }}>
                      <Sparkles size={15} color="#8b1e24" />
                      <span>Handcrafted in Nepal with heirloom brocade &amp; finish</span>
                    </div>
                    <div style={{ display: "flex", alignItems: "center", gap: "9px" }}>
                      <Check size={15} color="#8b1e24" />
                      <span>Personalized sizing support from our Kathmandu atelier</span>
                    </div>
                    <div style={{ display: "flex", alignItems: "center", gap: "9px" }}>
                      <Truck size={15} color="#8b1e24" />
                      <span>Ships across Nepal via NCM &amp; worldwide via DHL Express</span>
                    </div>
                    <div style={{ display: "flex", alignItems: "center", gap: "9px" }}>
                      <RefreshCw size={15} color="#8b1e24" />
                      <span>Hassle-free exchanges within 12 days</span>
                    </div>
                    <div style={{ display: "flex", alignItems: "center", gap: "9px" }}>
                      <ShieldCheck size={15} color="#8b1e24" />
                      <span>10% off first online order with welcome offer</span>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
}

