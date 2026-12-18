"use client";
import React, { useEffect, useMemo, useState, useRef } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import CountdownTimer from "../common/Countdown";
import PriceDisplay from "../common/PriceDisplay";
import { useContextElement } from "@/context/Context";
import { getBestImageUrl } from "@/utils/imageUtils";
import { calculateInStock } from "@/utils/stockUtils";

// Default placeholder image
const DEFAULT_IMAGE = '/logo.png';


export default function ProductCard1({ product, gridClass = "", index = 0 }) {
  const router = useRouter();

  // Memoize safeProduct so clicking flip button does not reset state on re-render
  const safeProduct = useMemo(() => {
    const resolvedImgSrc = getBestImageUrl(product?.imgSrc, "small") || DEFAULT_IMAGE;
    const resolvedImgHover =
      getBestImageUrl(product?.imgHover, "small") || resolvedImgSrc || DEFAULT_IMAGE;
    const rawColors = Array.isArray(product?.colors)
      ? product.colors.map((color) =>
          typeof color === "string"
            ? {
                name: color,
                bgColor: `bg-${color.toLowerCase().replace(/\s+/g, "-")}`,
                imgSrc: resolvedImgSrc,
              }
            : color
        )
      : [];

    return {
      ...product,
      imgSrc: resolvedImgSrc,
      imgHover: resolvedImgHover,
      colors: rawColors,
    };
  }, [product]);

  // Parse size_stocks data for size selection
  const parseSizeStocks = (sizeStocks) => {
    if (!sizeStocks) return [];

    try {
      let parsedData;
      if (typeof sizeStocks === 'string') {
        parsedData = JSON.parse(sizeStocks);
      } else {
        parsedData = sizeStocks;
      }

      if (typeof parsedData === 'object' && !Array.isArray(parsedData)) {
        // Format: {"S": 10, "M": 5, "L": 0, ...}
        return Object.entries(parsedData).map(([size, quantity]) => ({
          id: `values-${size.toLowerCase()}`,
          value: size,
          quantity: typeof quantity === 'number' ? quantity : 0,
          disabled: (typeof quantity === 'number' ? quantity : 0) === 0
        }));
      }
    } catch (error) {
      console.error('Error parsing size_stocks:', error);
    }

    return [];
  };

  const availableSizes = parseSizeStocks(safeProduct.size_stocks);
  const hasAvailableSizes = availableSizes.length > 0;

  // Calculate if product is in stock based on size_stocks
  const isInStock = calculateInStock(safeProduct);

  // Double-check that imgSrc and imgHover are valid strings and not empty
  if (!safeProduct.imgSrc || safeProduct.imgSrc === "") {
    safeProduct.imgSrc = DEFAULT_IMAGE;
  }

  if (!safeProduct.imgHover || safeProduct.imgHover === "") {
    safeProduct.imgHover = safeProduct.imgSrc || DEFAULT_IMAGE;
  }

  // Calculate discount percentage with validation
  const discountPercentage = (() => {
    const price = parseFloat(safeProduct.price);
    const oldPrice = parseFloat(safeProduct.oldPrice);

    if (!price || !oldPrice || isNaN(price) || isNaN(oldPrice) || oldPrice <= 0) {
      return "25";
    }

    const percentage = ((oldPrice - price) / oldPrice * 100);

    if (isNaN(percentage) || !isFinite(percentage)) {
      return "25";
    }

    return percentage.toFixed(2);
  })();

  // Colors normalized inside useMemo above
  void 0;

  const [currentImage, setCurrentImage] = useState(safeProduct.imgSrc);
  // 0 = auto (front by default, flips on desktop hover), 1 = forced back, 2 = forced front
  const [mobileActiveIndex, setMobileActiveIndex] = useState(0);
  const touchStartX = useRef(0);
  const touchStartY = useRef(0);
  const isSwiping = useRef(false);

  const hasHoverImage = Boolean(
    safeProduct.imgHover &&
    safeProduct.imgHover !== "" &&
    safeProduct.imgHover !== DEFAULT_IMAGE &&
    safeProduct.imgHover !== safeProduct.imgSrc
  );
  const [inView, setInView] = useState(false);
  const [showSizeSelection, setShowSizeSelection] = useState(false);
  const [selectedSize, setSelectedSize] = useState('');
  const [isMobile, setIsMobile] = useState(false);
  const cardRef = useRef(null);

  const {
    addToCompareItem,
    isAddedtoCompareItem,

    addProductToCart,
    isAddedToCartProducts,
    isProductSizeInCart,
    user
  } = useContextElement();

  useEffect(() => {
    setCurrentImage(safeProduct.imgSrc || DEFAULT_IMAGE);
    setMobileActiveIndex(0);
  }, [safeProduct.imgSrc, product?.id, product?.documentId]);

  const handleTouchStart = (e) => {
    if (!hasHoverImage) return;
    touchStartX.current = e.touches[0].clientX;
    touchStartY.current = e.touches[0].clientY;
    isSwiping.current = false;
  };

  const handleTouchMove = (e) => {
    if (!hasHoverImage) return;
    const currentX = e.touches[0].clientX;
    const currentY = e.touches[0].clientY;
    const diffX = currentX - touchStartX.current;
    const diffY = currentY - touchStartY.current;

    // Detect horizontal swipe intent (horizontal distance > vertical distance and > 10px)
    if (Math.abs(diffX) > Math.abs(diffY) && Math.abs(diffX) > 10) {
      isSwiping.current = true;
    }
  };

  const handleTouchEnd = (e) => {
    if (!hasHoverImage) return;
    if (!isSwiping.current) return;

    const touchEndX = e.changedTouches[0].clientX;
    const touchEndY = e.changedTouches[0].clientY;
    const diffX = touchEndX - touchStartX.current;
    const diffY = touchEndY - touchStartY.current;

    if (Math.abs(diffX) > 30 && Math.abs(diffX) > Math.abs(diffY)) {
      if (diffX < 0) {
        // Swiped left -> show hover/second image
        setMobileActiveIndex(1);
      } else {
        // Swiped right -> show main/first image
        setMobileActiveIndex(0);
      }
      isSwiping.current = true;
      setTimeout(() => {
        isSwiping.current = false;
      }, 150);
    } else {
      isSwiping.current = false;
    }
  };

  const handleLinkClick = (e) => {
    if (isSwiping.current) {
      e.preventDefault();
      e.stopPropagation();
      isSwiping.current = false;
    }
  };

  useEffect(() => {
    // Detect mobile viewport
    const checkMobile = () => {
      if (typeof window !== 'undefined') {
        setIsMobile(window.innerWidth <= 768);
      }
    };
    checkMobile();
    if (typeof window !== 'undefined') {
      window.addEventListener('resize', checkMobile, { passive: true });
    }
    return () => {
      if (typeof window !== 'undefined') {
        window.removeEventListener('resize', checkMobile);
      }
    };
  }, []);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const observer = new window.IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            setInView(true);
            observer.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.2 }
    );
    if (cardRef.current) observer.observe(cardRef.current);
    return () => {
      if (cardRef.current) observer.unobserve(cardRef.current);
    };
  }, []);



  // Helper function to get main product ID from variant product
  const getMainProductId = (product) => {
    if (!product) return null;

    // First, check if this product has a main product reference (for variants)
    // Variant products should have a 'product' field that references the main product
    if (product.product && (product.product.documentId || product.product.id)) {
      return product.product.documentId || product.product.id;
    }

    // Check if this product has a main_product field (alternative structure)
    if (product.main_product && (product.main_product.documentId || product.main_product.id)) {
      return product.main_product.documentId || product.main_product.id;
    }

    // Fallback: check if this is a variant product by looking for variant patterns in ID
    const productId = product.documentId || product.id;
    if (!productId) return null;

    // Ensure productId is a string before calling .includes()
    const productIdStr = String(productId);

    if (productIdStr.includes('-variant-') || productIdStr.includes('variant')) {
      // Try to extract main product ID from variant ID patterns
      const parts = productIdStr.split('-variant-');
      if (parts.length > 1) {
        return parts[0]; // Return the part before '-variant-'
      }
    }

    // Check if this is a variant by checking the title contains '(Variant)'
    if (product.title && product.title.includes('(Variant)')) {
      console.log('🔍 Found variant by title, but no main product reference:', {
        variantId: productId,
        title: product.title
      });
      // This is a variant but we can't determine main product ID
      // Return the current ID as fallback
    }

    // If no variant pattern found, this is likely the main product
    return productId;
  };

  const handleCartClick = () => {
    // Get current product ID and main product ID for variant detection
    const currentProductId = safeProduct.documentId || safeProduct.id;
    const mainProductId = getMainProductId(safeProduct);
    const isVariant = mainProductId !== currentProductId;

    // Create unique cart ID using consistent pattern like Details1
    let uniqueCartId;
    let variantInfo = null;

    if (isVariant) {
      // For variants: use main product ID + variant ID pattern
      const baseVariantId = `${mainProductId}-variant-${currentProductId}`;
      uniqueCartId = hasAvailableSizes && selectedSize ? `${baseVariantId}-size-${selectedSize}` : baseVariantId;

      // Create variant info matching Details1 structure
      variantInfo = {
        id: currentProductId, // Use variant's documentId as the variant identifier
        documentId: currentProductId,
        variantId: currentProductId, // Add variantId for checkout matching
        title: safeProduct.title,
        imgSrc: safeProduct.imgSrc,
        imgSrcObject: safeProduct.imgSrc, // Preserve original image object
        isVariant: true, // Add this flag so cart modal can identify variants
        product_code: safeProduct.product_code // Include variant's product code
      };

      console.log('🛒 Adding variant to cart:', {
        uniqueCartId,
        isVariant,
        variantInfo,
        selectedSize
      });
    } else {
      // For main products: use documentId for consistency
      uniqueCartId = hasAvailableSizes && selectedSize ? `${currentProductId}-size-${selectedSize}` : currentProductId;

      console.log('🛒 Adding main product to cart:', {
        uniqueCartId,
        isVariant: false,
        selectedSize
      });
    }

    addProductToCart(uniqueCartId, 1, true, variantInfo, selectedSize, safeProduct);
  };

  const handleCompareClick = (id) => {
    addToCompareItem(id);
  };

  const openProductSheetModal = () => {
    if (isSwiping.current) {
      isSwiping.current = false;
      return;
    }
    import("@/store/useAppSheetStore").then(({ useAppSheetStore }) => {
      useAppSheetStore.getState().openProductSheet(safeProduct, 0);
    });
  };

  const COLOR_MAP = {
    red: "#9e1b24",
    crimson: "#b22234",
    garnet: "#8b1e24",
    maroon: "#6d1822",
    green: "#1e4d3b",
    forest: "#1c3d2d",
    emerald: "#1b5e3f",
    pink: "#e295aa",
    blush: "#e5a3b3",
    gold: "#c9a34e",
    black: "#181818",
    white: "#f7f4ee",
    ivory: "#f4efe4",
    blue: "#244c7a",
    navy: "#192d4a",
    yellow: "#d9a938",
    purple: "#633875",
    beige: "#d8c7ad",
  };

  const resolveSwatchColor = (colorName = "") => {
    const key = String(colorName).toLowerCase().trim();
    if (COLOR_MAP[key]) return COLOR_MAP[key];
    for (const [k, hex] of Object.entries(COLOR_MAP)) {
      if (key.includes(k)) return hex;
    }
    return "#3a332c";
  };

  return (
    <div
      ref={cardRef}
      className={`ta-card5174 ${gridClass} ${!isInStock ? "opacity-75" : ""}`}
      style={{ animationDelay: `${index * 0.06}s` }}
    >
      <div
        role="button"
        tabIndex={0}
        aria-label={`View details for ${safeProduct.title || "Product"}`}
        className={`ta-card5174-media-wrap ${
          mobileActiveIndex === 1 ? "is-flipped" : mobileActiveIndex === 2 ? "force-front" : ""
        }`}
        onClick={openProductSheetModal}
        onMouseLeave={() => {
          if (mobileActiveIndex === 2) setMobileActiveIndex(0);
        }}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            openProductSheetModal();
          }
        }}
        onTouchStart={handleTouchStart}
        onTouchMove={handleTouchMove}
        onTouchEnd={handleTouchEnd}
        style={{
          WebkitTapHighlightColor: "transparent",
          touchAction: "manipulation",
        }}
      >
        <div className={`ta-card5174-flipper ${hasHoverImage ? "has-back" : ""}`}>
          <div className="ta-card5174-face">
            <Image
              src={currentImage && currentImage !== "" ? currentImage : DEFAULT_IMAGE}
              alt={
                safeProduct.title
                  ? `${safeProduct.title} - Traditional Alley`
                  : "Authentic Nepali Traditional Clothing"
              }
              fill
              sizes="(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 25vw"
              priority={index < 2}
              style={{ objectFit: "cover" }}
            />
          </div>

          {hasHoverImage && (
            <div className="ta-card5174-face ta-card5174-face--back">
              <Image
                src={safeProduct.imgHover}
                alt={
                  safeProduct.title
                    ? `${safeProduct.title} alternate view - Traditional Alley`
                    : "Authentic Nepali Traditional Clothing"
                }
                fill
                sizes="(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 25vw"
                loading="lazy"
                style={{ objectFit: "cover" }}
              />
            </div>
          )}
        </div>

        {/* Status / Discount Badge (Top Left) */}
        {(!isInStock || safeProduct.hotSale || safeProduct.isOnSale || safeProduct.oldPrice) && (
          <span
            className="ta-card5174-badge"
            style={!isInStock ? { background: "rgba(20, 17, 15, 0.86)" } : { background: "#8b1e24" }}
          >
            {!isInStock
              ? "Sold Out"
              : safeProduct.hotSale
              ? `-${discountPercentage}%`
              : safeProduct.price && safeProduct.oldPrice
              ? `-${discountPercentage}%`
              : `-${safeProduct.salePercentage}`}
          </span>
        )}

        {/* Mobile 3D Flip Trigger (Bottom Left) */}
        {hasHoverImage && (
          <button
            type="button"
            aria-label="Flip product photo"
            className="ta-card5174-flip-btn"
            onClick={(e) => {
              e.preventDefault();
              e.stopPropagation();
              const wrap = e.currentTarget.closest(".ta-card5174-media-wrap");
              const hoverFlipActive =
                mobileActiveIndex === 0 &&
                typeof window !== "undefined" &&
                window.matchMedia?.("(hover: hover)")?.matches &&
                wrap?.matches(":hover");
              const showingBack = mobileActiveIndex === 1 || hoverFlipActive;
              setMobileActiveIndex(showingBack ? 2 : 1);
            }}
          >
            <svg
              width="15"
              height="15"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <path d="M21 12a9 9 0 0 0-9-9 9.75 9.75 0 0 0-6.74 2.74L3 8" />
              <path d="M3 3v5h5" />
              <path d="M3 12a9 9 0 0 0 9 9 9.75 9.75 0 0 0 6.74-2.74L21 16" />
              <path d="M16 16h5v5" />
            </svg>
          </button>
        )}

        {/* 5174 Quick View '+' Trigger (Bottom Right, NO Wishlist Heart) */}
        <button
          type="button"
          aria-label={`Quick view ${safeProduct.title || "product"}`}
          className="ta-card5174-plus"
          onClick={(e) => {
            e.preventDefault();
            e.stopPropagation();
            openProductSheetModal();
          }}
        >
          <svg
            width="16"
            height="16"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.1"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <line x1="12" y1="5" x2="12" y2="19" />
            <line x1="5" y1="12" x2="19" y2="12" />
          </svg>
        </button>
      </div>

      {/* Product Meta below card (Title, Price, Color Swatches) */}
      <div className="ta-card5174-meta">
        <div className="ta-card5174-title-row">
          <div
            role="button"
            tabIndex={0}
            className="ta-card5174-title"
            onClick={openProductSheetModal}
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                openProductSheetModal();
              }
            }}
          >
            {safeProduct.title || "Product"}
          </div>

          <PriceDisplay
            price={safeProduct.price}
            oldPrice={safeProduct.oldPrice}
            className="ta-card5174-price"
            size="small"
            inline
            showConversion={false}
          />
        </div>

        {safeProduct.colors && safeProduct.colors.length > 0 && (
          <div className="ta-card5174-swatches">
            {safeProduct.colors.slice(0, 5).map((color, cIdx) => {
              const isSelected = currentImage === color.imgSrc || (cIdx === 0 && currentImage === safeProduct.imgSrc);
              return (
                <button
                  key={`${color.name || cIdx}-${cIdx}`}
                  type="button"
                  title={color.name || "Color option"}
                  aria-label={color.name || `Color option ${cIdx + 1}`}
                  className={`ta-card5174-swatch ${isSelected ? "is-active" : ""}`}
                  style={{
                    backgroundColor: resolveSwatchColor(color.name),
                  }}
                  onClick={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    if (color.imgSrc) {
                      setCurrentImage(color.imgSrc);
                      setMobileActiveIndex(0);
                    }
                  }}
                />
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}








