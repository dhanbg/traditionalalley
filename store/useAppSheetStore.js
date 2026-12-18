"use client";
import { create } from "zustand";

export const useAppSheetStore = create((set) => ({
  menuOpen: false,
  openMenu: () => set({ menuOpen: true, cartOpen: false, searchOpen: false }),
  closeMenu: () => set({ menuOpen: false }),

  searchOpen: false,
  openSearch: () => set({ searchOpen: true, menuOpen: false, cartOpen: false }),
  closeSearch: () => set({ searchOpen: false }),

  cartOpen: false,
  cartStep: "bag",
  openCart: (step = "bag") =>
    set({
      cartOpen: true,
      cartStep: step,
      menuOpen: false,
      searchOpen: false,
      productSheet: { open: false, product: null, initialColorIndex: 0 },
    }),
  closeCart: () => set({ cartOpen: false }),
  setCartStep: (step) => set({ cartStep: step }),

  productSheet: {
    open: false,
    product: null,
    initialColorIndex: 0,
  },
  openProductSheet: (product, initialColorIndex = 0) =>
    set({
      menuOpen: false,
      cartOpen: false,
      searchOpen: false,
      productSheet: {
        open: true,
        product,
        initialColorIndex,
      },
    }),
  closeProductSheet: () =>
    set((state) => ({
      productSheet: { ...state.productSheet, open: false },
    })),
}));

