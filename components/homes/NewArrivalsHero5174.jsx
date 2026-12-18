"use client";
import {
  Component,
  lazy,
  Suspense,
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { AnimatePresence, motion, useInView, useReducedMotion } from "motion/react";
import { ArrowUpRight, ChevronLeft, ChevronRight, Hand } from "lucide-react";
import { Jost } from "next/font/google";
import { DHAKA_TILE, dhakaTile, WALL_PALETTES } from "@/lib/dhaka";
import { fetchTopPicksItems } from "@/utils/productVariantUtils";
import styles from "./NewArrivalsHero5174.module.css";

const jost = Jost({
  subsets: ["latin"],
  weight: ["200", "300", "400", "500"],
});

const NewArrivalsHero5174Scene = lazy(() => import("./NewArrivalsHero5174Scene"));

const PALETTE_CYCLE = [
  WALL_PALETTES.crimson,
  WALL_PALETTES.emerald,
  WALL_PALETTES.mono,
  WALL_PALETTES.rose,
];

const AUTOPLAY_MS = 6500;
const EASE = [0.22, 1, 0.36, 1];
const mod = (value, n) => (n > 0 ? ((value % n) + n) % n : 0);
const shortest = (value, n) =>
  n > 0 ? ((((value + n / 2) % n) + n) % n) - n / 2 : 0;

function toProxyTextureUrl(rawUrl) {
  if (!rawUrl || typeof rawUrl !== "string") return "";
  if (rawUrl.startsWith("/")) return rawUrl;
  if (rawUrl.startsWith("http://") || rawUrl.startsWith("https://")) {
    return `/api/proxy-image?url=${encodeURIComponent(rawUrl)}`;
  }
  return rawUrl;
}

function normalizeDescriptionText(input) {
  if (!input) return "";
  if (typeof input === "string") return input;
  if (Array.isArray(input)) {
    return input
      .map((block) => {
        if (typeof block === "string") return block;
        if (block && Array.isArray(block.children)) {
          return block.children.map((c) => c?.text || "").join("");
        }
        return "";
      })
      .join("\n");
  }
  return "";
}

function stripLeadingSymbols(text) {
  return String(text || "")
    .replace(/^[\p{Extended_Pictographic}\uFE0F\u200D•·▪▸\-–—\s]+/gu, "")
    .trim();
}

function extractLookSummary(description, collection, title) {
  const raw = normalizeDescriptionText(description);
  const normTitle = String(title || "")
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "");

  if (raw) {
    const filtered = raw
      .split(/\r?\n/)
      .map((l) => stripLeadingSymbols(l))
      .filter(Boolean)
      .filter((l) => {
        const lower = l.toLowerCase().replace(/[:–—\-]+$/g, "").trim();
        if (
          /^(product details?|description|overview|design features?|design highlights?|highlights?|features?|details?|key features?|why you['’]ll love it|why we love it|size\s*&?\s*fit|fit\s*&?\s*sizing|measurements?|sizing|care|fabric\s*&?\s*care|wash care|garment care|occasion|styling|perfect for)$/i.test(
            lower
          )
        ) {
          return false;
        }
        const norm = l.toLowerCase().replace(/[^a-z0-9]/g, "");
        if (normTitle && (norm === normTitle || norm === `${normTitle}details`)) {
          return false;
        }
        return l.length >= 18;
      });

    // Drop leading title/subtitle echo lines (e.g. "PUSPHA: Sunset Ombre..." or "...by Traditional Alley") when body copy follows
    let startIdx = 0;
    while (
      startIdx < filtered.length - 1 &&
      ((filtered[startIdx].length < 56 && filtered[startIdx].includes(":")) ||
        /by traditional alley$/i.test(filtered[startIdx]))
    ) {
      startIdx += 1;
    }

    const candidate = filtered.slice(startIdx).join(" ").replace(/\s+/g, " ").trim();
    if (candidate) {
      if (candidate.length <= 135) return candidate;
      const cut = candidate.slice(0, 135);
      const lastSpace = cut.lastIndexOf(" ");
      return `${(lastSpace > 80 ? cut.slice(0, lastSpace) : cut).replace(/[,;:\-–—\s]+$/, "")}…`;
    }
  }

  if (collection) {
    return `Handcrafted piece from our ${collection} collection, designed by Traditional Alley.`;
  }
  return `Discover ${title || "our newest piece"} — handcrafted in Nepal by Traditional Alley.`;
}

function splitLookTitle(rawTitle) {
  const clean = String(rawTitle || "Untitled Piece")
    .replace(/\s+/g, " ")
    .trim();

  const colonIdx = clean.indexOf(":");
  if (colonIdx > 0 && colonIdx < clean.length - 1) {
    const a = clean.slice(0, colonIdx).trim();
    const b = clean.slice(colonIdx + 1).trim();
    if (a && b) return { titleA: a, titleB: b };
  }

  const dashMatch = clean.match(/^(.+?)\s+[–—-]\s+(.+)$/);
  if (dashMatch) {
    return { titleA: dashMatch[1].trim(), titleB: dashMatch[2].trim() };
  }

  const words = clean.split(" ").filter(Boolean);
  if (words.length <= 1) return { titleA: clean, titleB: "" };
  const mid = Math.ceil(words.length / 2);
  return {
    titleA: words.slice(0, mid).join(" "),
    titleB: words.slice(mid).join(" "),
  };
}

function buildShortLabel(rawTitle, titleA, titleB) {
  const clean = String(rawTitle || "").trim();
  const beforeColon = clean.includes(":") ? clean.split(":")[0].trim() : "";
  if (beforeColon && beforeColon.length >= 3 && beforeColon.length <= 14) {
    return beforeColon;
  }
  const combined = `${titleA} ${titleB}`.replace(/\s+/g, " ").trim();
  const words = combined.split(" ").filter(Boolean);
  const short = words.slice(0, 2).join(" ");
  if (short.length <= 16) return short;
  return `${short.slice(0, 15).trim()}…`;
}

function buildLooksFromProducts(products) {
  if (!Array.isArray(products) || products.length === 0) return [];

  const valid = products.filter((item) => {
    const src = item?.heroImgSrc || item?.imgSrc;
    return item && src && src !== "/logo.png" && (item.documentId || item.id);
  });

  // Deduplicate by parentProductId (prefer main product over variant on collision)
  const byParent = new Map();
  for (const item of valid) {
    const key = String(item.parentProductId || item.documentId || item.id);
    const existing = byParent.get(key);
    if (!existing) {
      byParent.set(key, item);
    } else if (existing.isMainProduct === false && item.isMainProduct !== false) {
      byParent.set(key, item);
    }
  }

  const mapped = Array.from(byParent.values()).map((item, idx) => {
    const rawTitle = item.title || "Untitled Piece";
    const { titleA, titleB } = splitLookTitle(rawTitle);
    const image = item.heroImgSrc || item.imgSrc;
    const textureUrl = toProxyTextureUrl(image);
    const productId = item.parentProductId || item.documentId || item.id;
    const variantId = item.variantId || null;

    return {
      id: `${item.documentId || item.id}-${idx}`,
      index: String(idx + 1).padStart(2, "0"),
      short: buildShortLabel(rawTitle, titleA, titleB),
      titleA,
      titleB,
      description: extractLookSummary(item.description, item.collection, rawTitle),
      collection: item.collection || item.category || "",
      image,
      textureUrl,
      palette: PALETTE_CYCLE[idx % PALETTE_CYCLE.length],
      productId,
      variantId,
      raw: item,
    };
  });

  // Disambiguate colliding short tab labels (e.g. "MAYA RETRO" -> "Retro Ombre" / "Retro Navy")
  const counts = mapped.reduce((acc, l) => {
    const key = l.short.toLowerCase();
    acc[key] = (acc[key] || 0) + 1;
    return acc;
  }, {});

  return mapped.map((l) => {
    if (counts[l.short.toLowerCase()] <= 1) return l;
    const qualifier = String(l.titleB || "").replace(/[()]/g, "").trim().split(/\s+/)[0];
    if (!qualifier) return l;
    const firstWord = l.titleA.split(/\s+/)[0];
    const nextShort = `${firstWord} ${qualifier}`.trim();
    return {
      ...l,
      short: nextShort.length <= 16 ? nextShort : `${nextShort.slice(0, 15).trim()}…`,
    };
  });
}

let webglSupported = null;
function hasWebGL() {
  if (typeof document === "undefined") return false;
  if (webglSupported !== null) return webglSupported;
  try {
    const canvas = document.createElement("canvas");
    const gl = canvas.getContext("webgl2");
    webglSupported = !!gl;
    gl?.getExtension("WEBGL_lose_context")?.loseContext();
  } catch {
    webglSupported = false;
  }
  return webglSupported;
}

class SceneBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { failed: false };
  }
  static getDerivedStateFromError() {
    return { failed: true };
  }
  componentDidCatch() {
    this.props.onError?.();
  }
  render() {
    return this.state.failed ? this.props.fallback : this.props.children;
  }
}

function DhakaPoster({ look }) {
  const url = useMemo(() => {
    if (typeof window === "undefined") return "";
    const dpr = Math.min(window.devicePixelRatio || 1, 3);
    return dhakaTile(look.palette, Math.max(2, Math.round(2.2 * dpr)));
  }, [look.palette]);

  return (
    <div className={styles.posterWrap}>
      <div
        aria-hidden="true"
        className={styles.posterTile}
        style={{
          backgroundImage: url ? `url(${url})` : undefined,
          backgroundSize: `${DHAKA_TILE.width * 2.2}px ${DHAKA_TILE.height * 2.2}px`,
        }}
      />
      <div className={styles.posterWash} />
      <div className={styles.posterCard}>
        <AnimatePresence mode="wait">
          <motion.img
            key={look.id}
            src={look.image}
            alt={look.raw?.title || ""}
            draggable={false}
            className={styles.posterImg}
            initial={{ opacity: 0, rotateY: -28, scale: 0.94 }}
            animate={{ opacity: 1, rotateY: 0, scale: 1 }}
            exit={{ opacity: 0, rotateY: 28, scale: 0.94 }}
            transition={{ duration: 0.7, ease: EASE }}
          />
        </AnimatePresence>
      </div>
    </div>
  );
}

export default function NewArrivalsHero5174({ initialProducts = [], initialMeta = null }) {
  const reduced = useReducedMotion() ?? false;
  const [items, setItems] = useState(() =>
    Array.isArray(initialProducts) ? initialProducts : []
  );
  const [loading, setLoading] = useState(
    () => !Array.isArray(initialProducts) || initialProducts.length === 0
  );
  const [coarse, setCoarse] = useState(false);
  const [active, setActive] = useState(0);
  const [cycle, setCycle] = useState(0);
  const [interacted, setInteracted] = useState(false);
  const [sceneOk, setSceneOk] = useState(false);
  const sceneOkRef = useRef(false);
  const sectionRef = useRef(null);
  const stageRef = useRef(null);
  const copyRef = useRef(null);
  const tabsRef = useRef(null);
  const inView = useInView(sectionRef, { amount: 0.05 });

  useEffect(() => {
    if (Array.isArray(initialProducts) && initialProducts.length > 0) {
      setItems(initialProducts);
      setLoading(false);
      return;
    }
    let mounted = true;
    setLoading(true);
    fetchTopPicksItems()
      .then((res) => {
        if (!mounted) return;
        setItems(Array.isArray(res) ? res : []);
      })
      .catch(() => {
        if (mounted) setItems([]);
      })
      .finally(() => {
        if (mounted) setLoading(false);
      });
    return () => {
      mounted = false;
    };
  }, [initialProducts]);

  const looks = useMemo(() => buildLooksFromProducts(items), [items]);
  const count = looks.length;
  const sceneLooks = useMemo(
    () => looks.map((l) => ({ image: l.textureUrl, palette: l.palette })),
    [looks]
  );

  const controls = useRef({
    progress: 0,
    target: 0,
    velocity: 0,
    dragging: false,
    pointer: { x: 0, y: 0 },
    press: 0,
    safeTop: 26,
    safeBottom: 320,
    landscape: false,
  });
  const drag = useRef({ id: -1, x: 0, y: 0, start: 0, decided: false, horizontal: false });

  useEffect(() => {
    const ok = hasWebGL();
    sceneOkRef.current = ok;
    setSceneOk(ok);
    setCoarse(window.matchMedia("(pointer: coarse)").matches);
  }, []);

  useLayoutEffect(() => {
    const update = () => {
      const c = controls.current;
      const w = window.innerWidth;
      const h = sectionRef.current?.clientHeight || window.innerHeight;
      c.landscape = w >= 768 && w / h > 1.05;
      c.safeTop = w < 768 ? 26 : 36;
      c.safeBottom = (copyRef.current?.offsetHeight ?? 320) + 10;
    };
    update();
    const observer = new ResizeObserver(update);
    if (copyRef.current) observer.observe(copyRef.current);
    if (sectionRef.current) observer.observe(sectionRef.current);
    window.addEventListener("resize", update);
    return () => {
      observer.disconnect();
      window.removeEventListener("resize", update);
    };
  }, [count]);

  const safeActive = count > 0 ? Math.min(active, count - 1) : 0;

  // Keep active tab gently centered in its horizontal scroll strip without scrolling the page vertically.
  useEffect(() => {
    const strip = tabsRef.current;
    if (!strip || count <= 4) return;
    const btn = strip.children[safeActive];
    if (!btn) return;
    const left = btn.offsetLeft - strip.clientWidth / 2 + btn.offsetWidth / 2;
    strip.scrollTo({ left: Math.max(0, left), behavior: reduced ? "auto" : "smooth" });
  }, [safeActive, count, reduced]);

  const setTarget = useCallback(
    (target) => {
      controls.current.target = target;
      if (!sceneOkRef.current && count > 0) setActive(mod(Math.round(target), count));
    },
    [count]
  );

  const go = useCallback(
    (delta) => {
      if (count <= 1) return;
      setInteracted(true);
      setTarget(Math.round(controls.current.target) + delta);
    },
    [count, setTarget]
  );

  const goTo = useCallback(
    (index) => {
      if (count === 0) return;
      setInteracted(true);
      const current = Math.round(controls.current.target);
      setTarget(current + shortest(index - mod(current, count), count));
    },
    [count, setTarget]
  );

  const openLookSheet = useCallback((selected) => {
    if (!selected) return;
    import("@/store/useAppSheetStore").then(({ useAppSheetStore }) => {
      useAppSheetStore.getState().openProductSheet({
        id: selected.raw?.id,
        documentId: selected.productId,
        variantId: selected.variantId || undefined,
        title: selected.raw?.title || `${selected.titleA} ${selected.titleB}`.trim(),
        price: selected.raw?.price,
        imgSrc: selected.raw?.imgSrc,
        description: selected.raw?.description,
        collection: selected.raw?.collection,
        category: selected.raw?.category,
      });
    });
  }, []);

  const handleSelect = useCallback(
    (index) => {
      openLookSheet(looks[index]);
    },
    [looks, openLookSheet]
  );

  const handleSceneError = useCallback(() => {
    sceneOkRef.current = false;
    setSceneOk(false);
  }, []);

  const autoplay = inView && !reduced && count > 1;
  useEffect(() => {
    if (!autoplay) return;
    const id = window.setTimeout(() => {
      if (controls.current.dragging || document.hidden) {
        setCycle((c) => c + 1);
        return;
      }
      setTarget(Math.round(controls.current.target) + 1);
    }, AUTOPLAY_MS);
    return () => window.clearTimeout(id);
  }, [safeActive, cycle, autoplay, setTarget]);

  const updatePointer = (event) => {
    const rect = stageRef.current?.getBoundingClientRect();
    if (!rect) return;
    controls.current.pointer.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
    controls.current.pointer.y = -(((event.clientY - rect.top) / rect.height) * 2 - 1);
  };

  const onPointerDown = (event) => {
    if (event.pointerType === "mouse" && event.button !== 0) return;
    drag.current = {
      id: event.pointerId,
      x: event.clientX,
      y: event.clientY,
      start: controls.current.progress,
      decided: false,
      horizontal: false,
    };
    controls.current.press = 1;
    updatePointer(event);
  };

  const onPointerMove = (event) => {
    updatePointer(event);
    const d = drag.current;
    if (d.id !== event.pointerId) return;
    const dx = event.clientX - d.x;
    const dy = event.clientY - d.y;
    if (!d.decided) {
      if (Math.hypot(dx, dy) < 8) return;
      d.decided = true;
      d.horizontal = Math.abs(dx) > Math.abs(dy);
      if (d.horizontal && count > 1) {
        controls.current.dragging = true;
        stageRef.current?.setPointerCapture(event.pointerId);
        setInteracted(true);
      }
    }
    if (!d.horizontal || count <= 1) return;
    const width = stageRef.current?.clientWidth ?? window.innerWidth;
    controls.current.progress = d.start - dx / (width * (controls.current.landscape ? 0.32 : 0.62));
  };

  const endDrag = (event) => {
    const d = drag.current;
    if (d.id !== event.pointerId) return;
    const c = controls.current;
    if (c.dragging) {
      const flick = Math.abs(c.velocity) > 1.1 ? Math.sign(c.velocity) * 0.5 : 0;
      c.dragging = false;
      setTarget(Math.round(c.progress + flick));
    }
    d.id = -1;
    c.press = 0;
    if (event.pointerType !== "mouse") {
      c.pointer.x = 0;
      c.pointer.y = 0;
    }
  };

  const onPointerLeave = (event) => {
    if (event.pointerType !== "mouse") return;
    controls.current.pointer.x = 0;
    controls.current.pointer.y = 0;
    if (!controls.current.dragging) controls.current.press = 0;
  };

  if (count === 0) {
    if (!loading) return null;
    return (
      <section
        id="new-arrivals"
        aria-label="New Arrivals"
        className={`${styles.section} ${jost.className}`}
      />
    );
  }

  const look = looks[safeActive];
  const eyebrowLabel = initialMeta?.heading?.trim() || "New Arrivals";

  return (
    <section
      ref={sectionRef}
      id="new-arrivals"
      aria-roledescription="carousel"
      aria-label={eyebrowLabel}
      className={`${styles.section} ${jost.className}`}
    >
      <div
        ref={stageRef}
        className={styles.stage}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={endDrag}
        onPointerCancel={endDrag}
        onPointerLeave={onPointerLeave}
      >
        {sceneOk ? (
          <SceneBoundary fallback={<DhakaPoster look={look} />} onError={handleSceneError}>
            <Suspense fallback={<DhakaPoster look={look} />}>
              <NewArrivalsHero5174Scene
                looks={sceneLooks}
                controls={controls}
                running={inView}
                reducedMotion={reduced}
                onActiveChange={setActive}
                onSelect={handleSelect}
              />
            </Suspense>
          </SceneBoundary>
        ) : (
          <DhakaPoster look={look} />
        )}
      </div>

      <div aria-hidden="true" className={styles.topFade} />
      <div aria-hidden="true" className={styles.bottomFade} />

      <div className={styles.contentWrap}>
        <div ref={copyRef} className={styles.copy}>
          <AnimatePresence>
            {coarse && sceneOk && !interacted && count > 1 && (
              <motion.p
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                className={styles.swipePill}
              >
                <Hand size={14} className={styles.nudgeIcon} /> Swipe the looks
              </motion.p>
            )}
          </AnimatePresence>

          <div className={styles.eyebrowRow}>
            <span>{eyebrowLabel}</span>
            <span aria-hidden="true" className={styles.eyebrowRule} />
            <span style={{ fontVariantNumeric: "tabular-nums" }}>
              {look.index} / {String(count).padStart(2, "0")}
            </span>
          </div>

          <h2 className={styles.title}>
            <AnimatePresence mode="wait" initial={false}>
              <motion.span
                key={look.id}
                style={{ display: "block" }}
                initial="hidden"
                animate="show"
                exit="exit"
              >
                {[look.titleA, look.titleB].filter(Boolean).map((line, i) => (
                  <span key={i} className={styles.lineMask}>
                    <motion.span
                      className={`${styles.lineInner} ${i === 1 ? styles.lineAccent : ""}`}
                      variants={{
                        hidden: { y: "105%", rotateX: -75, opacity: 0 },
                        show: {
                          y: "0%",
                          rotateX: 0,
                          opacity: 1,
                          transition: { duration: 0.85, ease: EASE, delay: 0.05 + i * 0.09 },
                        },
                        exit: {
                          y: "-40%",
                          rotateX: 55,
                          opacity: 0,
                          transition: { duration: 0.3, ease: [0.4, 0, 1, 1] },
                        },
                      }}
                    >
                      {line}
                    </motion.span>
                  </span>
                ))}
              </motion.span>
            </AnimatePresence>
          </h2>

          <AnimatePresence mode="wait" initial={false}>
            <motion.p
              key={look.id}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0, transition: { delay: 0.18, duration: 0.6, ease: EASE } }}
              exit={{ opacity: 0, y: -6, transition: { duration: 0.25 } }}
              className={styles.description}
            >
              {look.description}
            </motion.p>
          </AnimatePresence>

          <div className={styles.actions}>
            <button type="button" onClick={() => openLookSheet(look)} className={styles.cta}>
              <span aria-hidden="true" className={styles.shine} />
              Shop this look <ArrowUpRight size={16} />
            </button>
            {count > 1 && (
              <div className={styles.arrows}>
                <button
                  type="button"
                  aria-label="Previous look"
                  onClick={() => go(-1)}
                  className={styles.arrowBtn}
                >
                  <ChevronLeft size={20} />
                </button>
                <button
                  type="button"
                  aria-label="Next look"
                  onClick={() => go(1)}
                  className={styles.arrowBtn}
                >
                  <ChevronRight size={20} />
                </button>
              </div>
            )}
          </div>

          <div
            ref={tabsRef}
            role="tablist"
            aria-label="New arrival looks"
            className={`${styles.tabs} ${count > 4 ? styles.tabsScroll : styles.tabsGrid}`}
          >
            {looks.map((l, i) => (
              <button
                key={l.id}
                type="button"
                role="tab"
                aria-selected={i === safeActive}
                aria-label={`${l.index} ${l.short}`}
                onClick={() => goTo(i)}
                className={styles.tab}
              >
                <span className={styles.tabTrack}>
                  {i === safeActive && (
                    <motion.span
                      key={`${safeActive}-${cycle}-${autoplay}`}
                      className={styles.tabFill}
                      initial={{ scaleX: autoplay ? 0 : 1 }}
                      animate={{ scaleX: 1 }}
                      transition={{ duration: autoplay ? AUTOPLAY_MS / 1000 : 0.3, ease: "linear" }}
                    />
                  )}
                </span>
                <span className={`${styles.tabLabel} ${i === safeActive ? styles.tabLabelActive : ""}`}>
                  <span className={styles.tabIndex}>{l.index}</span>
                  <span className={styles.tabShort}>{l.short}</span>
                </span>
              </button>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
