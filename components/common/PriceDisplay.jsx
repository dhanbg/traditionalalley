"use client";
import React, { useEffect, useState } from 'react';
import { useContextElement } from '@/context/Context';
import { getDualPriceDisplay } from '@/utils/currency';
import styles from './PriceDisplay.module.css';

export default function PriceDisplay({
  price,
  oldPrice = null,
  className = "",
  showConversion = false,
  size = "normal", // normal, small, large
  isNPR = false, // indicates if price is already in NPR (e.g., DHL shipping costs)
  inline = false, // new prop to control display mode
  children // allow custom content
}) {
  const { userCurrency, exchangeRate } = useContextElement();
  const [hasMounted, setHasMounted] = useState(false);

  useEffect(() => {
    setHasMounted(true);
  }, []);

  if (!children && !price && price !== 0) return null;

  // Keep SSR and initial hydration aligned on NPR even inside deferred <Suspense> boundaries
  const activeCurrency = hasMounted ? userCurrency : 'NPR';
  const activeExchangeRate = hasMounted ? exchangeRate : null;

  // Get price display information
  let priceInfo, oldPriceInfo;

  if (!children) {
    priceInfo = getDualPriceDisplay(price, activeCurrency, activeExchangeRate);
    oldPriceInfo = oldPrice ? getDualPriceDisplay(oldPrice, activeCurrency, activeExchangeRate) : null;
  }

  // Calculate discount percentage with validation
  const discountPercentage = (() => {
    if (children) return null;
    const priceNum = parseFloat(price);
    const oldPriceNum = parseFloat(oldPrice);

    if (!oldPrice || !price || isNaN(priceNum) || isNaN(oldPriceNum) || oldPriceNum <= 0) {
      return null;
    }

    const percentage = ((oldPriceNum - priceNum) / oldPriceNum * 100);

    if (isNaN(percentage) || !isFinite(percentage)) {
      return null;
    }

    return percentage.toFixed(0);
  })();

  const sizeClasses = {
    small: `price-display-small ${styles.small}`,
    normal: `price-display-normal ${styles.normal}`,
    large: `price-display-large ${styles.large}`,
  };

  return (
    <div className={`price-display ${styles.display} ${inline ? `inline ${styles.inline}` : ''} ${sizeClasses[size]} ${className}`}>
      <div className={`price-main ${styles.main}`}>
        {children ? children : (
          <>
            {/* Old Price (if exists) */}
            {oldPriceInfo && (
              <span className={`old-price ${styles.old}`}>
                {oldPriceInfo.primary.formatted}
              </span>
            )}

            {/* Current Price */}
            <span className={`current-price ${styles.current}`}>
              {priceInfo.primary.formatted}
            </span>

            {/* Discount Badge */}
            {discountPercentage && (
              <span className={`discount-badge ${styles.badge}`}>
                -{discountPercentage}%
              </span>
            )}
          </>
        )}
      </div>
    </div>
  );
} 