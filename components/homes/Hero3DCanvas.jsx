"use client";
import { Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { ContactShadows, Environment, Float, Lightformer, useGLTF } from "@react-three/drei";
import * as THREE from "three";
import { setLoadProgress } from "@/lib/loadProgress";

const TARGET_CORSET_HEIGHT = 0.42;

const MODELS_BASE_URL = (
  process.env.NEXT_PUBLIC_MODELS_BASE_URL ||
  "https://pub-981d3734e71641a38f5b88f620aefb35.r2.dev/models"
).replace(/\/+$/, "");

const MODEL_PATHS = [
  `${MODELS_BASE_URL}/forest-green-gold-brocade-corset.glb`,
  `${MODELS_BASE_URL}/red-gold-brocade-corset.glb`,
  `${MODELS_BASE_URL}/red-geometric-woven-corset.glb`,
  `${MODELS_BASE_URL}/pink-floral-corset.glb`,
];

let loadingHooked = false;
function ensureLoadingManager() {
  if (loadingHooked || typeof window === "undefined") return;
  loadingHooked = true;
  const mgr = THREE.DefaultLoadingManager;
  const prevStart = mgr.onStart;
  const prevProgress = mgr.onProgress;
  const prevLoad = mgr.onLoad;
  const prevError = mgr.onError;

  mgr.onStart = (url, loaded, total) => {
    setLoadProgress({ active: true });
    if (typeof prevStart === "function") prevStart(url, loaded, total);
  };
  mgr.onProgress = (url, loaded, total) => {
    setLoadProgress({
      progress: total ? (loaded / total) * 100 : 0,
      active: loaded < total,
    });
    if (typeof prevProgress === "function") prevProgress(url, loaded, total);
  };
  mgr.onLoad = () => {
    setLoadProgress({ progress: 100, active: false });
    if (typeof prevLoad === "function") prevLoad();
  };
  mgr.onError = (url) => {
    if (typeof prevError === "function") prevError(url);
  };
}

ensureLoadingManager();

function prefersReducedMotion() {
  return typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

function Spin({ rig, children }) {
  const g = useRef(null);
  useFrame((_, dt) => {
    if (!g.current) return;
    const k = Math.min(dt, 0.05) * 60;
    if (!rig.dragging) {
      rig.yaw += rig.vel * k;
      rig.vel *= Math.pow(0.93, k);
      if (Math.abs(rig.vel) < 0.002) rig.yaw += rig.idle * dt;
    }
    g.current.rotation.y = rig.yaw;
  });
  return <group ref={g}>{children}</group>;
}

function CorsetModel({ modelPath }) {
  const { scene } = useGLTF(modelPath);
  const obj = useMemo(() => {
    const clone = scene.clone(true);
    const box = new THREE.Box3().setFromObject(clone);
    const size = new THREE.Vector3();
    const center = new THREE.Vector3();
    box.getSize(size);
    box.getCenter(center);
    const scale = size.y > 0 ? TARGET_CORSET_HEIGHT / size.y : 1;
    clone.scale.multiplyScalar(scale);
    clone.position.set(-center.x * scale, -box.min.y * scale, -center.z * scale);
    return clone;
  }, [scene]);
  return <primitive object={obj} />;
}

function Ready({ onReady }) {
  useEffect(() => {
    onReady();
    setLoadProgress({ heroReady: true });
  }, [onReady]);
  return null;
}

function HeroScene({ modelPath, rig, safeZone, onReady }) {
  const { viewport } = useThree();
  const outer = useRef(null);
  const enter = useRef(0);
  const { topFrac, bottomFrac } = safeZone;

  useEffect(() => {
    enter.current = 0;
    rig.vel += 0.08;
  }, [modelPath, rig]);

  useFrame((_, dt) => {
    if (!outer.current) return;
    enter.current = THREE.MathUtils.damp(enter.current, 1, 5, dt);
    const pop = 0.7 + 0.3 * enter.current;

    const spanFrac = Math.max(0.24, bottomFrac - topFrac);
    const midFrac = (topFrac + bottomFrac) / 2;
    const availH = viewport.height * spanFrac;
    const base = Math.min(
      2.7,
      (viewport.width * 0.74) / 0.34,
      (availH * 0.82) / TARGET_CORSET_HEIGHT,
    );
    const centerY = (0.5 - midFrac) * viewport.height;

    const s = base * pop;
    outer.current.scale.setScalar(s);
    outer.current.position.set(0, centerY - 0.5 * TARGET_CORSET_HEIGHT * s, 0);
  });

  return (
    <group ref={outer}>
      <Float
        speed={prefersReducedMotion() ? 0 : 1.5}
        rotationIntensity={0.12}
        floatIntensity={0.4}
        floatingRange={[-0.025, 0.025]}
      >
        <Spin rig={rig}>
          <Suspense fallback={null}>
            <CorsetModel modelPath={modelPath} />
            <Ready onReady={onReady} />
          </Suspense>
        </Spin>
      </Float>
      <ContactShadows
        position={[0, -0.055, 0]}
        scale={1.35}
        blur={2.8}
        opacity={0.26}
        far={1.1}
        resolution={256}
        color="#2d1f14"
      />
    </group>
  );
}

export default function Hero3DCanvas({
  modelPath,
  safeZone = { topFrac: 0.17, bottomFrac: 0.62 },
}) {
  const wrapRef = useRef(null);
  const [inView, setInView] = useState(true);
  const lastX = useRef(0);

  useEffect(() => {
    ensureLoadingManager();
    MODEL_PATHS.forEach((p) => useGLTF.preload(p));
  }, []);

  const rig = useMemo(
    () => ({
      yaw: 0.35,
      vel: 0,
      dragging: false,
      idle: prefersReducedMotion() ? 0 : 0.12,
    }),
    [],
  );

  useEffect(() => {
    const el = wrapRef.current;
    if (!el) return;
    const io = new IntersectionObserver(([entry]) => setInView(entry.isIntersecting), {
      rootMargin: "120px",
    });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  const ready = useCallback(() => {
    setLoadProgress({ heroReady: true });
  }, []);

  const handleDown = (e) => {
    rig.dragging = true;
    lastX.current = e.clientX;
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const handleMove = (e) => {
    if (!rig.dragging) return;
    const dx = e.clientX - lastX.current;
    lastX.current = e.clientX;
    rig.yaw += dx * 0.012;
    rig.vel = rig.vel * 0.5 + dx * 0.012 * 0.5;
  };

  const handleUp = () => {
    rig.dragging = false;
  };

  return (
    <div
      ref={wrapRef}
      style={{
        position: "absolute",
        inset: 0,
        touchAction: "pan-y",
        userSelect: "none",
      }}
      onPointerDown={handleDown}
      onPointerMove={handleMove}
      onPointerUp={handleUp}
      onPointerCancel={handleUp}
    >
      <Canvas
        frameloop={inView ? "always" : "never"}
        dpr={[1, 1.75]}
        camera={{ position: [0, 0, 3.2], fov: 30 }}
        gl={{ alpha: true, antialias: true, powerPreference: "high-performance" }}
        style={{ touchAction: "pan-y" }}
      >
        <ambientLight intensity={0.25} />
        <directionalLight position={[2.5, 3.5, 3.5]} intensity={1.6} color="#fff1d6" />
        <directionalLight position={[-3, 1.5, -2]} intensity={0.7} color="#cfe0ff" />
        <Environment resolution={256} environmentIntensity={0.9}>
          <Lightformer form="rect" intensity={3.2} position={[0, 4, 3]} scale={[8, 3, 1]} />
          <Lightformer form="rect" intensity={2} position={[-4, 1, 2]} rotation-y={Math.PI / 2} scale={[5, 5, 1]} color="#ffe0b0" />
          <Lightformer form="rect" intensity={1.6} position={[4, 1, -2]} rotation-y={-Math.PI / 2} scale={[5, 5, 1]} color="#c9dcff" />
          <Lightformer form="ring" intensity={1.2} position={[0, 1, -4]} scale={4} color="#ffffff" />
        </Environment>
        <HeroScene modelPath={modelPath} rig={rig} safeZone={safeZone} onReady={ready} />
      </Canvas>
    </div>
  );
}

