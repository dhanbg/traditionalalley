"use client";
import { memo, Suspense, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import { hexToVec3 } from "@/lib/dhaka";
import {
  panelFragment,
  panelVertex,
  sparkFragment,
  sparkVertex,
  wallFragment,
  wallVertex,
} from "./newArrivals5174Shaders";

const IVORY = "#faf6ee";
const IMAGE_ASPECT = 768 / 1067;
const PANEL_H = 1 / IMAGE_ASPECT;
const WALL_Z = -3;
const PALETTE_KEYS = ["uC0", "uC1", "uC2", "uC3", "uC4"];

const { damp, clamp, degToRad } = THREE.MathUtils;
const wrap = (value, n) => ((((value + n / 2) % n) + n) % n) - n / 2;
const smoothstep = (a, b, x) => {
  const t = clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};
const vec3 = (hex) => new THREE.Vector3(...hexToVec3(hex));

function DhakaWall({ looks, controls, reducedMotion }) {
  const palettes = useMemo(
    () => looks.map((look) => look.palette.map(vec3)),
    [looks]
  );

  const material = useMemo(() => {
    const uniforms = {
      uTime: { value: 0 },
      uAmp: { value: 1 },
      uScale: { value: new THREE.Vector2(10, 8) },
      uPointer: { value: new THREE.Vector2() },
      uPress: { value: 0 },
      uThreads: { value: new THREE.Vector2(260, 210) },
      uLight: { value: new THREE.Vector3(-0.45, 0.6, 0.8) },
      uDim: { value: 0.62 },
      uFog: { value: vec3(IVORY) },
    };
    PALETTE_KEYS.forEach((key, i) => {
      uniforms[key] = { value: palettes[0][i].clone() };
    });
    return new THREE.ShaderMaterial({
      vertexShader: wallVertex,
      fragmentShader: wallFragment,
      uniforms,
      side: THREE.DoubleSide,
    });
  }, [palettes]);

  const geometry = useMemo(() => new THREE.PlaneGeometry(1, 1, 128, 128), []);

  useEffect(
    () => () => {
      material.dispose();
      geometry.dispose();
    },
    [material, geometry]
  );

  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.05);
    const u = material.uniforms;
    const c = controls.current;
    u.uTime.value += dt;
    u.uAmp.value = reducedMotion ? 0.3 : 1;

    const camera = state.camera;
    const visH = 2 * (camera.position.z - WALL_Z) * Math.tan(degToRad(camera.fov / 2));
    const visW = visH * camera.aspect;
    const sx = visW * 1.5;
    const sy = visH * 1.4;
    u.uScale.value.set(sx, sy);
    u.uThreads.value.set(sx * 26, sy * 26);

    const n = looks.length;
    const index = ((Math.round(c.progress) % n) + n) % n;
    const k = 1 - Math.exp(-dt * 2.4);
    PALETTE_KEYS.forEach((key, i) => u[key].value.lerp(palettes[index][i], k));

    u.uPointer.value.set(c.pointer.x * visW * 0.5, c.pointer.y * visH * 0.5);
    u.uPress.value = damp(u.uPress.value, c.press, 5, dt);
  });

  return (
    <mesh
      geometry={geometry}
      material={material}
      position={[0, 0, WALL_Z]}
      rotation={[-0.16, 0.1, -0.05]}
      frustumCulled={false}
    />
  );
}

function createFallbackTexture() {
  const data = new Uint8Array([245, 238, 226, 255, 238, 229, 214, 255, 238, 229, 214, 255, 245, 238, 226, 255]);
  const tex = new THREE.DataTexture(data, 2, 2, THREE.RGBAFormat);
  tex.colorSpace = THREE.NoColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function Banners({ looks, controls, onActiveChange, onSelect, onReady }) {
  const urls = useMemo(() => looks.map((look) => look.image), [looks]);
  const urlsKey = urls.join("|");
  const gl = useThree((state) => state.gl);
  const groups = useRef([]);
  const panels = useRef([]);
  const active = useRef(-1);
  const lastProgress = useRef(controls.current.progress);
  const [textures, setTextures] = useState(null);

  // Use a dedicated LoadingManager so banner textures never interfere with IntroCurtain's GLB progress.
  useEffect(() => {
    const list = urlsKey ? urlsKey.split("|") : [];
    if (list.length === 0) {
      setTextures(null);
      return;
    }

    let cancelled = false;
    const manager = new THREE.LoadingManager();
    const loader = new THREE.TextureLoader(manager);
    const loaded = new Array(list.length).fill(null);
    const fallbacks = [];

    let settled = 0;
    const checkDone = () => {
      settled += 1;
      if (!cancelled && settled === list.length) {
        const anyLoaded = loaded.some(Boolean);
        if (!anyLoaded) return;
        const resolved = loaded.map((tex) => {
          if (tex) return tex;
          const fb = createFallbackTexture();
          fallbacks.push(fb);
          return fb;
        });
        setTextures(resolved);
      }
    };

    list.forEach((url, idx) => {
      if (!url) {
        checkDone();
        return;
      }
      loader.load(
        url,
        (tex) => {
          if (cancelled) {
            tex.dispose();
            return;
          }
          loaded[idx] = tex;
          checkDone();
        },
        undefined,
        () => checkDone()
      );
    });

    return () => {
      cancelled = true;
      loaded.forEach((t) => t && t.dispose());
      fallbacks.forEach((t) => t.dispose());
    };
  }, [urlsKey]);

  useLayoutEffect(() => {
    if (!textures) return;
    const anisotropy = Math.min(8, gl.capabilities.getMaxAnisotropy());
    textures.forEach((texture) => {
      texture.colorSpace = THREE.NoColorSpace;
      texture.anisotropy = anisotropy;
      texture.needsUpdate = true;
    });
  }, [textures, gl]);

  useEffect(() => {
    if (textures && onReady) onReady();
  }, [textures, onReady]);

  const parts = useMemo(() => {
    if (!textures) return null;
    const panelGeometry = new THREE.PlaneGeometry(1, 1, 24, 36);
    const rodGeometry = new THREE.CylinderGeometry(1, 1, 1, 18);
    const capGeometry = new THREE.SphereGeometry(1, 18, 12);
    const apex = new THREE.Vector3(0, 0.24, 0);
    const cordGeometry = new THREE.BufferGeometry().setFromPoints([
      new THREE.Vector3(-0.5, 0, 0),
      apex,
      apex,
      new THREE.Vector3(0.5, 0, 0),
      apex,
      new THREE.Vector3(0, 6, 0),
    ]);
    const banners = textures.map((texture, i) => {
      const imgAspect =
        texture.image && texture.image.width > 0 && texture.image.height > 0
          ? texture.image.width / texture.image.height
          : IMAGE_ASPECT;
      return {
        panel: new THREE.ShaderMaterial({
          vertexShader: panelVertex,
          fragmentShader: panelFragment,
          transparent: true,
          uniforms: {
            uTex: { value: texture },
            uTime: { value: 0 },
            uPhase: { value: i * 1.7 },
            uSwing: { value: 0 },
            uBend: { value: 0.06 },
            uDim: { value: 0 },
            uOpacity: { value: 1 },
            uSize: { value: new THREE.Vector2(1, PANEL_H) },
            uRadius: { value: 0.05 },
            uActive: { value: 0 },
            uImgAspect: { value: imgAspect },
          },
        }),
        rod: new THREE.MeshStandardMaterial({
          color: "#d8b467",
          metalness: 0.35,
          roughness: 0.26,
          transparent: true,
        }),
        cord: new THREE.LineSegments(
          cordGeometry,
          new THREE.LineBasicMaterial({ color: "#b48a3e", transparent: true, opacity: 0.72 })
        ),
      };
    });
    return { panelGeometry, rodGeometry, capGeometry, cordGeometry, banners };
  }, [textures]);

  useEffect(() => {
    if (!parts) return;
    return () => {
      parts.panelGeometry.dispose();
      parts.rodGeometry.dispose();
      parts.capGeometry.dispose();
      parts.cordGeometry.dispose();
      parts.banners.forEach((banner) => {
        banner.panel.dispose();
        banner.rod.dispose();
        banner.cord.material.dispose();
      });
    };
  }, [parts]);

  useFrame((state, delta) => {
    if (!parts) return;
    const dt = Math.min(delta, 0.05);
    const c = controls.current;
    const n = looks.length;
    if (!c.dragging) c.progress = damp(c.progress, c.target, 5.5, dt);
    const v = dt > 0 ? (c.progress - lastProgress.current) / dt : 0;
    lastProgress.current = c.progress;
    c.velocity = damp(c.velocity, clamp(v, -8, 8), 10, dt);

    const { width: vw, height: vh } = state.viewport;
    const pxToWorld = vh / Math.max(1, state.size.height);
    let panelH;
    let topY;
    let baseX;
    if (c.landscape) {
      panelH = vh * 0.6;
      topY = panelH / 2 + vh * 0.03;
      baseX = vw * 0.265;
    } else {
      const top = vh / 2 - c.safeTop * pxToWorld;
      const bottom = -vh / 2 + c.safeBottom * pxToWorld;
      const available = Math.max(0.8, top - bottom);
      panelH = Math.min(available * 0.88, (vw * 0.68) / IMAGE_ASPECT);
      topY = (top + bottom) / 2 + panelH / 2 + panelH * 0.03;
      baseX = 0;
    }
    const panelW = panelH * IMAGE_ASPECT;
    const spacing = panelW * (c.landscape ? 0.98 : 0.9);
    const depth = panelW * 0.85;
    const t = state.clock.elapsedTime;
    const swing = Math.min(Math.abs(c.velocity) * 0.35, 1.6);

    let nearest = 0;
    let nearestDistance = Infinity;
    for (let i = 0; i < n; i++) {
      const group = groups.current[i];
      if (!group) continue;
      const offset = wrap(i - c.progress, n);
      const a = Math.abs(offset);
      const s = Math.sign(offset);
      if (a < nearestDistance) {
        nearestDistance = a;
        nearest = i;
      }
      const x = s * (a <= 1 ? a * spacing : spacing + (a - 1) * spacing * 0.45);
      const fade = 1 - smoothstep(1.3, 1.9, a);
      group.visible = fade > 0.01;
      group.position.set(baseX + x, topY, -Math.min(a, 2) * depth);
      group.rotation.set(
        0,
        -s * Math.min(a, 1) * 0.62,
        Math.sin(t * 0.6 + i * 1.9) * 0.012 - c.velocity * 0.03 * (1 - Math.min(a, 1))
      );
      group.scale.setScalar(panelW * (1 - Math.min(a, 2) * 0.07));

      const banner = parts.banners[i];
      const u = banner.panel.uniforms;
      u.uTime.value = t;
      u.uDim.value = Math.min(a, 1.2) * 0.38;
      u.uOpacity.value = fade;
      u.uSwing.value = swing;
      u.uActive.value = 1 - Math.min(a, 1);
      banner.rod.opacity = fade;
      banner.cord.material.opacity = fade * 0.72;
      const panel = panels.current[i];
      if (panel) panel.renderOrder = 10 - Math.round(a * 3);
    }

    if (nearest !== active.current) {
      active.current = nearest;
      onActiveChange(nearest);
    }
  });

  const handleClick = (i) => (event) => {
    event.stopPropagation();
    if (event.delta > 8) return;
    if (i === active.current) {
      onSelect(i);
      return;
    }
    const c = controls.current;
    const n = looks.length;
    const current = Math.round(c.target);
    c.target = current + wrap(i - (((current % n) + n) % n), n);
  };

  if (!parts) return null;

  return (
    <>
      {parts.banners.map((banner, i) => (
        <group
          key={`${urls[i]}-${i}`}
          ref={(el) => {
            groups.current[i] = el;
          }}
        >
          <mesh
            ref={(el) => {
              panels.current[i] = el;
            }}
            geometry={parts.panelGeometry}
            material={banner.panel}
            position={[0, -PANEL_H / 2 - 0.035, 0]}
            scale={[1, PANEL_H, 1]}
            onClick={handleClick(i)}
          />
          <mesh
            geometry={parts.rodGeometry}
            material={banner.rod}
            rotation={[0, 0, Math.PI / 2]}
            scale={[0.016, 1.12, 0.016]}
          />
          <mesh geometry={parts.capGeometry} material={banner.rod} position={[-0.57, 0, 0]} scale={0.03} />
          <mesh geometry={parts.capGeometry} material={banner.rod} position={[0.57, 0, 0]} scale={0.03} />
          <mesh
            geometry={parts.rodGeometry}
            material={banner.rod}
            position={[0, -PANEL_H - 0.07, 0]}
            rotation={[0, 0, Math.PI / 2]}
            scale={[0.013, 1.06, 0.013]}
          />
          <mesh
            geometry={parts.capGeometry}
            material={banner.rod}
            position={[-0.54, -PANEL_H - 0.07, 0]}
            scale={0.022}
          />
          <mesh
            geometry={parts.capGeometry}
            material={banner.rod}
            position={[0.54, -PANEL_H - 0.07, 0]}
            scale={0.022}
          />
          <primitive object={banner.cord} />
        </group>
      ))}
    </>
  );
}

function Sparks({ count }) {
  const gl = useThree((state) => state.gl);

  const { geometry, material } = useMemo(() => {
    const geom = new THREE.BufferGeometry();
    const positions = new Float32Array(count * 3);
    const seeds = new Float32Array(count);
    for (let i = 0; i < count; i++) {
      positions[i * 3] = (Math.random() - 0.5) * 9;
      positions[i * 3 + 1] = (Math.random() - 0.5) * 6.4;
      positions[i * 3 + 2] = -2.6 + Math.random() * 4.2;
      seeds[i] = Math.random();
    }
    geom.setAttribute("position", new THREE.BufferAttribute(positions, 3));
    geom.setAttribute("aSeed", new THREE.BufferAttribute(seeds, 1));
    const mat = new THREE.ShaderMaterial({
      vertexShader: sparkVertex,
      fragmentShader: sparkFragment,
      transparent: true,
      depthWrite: false,
      blending: THREE.NormalBlending,
      uniforms: { uTime: { value: 0 }, uPR: { value: 1 } },
    });
    return { geometry: geom, material: mat };
  }, [count]);

  useEffect(
    () => () => {
      geometry.dispose();
      material.dispose();
    },
    [geometry, material]
  );

  useFrame((_, delta) => {
    material.uniforms.uTime.value += Math.min(delta, 0.05);
    material.uniforms.uPR.value = gl.getPixelRatio();
  });

  return <points geometry={geometry} material={material} frustumCulled={false} />;
}

function CameraRig({ controls, reducedMotion }) {
  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.05);
    const c = controls.current;
    const t = state.clock.elapsedTime;
    const drift = reducedMotion ? 0 : 1;
    const tx = c.pointer.x * 0.28 + Math.sin(t * 0.25) * 0.1 * drift;
    const ty = c.pointer.y * 0.18 + Math.cos(t * 0.21) * 0.06 * drift;
    state.camera.position.x = damp(state.camera.position.x, tx, 2.5, dt);
    state.camera.position.y = damp(state.camera.position.y, ty, 2.5, dt);
    state.camera.lookAt(0, 0, -1.5);
  });
  return null;
}

function NewArrivalsHero5174Scene(props) {
  const { looks, controls, running, reducedMotion } = props;
  return (
    <Canvas
      flat
      dpr={[1, 1.75]}
      frameloop={running ? "always" : "never"}
      camera={{ position: [0, 0, 6], fov: 40, near: 0.1, far: 40 }}
      gl={{ antialias: true, alpha: false, powerPreference: "high-performance" }}
      style={{ touchAction: "pan-y" }}
    >
      <color attach="background" args={[IVORY]} />
      <ambientLight intensity={1.5} />
      <directionalLight position={[-2.5, 3.5, 5]} intensity={2.2} color="#fff7ea" />
      <directionalLight position={[3, -1.5, 4]} intensity={0.9} color="#ffe9d6" />
      <DhakaWall looks={looks} controls={controls} reducedMotion={reducedMotion} />
      <Suspense fallback={null}>
        <Banners {...props} />
      </Suspense>
      <Sparks count={reducedMotion ? 60 : 190} />
      <CameraRig controls={controls} reducedMotion={reducedMotion} />
    </Canvas>
  );
}

export default memo(NewArrivalsHero5174Scene);
