import * as THREE from 'three';
import type { VisualizerConfig, VisualizerStyleId } from '../types/editor';

/**
 * High-Definition (1080p) Three.js + Custom GLSL Shader Visualizer Engine
 * Renders 10 completely distinct audio-reactive visualizers through a single shared WebGL context
 * (safe for mobile GPUs, zero context exhaustion, identical output in preview and exported 1080p video).
 */

const SPECTRUM_SIZE = 128;

// Reusable module-scope math objects (zero GC churn inside render loop)
const _c1 = new THREE.Color();
const _c2 = new THREE.Color();
const _dummy = new THREE.Object3D();

const isSoftwareGl = (() => {
  if (typeof document === 'undefined') return true;
  try {
    const probe = document.createElement('canvas');
    const gl = probe.getContext('webgl2') || probe.getContext('webgl');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) || '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
})();

// Shared noise & audio-sampling GLSL ES 1.00 helpers
const GLSL_COMMON = /* glsl */ `
  uniform float uTime;
  uniform vec2 uResolution;
  uniform vec2 uCenter;
  uniform float uScale;
  uniform float uBeat;
  uniform float uBass;
  uniform float uMid;
  uniform float uHigh;
  uniform float uGlow;
  uniform float uSparks;
  uniform vec3 uColor1;
  uniform vec3 uColor2;
  uniform float uCircleR;
  uniform sampler2D uSpectrum;

  float hash21(vec2 p) {
    p = fract(p * vec2(123.34, 456.21));
    p += dot(p, p + 45.32);
    return fract(p.x * p.y);
  }

  float hash11(float p) {
    p = fract(p * 0.1031);
    p *= p + 33.33;
    p *= p + p;
    return fract(p);
  }

  float vnoise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    float a = hash21(i);
    float b = hash21(i + vec2(1.0, 0.0));
    float c = hash21(i + vec2(0.0, 1.0));
    float d = hash21(i + vec2(1.0, 1.0));
    return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
  }

  float fbm(vec2 p) {
    float v = 0.0;
    float a = 0.5;
    mat2 rot = mat2(0.80, 0.60, -0.60, 0.80);
    for (int i = 0; i < 4; i++) {
      v += a * vnoise(p);
      p = rot * p * 2.04 + vec2(1.7, 9.2);
      a *= 0.5;
    }
    return v;
  }

  float sampleSpec(float u) {
    return texture2D(uSpectrum, vec2(clamp(u, 0.005, 0.995), 0.5)).r;
  }

  vec2 toLocal(vec2 uv) {
    float minDim = max(1.0, min(uResolution.x, uResolution.y));
    vec2 px = (uv - uCenter) * uResolution;
    return px / (minDim * max(0.25, uScale));
  }

  float safeAtan(float y, float x) {
    if (abs(x) < 0.0001 && abs(y) < 0.0001) return 0.0;
    return atan(y, x);
  }
`;

const FULLSCREEN_VERT = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = vec4(position.xy, 0.0, 1.0);
  }
`;

// 1) Golden Rays Around Photo Circle
const FRAG_GOLDEN_RAYS = /* glsl */ `
  precision highp float;
  varying vec2 vUv;
  ${GLSL_COMMON}

  void main() {
    vec2 p = toLocal(vUv);
    float d = length(p);
    float ang = safeAtan(p.y, p.x);
    float normAng = (ang + 3.14159265) / 6.2831853;
    float symAng = abs(normAng * 2.0 - 1.0);

    float spec = sampleSpec(symAng * 0.78);
    float spec2 = sampleSpec(fract(symAng * 1.35 + 0.08) * 0.72);
    float r0 = max(0.09, uCircleR);

    vec3 col = vec3(0.0);
    float alpha = 0.0;

    // Warm volumetric Mie halo around circle
    float haloDist = max(0.0, d - r0);
    float halo = exp(-haloDist * (5.2 - uBeat * 1.1)) * (0.65 + uBass * 0.55) * uGlow;
    col += mix(uColor1, vec3(1.0, 0.94, 0.80), 0.25) * halo * 0.78;
    alpha += halo * 0.58;

    // Fine 160-ray royal crown
    float rayFreq = 160.0;
    float rayGrid = abs(sin(ang * rayFreq * 0.5));
    float rayLine = pow(max(0.0001, 1.0 - rayGrid), 7.0);
    float rayLen = r0 + 0.025 + (0.045 + spec * 0.22 + spec2 * 0.05) * (0.85 + uBeat * 0.3);
    float rayMask = smoothstep(r0 - 0.008, r0 + 0.012, d) * smoothstep(rayLen + 0.02, r0 + 0.01, d);
    float rayGlow = smoothstep(r0 - 0.015, r0 + 0.015, d) * exp(-max(0.0, d - r0) * 9.5) * (0.3 + spec * 1.1);

    vec3 rayTint = mix(uColor1, uColor2, symAng * 0.55);
    col += (mix(rayTint, vec3(1.0, 0.97, 0.88), rayLine * 0.55) * rayLine * rayMask * 1.55 + rayTint * rayGlow * 0.35) * uGlow;
    alpha += (rayLine * rayMask * 0.95 + rayGlow * 0.25) * uGlow;

    // Crisp golden outer shock ring
    float ringR = r0 + 0.012 + uBeat * 0.014;
    float ring = exp(-abs(d - ringR) * 140.0) * (0.9 + uBass * 0.6);
    col += mix(uColor1, vec3(1.0, 0.98, 0.92), 0.6) * ring * 1.4;
    alpha += ring * 0.85;

    // Anamorphic horizontal golden flare
    float flare = exp(-abs(p.y) * 32.0) * exp(-abs(p.x) * 3.1) * (0.4 + uBeat * 0.65) * uGlow;
    col += mix(uColor1, vec3(1.0), 0.45) * flare * 0.7;
    alpha += flare * 0.4;

    // Swirling golden dust embers
    if (uSparks > 0.01) {
      for (int i = 0; i < 20; i++) {
        float fi = float(i);
        float speed = 0.22 + hash11(fi * 3.1) * 0.36;
        float ph = fract(hash11(fi * 7.7) + uTime * speed);
        float a0 = hash11(fi * 11.3) * 6.2831853 + uTime * (0.14 + hash11(fi * 2.9) * 0.22) * (mod(fi, 2.0) < 0.5 ? 1.0 : -1.0);
        float dist = r0 + 0.03 + ph * 0.38;
        vec2 sp = vec2(cos(a0), sin(a0)) * dist;
        float sd = length(p - sp);
        float fade = sin(ph * 3.14159265);
        float spark = exp(-sd * (180.0 - hash11(fi * 5.2) * 55.0)) * fade * (0.8 + uHigh * 0.9 + uBeat * 0.7);
        col += mix(uColor1, vec3(1.0, 0.96, 0.82), 0.5) * spark * uSparks;
        alpha += spark * 0.85 * uSparks;
      }
    }

    gl_FragColor = vec4(col, clamp(alpha, 0.0, 1.0));
  }
`;

// 2) Realistic Fire Ring & Embers
const FRAG_FIRE_RING = /* glsl */ `
  precision highp float;
  varying vec2 vUv;
  ${GLSL_COMMON}

  void main() {
    vec2 p = toLocal(vUv);
    float d = length(p);
    float ang = safeAtan(p.y, p.x);
    float symAng = abs(((ang + 3.14159265) / 6.2831853) * 2.0 - 1.0);
    float spec = sampleSpec(symAng * 0.7);
    float r0 = max(0.11, uCircleR + 0.015);

    // Turbulent domain-warped polar plasma noise
    vec2 pCoord = vec2(cos(ang) * 2.2, sin(ang) * 2.2) + vec2(0.0, -uTime * 1.4);
    float n1 = fbm(pCoord * 1.8 + vec2(d * 6.0 - uTime * 2.6, 0.0));
    float n2 = fbm(pCoord * 3.4 - vec2(uTime * 1.1, d * 8.0 + uTime * 3.1));
    float turb = n1 * 0.65 + n2 * 0.35;

    float flameReach = 0.12 + spec * 0.18 + uBass * 0.09 + uBeat * 0.07;
    float radialPos = (d - r0) / max(0.04, flameReach);

    // Fire shell density
    float flameMask = smoothstep(-0.08, 0.05, radialPos) * (1.0 - smoothstep(0.15, 1.05, radialPos + (0.5 - turb) * 0.85));
    flameMask = clamp(flameMask, 0.0, 1.0);

    // Realistic blackbody flame ramp blended with user color accent
    vec3 coreWhite = vec3(1.0, 0.96, 0.82);
    vec3 midGold = mix(vec3(1.0, 0.56, 0.10), uColor1, 0.45);
    vec3 outerCrimson = mix(vec3(0.85, 0.12, 0.04), uColor2, 0.45);

    float heat = clamp((1.0 - radialPos * 0.92) * (0.55 + turb * 0.95), 0.0, 1.0);
    vec3 col = mix(outerCrimson, midGold, smoothstep(0.15, 0.58, heat));
    col = mix(col, coreWhite, smoothstep(0.66, 0.98, heat));
    col *= flameMask * (1.35 + uBeat * 0.6) * uGlow;

    // Hot white-orange ignition rim
    float innerRim = exp(-abs(d - r0) * 110.0) * (0.9 + uBass * 0.7);
    col += mix(midGold, coreWhite, 0.65) * innerRim * uGlow;

    // Outer ambient thermal glow
    float heatHalo = exp(-max(0.0, d - r0) * 5.2) * (0.35 + uBass * 0.35) * uGlow;
    col += mix(outerCrimson, midGold, 0.35) * heatHalo * 0.55;

    float alpha = clamp(flameMask * 0.96 + innerRim * 0.8 + heatHalo * 0.42, 0.0, 1.0);

    // Rising ballistic sparks / embers
    if (uSparks > 0.01) {
      for (int i = 0; i < 22; i++) {
        float fi = float(i);
        float spSpeed = 0.28 + hash11(fi * 4.7) * 0.42;
        float life = fract(hash11(fi * 9.3) + uTime * spSpeed);
        float baseA = hash11(fi * 6.1) * 6.2831853;
        float sway = sin(uTime * (2.5 + hash11(fi * 3.3) * 2.0) + fi) * 0.05;
        vec2 origin = vec2(cos(baseA), sin(baseA)) * (r0 + 0.03);
        vec2 sp = origin + vec2(sway + (hash11(fi * 1.9) - 0.5) * 0.16 * life, life * 0.42);
        float sd = length(p - sp);
        float ember = exp(-sd * (150.0 + life * 60.0)) * (1.0 - life) * smoothstep(0.0, 0.12, life);
        col += mix(vec3(1.0, 0.45, 0.08), vec3(1.0, 0.95, 0.75), ember) * ember * 1.9 * uSparks;
        alpha += ember * 0.9 * uSparks;
      }
    }

    gl_FragColor = vec4(col, clamp(alpha, 0.0, 1.0));
  }
`;

// 3) Realistic Water Waves with Caustics & Specular Ripples
const FRAG_WATER_WAVES = /* glsl */ `
  precision highp float;
  varying vec2 vUv;
  ${GLSL_COMMON}

  float waveHeight(vec2 p) {
    float d = length(p);
    float spec = sampleSpec(clamp(d * 1.3, 0.0, 0.9));
    float ring1 = sin(d * 28.0 - uTime * 4.6) * exp(-d * 1.8) * (0.5 + uBass * 0.95 + spec * 0.5);
    float ring2 = sin(d * 44.0 - uTime * 6.4 + 1.4) * exp(-d * 2.6) * (0.3 + uMid * 0.7);
    float crossWave = sin(p.x * 16.0 + uTime * 1.8) * cos(p.y * 14.0 - uTime * 1.5) * 0.22;
    return (ring1 + ring2 + crossWave) * (0.65 + uBeat * 0.45);
  }

  void main() {
    vec2 p = toLocal(vUv);
    float d = length(p);
    float eps = 0.006;

    // Analytic surface normal via finite differences
    float hC = waveHeight(p);
    float hX = waveHeight(p + vec2(eps, 0.0));
    float hY = waveHeight(p + vec2(0.0, eps));
    vec3 n = normalize(vec3((hC - hX) * 8.5, (hC - hY) * 8.5, 1.0));

    vec3 lightDir = normalize(vec3(0.35, 0.6, 0.75));
    vec3 viewDir = vec3(0.0, 0.0, 1.0);
    vec3 halfVec = normalize(lightDir + viewDir);

    float diff = max(0.0, dot(n, lightDir));
    float specHL = pow(max(0.0001, dot(n, halfVec)), 48.0);
    float fresnel = pow(max(0.0001, 1.0 - max(0.0, dot(n, viewDir))), 3.0);

    // Shimmering caustic mesh
    vec2 cp = p * 5.2 + n.xy * 1.1;
    float c1 = abs(sin(cp.x * 2.2 + fbm(cp + uTime * 0.45) * 5.0));
    float c2 = abs(cos(cp.y * 2.4 - fbm(cp - uTime * 0.38) * 4.5));
    float caustics = pow(max(0.0001, 1.0 - min(c1, c2)), 5.0) * (0.45 + uMid * 0.75);

    vec3 deepWater = mix(vec3(0.02, 0.12, 0.24), uColor2 * 0.35, 0.38);
    vec3 crestWater = mix(vec3(0.18, 0.72, 0.92), uColor1, 0.55);

    vec3 col = mix(deepWater, crestWater, clamp(diff * 0.6 + fresnel * 0.75 + hC * 0.35, 0.0, 1.0));
    col += mix(crestWater, vec3(1.0), 0.7) * (caustics * 0.55 + specHL * 1.65) * uGlow;

    // Bright concentric pulse crest
    float pulseWave = fract(uTime * 0.62);
    float pulseRing = exp(-abs(d - pulseWave * 0.65) * 55.0) * (1.0 - pulseWave) * (0.7 + uBeat * 0.9);
    col += mix(uColor1, vec3(0.9, 0.98, 1.0), 0.5) * pulseRing * uGlow;

    float vignette = smoothstep(0.92, 0.18, d);
    float alpha = clamp((0.36 + fresnel * 0.52 + caustics * 0.35 + specHL * 0.7 + pulseRing * 0.6) * vignette, 0.0, 0.95);
    gl_FragColor = vec4(col, alpha);
  }
`;

// 4) Colored Volumetric Smoke Plumes
const FRAG_COLOR_SMOKE = /* glsl */ `
  precision highp float;
  varying vec2 vUv;
  ${GLSL_COMMON}

  void main() {
    vec2 p = toLocal(vUv);
    float d = length(p);
    float t = uTime * 0.26;

    // Two-stage curl/domain warp for silky billowing smoke
    vec2 q = vec2(
      fbm(p * 2.1 + vec2(0.0, -t * 1.4)),
      fbm(p * 2.1 + vec2(5.2, 1.3 - t * 1.1))
    );
    vec2 r = vec2(
      fbm(p * 2.4 + 2.8 * q + vec2(1.7 + uBass * 0.5, 9.2 - t)),
      fbm(p * 2.4 + 2.8 * q + vec2(8.3, 2.8 + uMid * 0.5 - t))
    );
    float smoke = fbm(p * 2.2 + 2.3 * r);
    float density = smoothstep(0.22, 0.88, smoke) * smoothstep(0.98, 0.08, d);

    // Subtle harmonic rim energy inside smoke folds
    float edgeEnergy = smoothstep(0.45, 0.82, length(r)) * (0.55 + uBass * 0.6 + uBeat * 0.5);
    vec3 col = mix(uColor2 * 0.42, uColor1, clamp(q.x * 1.1 + edgeEnergy * 0.4, 0.0, 1.0));
    col += mix(uColor1, uColor2, r.y) * edgeEnergy * 0.85 * uGlow;
    col += vec3(1.0, 0.96, 0.92) * pow(max(0.0001, density), 3.0) * (0.28 + uHigh * 0.38) * uGlow;

    float alpha = clamp(density * (0.78 + uBass * 0.25) * uGlow, 0.0, 0.94);
    gl_FragColor = vec4(col, alpha);
  }
`;

// 5) Rain on Glass with Refractive City Bokeh Lights
const FRAG_RAIN_CITY = /* glsl */ `
  precision highp float;
  varying vec2 vUv;
  ${GLSL_COMMON}

  vec3 cityBokeh(vec2 p) {
    vec3 col = vec3(0.04, 0.05, 0.09);
    for (int i = 0; i < 16; i++) {
      float fi = float(i);
      float bx = (hash11(fi * 3.7) - 0.5) * 1.45;
      float by = (hash11(fi * 8.1) - 0.5) * 0.85;
      float br = 0.045 + hash11(fi * 5.9) * 0.11;
      float pulse = 0.72 + 0.28 * sin(uTime * (1.2 + hash11(fi * 2.3) * 1.8) + fi) + uBeat * 0.28;
      float bd = length(p - vec2(bx, by));
      float disc = smoothstep(br, br * 0.28, bd);
      vec3 tint = mod(fi, 3.0) < 1.0 ? uColor1 : (mod(fi, 3.0) < 2.0 ? uColor2 : vec3(0.98, 0.86, 0.65));
      col += tint * disc * (0.26 + hash11(fi * 4.4) * 0.24) * pulse * uGlow;
    }
    return col;
  }

  float dropLayer(vec2 uv, float scale, float speed) {
    vec2 g = uv * vec2(scale * 1.6, scale * 0.75);
    g.y += uTime * speed;
    vec2 id = floor(g);
    vec2 gv = fract(g) - 0.5;
    float rnd = hash21(id);
    float dropX = (rnd - 0.5) * 0.58;
    float yAnim = sin(uTime * speed * 1.15 + rnd * 6.2831853) * 0.24;
    vec2 dPos = gv - vec2(dropX, yAnim);
    dPos.y *= 0.62;
    float r = 0.065 + rnd * 0.075;
    float drop = smoothstep(r, r * 0.2, length(dPos));
    // Vertical wet trail
    float trailMask = smoothstep(0.032, 0.008, abs(gv.x - dropX)) * smoothstep(yAnim, yAnim + 0.42, gv.y) * smoothstep(0.49, 0.1, gv.y);
    return clamp(drop + trailMask * 0.55, 0.0, 1.0);
  }

  void main() {
    vec2 p = toLocal(vUv);
    float d1 = dropLayer(p, 7.5, 0.62);
    float d2 = dropLayer(p + vec2(0.37, 0.19), 12.5, 0.96);
    float dropSum = clamp(d1 + d2 * 0.75, 0.0, 1.0);

    // Refract background city lights through raindrop curvature
    vec2 refractOff = vec2(d1 * 0.035 - d2 * 0.025, d1 * 0.045);
    vec3 col = cityBokeh(p + refractOff);

    // Diagonal rain streaks in background
    float streak = smoothstep(0.96, 0.998, vnoise(vec2(p.x * 55.0 + p.y * 12.0, p.y * 5.0 + uTime * 9.0)));
    col += mix(vec3(0.75, 0.85, 1.0), uColor1, 0.35) * streak * (0.28 + uHigh * 0.45) * uSparks;

    // Crisp rim highlight on raindrops
    float dropSpec = smoothstep(0.55, 0.95, dropSum) * (0.65 + uHigh * 0.55);
    col += vec3(0.92, 0.96, 1.0) * dropSpec * 0.85;

    // Soft glass edge framing
    float alpha = clamp(0.45 + dropSum * 0.45 + length(col) * 0.55, 0.0, 0.94);
    gl_FragColor = vec4(col, alpha);
  }
`;

// 6) Deep-Space Galaxy & Pulsing Stars
const FRAG_GALAXY_STARS = /* glsl */ `
  precision highp float;
  varying vec2 vUv;
  ${GLSL_COMMON}

  void main() {
    vec2 p = toLocal(vUv);
    float r = length(p);
    float ang = safeAtan(p.y, p.x);

    // Spiral galaxy coordinate twist
    float twist = r * 7.8 - uTime * 0.28;
    float spiral = sin(ang * 2.0 + twist);
    float armMask = smoothstep(-0.35, 0.85, spiral) * exp(-r * 2.35);

    vec2 nebUv = vec2(cos(ang + twist * 0.4), sin(ang + twist * 0.4)) * (r * 3.8 + 0.3);
    float nebula = fbm(nebUv + vec2(uTime * 0.08, -uTime * 0.05));

    vec3 col = vec3(0.0);
    // Nebula arms tinted by user palette
    vec3 armCol = mix(uColor2, uColor1, nebula * 0.85 + (1.0 - r));
    col += armCol * armMask * (0.55 + nebula * 0.95) * (0.85 + uMid * 0.55) * uGlow;

    // Luminous pulsing galactic core
    float core = exp(-r * (6.2 - uBeat * 1.4)) * (0.95 + uBass * 0.75) * uGlow;
    col += mix(uColor1, vec3(1.0, 0.97, 0.92), smoothstep(0.2, 0.9, core)) * core * 1.15;

    // Multi-depth twinkling starfield with diffraction spikes
    vec2 starGrid = p * 18.0;
    vec2 sid = floor(starGrid);
    vec2 sgv = fract(starGrid) - 0.5;
    float rnd = hash21(sid);
    float stars = 0.0;
    if (rnd > 0.76) {
      vec2 jitter = (vec2(hash21(sid + 1.7), hash21(sid + 9.2)) - 0.5) * 0.6;
      vec2 sp = sgv - jitter;
      float sd = length(sp);
      float twinkle = 0.55 + 0.45 * sin(uTime * (2.2 + rnd * 5.0) + rnd * 20.0) + uHigh * 0.45;
      float coreDot = exp(-sd * 22.0);
      float spikeX = exp(-abs(sp.y) * 52.0) * exp(-abs(sp.x) * 8.0) * 0.45;
      float spikeY = exp(-abs(sp.x) * 52.0) * exp(-abs(sp.y) * 8.0) * 0.45;
      stars = (coreDot + spikeX + spikeY) * twinkle * (0.65 + uSparks * 0.65);
    }
    col += mix(vec3(0.95, 0.97, 1.0), uColor1, rnd) * stars * 1.35;

    float alpha = clamp(length(col) * 0.92, 0.0, 0.96);
    gl_FragColor = vec4(col, alpha);
  }
`;

// 7) Glass Equalizer Bars with Wet Floor Reflection
const FRAG_GLASS_BARS = /* glsl */ `
  precision highp float;
  varying vec2 vUv;
  ${GLSL_COMMON}

  void main() {
    vec2 p = toLocal(vUv);
    float floorY = -0.14;
    float isRefl = p.y < floorY ? 1.0 : 0.0;
    float localY = isRefl > 0.5 ? (floorY - p.y) : (p.y - floorY);

    // Subtle ripple distortion on floor reflection
    float sampleX = p.x;
    if (isRefl > 0.5) {
      sampleX += sin(localY * 65.0 - uTime * 5.0) * 0.008 * localY * 3.0;
    }

    float totalW = 1.18;
    float normX = (sampleX + totalW * 0.5) / totalW;
    float barCount = 24.0;
    vec3 col = vec3(0.0);
    float alpha = 0.0;

    if (normX >= 0.0 && normX <= 1.0 && localY >= 0.0 && localY < 0.55) {
      float idx = floor(normX * barCount);
      float cellX = fract(normX * barCount);
      float centerDist = abs((idx + 0.5) / barCount - 0.5) * 2.0;
      float level = sampleSpec(centerDist * 0.82);
      float barH = 0.055 + level * 0.36 * (1.0 - centerDist * 0.16) + uBeat * 0.04;

      float pad = 0.14;
      float inBarX = smoothstep(pad, pad + 0.05, cellX) * smoothstep(1.0 - pad, 1.0 - pad - 0.05, cellX);
      float inBarY = smoothstep(0.0, 0.008, localY) * smoothstep(barH, barH - 0.012, localY);
      float body = inBarX * inBarY;

      // Frosted glass edge specular + inner glowing core
      float glassEdge = (smoothstep(0.18, 0.0, abs(cellX - pad)) + smoothstep(0.14, 0.0, abs(cellX - (1.0 - pad)))) * inBarY * inBarX;
      float topGlow = exp(-abs(localY - barH) * 95.0) * inBarX;
      float vertGrad = clamp(localY / max(0.05, barH), 0.0, 1.0);

      vec3 barCol = mix(uColor2, uColor1, vertGrad * 0.85 + 0.15);
      vec3 glassCol = barCol * (0.68 + vertGrad * 0.52) + vec3(1.0) * (glassEdge * 0.55 + topGlow * 0.95);

      // Levitating peak cap above each glass monolith
      float capY = barH + 0.032 + uBeat * 0.014;
      float cap = inBarX * smoothstep(0.016, 0.003, abs(localY - capY));
      glassCol += mix(uColor1, vec3(1.0), 0.65) * cap * 1.45;

      float fade = isRefl > 0.5 ? exp(-localY * 5.2) * 0.44 : 1.0;
      col += glassCol * (body + cap * 0.95 + topGlow * 0.4) * fade * uGlow;
      alpha += (body * 0.86 + cap * 0.95 + topGlow * 0.4) * fade;
    }

    // Horizon reflection gleam line along the glass floor
    float floorLine = exp(-abs(p.y - floorY) * 140.0) * smoothstep(0.75, 0.0, abs(p.x)) * (0.5 + uBeat * 0.6);
    col += mix(uColor1, vec3(1.0), 0.55) * floorLine * uGlow;
    alpha += floorLine * 0.65;

    gl_FragColor = vec4(col, clamp(alpha, 0.0, 1.0));
  }
`;

// 8) Interweaving Neon Light Threads
const FRAG_NEON_THREADS = /* glsl */ `
  precision highp float;
  varying vec2 vUv;
  ${GLSL_COMMON}

  void main() {
    vec2 p = toLocal(vUv);
    float env = smoothstep(0.85, 0.15, abs(p.x));
    vec3 col = vec3(0.0);
    float alpha = 0.0;

    for (int i = 0; i < 6; i++) {
      float fi = float(i);
      float freq = 2.4 + fi * 0.85;
      float speed = (1.6 + fi * 0.45) * (mod(fi, 2.0) < 0.5 ? 1.0 : -1.0);
      float spec = sampleSpec(clamp(abs(p.x) * 0.72 + fi * 0.06, 0.0, 0.92));
      float amp = (0.08 + spec * 0.21 + uBass * 0.05) * env;
      float wy = sin(p.x * freq * 3.14159265 + uTime * speed + fi * 1.15) * amp
               + cos(p.x * (freq * 1.7) - uTime * (speed * 0.65)) * amp * 0.35;
      float dist = abs(p.y - wy);

      float core = exp(-dist * 170.0);
      float bloom = exp(-dist * 24.0) * 0.36;
      vec3 tint = mix(uColor1, uColor2, fi / 5.0);
      col += (mix(tint, vec3(1.0), 0.72) * core + tint * bloom) * env * (0.75 + uBeat * 0.45) * uGlow;
      alpha += (core * 0.95 + bloom * 0.55) * env;
    }

    gl_FragColor = vec4(col, clamp(alpha, 0.0, 1.0));
  }
`;

// 9) Background bokeh haze behind 3D instanced rose petals
const FRAG_ROSE_HAZE = /* glsl */ `
  precision highp float;
  varying vec2 vUv;
  ${GLSL_COMMON}

  void main() {
    vec2 p = toLocal(vUv);
    float d = length(p);
    float glow = exp(-d * 2.2) * (0.34 + uBass * 0.22 + uBeat * 0.16) * uGlow;
    vec3 col = mix(uColor2 * 0.65, uColor1 * 0.75, 0.4 + 0.3 * sin(uTime * 0.6 + p.y * 3.0)) * glow;
    // Soft floating golden pollen
    float pollen = 0.0;
    if (uSparks > 0.01) {
      for (int i = 0; i < 14; i++) {
        float fi = float(i);
        float px = sin(uTime * (0.4 + hash11(fi * 2.2) * 0.5) + fi * 2.1) * 0.48;
        float py = fract(hash11(fi * 7.3) - uTime * (0.09 + hash11(fi * 4.1) * 0.08)) - 0.5;
        float pd = length(p - vec2(px, py));
        pollen += exp(-pd * 95.0) * (0.65 + uHigh * 0.55);
      }
      col += mix(uColor1, vec3(1.0, 0.94, 0.8), 0.55) * pollen * uSparks;
    }
    gl_FragColor = vec4(col, clamp(glow * 0.6 + pollen * 0.7, 0.0, 0.85));
  }
`;

// 10) Core glow behind 3D Particle Heart
const FRAG_HEART_HALO = /* glsl */ `
  precision highp float;
  varying vec2 vUv;
  ${GLSL_COMMON}

  void main() {
    vec2 p = toLocal(vUv);
    float d = length(p);
    float h = exp(-d * (3.6 - uBeat * 0.9)) * (0.45 + uBass * 0.42) * uGlow;
    vec3 col = mix(uColor2, uColor1, 0.35 + 0.25 * sin(uTime * 1.4)) * h;
    gl_FragColor = vec4(col, clamp(h * 0.62, 0.0, 0.82));
  }
`;

// Shared 3D Heart Particle Shader
const HEART_POINTS_VERT = /* glsl */ `
  attribute float aPhase;
  uniform float uTime;
  uniform float uBeat;
  uniform float uBass;
  uniform float uScale;
  uniform float uPixelScale;
  varying float vPhase;
  varying float vGlow;

  void main() {
    vPhase = aPhase;
    float pulse = 1.0 + uBass * 0.14 + uBeat * 0.18;
    vec3 pos = position * pulse * max(0.4, uScale);
    // Subtle organic breathing swirl
    float swirl = sin(uTime * 1.4 + aPhase * 6.2831853) * 0.025;
    pos.x += swirl;
    pos.y += cos(uTime * 1.1 + aPhase * 6.2831853) * 0.02;
    vec4 mvPos = modelViewMatrix * vec4(pos, 1.0);
    gl_Position = projectionMatrix * mvPos;
    vGlow = 0.65 + 0.35 * sin(uTime * 3.8 + aPhase * 12.56);
    gl_PointSize = clamp((10.0 + uBeat * 6.0 + aPhase * 8.0) * uPixelScale / max(0.4, -mvPos.z), 2.0, 32.0);
  }
`;

const HEART_POINTS_FRAG = /* glsl */ `
  precision highp float;
  uniform vec3 uColor1;
  uniform vec3 uColor2;
  uniform float uGlow;
  varying float vPhase;
  varying float vGlow;

  void main() {
    vec2 pc = gl_PointCoord - 0.5;
    float d = length(pc);
    if (d > 0.5) discard;
    float soft = pow(max(0.0001, 1.0 - d * 2.0), 2.2);
    vec3 col = mix(uColor2, uColor1, vPhase);
    col = mix(col, vec3(1.0, 0.96, 0.94), smoothstep(0.5, 1.0, soft) * 0.6);
    gl_FragColor = vec4(col * (1.1 + vGlow * 0.4) * uGlow, soft * 0.92);
  }
`;

function createPetalGeometry(): THREE.BufferGeometry {
  const geo = new THREE.PlaneGeometry(0.11, 0.16, 4, 6);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const yn = (y + 0.08) / 0.16; // 0 bottom -> 1 top
    const widthCurve = Math.sin(Math.pow(yn, 0.68) * Math.PI);
    const nx = x * (0.28 + widthCurve * 1.15);
    const curl = Math.sin(yn * Math.PI) * 0.022 + (nx * nx) * 2.8;
    pos.setXYZ(i, nx, y, curl);
  }
  geo.computeVertexNormals();
  return geo;
}

interface PetalSeed {
  x: number;
  y: number;
  z: number;
  speed: number;
  rotSpeedX: number;
  rotSpeedY: number;
  rotSpeedZ: number;
  swayAmp: number;
  phase: number;
  scale: number;
}

interface SharedEngine {
  canvas: HTMLCanvasElement;
  renderer: THREE.WebGLRenderer;
  orthoScene: THREE.Scene;
  orthoCam: THREE.OrthographicCamera;
  quadMat: Record<VisualizerStyleId, THREE.ShaderMaterial>;
  quadMesh: THREE.Mesh;
  // 3D Overlay scenes for rose-petals & particle-heart
  perspCam: THREE.PerspectiveCamera;
  petalsScene: THREE.Scene;
  petalsMesh: THREE.InstancedMesh;
  petalSeeds: PetalSeed[];
  heartScene: THREE.Scene;
  heartPoints: THREE.Points;
  heartMat: THREE.ShaderMaterial;
  // Audio FFT texture
  specData: Uint8Array;
  specTex: THREE.DataTexture;
  smoothed: Float32Array;
  sharedUniforms: Record<string, THREE.IUniform>;
}

let engine: SharedEngine | null = null;
let engineFailed = false;

function getEngine(): SharedEngine | null {
  if (engineFailed) return null;
  if (engine) return engine;
  if (typeof document === 'undefined') return null;

  try {
    const canvas = document.createElement('canvas');
    canvas.width = 640;
    canvas.height = 640;

    const renderer = new THREE.WebGLRenderer({
      canvas,
      alpha: true,
      antialias: !isSoftwareGl,
      preserveDrawingBuffer: true,
      powerPreference: 'high-performance',
    });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.15;
    renderer.setClearColor(0x000000, 0);
    renderer.autoClear = false;

    const specData = new Uint8Array(SPECTRUM_SIZE * 4);
    const smoothed = new Float32Array(SPECTRUM_SIZE);
    const specTex = new THREE.DataTexture(specData, SPECTRUM_SIZE, 1, THREE.RGBAFormat);
    specTex.minFilter = THREE.LinearFilter;
    specTex.magFilter = THREE.LinearFilter;
    specTex.needsUpdate = true;

    const sharedUniforms: Record<string, THREE.IUniform> = {
      uTime: { value: 0 },
      uResolution: { value: new THREE.Vector2(640, 640) },
      uCenter: { value: new THREE.Vector2(0.5, 0.5) },
      uScale: { value: 1 },
      uBeat: { value: 0 },
      uBass: { value: 0 },
      uMid: { value: 0 },
      uHigh: { value: 0 },
      uGlow: { value: 1 },
      uSparks: { value: 1 },
      uColor1: { value: new THREE.Color('#e5bd73') },
      uColor2: { value: new THREE.Color('#d86d84') },
      uCircleR: { value: 0.175 },
      uSpectrum: { value: specTex },
    };

    const makeMat = (frag: string) =>
      new THREE.ShaderMaterial({
        uniforms: sharedUniforms,
        vertexShader: FULLSCREEN_VERT,
        fragmentShader: frag,
        transparent: true,
        depthWrite: false,
        depthTest: false,
      });

    const quadMat: Record<VisualizerStyleId, THREE.ShaderMaterial> = {
      'golden-rays': makeMat(FRAG_GOLDEN_RAYS),
      'fire-ring': makeMat(FRAG_FIRE_RING),
      'water-waves': makeMat(FRAG_WATER_WAVES),
      'color-smoke': makeMat(FRAG_COLOR_SMOKE),
      'rain-city': makeMat(FRAG_RAIN_CITY),
      'galaxy-stars': makeMat(FRAG_GALAXY_STARS),
      'glass-bars': makeMat(FRAG_GLASS_BARS),
      'neon-threads': makeMat(FRAG_NEON_THREADS),
      'rose-petals': makeMat(FRAG_ROSE_HAZE),
      'particle-heart': makeMat(FRAG_HEART_HALO),
    };

    const orthoScene = new THREE.Scene();
    const orthoCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    const quadMesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), quadMat['golden-rays']);
    orthoScene.add(quadMesh);

    const perspCam = new THREE.PerspectiveCamera(42, 1, 0.1, 20);
    perspCam.position.set(0, 0, 3.1);

    // 9) 3D Instanced Velvet Rose Petals
    const petalsScene = new THREE.Scene();
    const ambLight = new THREE.HemisphereLight(0xffe8e0, 0x3b121c, 1.35);
    const keyLight = new THREE.DirectionalLight(0xffdfb8, 2.2);
    keyLight.position.set(2.5, 3.2, 4);
    petalsScene.add(ambLight, keyLight);

    const petalCount = 72;
    const petalGeo = createPetalGeometry();
    const petalMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.58,
      metalness: 0.08,
      side: THREE.DoubleSide,
    });
    const petalsMesh = new THREE.InstancedMesh(petalGeo, petalMat, petalCount);
    petalsMesh.frustumCulled = false;

    const petalSeeds: PetalSeed[] = [];
    for (let i = 0; i < petalCount; i++) {
      const r = (i * 0.6180339) % 1;
      const r2 = ((i * 1.3247179) % 1);
      petalSeeds.push({
        x: (r - 0.5) * 3.2,
        y: (r2 - 0.5) * 2.8,
        z: ((i * 0.37) % 1) * 1.8 - 0.9,
        speed: 0.24 + ((i * 0.19) % 0.38),
        rotSpeedX: 0.7 + ((i * 0.23) % 1.4),
        rotSpeedY: 0.9 + ((i * 0.31) % 1.6),
        rotSpeedZ: 0.4 + ((i * 0.17) % 0.9),
        swayAmp: 0.18 + ((i * 0.29) % 0.32),
        phase: (i * 2.13) % (Math.PI * 2),
        scale: 0.72 + ((i * 0.43) % 0.95),
      });
    }
    petalsScene.add(petalsMesh);

    // 10) 3D Volumetric Particle Heart
    const heartScene = new THREE.Scene();
    const heartCount = 2400;
    const positions = new Float32Array(heartCount * 3);
    const phases = new Float32Array(heartCount);

    for (let i = 0; i < heartCount; i++) {
      const t = Math.random() * Math.PI * 2;
      // Parametric heart contour with layered volumetric shell depth
      const fill = 0.25 + Math.pow(Math.random(), 0.42) * 0.75;
      const hx = 16 * Math.pow(Math.sin(t), 3);
      const hy = 13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t);
      const depth = (Math.random() - 0.5) * 0.48 * Math.sin(fill * Math.PI);
      const scaleF = 0.042 * fill;
      positions[i * 3] = hx * scaleF + (Math.random() - 0.5) * 0.028;
      positions[i * 3 + 1] = (hy + 1.5) * scaleF + (Math.random() - 0.5) * 0.028;
      positions[i * 3 + 2] = depth;
      phases[i] = fill;
    }

    const heartGeo = new THREE.BufferGeometry();
    heartGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    heartGeo.setAttribute('aPhase', new THREE.BufferAttribute(phases, 1));

    const heartMat = new THREE.ShaderMaterial({
      uniforms: {
        uTime: sharedUniforms.uTime,
        uBeat: sharedUniforms.uBeat,
        uBass: sharedUniforms.uBass,
        uScale: sharedUniforms.uScale,
        uGlow: sharedUniforms.uGlow,
        uColor1: sharedUniforms.uColor1,
        uColor2: sharedUniforms.uColor2,
        uPixelScale: { value: 1.0 },
      },
      vertexShader: HEART_POINTS_VERT,
      fragmentShader: HEART_POINTS_FRAG,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const heartPoints = new THREE.Points(heartGeo, heartMat);
    heartScene.add(heartPoints);

    engine = {
      canvas,
      renderer,
      orthoScene,
      orthoCam,
      quadMat,
      quadMesh,
      perspCam,
      petalsScene,
      petalsMesh,
      petalSeeds,
      heartScene,
      heartPoints,
      heartMat,
      specData,
      specTex,
      smoothed,
      sharedUniforms,
    };
    return engine;
  } catch {
    engineFailed = true;
    return null;
  }
}

function uploadSpectrum(
  eng: SharedEngine,
  time: number,
  beatPulse: number,
  envelopeVal: number,
  liveSpectrum?: Uint8Array | null
): { bass: number; mid: number; high: number } {
  const { smoothed, specData, specTex } = eng;
  let bass = 0;
  let mid = 0;
  let high = 0;

  for (let i = 0; i < SPECTRUM_SIZE; i++) {
    const u = i / (SPECTRUM_SIZE - 1);
    let target: number;
    if (liveSpectrum && liveSpectrum.length >= 16) {
      const maxBin = Math.max(8, Math.floor(liveSpectrum.length * 0.7));
      const exact = u * (maxBin - 1);
      const i0 = Math.floor(exact);
      const i1 = Math.min(maxBin - 1, i0 + 1);
      const frac = exact - i0;
      const raw = (liveSpectrum[i0] * (1 - frac) + liveSpectrum[i1] * frac) / 255;
      target = Math.max(0.03, Math.min(1, Math.pow(Math.max(0, raw), 0.9) * 0.95 + beatPulse * 0.22 * (1 - u * 0.55)));
    } else {
      const env = envelopeVal > 0.01 ? envelopeVal : 0.45;
      const w1 = 0.5 + 0.5 * Math.sin(time * (4.1 + u * 5.8) + u * 8.2);
      const w2 = 0.5 + 0.5 * Math.cos(time * (2.4 + u * 3.2) - u * 4.9);
      target = Math.max(0.04, Math.min(1, env * (0.4 + 0.6 * (w1 * 0.65 + w2 * 0.35)) + beatPulse * 0.34 * (1 - u * 0.62)));
    }

    const prev = smoothed[i];
    const rate = target > prev ? 0.52 : 0.2;
    const val = prev + (target - prev) * rate;
    smoothed[i] = val;

    const byte = Math.round(Math.max(0, Math.min(255, val * 255)));
    specData[i * 4] = byte;
    specData[i * 4 + 1] = byte;
    specData[i * 4 + 2] = byte;
    specData[i * 4 + 3] = 255;

    if (u < 0.22) bass += val;
    else if (u < 0.62) mid += val;
    else high += val;
  }

  specTex.needsUpdate = true;
  return {
    bass: Math.min(1, bass / (SPECTRUM_SIZE * 0.22)),
    mid: Math.min(1, mid / (SPECTRUM_SIZE * 0.4)),
    high: Math.min(1, high / (SPECTRUM_SIZE * 0.38)),
  };
}

function updateRosePetals(
  eng: SharedEngine,
  time: number,
  beat: number,
  scale: number,
  color1Hex: string,
  color2Hex: string
) {
  _c1.set(color1Hex);
  _c2.set(color2Hex);
  const { petalsMesh, petalSeeds } = eng;
  for (let i = 0; i < petalSeeds.length; i++) {
    const s = petalSeeds[i];
    const cycleY = 1.65 - (((time * s.speed * (1 + beat * 0.25) + (1.65 - s.y)) % 3.3 + 3.3) % 3.3);
    const sway = Math.sin(time * 1.15 + s.phase) * s.swayAmp;
    _dummy.position.set(
      (s.x + sway) * Math.max(0.65, scale),
      cycleY,
      s.z
    );
    _dummy.rotation.set(
      time * s.rotSpeedX + s.phase,
      time * s.rotSpeedY + s.phase * 0.7,
      time * s.rotSpeedZ
    );
    const sc = s.scale * (0.88 + beat * 0.22) * Math.min(1.25, Math.max(0.6, scale));
    _dummy.scale.set(sc, sc, sc);
    _dummy.updateMatrix();
    petalsMesh.setMatrixAt(i, _dummy.matrix);
    // Tint subtly between secondary rose/ruby and primary gold-blush
    petalsMesh.setColorAt(i, i % 3 === 0 ? _c1 : _c2);
  }
  petalsMesh.instanceMatrix.needsUpdate = true;
  if (petalsMesh.instanceColor) petalsMesh.instanceColor.needsUpdate = true;
}

export interface RenderThreeVisualizerOptions {
  ctx: CanvasRenderingContext2D;
  width: number;
  height: number;
  time: number;
  config: VisualizerConfig;
  beatPulse: number;
  envelopeVal: number;
  circleRadiusNorm: number;
  liveSpectrum?: Uint8Array | null;
  isMini?: boolean;
}

/**
 * Renders the selected HD Three.js / GLSL shader visualizer onto the target 2D canvas.
 * Works identically during live preview, mini thumbnail previews, and 1080p export.
 */
export function renderThreeVisualizer(opts: RenderThreeVisualizerOptions): boolean {
  const eng = getEngine();
  if (!eng) return false;

  const {
    ctx,
    width,
    height,
    time,
    config,
    beatPulse,
    envelopeVal,
    circleRadiusNorm,
    liveSpectrum,
    isMini = false,
  } = opts;

  // Full 1080p crisp resolution in preview/export; sleek lightweight size for animated mini cards
  const maxDim = isMini ? 220 : isSoftwareGl ? 960 : 1280;
  const targetScale = Math.min(1, maxDim / Math.max(width, height, 1));
  const rw = Math.max(64, Math.round(width * targetScale));
  const rh = Math.max(64, Math.round(height * targetScale));

  if (eng.canvas.width !== rw || eng.canvas.height !== rh) {
    eng.renderer.setSize(rw, rh, false);
    eng.perspCam.aspect = rw / rh;
    eng.perspCam.updateProjectionMatrix();
  }

  const { bass, mid, high } = uploadSpectrum(eng, time, beatPulse, envelopeVal, liveSpectrum);

  const u = eng.sharedUniforms;
  u.uTime.value = time;
  (u.uResolution.value as THREE.Vector2).set(rw, rh);
  (u.uCenter.value as THREE.Vector2).set(config.x, 1.0 - config.y);
  u.uScale.value = isMini ? 1.15 : Math.max(0.35, Math.min(1.6, config.scale));
  u.uBeat.value = beatPulse;
  u.uBass.value = bass;
  u.uMid.value = mid;
  u.uHigh.value = high;
  u.uGlow.value = Math.max(0.25, Math.min(1.6, config.glowIntensity ?? 1.0));
  u.uSparks.value = Math.max(0, Math.min(1.6, config.sparksIntensity ?? 1.0));
  (u.uColor1.value as THREE.Color).set(config.color || '#e5bd73');
  (u.uColor2.value as THREE.Color).set(config.useGradient ? config.color2 || '#d86d84' : config.color || '#e5bd73');
  u.uCircleR.value = circleRadiusNorm;

  const activeStyle: VisualizerStyleId = eng.quadMat[config.style] ? config.style : 'golden-rays';
  eng.quadMesh.material = eng.quadMat[activeStyle];

  eng.renderer.clear();
  eng.renderer.render(eng.orthoScene, eng.orthoCam);

  // Additional real 3D geometry layers for rose-petals and particle-heart
  if (activeStyle === 'rose-petals') {
    updateRosePetals(
      eng,
      time,
      beatPulse,
      isMini ? 1.05 : config.scale,
      config.color || '#e5bd73',
      config.useGradient ? config.color2 || '#d86d84' : '#d86d84'
    );
    eng.renderer.clearDepth();
    eng.renderer.render(eng.petalsScene, eng.perspCam);
  } else if (activeStyle === 'particle-heart') {
    eng.heartMat.uniforms.uPixelScale.value = Math.max(0.55, Math.min(rw, rh) / 420);
    eng.heartPoints.rotation.y = Math.sin(time * 0.55) * 0.34;
    eng.heartPoints.rotation.x = Math.cos(time * 0.35) * 0.08;
    eng.renderer.clearDepth();
    eng.renderer.render(eng.heartScene, eng.perspCam);
  }

  ctx.save();
  ctx.globalCompositeOperation = 'screen';
  ctx.drawImage(eng.canvas, 0, 0, width, height);
  ctx.restore();
  return true;
}

export function renderThreeThumbnailToCanvas(
  targetCanvas: HTMLCanvasElement,
  style: VisualizerStyleId,
  color: string,
  color2: string,
  useGradient: boolean,
  time: number
): void {
  const ctx = targetCanvas.getContext('2d');
  if (!ctx) return;
  const w = targetCanvas.width;
  const h = targetCanvas.height;

  ctx.fillStyle = '#120a0c';
  ctx.fillRect(0, 0, w, h);

  const beatPulse = Math.pow(Math.max(0, Math.sin(time * Math.PI * 1.9)), 6);
  const env = 0.5 + 0.3 * (0.5 + 0.5 * Math.sin(time * 2.4));

  const ok = renderThreeVisualizer({
    ctx,
    width: w,
    height: h,
    time,
    config: {
      enabled: true,
      style,
      bgPreset: 'smoke',
      bgBlur: 0.65,
      glowIntensity: 1.05,
      sparksIntensity: 1.0,
      color,
      color2,
      useGradient,
      scale: 1.0,
      x: 0.5,
      y: style === 'glass-bars' ? 0.56 : 0.5,
      opacity: 1,
      coverScale: 1,
      coverOffsetX: 0,
      coverOffsetY: 0,
      songTitle: '',
      artistName: '',
      showMeta: false,
    },
    beatPulse,
    envelopeVal: env,
    circleRadiusNorm: 0.165,
    isMini: true,
  });

  // Subtle center medallion hint for photo-circle styles inside thumbnail
  if (ok && (style === 'golden-rays' || style === 'fire-ring')) {
    const r = Math.min(w, h) * 0.19;
    ctx.save();
    ctx.beginPath();
    ctx.arc(w / 2, h / 2, r, 0, Math.PI * 2);
    ctx.fillStyle = '#1c1213';
    ctx.fill();
    ctx.strokeStyle = color;
    ctx.lineWidth = 1.6;
    ctx.stroke();
    ctx.restore();
  }
}
