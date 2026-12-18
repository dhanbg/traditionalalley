"use client";
import { useEffect, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { useLoadProgress } from "@/lib/loadProgress";
import styles from "./IntroCurtain.module.css";

const EASE_SILK = [0.22, 1, 0.36, 1];
const EASE_CURTAIN = [0.76, 0, 0.24, 1];

export default function IntroCurtain() {
  const reduced = useReducedMotion();
  const { progress, active, heroReady } = useLoadProgress();
  const [minElapsed, setMinElapsed] = useState(false);
  const [done, setDone] = useState(false);

  useEffect(() => {
    if (reduced) {
      setDone(true);
      return;
    }
    const minTimer = window.setTimeout(() => setMinElapsed(true), 1100);
    // Safety fallback so slow networks never trap the user behind the curtain.
    const maxTimer = window.setTimeout(() => setDone(true), 8000);
    return () => {
      window.clearTimeout(minTimer);
      window.clearTimeout(maxTimer);
    };
  }, [reduced]);

  // Latch once GLBs and hero are ready; subsequent background loads won't reopen it.
  useEffect(() => {
    if (!minElapsed || done) return;
    if (progress >= 100 && !active) {
      setDone(true);
    } else if (heroReady && !active && progress === 0) {
      // Cached models skip DefaultLoadingManager callbacks.
      setDone(true);
    }
  }, [minElapsed, progress, active, heroReady, done]);

  useEffect(() => {
    if (done || typeof document === "undefined") return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prev;
    };
  }, [done]);

  return (
    <AnimatePresence>
      {!done && (
        <motion.div
          aria-hidden="true"
          className={styles.curtain}
          initial={{ clipPath: "inset(0% 0% 0% 0%)" }}
          exit={{ clipPath: "inset(0% 0% 100% 0%)" }}
          transition={{ duration: 0.9, ease: EASE_CURTAIN }}
        >
          <div className={styles.inner}>
            <motion.img
              src="/logo.png"
              alt=""
              className={styles.logo}
              initial={{ opacity: 0, scale: 0.94 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 1.0, ease: EASE_SILK }}
            />
            <span className={styles.track}>
              <span
                className={styles.bar}
                style={{ width: `${Math.max(10, Math.min(100, progress))}%` }}
              />
            </span>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
