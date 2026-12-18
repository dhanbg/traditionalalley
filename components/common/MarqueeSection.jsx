"use client";
import React from "react";
import { Jost } from "next/font/google";
import styles from "./MarqueeSection.module.css";

const jost = Jost({
  subsets: ["latin"],
  weight: ["400", "500", "600"],
});

const ITEMS = [
  "10% OFF FIRST PURCHASE",
  "8000 + HAPPY CUSTOMERS",
  "MADE IN NEPAL",
];

export default function MarqueeSection() {
  const row = [...ITEMS, ...ITEMS, ...ITEMS, ...ITEMS];

  return (
    <section className={`${styles.bar} ${jost.className}`} aria-label="Store highlights">
      <div className={styles.track}>
        {[...row, ...row].map((text, i) => (
          <span
            key={i}
            className={`${styles.item} ${text === "10% OFF FIRST PURCHASE" ? styles.red : ""}`}
          >
            {text}
            <span className={styles.star} aria-hidden="true">
              ✦
            </span>
          </span>
        ))}
      </div>
    </section>
  );
}
