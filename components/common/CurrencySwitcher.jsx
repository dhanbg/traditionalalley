"use client";
import React, { useState, useEffect } from 'react';
import { useContextElement } from '@/context/Context';
import styles from './CurrencySwitcher.module.css';

const CURRENCIES = [
  {
    code: 'NPR',
    symbol: 'Rs.',
    name: 'Nepali Rupee',
    flagSrc: '/Flag_of_Nepal.svg',
    flagAlt: 'Nepal Flag',
  },
  {
    code: 'USD',
    symbol: '$',
    name: 'US Dollar',
    flagSrc: '/images/country/us.svg',
    flagAlt: 'US Flag',
  },
];

function getFlagImg(currency) {
  return (
    <img
      src={currency.flagSrc}
      alt={currency.flagAlt}
      style={{
        width: '100%',
        height: '100%',
        objectFit: 'contain',
        display: 'block',
        borderRadius: currency.code === 'USD' ? '2px' : undefined,
      }}
    />
  );
}

export default function CurrencySwitcher({ className = "" }) {
  const { userCurrency, setCurrency, isLoadingCurrency } = useContextElement();
  const [isOpen, setIsOpen] = useState(false);
  const [hasMounted, setHasMounted] = useState(false);

  useEffect(() => {
    setHasMounted(true);
  }, []);

  const effectiveCode = hasMounted && !isLoadingCurrency ? userCurrency : 'NPR';
  const currentCurrency = CURRENCIES.find((c) => c.code === effectiveCode) || CURRENCIES[0];

  const handleCurrencyChange = (currencyCode) => {
    setCurrency(currencyCode);
    setIsOpen(false);
  };

  useEffect(() => {
    const handleClickOutside = (event) => {
      if (!event.target.closest('.currency-switcher')) {
        setIsOpen(false);
      }
    };

    document.addEventListener('click', handleClickOutside);
    return () => document.removeEventListener('click', handleClickOutside);
  }, []);

  return (
    <div className={`currency-switcher ${styles.root} ${className}`}>
      <div
        className={`currency-switcher-trigger ${styles.trigger}`}
        onClick={() => setIsOpen(!isOpen)}
        role="button"
        tabIndex={0}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            setIsOpen(!isOpen);
          }
        }}
      >
        <span className={`currency-flag ${styles.flag}`}>{getFlagImg(currentCurrency)}</span>
        <span className={`currency-code ${styles.code}`}>{currentCurrency.code}</span>
      </div>

      {isOpen && (
        <div className={`currency-switcher-dropdown ${styles.dropdown}`}>
          {CURRENCIES.map((currency) => (
            <div
              key={currency.code}
              className={`currency-option ${styles.option} ${currency.code === effectiveCode ? `active ${styles.optionActive}` : ''}`}
              onClick={() => handleCurrencyChange(currency.code)}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  handleCurrencyChange(currency.code);
                }
              }}
            >
              <span className={`currency-flag ${styles.flag}`}>{getFlagImg(currency)}</span>
              <span className={`currency-code ${styles.code}`}>{currency.code}</span>
              {currency.code === effectiveCode && (
                <span className={`currency-check ${styles.check}`}>
                  <i className="icon icon-check"></i>
                </span>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
