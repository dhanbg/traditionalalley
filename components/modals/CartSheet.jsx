"use client";

import { useEffect, useMemo, useState } from "react";
import dynamic from "next/dynamic";
import { AnimatePresence, motion } from "motion/react";
import {
  X,
  ArrowLeft,
  ArrowRight,
  ShoppingBag,
  Trash2,
  Plus,
  Minus,
  Check,
  ShieldCheck,
} from "lucide-react";
import { useAppSheetStore } from "@/store/useAppSheetStore";
import { useContextElement } from "@/context/Context";
import { getDualPriceDisplay } from "@/utils/currency";
import { getBestImageUrl } from "@/utils/imageUtils";
import { getVariantAwareTitle } from "@/utils/titleUtils";

// Lazy-load Checkout so Checkout.module.css is never hoisted ahead of main.scss in ClientLayout
const Checkout = dynamic(() => import("@/components/otherPages/Checkout"), {
  ssr: false,
  loading: () => (
    <div style={{ padding: "56px 16px", textAlign: "center", color: "#5b534b", fontSize: "14px" }}>
      Preparing secure checkout...
    </div>
  ),
});

const DEFAULT_IMG = "/images/placeholder.svg";

export default function CartSheet() {
  const cartOpen = useAppSheetStore((s) => s.cartOpen);
  const cartStep = useAppSheetStore((s) => s.cartStep);
  const closeCart = useAppSheetStore((s) => s.closeCart);
  const setCartStep = useAppSheetStore((s) => s.setCartStep);
  const openProductSheet = useAppSheetStore((s) => s.openProductSheet);

  const {
    cartProducts,
    updateQuantity,
    removeFromCart,
    selectedCartItems,
    toggleCartItemSelection,
    selectAllCartItems,
    getSelectedCartItems,
    getSelectedItemsTotal,
    userCurrency,
    exchangeRate,
    isCartLoading,
  } = useContextElement();

  const [isMobileViewport, setIsMobileViewport] = useState(false);
  const [removingId, setRemovingId] = useState(null);

  useEffect(() => {
    const checkViewport = () => {
      setIsMobileViewport(window.innerWidth < 768);
    };
    checkViewport();
    window.addEventListener("resize", checkViewport, { passive: true });
    return () => window.removeEventListener("resize", checkViewport);
  }, []);

  useEffect(() => {
    if (!cartOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKeyDown = (e) => {
      if (e.key === "Escape") closeCart();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [cartOpen, closeCart]);

  const items = Array.isArray(cartProducts) ? cartProducts : [];

  const selectedItems = useMemo(() => {
    return typeof getSelectedCartItems === "function" ? getSelectedCartItems() : items;
  }, [getSelectedCartItems, items, selectedCartItems]);

  const selectedSubtotal = useMemo(() => {
    if (typeof getSelectedItemsTotal === "function") {
      return getSelectedItemsTotal();
    }
    return selectedItems.reduce(
      (sum, it) => sum + (parseFloat(it.price) || 0) * (Number(it.quantity) || 1),
      0
    );
  }, [getSelectedItemsTotal, selectedItems]);

  const formattedSubtotal = useMemo(() => {
    return getDualPriceDisplay(selectedSubtotal || 0, userCurrency || "NPR", exchangeRate);
  }, [selectedSubtotal, userCurrency, exchangeRate]);

  const isItemSelected = (item) => {
    const status = selectedCartItems?.[item.id];
    if (status !== undefined && status !== null) return Boolean(status);
    if (item.isSelected !== undefined && item.isSelected !== null) return Boolean(item.isSelected);
    return true;
  };

  const handleProceedToCheckout = () => {
    if (items.length === 0) return;
    if (selectedItems.length === 0 && typeof selectAllCartItems === "function") {
      selectAllCartItems(true);
    }
    setCartStep("checkout");
  };

  const handleRemoveItem = async (item) => {
    try {
      setRemovingId(item.id);
      await removeFromCart(item.id, item.cartDocumentId);
    } finally {
      setRemovingId(null);
    }
  };

  const handleOpenProductFromCart = (item) => {
    const baseId = item.baseProductId || item.documentId || item.id;
    const variantDocId = item?.variantInfo?.documentId || item?.variantInfo?.variantId || null;
    closeCart();
    openProductSheet(
      {
        id: baseId,
        documentId: baseId,
        variantId: variantDocId,
        preferredVariantId: variantDocId,
        title: getVariantAwareTitle(item),
        price: item.price,
        oldPrice: item.oldPrice,
        imgSrc: item?.variantInfo?.imgSrc || item.imgSrc,
        sizes: item.sizes,
        size_stocks: item.size_stocks,
      },
      0
    );
  };

  const handleContinueShopping = () => {
    closeCart();
    requestAnimationFrame(() => {
      const el = document.getElementById("top-picks") || document.querySelector('[data-section="top-picks"]');
      if (el) el.scrollIntoView({ behavior: "smooth", block: "start" });
    });
  };

  return (
    <AnimatePresence>
      {cartOpen && (
        <>
          <motion.div
            key="cart-sheet-backdrop"
            className="ta-sheet-backdrop"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.24 }}
            onClick={closeCart}
          />

          <motion.div
            key="cart-sheet-panel"
            role="dialog"
            aria-modal="true"
            aria-label={cartStep === "checkout" ? "Checkout" : "Shopping Bag"}
            className={`ta-cart-sheet ${cartStep === "checkout" ? "is-checkout" : ""}`}
            initial={isMobileViewport ? { y: "100%" } : { x: "100%" }}
            animate={isMobileViewport ? { y: 0 } : { x: 0 }}
            exit={isMobileViewport ? { y: "100%" } : { x: "100%" }}
            transition={{ type: "spring", stiffness: 330, damping: 32 }}
            drag={isMobileViewport && cartStep === "bag" ? "y" : false}
            dragConstraints={{ top: 0, bottom: 0 }}
            dragElastic={{ top: 0, bottom: 0.4 }}
            onDragEnd={(_, info) => {
              if (cartStep === "bag" && (info.offset.y > 110 || info.velocity.y > 500)) {
                closeCart();
              }
            }}
          >
            {/* Mobile Drag Handle */}
            <div className="ta-sheet-drag-handle-wrap d-md-none">
              <div className="ta-sheet-drag-handle" />
            </div>

            {/* Sheet Header (5176 CartDrawer pattern) */}
            <div className="ta-cart-sheet-header">
              <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                {cartStep === "checkout" ? (
                  <button
                    type="button"
                    aria-label="Back to bag"
                    onClick={() => setCartStep("bag")}
                    className="ta-icon-btn"
                    style={{ width: "34px", height: "34px" }}
                  >
                    <ArrowLeft size={16} />
                  </button>
                ) : (
                  <ShoppingBag size={18} color="#8b1e24" />
                )}
                <h3
                  style={{
                    margin: 0,
                    fontSize: "17px",
                    fontWeight: 600,
                    color: "#14110f",
                    letterSpacing: "-0.01em",
                  }}
                >
                  {cartStep === "checkout"
                    ? "Secure Checkout"
                    : `Your Bag (${selectedItems.length})`}
                </h3>
              </div>

              <button
                type="button"
                aria-label="Close bag"
                onClick={closeCart}
                className="ta-icon-btn"
                style={{ width: "34px", height: "34px" }}
              >
                <X size={17} />
              </button>
            </div>

            {/* Body */}
            <div
              className={`ta-cart-sheet-body ${
                cartStep === "checkout" ? "ta-cart-sheet-checkout" : ""
              }`}
            >
              {cartStep === "checkout" ? (
                <Checkout onBackToBag={() => setCartStep("bag")} />
              ) : isCartLoading && items.length === 0 ? (
                <div style={{ padding: "48px 16px", textAlign: "center", color: "#5b534b" }}>
                  Loading your bag...
                </div>
              ) : items.length === 0 ? (
                <div
                  style={{
                    padding: "44px 16px",
                    textAlign: "center",
                    display: "flex",
                    flexDirection: "column",
                    alignItems: "center",
                    gap: "12px",
                  }}
                >
                  <div
                    style={{
                      width: "56px",
                      height: "56px",
                      borderRadius: "9999px",
                      background: "rgba(139, 30, 36, 0.08)",
                      color: "#8b1e24",
                      display: "inline-flex",
                      alignItems: "center",
                      justifyContent: "center",
                    }}
                  >
                    <ShoppingBag size={24} />
                  </div>
                  <div style={{ fontSize: "17px", fontWeight: 600, color: "#14110f" }}>
                    Your bag is empty
                  </div>
                  <button
                    type="button"
                    className="ta-cta-btn"
                    style={{
                      width: "auto",
                      minWidth: "220px",
                      maxWidth: "100%",
                      whiteSpace: "nowrap",
                      marginTop: "8px",
                    }}
                    onClick={handleContinueShopping}
                  >
                    <span>Explore Collection</span>
                    <ArrowRight size={15} />
                  </button>
                </div>
              ) : (
                <div style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
                  {items.map((item, idx) => {
                    const checked = isItemSelected(item);
                    const imgUrl =
                      getBestImageUrl(item?.variantInfo?.imgSrc, "medium") ||
                      getBestImageUrl(item?.imgSrc, "medium") ||
                      DEFAULT_IMG;
                    const lineTotal = getDualPriceDisplay(
                      (parseFloat(item.price) || 0) * (Number(item.quantity) || 1),
                      userCurrency || "NPR",
                      exchangeRate
                    );
                    const itemTitle = getVariantAwareTitle(item) || item.title || "Item";

                    return (
                      <div
                        key={item.id || idx}
                        style={{
                          display: "flex",
                          gap: "12px",
                          padding: "12px",
                          borderRadius: "18px",
                          background: "#ffffff",
                          border: checked
                            ? "1px solid rgba(20, 17, 15, 0.14)"
                            : "1px solid rgba(20, 17, 15, 0.06)",
                          opacity: checked ? 1 : 0.6,
                          alignItems: "flex-start",
                        }}
                      >
                        {/* Selection Checkbox */}
                        <button
                          type="button"
                          aria-label={checked ? "Deselect item" : "Select item"}
                          onClick={() => toggleCartItemSelection(item.id)}
                          style={{
                            width: "20px",
                            height: "20px",
                            marginTop: "4px",
                            borderRadius: "6px",
                            border: checked ? "none" : "1.5px solid rgba(20, 17, 15, 0.28)",
                            background: checked ? "#8b1e24" : "#ffffff",
                            color: "#ffffff",
                            display: "inline-flex",
                            alignItems: "center",
                            justifyContent: "center",
                            flexShrink: 0,
                            padding: 0,
                            cursor: "pointer",
                          }}
                        >
                          {checked && <Check size={13} strokeWidth={2.5} />}
                        </button>

                        {/* Thumbnail opening ProductSheet */}
                        <div
                          role="button"
                          tabIndex={0}
                          onClick={() => handleOpenProductFromCart(item)}
                          onKeyDown={(e) => {
                            if (e.key === "Enter" || e.key === " ") {
                              e.preventDefault();
                              handleOpenProductFromCart(item);
                            }
                          }}
                          style={{
                            width: "68px",
                            height: "92px",
                            borderRadius: "12px",
                            overflow: "hidden",
                            background: "#f3efe7",
                            flexShrink: 0,
                            cursor: "pointer",
                          }}
                        >
                          <img
                            src={imgUrl}
                            alt={itemTitle}
                            style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }}
                            onError={(e) => {
                              e.currentTarget.src = DEFAULT_IMG;
                            }}
                          />
                        </div>

                        {/* Meta & Qty Controls */}
                        <div style={{ flex: 1, minWidth: 0, display: "flex", flexDirection: "column", gap: "6px" }}>
                          <div style={{ display: "flex", justifyContent: "space-between", gap: "8px" }}>
                            <div
                              role="button"
                              tabIndex={0}
                              onClick={() => handleOpenProductFromCart(item)}
                              style={{
                                fontSize: "14px",
                                fontWeight: 600,
                                color: "#14110f",
                                lineHeight: 1.3,
                                cursor: "pointer",
                              }}
                            >
                              {itemTitle}
                            </div>
                            <button
                              type="button"
                              aria-label="Remove item"
                              disabled={removingId === item.id}
                              onClick={() => handleRemoveItem(item)}
                              style={{
                                border: "none",
                                background: "transparent",
                                color: "#7a7268",
                                padding: "2px",
                                cursor: "pointer",
                                flexShrink: 0,
                              }}
                            >
                              <Trash2 size={15} />
                            </button>
                          </div>

                          {item.selectedSize && (
                            <div style={{ fontSize: "12px", color: "#5b534b" }}>
                              Size: <strong style={{ color: "#14110f" }}>{item.selectedSize}</strong>
                            </div>
                          )}

                          <div
                            style={{
                              display: "flex",
                              alignItems: "center",
                              justifyContent: "space-between",
                              marginTop: "4px",
                            }}
                          >
                            <div
                              style={{
                                display: "inline-flex",
                                alignItems: "center",
                                height: "30px",
                                borderRadius: "9999px",
                                border: "1px solid rgba(20, 17, 15, 0.14)",
                                background: "#fbf9f4",
                                padding: "0 4px",
                              }}
                            >
                              <button
                                type="button"
                                aria-label="Decrease item quantity"
                                onClick={() => {
                                  if ((item.quantity || 1) <= 1) {
                                    handleRemoveItem(item);
                                  } else {
                                    updateQuantity(item.id, -1, true);
                                  }
                                }}
                                style={{
                                  width: "24px",
                                  height: "24px",
                                  border: "none",
                                  background: "transparent",
                                  color: "#14110f",
                                  display: "inline-flex",
                                  alignItems: "center",
                                  justifyContent: "center",
                                  cursor: "pointer",
                                }}
                              >
                                <Minus size={12} />
                              </button>
                              <span
                                style={{
                                  minWidth: "22px",
                                  textAlign: "center",
                                  fontSize: "13px",
                                  fontWeight: 600,
                                }}
                              >
                                {item.quantity || 1}
                              </span>
                              <button
                                type="button"
                                aria-label="Increase item quantity"
                                onClick={() => updateQuantity(item.id, 1, true)}
                                style={{
                                  width: "24px",
                                  height: "24px",
                                  border: "none",
                                  background: "transparent",
                                  color: "#14110f",
                                  display: "inline-flex",
                                  alignItems: "center",
                                  justifyContent: "center",
                                  cursor: "pointer",
                                }}
                              >
                                <Plus size={12} />
                              </button>
                            </div>

                            <span style={{ fontSize: "14px", fontWeight: 700, color: "#14110f" }}>
                              {lineTotal.primary.formatted}
                            </span>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Footer (Bag Step Only - Checkout Step uses Checkout's own submit button!) */}
            {cartStep === "bag" && items.length > 0 && (
              <div className="ta-cart-sheet-footer">
                <div
                  style={{
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                    marginBottom: "6px",
                  }}
                >
                  <span style={{ fontSize: "14px", color: "#5b534b" }}>
                    Subtotal ({selectedItems.length} {selectedItems.length === 1 ? "item" : "items"})
                  </span>
                  <span style={{ fontSize: "18px", fontWeight: 700, color: "#14110f" }}>
                    {formattedSubtotal.primary.formatted}
                  </span>
                </div>

                <div
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: "6px",
                    fontSize: "12px",
                    color: "#5b534b",
                    marginBottom: "12px",
                  }}
                >
                  <ShieldCheck size={14} color="#8b1e24" />
                  <span>Coupons, welcome discount &amp; shipping calculated in checkout</span>
                </div>

                <button
                  type="button"
                  className="ta-cta-btn"
                  disabled={selectedItems.length === 0}
                  onClick={handleProceedToCheckout}
                >
                  <span>Checkout</span>
                  <ArrowRight size={16} />
                </button>
              </div>
            )}
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
}

