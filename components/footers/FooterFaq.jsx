"use client";

import React, { useState } from "react";
import SafeEmail from "@/components/common/SafeEmail";

const FAQ_ITEMS = [
  {
    id: "footer-accordion-1",
    question: "What countries do you ship to?",
    answer:
      "We ship worldwide. Shipping options and times vary by destination.",
  },
  {
    id: "footer-accordion-2",
    question: "What is your return and refund policy?",
    answer:
      "All products are non-refundable. We do not offer monetary refunds for any items purchased. However, we offer product exchanges only within 12 days of delivery, subject to our exchange conditions.",
  },
  {
    id: "footer-accordion-3",
    question: "How long does shipping take?",
    answer:
      "Domestic: Zone 1 (3–5 business days), Zone 2 (5–7), Zone 3 (6–8). International: Express (12–15 business days), Economy (16–21). Times exclude 1–2 business days for order processing and may vary due to remote areas or customs.",
  },
  {
    id: "footer-accordion-4",
    question: "What payment methods do you accept?",
    answer:
      "We accept Visa and Mastercard for international customers. In Nepal, we support Khalti, eSewa, ConnectIPS, and major local banks as well as Cash on Delivery.",
  },
  {
    id: "footer-accordion-5",
    question: "How can I contact customer support?",
    answer: (
      <>
        Use the chat widget or email{" "}
        <SafeEmail user="support" domain="traditionalalley.com" />
        ; we reply within 24–48 hours.
      </>
    ),
  },
];

export default function FooterFaq({ dark = false }) {
  // Always starts closed by default under Information
  const [sectionOpen, setSectionOpen] = useState(false);
  const [openItemId, setOpenItemId] = useState(null);

  return (
    <div className={`ta-footer-faq ${dark ? "is-dark" : ""}`}>
      <button
        type="button"
        aria-expanded={sectionOpen}
        aria-controls="ta-footer-faq-list"
        onClick={() => setSectionOpen((prev) => !prev)}
        className="ta-footer-faq-trigger"
      >
        <span>FAQ</span>
        <span className={`ta-footer-faq-plus ${sectionOpen ? "is-open" : ""}`} aria-hidden="true">
          +
        </span>
      </button>

      {sectionOpen && (
        <ul id="ta-footer-faq-list" className="ta-footer-faq-list">
          {FAQ_ITEMS.map((item) => {
            const isItemOpen = openItemId === item.id;
            return (
              <li key={item.id} className="ta-footer-faq-item">
                <button
                  type="button"
                  aria-expanded={isItemOpen}
                  onClick={() => setOpenItemId((prev) => (prev === item.id ? null : item.id))}
                  className="ta-footer-faq-q"
                >
                  <span>{item.question}</span>
                  <span className={`ta-footer-faq-q-icon ${isItemOpen ? "is-open" : ""}`} aria-hidden="true">
                    +
                  </span>
                </button>
                {isItemOpen && <div className="ta-footer-faq-a">{item.answer}</div>}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
