"use client";
import React, { useEffect, useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { footerLinks, socialLinks } from "@/data/footerLinks";
import FooterFaq from "@/components/footers/FooterFaq";
import SafeEmail from "@/components/common/SafeEmail";
import { usePathname } from "next/navigation";

export default function Footer1({
  border = true,
  dark = false,
  hasPaddingBottom = false,
}) {
  const formRef = useRef();
  const [mounted, setMounted] = useState(false);
  const [success, setSuccess] = useState(true);
  const [showMessage, setShowMessage] = useState(false);
  const pathname = usePathname();
  const isHomepage = pathname === "/";

  useEffect(() => {
    setMounted(true);
  }, []);

  const handleShowMessage = () => {
    setShowMessage(true);
    setTimeout(() => {
      setShowMessage(false);
    }, 2000);
  };

  const sendMail = async (e) => {
    e.preventDefault();
    try {
      const { default: emailjs } = await import("@emailjs/browser");
      const res = await emailjs.sendForm("service_noj8796", "template_fs3xchn", formRef.current, {
        publicKey: "iG4SCmR-YtJagQ4gV",
      });
      if (res.status === 200) {
        setSuccess(true);
        handleShowMessage();
        formRef.current?.reset();
      } else {
        setSuccess(false);
        handleShowMessage();
      }
    } catch (err) {
      setSuccess(false);
      handleShowMessage();
    }
  };
  useEffect(() => {
    const headings = document.querySelectorAll(".footer-heading-mobile");

    const toggleOpen = (event) => {
      const parent = event.target.closest(".footer-col-block");
      const content = parent.querySelector(".tf-collapse-content");

      if (parent.classList.contains("open")) {
        parent.classList.remove("open");
        content.style.height = "0px";
      } else {
        parent.classList.add("open");
        content.style.height = content.scrollHeight + 10 + "px";
      }
    };

    headings.forEach((heading) => {
      heading.addEventListener("click", toggleOpen);
    });

    // Clean up event listeners when the component unmounts
    return () => {
      headings.forEach((heading) => {
        heading.removeEventListener("click", toggleOpen);
      });
    };
  }, []); // Empty dependency array means this will run only once on mount
  return (
    <>
      <footer
        id="footer"
        className={`footer ${dark ? "bg-main" : ""} ${
          hasPaddingBottom ? "has-pb" : ""
        } `}
      >
        <div className={`footer-wrap ${!border ? "border-0" : ""}`}>
          <div className="footer-body">
            <div className="container">
              <div className="row">
                <div className="col-lg-4">
                  <div className="footer-infor">
                    <div className="footer-logo">
                      <Link href={`/`} className="logo-header">
                        <Image
                          alt="Traditional Alley - Authentic Nepali Traditional Clothing"
                          src={
                            dark
                              ? "/images/logo/logo-white.svg"
                              : "/logo.png"
                          }
                          width={200}
                          height={54}
                          style={{
                            width: "200px",
                            height: "54px",
                            objectFit: "contain",
                          }}
                        />
                      </Link>
                    </div>
                    <div className="footer-address">
                      <p>44700 Hattiban, Lalitpur, Bagmati, Nepal</p>
                      <a
                        href="https://www.google.com/maps/dir/?api=1&destination=27.6466158,85.3316533"
                        target="_blank"
                        rel="noopener noreferrer"
                        className={`tf-btn-default fw-6 ${
                          dark ? "style-white" : ""
                        } `}
                      >
                        GET DIRECTION
                        <i className="icon-arrowUpRight" />
                      </a>
                    </div>
                    <ul className="footer-info">
                      <li>
                        <i className="icon-mail" />
                        <SafeEmail
                          asLink
                          user="contact"
                          domain="traditionalalley.com.np"
                          className="text-secondary"
                        />
                      </li>
                      <li>
                        <i className="icon-phone" />
                        <a href="tel:+9779844594187" className="text-secondary">+977 9844594187</a>
                      </li>
                    </ul>
                    <ul
                      className={`tf-social-icon  ${
                        dark ? "style-white" : ""
                      } `}
                    >
                      {socialLinks.map((link, index) => (
                        <li key={index}>
                          <a href={link.href} className={link.className}>
                            <i className={`icon ${link.iconClass}`} />
                          </a>
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>
                <div className="col-lg-4">
                  <div className="footer-menu">
                    {footerLinks.map((section, sectionIndex) => (
                      <div className="footer-col-block" key={sectionIndex}>
                        <div className="footer-heading text-button footer-heading-mobile">
                          {section.heading}
                        </div>
                        <div className="tf-collapse-content">
                          <ul className="footer-menu-list">
                            {section.items.map((item, itemIndex) => (
                              item.label === "My Account" ? null : (
                                <li className="text-caption-1" key={itemIndex}>
                                  {item.isLink ? (
                                    <Link
                                      href={item.href}
                                      className="footer-menu_item"
                                    >
                                      {item.label}
                                    </Link>
                                  ) : (
                                    <a
                                      href={item.href}
                                      className="footer-menu_item"
                                    >
                                      {item.label}
                                    </a>
                                  )}
                                </li>
                              )
                            ))}
                          </ul>
                        </div>
                      </div>
                    ))}
                  </div>
                  <FooterFaq dark={dark} />
                </div>
                <div className="col-lg-4">
                  <div className="footer-col-block">
                    <div className="footer-heading text-button footer-heading-mobile">
                      Newsletter
                    </div>
                    <div className="tf-collapse-content">
                      <div className="footer-newsletter">
                        <p className="text-caption-1">
                          Sign up for our newsletter and get 10% off your first
                          purchase
                        </p>
                        <div
                          className={`tfSubscribeMsg  footer-sub-element ${
                            showMessage ? "active" : ""
                          }`}
                        >
                          {success ? (
                            <p style={{ color: "rgb(52, 168, 83)" }}>
                              You have successfully subscribed.
                            </p>
                          ) : (
                            <p style={{ color: "red" }}>Something went wrong</p>
                          )}
                        </div>
                        {mounted ? (
                          <form
                            onSubmit={sendMail}
                            ref={formRef}
                            className={`form-newsletter subscribe-form ${
                              dark ? "style-black" : ""
                            }`}
                          >
                            <div className="subscribe-content">
                              <fieldset className="email">
                                <input
                                  type="email"
                                  name="email-form"
                                  className="subscribe-email"
                                  placeholder="Enter your e-mail"
                                  tabIndex={0}
                                  aria-required="true"
                                />
                              </fieldset>
                              <div className="button-submit">
                                <button
                                  className="subscribe-button"
                                  type="submit"
                                >
                                  <i className="icon icon-arrowUpRight" />
                                </button>
                              </div>
                            </div>
                            <div className="subscribe-msg" />
                          </form>
                        ) : (
                          <div
                            className={`form-newsletter subscribe-form ${dark ? "style-black" : ""}`}
                            style={{ minHeight: "48px" }}
                            aria-hidden="true"
                          />
                        )}
                        <div className="tf-cart-checkbox">
                          <div className="tf-checkbox-wrapp">
                            <input
                              className=""
                              type="checkbox"
                              id="footer-Form_agree"
                              name="agree_checkbox"
                            />
                            <div>
                              <i className="icon-check" />
                            </div>
                          </div>
                          <label
                            className="text-caption-1"
                            htmlFor="footer-Form_agree"
                          >
                            By clicking subcribe, you agree to the{" "}
                            <Link className="fw-6 link" href={`/term-of-use`}>
                              Terms of Service
                            </Link>{" "}
                            and
                            <a className="fw-6 link" href="#">
                              Privacy Policy
                            </a>
                            .
                          </label>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
          <div className="footer-bottom">
            <div className="container">
              <div className="row">
                <div className="col-12">
                  <div className="footer-bottom-wrap">
                    <div className="left">
                      <p className="text-caption-1">
                        ©{new Date().getFullYear()} Traditional Alley. All Rights Reserved.
                      </p>
                    </div>
                    <div className="tf-payment">
                      <p className="text-caption-1">Payment:</p>
                      <ul className="ta-payment-list">
                        <li>
                          <Image
                            alt="Visa"
                            src="/images/payment/img-1.png"
                            width={100}
                            height={64}
                          />
                        </li>
                        <li>
                          <Image
                            alt="Mastercard"
                            src="/images/payment/img-2.png"
                            width={100}
                            height={64}
                          />
                        </li>
                        <li>
                          <span className="ta-payment-chip ta-payment-chip--khalti">Khalti</span>
                        </li>
                        <li>
                          <span className="ta-payment-chip ta-payment-chip--esewa">eSewa</span>
                        </li>
                        <li>
                          <span className="ta-payment-chip ta-payment-chip--bank">Nepal Banks</span>
                        </li>
                      </ul>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </footer>
    </>
  );
}
