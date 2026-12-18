export const PALETTES = {
  crimson: ["#2a070b", "#c8152f", "#f1e6d2", "#d4a74e", "#120c0b"],
  emerald: ["#0b2a22", "#b3261e", "#e3c27a", "#f5e2ac", "#1f6b52"],
  mono: ["#0d0d0d", "#efefef", "#6e6e6e", "#c2c2c2", "#262626"],
  rose: ["#1c070b", "#7d1426", "#cfd2d9", "#a8243c", "#0b0b0d"],
};

export const WALL_PALETTES = {
  crimson: ["#f7efe2", "#d94854", "#fffaf3", "#d4a64a", "#ead2b8"],
  emerald: ["#f5f1e4", "#d14d3d", "#efe0bc", "#c8983b", "#4d8c73"],
  mono: ["#f6f3ec", "#9b958e", "#ffffff", "#cbb282", "#dad4c9"],
  rose: ["#f7eef0", "#be4e67", "#fcf7f8", "#d3ab6d", "#e4c7cd"],
};

const mod = (a, b) => ((a % b) + b) % b;

export function dhakaMotif(cx, cy) {
  const r = mod(cy, 64);
  if (r < 2) return 3;
  if (r < 4) return 0;
  if (r < 6) return 1;
  if (r < 14) {
    const ly = r - 6;
    const k = Math.abs(mod(cx, 16) - 8);
    if (Math.abs(ly - k + 0.5) < 1) return mod(Math.floor(cx / 16), 2) < 0.5 ? 2 : 4;
    return 0;
  }
  if (r < 16) return 1;
  if (r < 18) return 0;
  if (r < 20) return 3;
  if (r < 48) {
    const ly = r - 20;
    const lx = mod(cx, 28);
    const d = Math.abs(lx - 13.5) + Math.abs(ly - 13.5);
    if (d < 2.5) return 3;
    if (d < 4.5) return 0;
    if (d < 6.5) return 2;
    if (d < 8.5) return 1;
    if (d < 10.5) return 4;
    if (d < 12.5) return 2;
    if (d < 14.5) return 1;
    if (d > 23.5) return 3;
    if (d > 21.5) return 2;
    return 0;
  }
  if (r < 50) return 3;
  if (r < 52) return 0;
  if (r < 54) return 1;
  if (r < 62) {
    const ly = r - 54;
    const lx = mod(cx + 4, 8);
    const d = Math.abs(lx - 3.5) + Math.abs(ly - 3.5);
    if (d < 1.5) return 3;
    if (d < 3.5) return mod(Math.floor((cx + 4) / 8), 2) < 0.5 ? 1 : 2;
    return 0;
  }
  return 1;
}

export const DHAKA_TILE = { width: 112, height: 64 };

function hexToRgb(hex) {
  const value = parseInt(hex.replace("#", ""), 16);
  return [(value >> 16) & 255, (value >> 8) & 255, value & 255];
}

export function hexToVec3(hex) {
  const [r, g, b] = hexToRgb(hex);
  return [r / 255, g / 255, b / 255];
}

const tileCache = new Map();

export function dhakaTile(palette, cell = 3) {
  const key = `${palette.join("")}:${cell}`;
  const cached = tileCache.get(key);
  if (cached) return cached;
  if (typeof document === "undefined") return "";

  const { width: W, height: H } = DHAKA_TILE;
  const canvas = document.createElement("canvas");
  canvas.width = W * cell;
  canvas.height = H * cell;
  const ctx = canvas.getContext("2d");
  if (!ctx) return "";

  const image = ctx.createImageData(canvas.width, canvas.height);
  const data = image.data;
  const colors = palette.map(hexToRgb);
  const ground = colors[0];
  const profile = Array.from(
    { length: cell },
    (_, i) => 0.66 + 0.4 * Math.sin((Math.PI * (i + 0.5)) / cell)
  );

  for (let cy = 0; cy < H; cy++) {
    for (let cx = 0; cx < W; cx++) {
      const color = colors[dhakaMotif(cx, cy)];
      const warpTop = (cx + cy) & 1;
      const tint = warpTop ? 0.3 : 0;
      const base = [0, 1, 2].map(
        (i) => color[i] * (1 - tint) + (color[i] * 0.72 + ground[i] * 0.28) * tint
      );
      for (let py = 0; py < cell; py++) {
        for (let px = 0; px < cell; px++) {
          const shade = profile[warpTop ? px : py];
          const o = ((cy * cell + py) * canvas.width + (cx * cell + px)) * 4;
          data[o] = Math.min(255, base[0] * shade);
          data[o + 1] = Math.min(255, base[1] * shade);
          data[o + 2] = Math.min(255, base[2] * shade);
          data[o + 3] = 255;
        }
      }
    }
  }

  ctx.putImageData(image, 0, 0);
  const url = canvas.toDataURL("image/png");
  tileCache.set(key, url);
  return url;
}

export const DHAKA_GLSL = /* glsl */ `
uniform vec3 uC0;
uniform vec3 uC1;
uniform vec3 uC2;
uniform vec3 uC3;
uniform vec3 uC4;

float dMod(float a, float b) { return a - b * floor(a / b); }

float dhakaMotif(vec2 c) {
  float r = dMod(c.y, 64.0);
  if (r < 2.0) return 3.0;
  if (r < 4.0) return 0.0;
  if (r < 6.0) return 1.0;
  if (r < 14.0) {
    float ly = r - 6.0;
    float k = abs(dMod(c.x, 16.0) - 8.0);
    if (abs(ly - k + 0.5) < 1.0) return dMod(floor(c.x / 16.0), 2.0) < 0.5 ? 2.0 : 4.0;
    return 0.0;
  }
  if (r < 16.0) return 1.0;
  if (r < 18.0) return 0.0;
  if (r < 20.0) return 3.0;
  if (r < 48.0) {
    float ly = r - 20.0;
    float lx = dMod(c.x, 28.0);
    float d = abs(lx - 13.5) + abs(ly - 13.5);
    if (d < 2.5) return 3.0;
    if (d < 4.5) return 0.0;
    if (d < 6.5) return 2.0;
    if (d < 8.5) return 1.0;
    if (d < 10.5) return 4.0;
    if (d < 12.5) return 2.0;
    if (d < 14.5) return 1.0;
    if (d > 23.5) return 3.0;
    if (d > 21.5) return 2.0;
    return 0.0;
  }
  if (r < 50.0) return 3.0;
  if (r < 52.0) return 0.0;
  if (r < 54.0) return 1.0;
  if (r < 62.0) {
    float ly = r - 54.0;
    float lx = dMod(c.x + 4.0, 8.0);
    float d = abs(lx - 3.5) + abs(ly - 3.5);
    if (d < 1.5) return 3.0;
    if (d < 3.5) return dMod(floor((c.x + 4.0) / 8.0), 2.0) < 0.5 ? 1.0 : 2.0;
    return 0.0;
  }
  return 1.0;
}

vec3 dhakaPalette(float i) {
  if (i < 0.5) return uC0;
  if (i < 1.5) return uC1;
  if (i < 2.5) return uC2;
  if (i < 3.5) return uC3;
  return uC4;
}

vec3 dhakaWeave(vec2 t, vec2 fw, out float gold) {
  vec2 c = floor(t);
  vec2 f = fract(t);
  float idx = dhakaMotif(c);
  vec3 col = dhakaPalette(idx);
  gold = (idx > 2.5 && idx < 3.5) ? 1.0 : 0.0;
  float warpTop = dMod(c.x + c.y, 2.0);
  float prof = mix(sin(f.y * 3.14159265), sin(f.x * 3.14159265), warpTop);
  float detail = clamp(1.6 - max(fw.x, fw.y) * 1.4, 0.0, 1.0);
  float shade = mix(0.84, 0.62 + 0.44 * prof, detail);
  col = mix(col, col * 0.72 + uC0 * 0.28, warpTop * 0.3 * detail);
  return col * shade;
}
`;
