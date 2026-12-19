"use client";

import { useEffect, useRef } from "react";
import { useAppSheetStore } from "@/store/useAppSheetStore";

/**
 * Opens the ProductSheet popup immediately when a visitor lands directly on
 * `/product-detail/[id]` (optionally with `?variant=<variantDocumentId>`).
 * Reads `?variant=` on the client so the route stays statically cached (ISR).
 */
export default function OpenProductSheetOnMount({ product }) {
  const openedRef = useRef(false);

  useEffect(() => {
    if (openedRef.current || !product) return;
    openedRef.current = true;

    let variantParam = null;
    if (typeof window !== "undefined") {
      try {
        variantParam = new URLSearchParams(window.location.search).get("variant");
      } catch {
        variantParam = null;
      }
    }

    const payload = variantParam
      ? { ...product, variantId: variantParam }
      : product;

    useAppSheetStore.getState().openProductSheet(payload, 0);
  }, [product]);

  return null;
}
