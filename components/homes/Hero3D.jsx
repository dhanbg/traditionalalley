"use client";
import React, { useEffect, useLayoutEffect, useRef, useState } from "react";
import dynamic from "next/dynamic";
import { Jost } from "next/font/google";
import { AnimatePresence, motion } from "motion/react";
import { ArrowRight } from "lucide-react";
import PriceDisplay from "@/components/common/PriceDisplay";
import styles from "./Hero3D.module.css";

const jost = Jost({
  subsets: ["latin"],
  weight: ["300", "400", "500", "600"],
});

const Hero3DCanvas = dynamic(() => import("./Hero3DCanvas"), { ssr: false });

const MODELS_BASE_URL = (
  process.env.NEXT_PUBLIC_MODELS_BASE_URL ||
  "https://pub-981d3734e71641a38f5b88f620aefb35.r2.dev/models"
).replace(/\/+$/, "");

const CORSETS = [
  {
    id: "forest",
    name: "Forest Zari Brocade",
    price: 6900,
    swatch: "#1f4a32",
    model: `${MODELS_BASE_URL}/forest-green-gold-brocade-corset.glb`,
    photo: "/images/hero-3d/look-forest.webp",
    imgSrc: "https://pub-981d3734e71641a38f5b88f620aefb35.r2.dev/large_image_1c843c4b_c7670dfe7d.png",
    documentId: "grpgvmw2so1n2tyalsxmhvni",
    variantId: "yea4xnbooutqhgtqtx0lllar",
    url: "/product-detail/grpgvmw2so1n2tyalsxmhvni?variant=yea4xnbooutqhgtqtx0lllar",
    skirt: {
      documentId: "hx6fordcbc459sbkw145b4ej",
      variantId: "adiu6noml8h5uxi4tz00lutc",
      title: "Lali Skirt",
      price: 7200,
      imgSrc: "https://pub-981d3734e71641a38f5b88f620aefb35.r2.dev/large_processed_green_skirt_2x3_1200x1800_9c0196ffff.webp",
      url: "/product-detail/hx6fordcbc459sbkw145b4ej?variant=adiu6noml8h5uxi4tz00lutc",
    },
  },
  {
    id: "garnet",
    name: "Garnet Zari Brocade",
    price: 6900,
    swatch: "#b01e2e",
    model: `${MODELS_BASE_URL}/red-gold-brocade-corset.glb`,
    photo: "/images/hero-3d/look-noir.webp",
    imgSrc: "https://pub-981d3734e71641a38f5b88f620aefb35.r2.dev/large_zari_brocade_corset_f537557818.webp",
    documentId: "grpgvmw2so1n2tyalsxmhvni",
    variantId: null,
    url: "/product-detail/grpgvmw2so1n2tyalsxmhvni",
    skirt: {
      documentId: "hx6fordcbc459sbkw145b4ej",
      variantId: "n0ixy4dj1ctg6f3df3akfi0x",
      title: "Lali Skirt",
      price: 7200,
      imgSrc: "https://pub-981d3734e71641a38f5b88f620aefb35.r2.dev/large_processed_black_skirt_2x3_1200x1800_3619249b16.webp",
      url: "/product-detail/hx6fordcbc459sbkw145b4ej?variant=n0ixy4dj1ctg6f3df3akfi0x",
    },
  },
  {
    id: "check",
    name: "Crimson Dhaka Corset",
    price: 4950,
    swatch: "#c2303c",
    model: `${MODELS_BASE_URL}/red-geometric-woven-corset.glb`,
    photo: "/images/hero-3d/look-ivory.webp",
    imgSrc: "https://pub-981d3734e71641a38f5b88f620aefb35.r2.dev/large_image_633800d4_cac543c8e5.png",
    documentId: "ywk2rt17hwcciaw0sn456l2l",
    variantId: "pkgukc4ypvexfcbgvlyztbjj",
    url: "/product-detail/ywk2rt17hwcciaw0sn456l2l?variant=pkgukc4ypvexfcbgvlyztbjj",
    skirt: {
      documentId: "hx6fordcbc459sbkw145b4ej",
      variantId: null,
      title: "Lali Skirt",
      price: 7200,
      imgSrc: "https://pub-981d3734e71641a38f5b88f620aefb35.r2.dev/large_processed_white_skirt_2x3_1200x1800_2236757619.webp",
      url: "/product-detail/hx6fordcbc459sbkw145b4ej",
    },
  },
  {
    id: "blush",
    name: "Blush Dhaka Corset",
    price: 4950,
    swatch: "#e79ab0",
    model: `${MODELS_BASE_URL}/pink-floral-corset.glb`,
    photo: "/images/hero-3d/look-rose.webp",
    imgSrc: "https://pub-981d3734e71641a38f5b88f620aefb35.r2.dev/large_image_76546ab4_591523df0e.png",
    documentId: "ywk2rt17hwcciaw0sn456l2l",
    variantId: "qpm6xb95bnvbo3djgdddrj7e",
    url: "/product-detail/ywk2rt17hwcciaw0sn456l2l?variant=qpm6xb95bnvbo3djgdddrj7e",
    skirt: {
      documentId: "hx6fordcbc459sbkw145b4ej",
      variantId: "flbe4aqug8cybnycwxwh5zf2",
      title: "Lali Skirt",
      price: 7200,
      imgSrc: "https://pub-981d3734e71641a38f5b88f620aefb35.r2.dev/large_processed_pink_skirt_2x3_1200x1800_0b2de420ac.webp",
      url: "/product-detail/hx6fordcbc459sbkw145b4ej?variant=flbe4aqug8cybnycwxwh5zf2",
    },
  },
];

export default function Hero3D() {
  const [idx, setIdx] = useState(0);
  const [auto, setAuto] = useState(true);
  const [safeZone, setSafeZone] = useState({ topFrac: 0.18, bottomFrac: 0.6 });
  const sectionRef = useRef(null);
  const eyebrowRef = useRef(null);
  const bottomRef = useRef(null);
  const c = CORSETS[idx];

  useLayoutEffect(() => {
    const measure = () => {
      const sec = sectionRef.current;
      const topEl = eyebrowRef.current;
      const botEl = bottomRef.current;
      if (!sec || !topEl || !botEl) return;
      const sRect = sec.getBoundingClientRect();
      if (sRect.height <= 0) return;
      const tRect = topEl.getBoundingClientRect();
      const bRect = botEl.getBoundingClientRect();
      const topPx = Math.max(0, tRect.bottom - sRect.top + 14);
      const bottomPx = Math.max(topPx + 120, bRect.top - sRect.top - 18);
      setSafeZone({
        topFrac: topPx / sRect.height,
        bottomFrac: bottomPx / sRect.height,
      });
    };
    measure();
    const ro = new ResizeObserver(measure);
    if (sectionRef.current) ro.observe(sectionRef.current);
    if (bottomRef.current) ro.observe(bottomRef.current);
    window.addEventListener("resize", measure);
    return () => {
      ro.disconnect();
      window.removeEventListener("resize", measure);
    };
  }, []);

  useEffect(() => {
    if (!auto) return;
    const reduced =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduced) return;
    const t = setInterval(() => setIdx((cur) => (cur + 1) % CORSETS.length), 6500);
    return () => clearInterval(t);
  }, [auto]);

  return (
    <section ref={sectionRef} className={`${styles.hero} ${jost.className}`}>
      {/* Lookbook photo matching the active Zari Brocade corset */}
      <div aria-hidden="true" className={styles.bg}>
        <AnimatePresence mode="wait">
          <motion.img
            key={c.photo}
            src={c.photo}
            alt=""
            initial={{ opacity: 0, scale: 1.04 }}
            animate={{ opacity: 0.42, scale: 1.01 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.7 }}
            className={styles.photo}
          />
        </AnimatePresence>
        <div className={styles.wash} />
      </div>

      <Hero3DCanvas modelPath={c.model} safeZone={safeZone} />

      <div aria-hidden="true" className={styles.scrim} />

      <div className={styles.overlay}>
        <p ref={eyebrowRef} className={styles.eyebrow}>
          The Zari Brocade Edit &nbsp;·&nbsp; Autumn
        </p>

        <div ref={bottomRef} className={styles.bottom}>
          <h1 className={styles.title}>
            <span className={styles.mask}>
              <motion.span
                className={styles.line}
                initial={{ y: "110%" }}
                animate={{ y: 0 }}
                transition={{ delay: 0.15, duration: 0.9, ease: [0.16, 1, 0.3, 1] }}
              >
                Woven in gold,
              </motion.span>
            </span>
            <span className={styles.mask}>
              <motion.span
                className={`${styles.line} ${styles.gold}`}
                initial={{ y: "110%" }}
                animate={{ y: 0 }}
                transition={{ delay: 0.3, duration: 0.9, ease: [0.16, 1, 0.3, 1] }}
              >
                worn in motion.
              </motion.span>
            </span>
          </h1>

          <div className={styles.metaRow}>
            <div className={styles.meta}>
              <AnimatePresence mode="wait">
                <motion.div
                  key={c.id}
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -8 }}
                  transition={{ duration: 0.3 }}
                >
                  <p className={styles.name}>{c.name}</p>
                  <div className={styles.price}>
                    <span>Corset ·</span>
                    <PriceDisplay price={c.price} size="small" inline />
                  </div>
                </motion.div>
              </AnimatePresence>
            </div>

            <div className={styles.swatches} role="radiogroup" aria-label="Corset colourway">
              {CORSETS.map((item, i) => (
                <button
                  key={item.id}
                  type="button"
                  role="radio"
                  aria-checked={i === idx}
                  aria-label={item.name}
                  onClick={() => {
                    setAuto(false);
                    setIdx(i);
                  }}
                  className={`${styles.swatch} ${i === idx ? styles.swatchActive : ""}`}
                >
                  <span style={{ background: item.swatch }} />
                </button>
              ))}
            </div>
          </div>

          <div className={styles.actions}>
            <button
              type="button"
              className={styles.ctaPrimary}
              onClick={() => {
                import("@/store/useAppSheetStore").then(({ useAppSheetStore }) => {
                  useAppSheetStore.getState().openProductSheet({
                    id: c.documentId,
                    documentId: c.documentId,
                    variantId: c.variantId || undefined,
                    title: c.name,
                    price: c.price,
                    imgSrc: c.imgSrc,
                  });
                });
              }}
            >
              <span>Shop this corset</span>
              <ArrowRight size={15} />
            </button>
            <button
              type="button"
              className={styles.ctaSecondary}
              onClick={() => {
                import("@/store/useAppSheetStore").then(({ useAppSheetStore }) => {
                  useAppSheetStore.getState().openProductSheet({
                    id: c.skirt.documentId,
                    documentId: c.skirt.documentId,
                    variantId: c.skirt.variantId || undefined,
                    title: c.skirt.title,
                    price: c.skirt.price,
                    imgSrc: c.skirt.imgSrc,
                  });
                });
              }}
            >
              Shop skirt
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}
