import { closeAllModals, closeAllOffcanvas } from "./bootstrapHelper";
import { useAppSheetStore } from "@/store/useAppSheetStore";

export const openCartModal = async () => {
  try {
    await closeAllModals().catch(() => {});
    await closeAllOffcanvas().catch(() => {});
    useAppSheetStore.getState().openCart("bag");
  } catch (error) {
    console.error("Error opening cart sheet:", error);
  }
};
