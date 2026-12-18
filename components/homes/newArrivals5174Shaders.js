import { DHAKA_GLSL } from "@/lib/dhaka";

export const wallVertex = /* glsl */ `
uniform float uTime;
uniform float uAmp;
uniform vec2 uScale;
uniform vec2 uPointer;
uniform float uPress;
varying vec2 vUv;
varying vec3 vPosW;
varying vec3 vNormalW;
varying float vFold;

float wallHeight(vec2 p) {
  float t = uTime;
  float h = sin(p.x * 0.85 + t * 0.55) * 0.22;
  h += sin(p.y * 1.25 - t * 0.42 + p.x * 0.35) * 0.16;
  h += sin((p.x * 0.6 - p.y) * 2.3 + t * 1.05) * 0.05;
  vec2 d = p - uPointer;
  h -= exp(-dot(d, d) * 1.4) * 0.34 * uPress;
  return h * uAmp;
}

void main() {
  vUv = uv;
  vec2 p = position.xy * uScale;
  float e = 0.04;
  float h = wallHeight(p);
  float hx = wallHeight(p + vec2(e, 0.0));
  float hy = wallHeight(p + vec2(0.0, e));
  vec3 n = normalize(vec3(-(hx - h) / e, -(hy - h) / e, 1.0));
  vec4 world = modelMatrix * vec4(p, h, 1.0);
  vPosW = world.xyz;
  vNormalW = normalize(mat3(modelMatrix) * n);
  vFold = h;
  gl_Position = projectionMatrix * viewMatrix * world;
}
`;

export const wallFragment = /* glsl */ `
${DHAKA_GLSL}
uniform vec2 uThreads;
uniform vec3 uLight;
uniform float uDim;
uniform vec3 uFog;
varying vec2 vUv;
varying vec3 vPosW;
varying vec3 vNormalW;
varying float vFold;

void main() {
  vec2 t = vUv * uThreads;
  vec2 fw = fwidth(t);
  float gold;
  vec3 base = dhakaWeave(t, fw, gold);
  vec3 N = normalize(vNormalW);
  if (!gl_FrontFacing) N = -N;
  vec3 L = normalize(uLight);
  vec3 V = normalize(cameraPosition - vPosW);
  float diff = max(dot(N, L), 0.0);
  vec3 H = normalize(L + V);
  float spec = pow(max(dot(N, H), 0.0), mix(28.0, 80.0, gold));
  vec3 col = base * (0.88 + 0.16 * diff);
  col += spec * mix(0.02, 0.28, gold) * vec3(1.0, 0.92, 0.72);
  col *= 0.96 + clamp(vFold, -0.3, 0.3) * 0.18;
  col = mix(uFog, clamp(col, 0.0, 1.0), uDim);
  vec2 q = (vUv - 0.5) * vec2(1.0, 1.1);
  float vig = smoothstep(0.66, 0.14, length(q));
  col = mix(uFog, col, vig);
  gl_FragColor = vec4(col, 1.0);
}
`;

export const panelVertex = /* glsl */ `
uniform float uTime;
uniform float uPhase;
uniform float uSwing;
uniform float uBend;
varying vec2 vUv;
varying float vShade;

void main() {
  vUv = uv;
  vec3 p = position;
  float hang = 1.0 - uv.y;
  float amp = 0.01 + uSwing * 0.045;
  float r = sin(uv.y * 6.5 - uTime * 2.1 + uPhase) * amp * hang;
  r += sin(uv.x * 4.0 + uTime * 1.6 + uPhase * 1.3) * amp * 0.6 * hang;
  p.z += r - uBend * p.x * p.x;
  vShade = r;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
}
`;

export const panelFragment = /* glsl */ `
uniform sampler2D uTex;
uniform float uDim;
uniform float uOpacity;
uniform vec2 uSize;
uniform float uRadius;
uniform float uTime;
uniform float uActive;
uniform float uImgAspect;
varying vec2 vUv;
varying float vShade;

float sdRoundBox(vec2 p, vec2 b, float r) {
  vec2 q = abs(p) - b + r;
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
}

void main() {
  vec2 uv = vUv;
  float planeAspect = uSize.x / uSize.y;
  if (planeAspect < uImgAspect) {
    uv.x = (uv.x - 0.5) * (planeAspect / uImgAspect) + 0.5;
  } else {
    uv.y = (uv.y - 0.5) * (uImgAspect / planeAspect) + 0.5;
  }
  vec3 col = texture2D(uTex, uv).rgb;
  vec2 p = (vUv - 0.5) * uSize;
  float d = sdRoundBox(p, uSize * 0.5, uRadius);
  float aa = fwidth(d) * 1.2;
  float alpha = 1.0 - smoothstep(-aa, aa, d);
  float frameLine = 1.0 - smoothstep(0.0, aa * 1.5 + 0.002, abs(d + 0.035));
  col *= 1.0 + vShade * 4.5;
  float band = vUv.x * 0.8 + vUv.y * 0.6 - fract(uTime * 0.09) * 3.0 + 0.6;
  col += smoothstep(0.18, 0.0, abs(band)) * 0.12 * uActive;
  col = mix(col, vec3(0.84, 0.68, 0.38), frameLine * (0.55 + 0.4 * uActive));
  col = mix(col, vec3(0.98, 0.965, 0.933), uDim);
  gl_FragColor = vec4(col, alpha * uOpacity);
}
`;

export const sparkVertex = /* glsl */ `
attribute float aSeed;
uniform float uTime;
uniform float uPR;
varying float vTwinkle;

void main() {
  vec3 p = position;
  float speed = 0.06 + aSeed * 0.12;
  p.y = mod(p.y + 3.2 + uTime * speed, 6.4) - 3.2;
  p.x += sin(uTime * 0.4 + aSeed * 40.0) * 0.18;
  vec4 mv = modelViewMatrix * vec4(p, 1.0);
  gl_Position = projectionMatrix * mv;
  vTwinkle = 0.5 + 0.5 * sin(uTime * (1.5 + aSeed * 3.0) + aSeed * 60.0);
  gl_PointSize = (3.0 + aSeed * 6.0) * uPR * (5.0 / -mv.z);
}
`;

export const sparkFragment = /* glsl */ `
varying float vTwinkle;

void main() {
  vec2 c = gl_PointCoord - 0.5;
  float d = length(c);
  float core = smoothstep(0.5, 0.0, d);
  float ray = max(0.0, 1.0 - abs(c.x * c.y) * 80.0) * smoothstep(0.5, 0.05, d);
  float a = (core * core * 0.75 + ray * 0.3) * (0.25 + vTwinkle * 0.75) * 0.65;
  if (a < 0.01) discard;
  gl_FragColor = vec4(0.83, 0.60, 0.24, a);
}
`;
