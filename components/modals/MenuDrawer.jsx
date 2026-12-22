"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { AnimatePresence, motion } from "motion/react";
import { X, ArrowUpRight, LogIn, LogOut, User } from "lucide-react";
import { useSession, signIn, signOut } from "@/lib/auth/react-compat";
import { useAppSheetStore } from "@/store/useAppSheetStore";
import { fetchCollectionsCached } from "@/utils/api";
import { defaultNavigationCollections } from "@/data/defaultCollections";
import SafeEmail from "@/components/common/SafeEmail";

const PRIMARY_LINKS = [
  { label: "Home", href: "/" },
  { label: "New Arrivals", href: "/#top-picks", scrollTarget: "top-picks" },
  { label: "Zari Brocade Corsets", href: "/collections/corsets" },
  { label: "Women", href: "/women" },
  { label: "Men", href: "/men" },
];

export default function MenuDrawer() {
  const menuOpen = useAppSheetStore((s) => s.menuOpen);
  const closeMenu = useAppSheetStore((s) => s.closeMenu);
  const { data: session } = useSession();
  const pathname = usePathname();
  const router = useRouter();
  const [collections, setCollections] = useState(defaultNavigationCollections);

  useEffect(() => {
    let cancelled = false;
    fetchCollectionsCached()
      .then((res) => {
        if (!cancelled && Array.isArray(res?.data) && res.data.length > 0) {
          setCollections(res.data);
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!menuOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKeyDown = (e) => {
      if (e.key === "Escape") closeMenu();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [menuOpen, closeMenu]);

  const { womenCols, menCols } = useMemo(() => {
    const womenSlugs = [
      "kurtha",
      "lehenga",
      "sareesets",
      "corsets",
      "dresses",
      "gown",
      "bosslady",
      "tops",
      "coordinates",
      "graduation",
    ];
    const menSlugs = ["dauracoat", "blazer", "nepalidhaka"];

    const women = collections.filter((c) => {
      const slug = (c.slug || "").toLowerCase();
      if (menSlugs.includes(slug)) return false;
      return womenSlugs.includes(slug) || c.category?.title?.toLowerCase() === "women";
    });
    const men = collections.filter((c) => {
      const slug = (c.slug || "").toLowerCase();
      if (womenSlugs.includes(slug)) return false;
      return menSlugs.includes(slug) || c.category?.title?.toLowerCase() === "men";
    });

    return {
      womenCols: women.map((c) => ({
        id: c.id || c.slug,
        name: c.name || c.slug,
        slug: c.slug,
      })),
      menCols: men.map((c) => ({
        id: c.id || c.slug,
        name: c.name || c.slug,
        slug: c.slug,
      })),
    };
  }, [collections]);

  const handlePrimaryNav = (item) => {
    closeMenu();
    if (item.scrollTarget && pathname === "/") {
      requestAnimationFrame(() => {
        const el =
          document.getElementById(item.scrollTarget) ||
          document.querySelector('[data-section="top-picks"]') ||
          document.querySelector(".flat-spacing");
        if (el) {
          el.scrollIntoView({ behavior: "smooth", block: "start" });
          return;
        }
        window.scrollTo({ top: window.innerHeight * 0.85, behavior: "smooth" });
      });
      return;
    }
    router.push(item.href);
  };

  return (
    <AnimatePresence>
      {menuOpen && (
        <motion.div
          role="dialog"
          aria-modal="true"
          aria-label="Site navigation"
          className="ta-menu-overlay"
          initial={{ clipPath: "circle(0% at 34px 38px)" }}
          animate={{ clipPath: "circle(155% at 34px 38px)" }}
          exit={{ clipPath: "circle(0% at 34px 38px)" }}
          transition={{ duration: 0.52, ease: [0.22, 1, 0.36, 1] }}
        >
          <div className="ta-menu-topbar">
            <span className="ta-menu-brand">Traditional Alley</span>
            <button
              type="button"
              onClick={closeMenu}
              aria-label="Close menu"
              className="ta-menu-close"
            >
              <X size={20} />
            </button>
          </div>

          <div className="ta-menu-grid">
            <nav className="ta-menu-primary-list" aria-label="Main menu">
              {PRIMARY_LINKS.map((item, i) => (
                <motion.button
                  key={item.label}
                  type="button"
                  onClick={() => handlePrimaryNav(item)}
                  className="ta-menu-primary-link"
                  initial={{ opacity: 0, y: 24, rotateX: -20 }}
                  animate={{ opacity: 1, y: 0, rotateX: 0 }}
                  transition={{
                    delay: 0.08 + i * 0.055,
                    duration: 0.48,
                    ease: [0.22, 1, 0.36, 1],
                  }}
                >
                  <span className="ta-menu-primary-idx">0{i + 1}</span>
                  <span>{item.label}</span>
                </motion.button>
              ))}

              <motion.div
                style={{ marginTop: "12px", display: "flex", flexWrap: "wrap", gap: "10px" }}
                initial={{ opacity: 0, y: 18 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.38, duration: 0.42 }}
              >
                {session ? (
                  <>
                    <Link
                      href="/my-account"
                      onClick={closeMenu}
                      style={{
                        display: "inline-flex",
                        alignItems: "center",
                        gap: "8px",
                        padding: "9px 16px",
                        borderRadius: "9999px",
                        border: "1px solid rgba(20, 17, 15, 0.16)",
                        color: "#14110f",
                        fontSize: "13px",
                        textDecoration: "none",
                      }}
                    >
                      <User size={15} />
                      <span>My Account</span>
                    </Link>
                    <button
                      type="button"
                      onClick={() => {
                        closeMenu();
                        signOut();
                      }}
                      style={{
                        display: "inline-flex",
                        alignItems: "center",
                        gap: "8px",
                        padding: "9px 16px",
                        borderRadius: "9999px",
                        border: "1px solid rgba(139, 30, 36, 0.25)",
                        background: "#8b1e24",
                        color: "#ffffff",
                        fontSize: "13px",
                        cursor: "pointer",
                      }}
                    >
                      <LogOut size={15} />
                      <span>Sign Out</span>
                    </button>
                  </>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      closeMenu();
                      signIn("google");
                    }}
                    style={{
                      display: "inline-flex",
                      alignItems: "center",
                      gap: "8px",
                      padding: "9px 18px",
                      borderRadius: "9999px",
                      border: "1px solid rgba(20, 17, 15, 0.16)",
                      background: "rgba(20, 17, 15, 0.04)",
                      color: "#14110f",
                      fontSize: "13px",
                      cursor: "pointer",
                    }}
                  >
                    <LogIn size={15} />
                    <span>Sign In / Register</span>
                  </button>
                )}
              </motion.div>
            </nav>

            <motion.div
              className="ta-menu-collections"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.24, duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
            >
              <div>
                <div className="ta-menu-col-title">Women Collections</div>
                <ul className="ta-menu-col-list">
                  {womenCols.map((col) => (
                    <li key={col.id}>
                      <Link
                        href={`/collections/${col.slug}`}
                        onClick={closeMenu}
                        className="ta-menu-col-link"
                      >
                        {col.name}
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>

              <div>
                <div className="ta-menu-col-title">Men Collections</div>
                <ul className="ta-menu-col-list">
                  {menCols.map((col) => (
                    <li key={col.id}>
                      <Link
                        href={`/collections/${col.slug}`}
                        onClick={closeMenu}
                        className="ta-menu-col-link"
                      >
                        {col.name}
                      </Link>
                    </li>
                  ))}
                </ul>

                <div className="ta-menu-col-title" style={{ marginTop: "24px" }}>
                  Visit &amp; Care
                </div>
                <ul className="ta-menu-col-list">
                  <li>
                    <Link href="/about-us" onClick={closeMenu} className="ta-menu-col-link">
                      Our Heritage
                    </Link>
                  </li>
                  <li>
                    <Link href="/my-account-orders" onClick={closeMenu} className="ta-menu-col-link">
                      Track Order
                    </Link>
                  </li>
                  <li>
                    <Link href="/contact" onClick={closeMenu} className="ta-menu-col-link">
                      Contact Us
                    </Link>
                  </li>
                </ul>
              </div>
            </motion.div>
          </div>

          <div className="ta-menu-footer">
            <div>Kathmandu, Nepal</div>
            <div style={{ display: "flex", flexWrap: "wrap", gap: "18px", alignItems: "center" }}>
              <SafeEmail asLink user="contact" domain="traditionalalley.com.np" />
              <a href="tel:9844594187">+977 9844594187</a>
              <a
                href="https://www.instagram.com/_traditional_alley/"
                target="_blank"
                rel="noopener noreferrer"
                style={{ display: "inline-flex", alignItems: "center", gap: "4px" }}
              >
                Instagram <ArrowUpRight size={13} />
              </a>
              <a
                href="https://www.facebook.com/traditionalalley555/"
                target="_blank"
                rel="noopener noreferrer"
                style={{ display: "inline-flex", alignItems: "center", gap: "4px" }}
              >
                Facebook <ArrowUpRight size={13} />
              </a>
            </div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

