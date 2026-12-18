"use client";

import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { Search, X } from "lucide-react";
import { useAppSheetStore } from "@/store/useAppSheetStore";
import { useContextElement } from "@/context/Context";
import { searchProductsWithVariants, fetchTopPicksItems } from "@/utils/productVariantUtils";
import { getBestImageUrl } from "@/utils/imageUtils";
import { getDualPriceDisplay } from "@/utils/currency";

const SUGGESTIONS = ["Corset", "Kurtha", "Dhaka", "Velvet", "Sequin", "Saree", "Lehenga", "Blazer"];
const DEFAULT_IMG = "/images/placeholder.svg";

export default function SearchModal() {
  const searchOpen = useAppSheetStore((s) => s.searchOpen);
  const closeSearch = useAppSheetStore((s) => s.closeSearch);
  const openProductSheet = useAppSheetStore((s) => s.openProductSheet);
  const { userCurrency, exchangeRate } = useContextElement();

  const [query, setQuery] = useState("");
  const [results, setResults] = useState([]);
  const [defaultItems, setDefaultItems] = useState([]);
  const [loading, setLoading] = useState(false);

  // Load initial curated items when overlay opens the first time
  useEffect(() => {
    if (!searchOpen) {
      setQuery("");
      setResults([]);
      return;
    }

    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKeyDown = (e) => {
      if (e.key === "Escape") closeSearch();
    };
    window.addEventListener("keydown", onKeyDown);

    if (defaultItems.length === 0) {
      fetchTopPicksItems()
        .then((items) => {
          if (Array.isArray(items)) setDefaultItems(items);
        })
        .catch(() => {});
    }

    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [searchOpen, closeSearch, defaultItems.length]);

  // Debounced live search via Strapi product + variant index
  useEffect(() => {
    if (!searchOpen) return;
    const trimmed = query.trim();
    if (!trimmed) {
      setResults([]);
      setLoading(false);
      return;
    }

    setLoading(true);
    let cancelled = false;
    const timer = setTimeout(async () => {
      try {
        const items = await searchProductsWithVariants(trimmed);
        if (!cancelled) {
          setResults(Array.isArray(items) ? items : []);
          if (trimmed.length >= 2 && typeof window !== "undefined") {
            if (window.fbq) {
              window.fbq("track", "Search", {
                search_string: trimmed,
                content_type: "product",
              });
            }
            if (window.dataLayer) {
              window.dataLayer.push({
                event: "search",
                search_term: trimmed,
              });
            }
          }
        }
      } catch {
        if (!cancelled) setResults([]);
      } finally {
        if (!cancelled) setLoading(false);
      }
    }, 240);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [query, searchOpen]);

  const handleSelectProduct = (product) => {
    try {
      const id = product.documentId || product.id;
      if (id) {
        let viewed = JSON.parse(localStorage.getItem("recentlyViewed") || "[]");
        viewed = [id, ...viewed.filter((v) => v !== id)].slice(0, 8);
        localStorage.setItem("recentlyViewed", JSON.stringify(viewed));
      }
    } catch {
      // ignore storage errors
    }

    closeSearch();
    openProductSheet(product, 0);
  };

  const displayList = query.trim() ? results : defaultItems.slice(0, 12);

  return (
    <AnimatePresence>
      {searchOpen && (
        <motion.div
          key="ta-search-overlay"
          role="dialog"
          aria-modal="true"
          aria-label="Search products"
          className="ta-search-overlay"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.25 }}
        >
          <div className="ta-search-inner">
            <motion.div
              className="ta-search-bar"
              initial={{ y: -14, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              transition={{ duration: 0.38, ease: [0.22, 1, 0.36, 1] }}
            >
              <Search size={20} color="#8b1e24" style={{ flexShrink: 0 }} />
              <input
                autoFocus
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search corsets, kurtha, Dhaka..."
                aria-label="Search products"
                className="ta-search-input"
              />
              <button
                type="button"
                aria-label="Close search"
                onClick={closeSearch}
                className="ta-icon-btn"
                style={{ width: "40px", height: "40px", flexShrink: 0 }}
              >
                <X size={19} />
              </button>
            </motion.div>

            {/* Quick Suggestion Chips */}
            <div className="ta-search-chips">
              {SUGGESTIONS.map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => setQuery(s)}
                  className={`ta-search-chip ${query.toLowerCase() === s.toLowerCase() ? "is-active" : ""}`}
                >
                  {s}
                </button>
              ))}
            </div>

            <p
              aria-live="polite"
              style={{
                marginTop: "22px",
                marginBottom: "8px",
                fontSize: "11px",
                textTransform: "uppercase",
                letterSpacing: "0.28em",
                color: "rgba(20, 17, 15, 0.55)",
                fontWeight: 600,
              }}
            >
              {loading
                ? "Searching..."
                : query.trim()
                ? `${results.length} ${results.length === 1 ? "result" : "results"}`
                : "New Arrivals"}
            </p>

            <ul
              style={{
                listStyle: "none",
                padding: 0,
                margin: 0,
                display: "grid",
                gridTemplateColumns: "minmax(0, 1fr)",
                gap: "4px",
              }}
            >
              {displayList.map((p, i) => {
                const thumbUrl = getBestImageUrl(p.imgSrc, "small") || DEFAULT_IMG;
                const categoryText =
                  (typeof p.collection === "string" ? p.collection : p.collection?.name || p.collection?.title) ||
                  (typeof p.category === "string" ? p.category : p.category?.title) ||
                  "Collection";
                const formattedPrice = getDualPriceDisplay(
                  p.price || 0,
                  userCurrency || "NPR",
                  exchangeRate
                );

                return (
                  <motion.li
                    key={`${p.documentId || p.id || i}-${p.variantId || "main"}`}
                    style={{ minWidth: 0 }}
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: Math.min(i, 8) * 0.03, duration: 0.3 }}
                  >
                    <button
                      type="button"
                      onClick={() => handleSelectProduct(p)}
                      className="ta-search-row"
                    >
                      <img
                        src={thumbUrl}
                        alt={p.title || "Product"}
                        loading="lazy"
                        style={{
                          width: "56px",
                          height: "80px",
                          borderRadius: "12px",
                          objectFit: "cover",
                          flexShrink: 0,
                          background: "#efeae0",
                        }}
                        onError={(e) => {
                          e.currentTarget.src = DEFAULT_IMG;
                        }}
                      />
                      <span style={{ flex: 1, minWidth: 0 }}>
                        <span
                          style={{
                            display: "block",
                            fontSize: "10px",
                            textTransform: "uppercase",
                            letterSpacing: "0.22em",
                            color: "#8b1e24",
                            fontWeight: 600,
                          }}
                        >
                          {categoryText}
                        </span>
                        <span
                          style={{
                            display: "block",
                            marginTop: "3px",
                            fontSize: "17px",
                            fontWeight: 500,
                            color: "#14110f",
                            overflow: "hidden",
                            textOverflow: "ellipsis",
                            whiteSpace: "nowrap",
                          }}
                        >
                          {p.title || "Untitled Product"}
                        </span>
                      </span>
                      <span
                        style={{
                          flexShrink: 0,
                          fontSize: "14px",
                          fontWeight: 600,
                          color: "rgba(20, 17, 15, 0.78)",
                          fontVariantNumeric: "tabular-nums",
                        }}
                      >
                        {formattedPrice.primary.formatted}
                      </span>
                    </button>
                  </motion.li>
                );
              })}
            </ul>

            {!loading && query.trim() && results.length === 0 && (
              <p style={{ marginTop: "20px", fontSize: "15px", color: "rgba(20, 17, 15, 0.65)" }}>
                Nothing matches &ldquo;{query}&rdquo; yet. Try a fabric, silhouette, or collection name.
              </p>
            )}
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
