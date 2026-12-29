import type { VisualizerBgPresetId, VisualizerConfig } from '../types/editor';

/**
 * Single shared offscreen WebGL1 cinematic visualizer engine.
 * Keeps strictly ONE WebGL context alive so mobile browsers never hit
 * context limits, and composites directly onto the 2D export/preview canvas
 * via ctx.drawImage(glCanvas, 0, 0, width, height) for 100% WYSIWYG export parity.
 */

const VERT_SRC = `
attribute vec2 aPos;
varying vec2 vUv;
void main() {
  vUv = aPos * 0.5 + 0.5;
  gl_Position = vec4(aPos, 0.0, 1.0);
}
`;

const PRECISION_HEADER = `
#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
`;

const NOISE_GLSL = `
float hash21(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}

vec2 hash22(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * vec3(0.1031, 0.1030, 0.0973));
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.xx + p3.yz) * p3.zy);
}

float noise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  float a = hash21(i);
  float b = hash21(i + vec2(1.0, 0.0));
  float c = hash21(i + vec2(0.0, 1.0));
  float d = hash21(i + vec2(1.0, 1.0));
  return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
}

float fbm(vec2 p) {
  float v = 0.0;
  float a = 0.5;
  mat2 rot = mat2(0.80, 0.60, -0.60, 0.80);
  for (int i = 0; i < 4; i++) {
    v += a * noise(p);
    p = rot * p * 2.04 + vec2(1.7, 9.2);
    a *= 0.5;
  }
  return v;
}
`;

const BG_FRAG_SRC = `${PRECISION_HEADER}
varying vec2 vUv;

uniform float uTime;
uniform vec2 uRes;
uniform vec2 uCenter;
uniform vec3 uColor1;
uniform vec3 uColor2;
uniform float uBass;
uniform float uBeat;
uniform float uMode;       // 0=custom-blur, 1=fire, 2=rain, 3=smoke, 4=stars, 5=sunset-sea
uniform float uBgBlur;     // 0..1
uniform float uHasBgTex;   // 0 or 1
uniform float uBgAspect;   // texW / texH
uniform sampler2D uBgTex;

${NOISE_GLSL}

vec2 coverUv(vec2 uv, float targetAspect, float srcAspect, float zoom) {
  vec2 centered = (uv - 0.5) / max(0.01, zoom);
  if (targetAspect > srcAspect) {
    centered.y *= srcAspect / max(0.01, targetAspect);
  } else {
    centered.x *= targetAspect / max(0.01, srcAspect);
  }
  return clamp(centered + 0.5, 0.002, 0.998);
}

// Mode 0: Blurred uploaded image with golden-angle bokeh + beat breathing
vec3 renderCustomBlur(vec2 uv, float aspect) {
  float breathe = 1.03 + uBass * 0.045 + uBeat * 0.025;
  vec2 baseUv = coverUv(uv, aspect, uBgAspect, breathe);

  float radius = (0.001 + uBgBlur * 0.036);
  vec3 acc = vec3(0.0);
  float wSum = 0.0;

  // Center tap
  acc += texture2D(uBgTex, baseUv).rgb * 1.3;
  wSum += 1.3;

  // Dual-ring golden-angle bokeh disc (12 taps, super fast on mobile)
  for (int i = 0; i < 12; i++) {
    float fi = float(i);
    float ang = fi * 2.39996323;
    float r = radius * sqrt((fi + 0.5) / 12.0);
    vec2 offs = vec2(cos(ang), sin(ang) * aspect) * r;
    vec3 s = texture2D(uBgTex, clamp(baseUv + offs, 0.002, 0.998)).rgb;
    float luma = dot(s, vec3(0.299, 0.587, 0.114));
    float bokehW = 0.75 + luma * 0.7;
    acc += s * bokehW;
    wSum += bokehW;
  }

  vec3 col = acc / wSum;
  // Slightly enrich contrast & tint shadows subtly toward brand plum
  col = mix(col * vec3(0.72, 0.64, 0.80), col * 1.06, smoothstep(0.1, 0.85, dot(col, vec3(0.333))));

  // Dramatic vignette & subtle backlight glow behind circle
  vec2 dc = (uv - uCenter) * vec2(aspect, 1.0);
  float dist = length(dc);
  float glow = exp(-dist * 2.4) * (0.14 + uBass * 0.22);
  col += mix(uColor1, uColor2, 0.4) * glow;

  float vig = smoothstep(1.25, 0.25, dist);
  col *= 0.42 + 0.58 * vig;
  return col;
}

// Mode 1: Volumetric fire & embers
vec3 renderFire(vec2 uv, float aspect) {
  vec2 p = vec2((uv.x - 0.5) * aspect, uv.y);
  float t = uTime;

  // Heat haze distortion rising upward
  vec2 warp = vec2(
    fbm(p * vec2(2.6, 2.2) - vec2(0.0, t * 1.15)),
    fbm(p * vec2(2.6, 2.2) + vec2(3.7, -t * 1.35))
  );

  float flameField = fbm(vec2(p.x * 2.4 + (warp.x - 0.5) * 0.95, p.y * 1.9 - t * 1.45));
  float detail = fbm(vec2(p.x * 5.2 - (warp.y - 0.5) * 0.65, p.y * 4.1 - t * 2.35));

  float rise = smoothstep(1.02, -0.08, uv.y);
  float heat = (flameField * 0.72 + detail * 0.36) * pow(max(rise, 0.0001), 0.72);
  heat += (1.0 - smoothstep(0.0, 0.45, uv.y)) * (0.42 + uBass * 0.24);
  heat *= (0.86 + uBass * 0.3 + uBeat * 0.14);

  // Blackbody ramp: dark soot -> crimson -> vivid orange -> bright amber -> hot core
  vec3 c0 = vec3(0.04, 0.01, 0.02);
  vec3 c1 = vec3(0.45, 0.05, 0.03);
  vec3 c2 = vec3(0.95, 0.30, 0.04);
  vec3 c3 = vec3(1.00, 0.74, 0.22);
  vec3 c4 = vec3(1.00, 0.96, 0.80);

  vec3 col = mix(c0, c1, smoothstep(0.16, 0.42, heat));
  col = mix(col, c2, smoothstep(0.36, 0.62, heat));
  col = mix(col, c3, smoothstep(0.56, 0.84, heat));
  col = mix(col, c4, smoothstep(0.80, 1.08, heat));

  // Add subtle brand color reflection behind center circle
  vec2 dc = (uv - uCenter) * vec2(aspect, 1.0);
  col += uColor1 * exp(-length(dc) * 2.8) * (0.14 + uBass * 0.22);

  // Glowing rising embers
  float embers = 0.0;
  for (int layer = 0; layer < 2; layer++) {
    float fl = float(layer);
    float scale = 12.0 + fl * 9.0;
    vec2 gUv = vec2(p.x, p.y - t * (0.35 + fl * 0.22)) * scale;
    gUv.x += sin(gUv.y * 0.4 + t * (1.5 + fl) + fl * 2.0) * 0.45;
    vec2 id = floor(gUv);
    vec2 f = fract(gUv) - 0.5;
    vec2 rnd = hash22(id + fl * 17.3);
    vec2 offs = (rnd - 0.5) * 0.62;
    float d = length((f - offs) * vec2(1.15, 0.72)); // subtle vertical motion stretch
    float blink = 0.55 + 0.45 * sin(t * (4.0 + rnd.x * 5.0) + rnd.y * 25.0);
    float spark = exp(-d * 10.5) * step(0.55, rnd.y) * blink;
    embers += spark * (1.0 - uv.y * 0.55) * (0.65 + uBass * 0.45);
  }
  col += mix(vec3(1.0, 0.55, 0.14), vec3(1.0, 0.92, 0.62), 0.5) * embers;

  // Darken outer edges slightly for focus
  float vig = smoothstep(1.3, 0.25, length((uv - 0.5) * vec2(aspect, 1.0)));
  col *= 0.48 + 0.52 * vig;
  return col;
}

// Mode 2: Realistic rain drops on dark night glass refracting city bokeh
float rainDropLayer(vec2 uv, float t, float scale, out vec2 grad) {
  vec2 st = uv * scale;
  vec2 id = floor(st);
  vec2 f = fract(st) - 0.5;
  vec2 rnd = hash22(id);

  // Drop slides down slowly with micro pauses
  float speed = 0.22 + rnd.x * 0.35;
  float y = fract(t * speed + rnd.y) - 0.5;
  float dropY = 0.42 * sin(y * 6.28318 * 0.5);
  // Subtle wiggle
  float dropX = (rnd.x - 0.5) * 0.55 + sin(y * 8.0 + rnd.x * 20.0) * 0.04;

  vec2 dp = f - vec2(dropX, -dropY);
  dp.y *= 0.78;
  float mainDrop = smoothstep(0.16, 0.02, length(dp));

  // Faint wet trail above drop
  float trailMask = smoothstep(-0.02, 0.45, f.y + dropY) * smoothstep(0.09, 0.0, abs(f.x - dropX));
  float trailBeads = smoothstep(0.08, 0.01, length(vec2(f.x - dropX, fract((f.y + t * speed) * 4.5) - 0.5) * vec2(1.4, 1.0)));
  float trail = trailMask * (0.28 + 0.45 * trailBeads);

  float height = max(mainDrop, trail * 0.75);
  grad = dp * mainDrop * 2.4 + vec2((f.x - dropX) * trail * 0.6, 0.0);
  return height;
}

vec3 cityBokeh(vec2 uv, float aspect) {
  vec3 col = mix(vec3(0.03, 0.03, 0.07), vec3(0.09, 0.06, 0.14), smoothstep(0.95, 0.0, uv.y));
  // Soft street lamps & neon city bokeh orbs
  for (int i = 0; i < 10; i++) {
    float fi = float(i);
    vec2 rnd = hash22(vec2(fi * 3.1, fi * 7.7));
    vec2 pos = vec2(rnd.x, 0.18 + rnd.y * 0.7);
    pos.x += sin(uTime * 0.15 + fi) * 0.025;
    float d = length((uv - pos) * vec2(aspect, 1.0));
    float rad = 0.06 + rnd.x * 0.14;
    float orb = smoothstep(rad, rad * 0.18, d);
    vec3 tint = mod(fi, 3.0) < 1.0
      ? uColor1
      : (mod(fi, 3.0) < 2.0 ? uColor2 : vec3(0.42, 0.68, 1.0));
    col += tint * orb * (0.22 + 0.15 * sin(uTime * 0.8 + fi * 1.9) + uBass * 0.16);
  }
  return col;
}

vec3 renderRain(vec2 uv, float aspect) {
  vec2 g1, g2;
  float r1 = rainDropLayer(vec2(uv.x * aspect, uv.y), uTime * 0.55, 6.5, g1);
  float r2 = rainDropLayer(vec2(uv.x * aspect + 2.3, uv.y + 1.1), uTime * 0.36 + 4.1, 11.5, g2);

  // Static tiny condensation beads
  vec2 sUv = vec2(uv.x * aspect, uv.y) * 24.0;
  vec2 sRnd = hash22(floor(sUv));
  vec2 sF = fract(sUv) - 0.5 - (sRnd - 0.5) * 0.45;
  float staticBead = smoothstep(0.18, 0.03, length(sF)) * step(0.62, sRnd.y);

  vec2 refractOff = (g1 * 0.09 + g2 * 0.05 + sF * staticBead * 0.035);
  vec2 sampleUv = clamp(uv + refractOff, 0.002, 0.998);

  vec3 col;
  if (uHasBgTex > 0.5) {
    // Refract user photo gently through wet glass
    col = renderCustomBlur(sampleUv, aspect) * 0.92;
  } else {
    col = cityBokeh(sampleUv, aspect);
  }

  // Cool blue-violet moody window sheen + specular rim highlights on drops
  float spec = clamp(length(g1) * 0.9 + length(g2) * 0.65 + staticBead * 0.3, 0.0, 1.0);
  col += mix(vec3(0.68, 0.82, 1.0), uColor1, 0.38) * spec * (0.28 + uBass * 0.18);

  // Wet film darkening between drops
  float clearMask = clamp(r1 + r2 * 0.8 + staticBead * 0.4, 0.0, 1.0);
  col *= mix(0.86, 1.14, clearMask);

  // Subtle backlit glow behind circle
  float dc = length((uv - uCenter) * vec2(aspect, 1.0));
  col += mix(uColor1, uColor2, 0.5) * exp(-dc * 2.5) * (0.12 + uBass * 0.22);
  return col;
}

// Mode 3: Dramatic swirling volumetric smoke backlit by center circle
vec3 renderSmoke(vec2 uv, float aspect) {
  vec2 p = vec2((uv.x - 0.5) * aspect, uv.y - 0.5);
  float t = uTime * 0.22;

  vec2 q = vec2(
    fbm(p * 1.9 + vec2(t * 0.7, -t * 0.45)),
    fbm(p * 1.9 + vec2(5.2 - t * 0.5, 1.3 + t * 0.6))
  );
  vec2 r = vec2(
    fbm(p * 2.2 + q * 1.85 + vec2(1.7 - t * 0.4, 9.2 + t * 0.3)),
    fbm(p * 2.2 + q * 1.85 + vec2(8.3 + t * 0.35, 2.8 - t * 0.5))
  );

  float dens = fbm(p * 2.3 + r * 1.45 - vec2(0.0, t * 0.8));
  float wisps = smoothstep(0.22, 0.82, dens);

  vec2 dc = (uv - uCenter) * vec2(aspect, 1.0);
  float dist = length(dc);
  float backlight = exp(-dist * 1.85) * (0.55 + uBass * 0.48 + uBeat * 0.2);

  vec3 baseDark = vec3(0.045, 0.025, 0.068);
  vec3 tint1 = mix(uColor1, vec3(0.95, 0.85, 1.0), 0.15);
  vec3 tint2 = mix(uColor2, vec3(0.45, 0.22, 0.68), 0.35);
  vec3 smokeTint = mix(tint2, tint1, clamp(r.x * 1.2 - 0.1, 0.0, 1.0));

  vec3 col = baseDark + smokeTint * wisps * (0.24 + backlight * 0.78);
  col += tint1 * exp(-dist * 3.1) * (0.2 + uBass * 0.25);

  float vig = smoothstep(1.35, 0.2, dist);
  col *= 0.45 + 0.55 * vig;
  return col;
}

// Mode 4: Cosmic stars, nebula dust, aurora & shooting stars
float starLayer(vec2 uv, float scale, float t, float twinkleSpeed) {
  vec2 st = uv * scale;
  vec2 id = floor(st);
  vec2 f = fract(st) - 0.5;
  vec2 rnd = hash22(id);
  vec2 p = f - (rnd - 0.5) * 0.72;
  float d = length(p);
  float twinkle = 0.55 + 0.45 * sin(t * twinkleSpeed + rnd.x * 40.0);
  float core = smoothstep(0.09, 0.0, d) * twinkle;
  float flare = smoothstep(0.025, 0.0, abs(p.x)) * smoothstep(0.24, 0.0, abs(p.y))
              + smoothstep(0.025, 0.0, abs(p.y)) * smoothstep(0.24, 0.0, abs(p.x));
  float bright = step(0.86, rnd.y);
  return (core + flare * 0.28 * bright) * step(0.68, rnd.y);
}

vec3 renderStars(vec2 uv, float aspect) {
  vec2 p = vec2((uv.x - 0.5) * aspect, uv.y - 0.5);
  float t = uTime;

  vec3 col = mix(vec3(0.02, 0.015, 0.055), vec3(0.06, 0.03, 0.12), smoothstep(-0.5, 0.5, p.y));

  // Nebula dust clouds
  float neb1 = fbm(p * 2.1 + vec2(t * 0.03, -t * 0.02));
  float neb2 = fbm(p * 2.8 - vec2(t * 0.025, t * 0.015) + vec2(4.2, 1.9));
  col += uColor2 * smoothstep(0.32, 0.85, neb1) * (0.28 + uBass * 0.16);
  col += uColor1 * smoothstep(0.42, 0.9, neb2) * (0.22 + uBass * 0.18);

  // Subtle aurora wave near upper third
  float auroraArg = (uv.y - (0.68 + sin(p.x * 2.6 + t * 0.25) * 0.08)) * 7.5;
  float aurora = exp(-(auroraArg * auroraArg));
  col += mix(uColor1, vec3(0.45, 0.85, 1.0), 0.5) * aurora * (0.08 + uBass * 0.12) * fbm(vec2(p.x * 3.0 + t * 0.15, 1.0));

  // 3 parallax star layers
  float s = 0.0;
  s += starLayer(p + vec2(t * 0.004, 0.0), 10.0, t, 2.4) * 1.1;
  s += starLayer(p + vec2(t * 0.008, t * 0.002), 18.0, t, 3.6) * 0.85;
  s += starLayer(p - vec2(t * 0.005, t * 0.003), 30.0, t, 4.4) * 0.55;
  col += mix(vec3(0.85, 0.90, 1.0), vec3(1.0, 0.92, 0.72), 0.35) * s * (0.9 + uBeat * 0.35);

  // Shooting star streak every ~4.5 seconds
  float cycle = fract(t * 0.22);
  if (cycle < 0.28) {
    float pShoot = cycle / 0.28;
    vec2 head = vec2(mix(-0.7 * aspect, 0.65 * aspect, pShoot), mix(0.48, -0.15, pShoot));
    vec2 dir = normalize(vec2(1.35 * aspect, -0.63));
    vec2 rel = p - head;
    float along = dot(rel, dir);
    float perp = abs(rel.x * dir.y - rel.y * dir.x);
    float trail = smoothstep(-0.34, 0.0, along) * step(along, 0.02) * smoothstep(0.012, 0.0, perp);
    float fade = sin(pShoot * 3.14159);
    col += vec3(1.0, 0.95, 0.82) * trail * fade * 1.15;
  }

  float dc = length((uv - uCenter) * vec2(aspect, 1.0));
  col += uColor1 * exp(-dc * 2.9) * (0.14 + uBass * 0.2);
  return col;
}

// Mode 5: Sunset over animated shimmering sea
vec3 renderSunsetSea(vec2 uv, float aspect) {
  float horizon = 0.44;
  vec2 sunPos = vec2(0.5, horizon + 0.045);
  vec2 p = (uv - sunPos) * vec2(aspect, 1.0);
  float sunDist = length(p);

  if (uv.y >= horizon) {
    // Sunset Sky
    float skyT = clamp((uv.y - horizon) / (1.0 - horizon), 0.0, 1.0);
    vec3 skyLow = vec3(1.00, 0.46, 0.22);
    vec3 skyMid = vec3(0.62, 0.20, 0.42);
    vec3 skyTop = vec3(0.09, 0.06, 0.19);
    vec3 sky = mix(skyLow, skyMid, smoothstep(0.0, 0.46, skyT));
    sky = mix(sky, skyTop, smoothstep(0.35, 1.0, skyT));

    // Glowing sun orb & corona halo
    float sunHalo = exp(-sunDist * 3.2) * (0.75 + uBass * 0.35);
    float sunDisc = smoothstep(0.115, 0.095, sunDist);
    sky += vec3(1.0, 0.72, 0.30) * sunHalo;
    sky = mix(sky, vec3(1.0, 0.96, 0.82), sunDisc);

    // Backlit sunset clouds
    float cUvX = (uv.x - 0.5) * aspect * 2.1 + uTime * 0.03;
    float cUvY = (uv.y - horizon) * 6.5;
    float cl = fbm(vec2(cUvX, cUvY));
    float cloudMask = smoothstep(0.46, 0.82, cl) * smoothstep(0.0, 0.14, skyT) * smoothstep(0.95, 0.25, skyT);
    vec3 cloudCol = mix(vec3(0.22, 0.10, 0.22), vec3(1.0, 0.68, 0.35), exp(-sunDist * 2.2));
    sky = mix(sky, cloudCol, cloudMask * 0.68);
    return sky;
  } else {
    // Perspective shimmering ocean waves
    float depth = max(0.015, horizon - uv.y);
    float z = 0.26 / depth;
    vec2 wUv = vec2((uv.x - 0.5) * aspect * z * 1.4, z * 1.8 - uTime * 0.95);

    float w1 = fbm(wUv * vec2(0.8, 1.9));
    float w2 = noise(wUv * vec2(2.6, 5.8) + vec2(uTime * 0.25, -uTime * 0.85));
    float wave = w1 * 0.6 + w2 * 0.4;
    float rippleX = (wave - 0.5) * (0.045 + depth * 0.18);

    // Base sea color fading from glowing horizon to deep plum ocean
    vec3 seaFar = vec3(0.55, 0.24, 0.30);
    vec3 seaNear = vec3(0.04, 0.03, 0.09);
    vec3 col = mix(seaFar, seaNear, smoothstep(0.0, 0.42, depth));

    // Shimmering sun reflection path across water
    float dx = abs((uv.x - 0.5 + rippleX) * aspect);
    float pathWidth = 0.04 + depth * 0.32;
    float pathRatio = dx / max(0.01, pathWidth);
    float refl = exp(-(pathRatio * pathRatio));
    float sparkle = smoothstep(0.52, 0.88, wave) * (1.0 + uBass * 0.55 + uBeat * 0.25);
    col += mix(vec3(1.0, 0.42, 0.18), vec3(1.0, 0.88, 0.48), smoothstep(0.25, 0.85, sparkle)) * refl * (0.45 + sparkle * 0.85);

    // Horizon mist line glow
    col += vec3(1.0, 0.60, 0.28) * exp(-depth * 32.0) * 0.6;
    return col;
  }
}

void main() {
  float aspect = uRes.x / max(1.0, uRes.y);
  vec3 col;

  if (uMode < 0.5) {
    col = uHasBgTex > 0.5 ? renderCustomBlur(vUv, aspect) : renderSmoke(vUv, aspect);
  } else if (uMode < 1.5) {
    col = renderFire(vUv, aspect);
  } else if (uMode < 2.5) {
    col = renderRain(vUv, aspect);
  } else if (uMode < 3.5) {
    col = renderSmoke(vUv, aspect);
  } else if (uMode < 4.5) {
    col = renderStars(vUv, aspect);
  } else {
    col = renderSunsetSea(vUv, aspect);
  }

  // Subtle cinematic film grain
  float grain = (hash21(vUv * uRes + fract(uTime * 13.7)) - 0.5) * 0.025;
  col += grain;

  // Soft tone mapping for rich cinematic contrast
  col = col / (1.0 + col * 0.35);
  col = pow(max(col, vec3(0.0001)), vec3(0.95));

  gl_FragColor = vec4(clamp(col, 0.0, 1.0), 1.0);
}
`;

const FX_FRAG_SRC = `${PRECISION_HEADER}
varying vec2 vUv;

uniform float uTime;
uniform vec2 uRes;
uniform vec2 uCenter;
uniform float uRadius;     // Circle radius in min-dimension normalized units
uniform vec3 uColor1;
uniform vec3 uColor2;
uniform float uBass;
uniform float uMid;
uniform float uHigh;
uniform float uBeat;
uniform float uGlow;       // 0.2..1.5
uniform float uSparks;     // 0..1.5
uniform float uDrawRays;   // 1.0 for radial-cover rays, 0.0 for ambient FX only
uniform float uOpacity;
uniform sampler2D uSpectrum; // 128x1 smoothed FFT

${NOISE_GLSL}

const float PI = 3.14159265359;
const float TAU = 6.28318530718;

float sampleSpec(float u) {
  // Mirror across top-bottom symmetry for balanced iconic circle
  return texture2D(uSpectrum, vec2(clamp(u, 0.004, 0.996), 0.5)).r;
}

void main() {
  float minDim = min(uRes.x, uRes.y);
  vec2 p = (vUv * uRes - uCenter * uRes) / max(1.0, minDim);
  float dist = length(p);
  float ang = atan(p.y, abs(p.x) < 0.00001 && abs(p.y) < 0.00001 ? 0.00001 : p.x); // -PI..PI

  vec3 accum = vec3(0.0);
  float alphaAcc = 0.0;

  // 1) Radiant backlight bloom behind the center circle
  float glowR = uRadius * (1.85 + uBass * 0.35);
  float backlight = exp(-max(0.0, dist - uRadius * 0.85) * (3.2 / max(0.08, uRadius * 2.2)));
  float haloPulse = (0.28 + uBass * 0.36 + uBeat * 0.22) * uGlow;
  vec3 haloTint = mix(uColor1, uColor2, 0.5 + 0.5 * sin(ang * 2.0 + uTime * 0.6));
  accum += haloTint * backlight * haloPulse * smoothstep(glowR * 1.4, uRadius * 0.8, dist);

  // Subtle horizontal anamorphic cinematic flare streak on bass hits
  float streakY = exp(-abs(p.y) * (18.0 - uBass * 5.0));
  float streakX = exp(-abs(p.x) * 2.8);
  accum += mix(uColor1, vec3(1.0, 0.95, 0.85), 0.45) * streakY * streakX * (0.06 + uBass * 0.14 + uBeat * 0.1) * uGlow;

  // 2) Ultra-fine multi-layered glowing radial rays (radial-cover style)
  if (uDrawRays > 0.5) {
    // Symmetric angle u: 0 at top (-PI/2), 1 at bottom (+PI/2)
    float shifted = ang + PI * 0.5;
    float normAng = abs(atan(sin(shifted), cos(shifted))) / PI; // 0..1

    // High-density fine radial rays (128 bars around circumference)
    float numRays = 128.0;
    float rayPos = (ang / TAU + 0.5) * numRays;
    float cell = abs(fract(rayPos) - 0.5);

    // Smooth FFT sampling mapped across musical frequencies
    float specU = clamp(pow(max(normAng, 0.0001), 0.88) * 0.85, 0.0, 1.0);
    float freqLevel = sampleSpec(specU);
    float neighL = sampleSpec(specU - 0.015);
    float neighR = sampleSpec(specU + 0.015);
    float smoothLevel = freqLevel * 0.62 + (neighL + neighR) * 0.19;

    // Tapered ray length with crisp bass kick expansion
    float rStart = uRadius * 1.055;
    float maxLen = uRadius * (0.98 + uBass * 0.24);
    float rayLen = max(uRadius * 0.045, smoothLevel * maxLen);
    float rEnd = rStart + rayLen;

    float radialMask = smoothstep(rStart - 0.004, rStart + 0.003, dist)
                     * smoothstep(rEnd + 0.006, rEnd - 0.008, dist);
    float needleWidth = 0.20 + smoothLevel * 0.09;
    float needleMask = smoothstep(needleWidth, needleWidth * 0.38, cell);

    // Ray tip hot incandescent glow
    float fracAlong = clamp((dist - rStart) / max(0.001, rayLen), 0.0, 1.0);
    vec3 rayCol = mix(uColor1, uColor2, fracAlong * 0.85 + normAng * 0.15);
    // White-hot peak highlight on tips & loud beats
    rayCol = mix(rayCol, vec3(1.0, 0.97, 0.88), pow(max(fracAlong, 0.0001), 2.2) * (0.45 + smoothLevel * 0.5));

    float coreRay = radialMask * needleMask;
    accum += rayCol * coreRay * (1.05 + smoothLevel * 0.45);
    alphaAcc = max(alphaAcc, coreRay * 0.95);

    // Additive soft bloom halo around rays (no blurry canvas shadow needed!)
    float bloomMask = smoothstep(rStart - 0.016, rStart + 0.012, dist)
                    * smoothstep(rEnd + 0.042, rEnd - 0.012, dist);
    float bloomAngular = smoothstep(0.49, 0.06, cell);
    float rayGlow = bloomMask * bloomAngular * (0.34 + smoothLevel * 0.36) * uGlow;
    accum += rayCol * rayGlow;

    // Secondary wispy outer aura spikes for extra depth (64 delicate needles)
    float outerPos = (ang / TAU + 0.5) * 64.0 + uTime * 0.15;
    float outerCell = abs(fract(outerPos) - 0.5);
    float outerLen = rayLen * (1.16 + 0.12 * sin(ang * 8.0 - uTime * 2.0));
    float outerEnd = rStart + outerLen;
    float outerMask = smoothstep(rEnd * 0.96, rEnd, dist) * smoothstep(outerEnd + 0.018, outerEnd - 0.004, dist);
    float outerNeedle = smoothstep(0.14, 0.03, outerCell);
    accum += mix(uColor2, vec3(1.0, 0.94, 0.8), 0.55) * outerMask * outerNeedle * (0.45 + uHigh * 0.4) * uGlow;

    // Inner bright metallic pulse bezel ring right outside circle
    float ringD = abs(dist - uRadius * 1.035);
    float ringCore = smoothstep(0.0055, 0.001, ringD);
    float ringGlow = exp(-ringD * 68.0) * (0.55 + uBass * 0.4) * uGlow;
    vec3 ringCol = mix(uColor1, vec3(1.0, 0.96, 0.86), 0.45);
    accum += ringCol * (ringCore * 1.15 + ringGlow * 0.6);
    alphaAcc = max(alphaAcc, ringCore);
  }

  // 3) Realistic depth-layered sparks, glowing embers & motion-blur streaks
  if (uSparks > 0.01) {
    float sparkBoost = uSparks * (0.65 + uBass * 0.5 + uBeat * 0.35 + uHigh * 0.25);

    // 3a. Radial motion-blurred sparks bursting out from behind the circle
    for (int i = 0; i < 20; i++) {
      float fi = float(i);
      vec2 rnd = hash22(vec2(fi * 4.71, fi * 9.13));
      float speed = 0.18 + rnd.x * 0.32;
      float phase = fract(uTime * speed + rnd.y);
      float sAng = (rnd.x * TAU) + sin(uTime * 0.35 + fi) * 0.18;
      vec2 dir = vec2(cos(sAng), sin(sAng));

      // Depth factor (0.5 far .. 1.4 near)
      float depth = 0.55 + rnd.y * 0.85;
      float sR = uRadius * 0.95 + phase * (0.42 + depth * 0.28);
      vec2 pos = dir * sR;

      // Elongate spark along its radial velocity vector for motion blur!
      vec2 rel = p - pos;
      float along = dot(rel, dir);
      float perp = abs(rel.x * dir.y - rel.y * dir.x);
      float streakLen = (0.012 + phase * 0.022) * depth * (0.85 + uBass * 0.65);
      float thickness = (0.0024 + 0.0022 * depth);

      float dAlong = max(0.0, abs(along) - streakLen * 0.5);
      float spark = exp(-sqrt(dAlong * dAlong + perp * perp) / thickness);
      float lifeFade = sin(phase * PI) * (1.0 - phase * 0.25);
      vec3 spCol = mix(uColor1, vec3(1.0, 0.94, 0.72), smoothstep(0.0, 0.8, spark));
      if (mod(fi, 3.0) < 1.0) spCol = mix(uColor2, vec3(1.0, 0.9, 0.82), 0.5);
      accum += spCol * spark * lifeFade * 0.62 * sparkBoost;
    }

    // 3b. Soft drifting foreground bokeh dust particles
    for (int j = 0; j < 10; j++) {
      float fj = float(j);
      vec2 rnd = hash22(vec2(fj * 11.3 + 5.0, fj * 6.7 + 2.0));
      float riseP = fract(uTime * (0.06 + rnd.x * 0.09) + rnd.y);
      vec2 bPos = vec2((rnd.x - 0.5) * 1.45 + sin(uTime * 0.45 + fj) * 0.08, -0.75 + riseP * 1.5);
      float bd = length(p - bPos);
      float rad = 0.016 + rnd.y * 0.028;
      float bokeh = smoothstep(rad, rad * 0.25, bd) * sin(riseP * PI);
      vec3 bCol = mod(fj, 2.0) < 1.0 ? uColor1 : uColor2;
      accum += bCol * bokeh * 0.14 * sparkBoost;
    }
  }

  // Clean luminous output for optical screen compositing over any background or video
  float peak = max(accum.r, max(accum.g, accum.b));
  float outAlpha = clamp(max(alphaAcc, peak) * uOpacity, 0.0, 1.0);
  vec3 outCol = clamp(accum, 0.0, 1.0);

  gl_FragColor = vec4(outCol, outAlpha);
}
`;

interface GLState {
  canvas: HTMLCanvasElement;
  gl: WebGLRenderingContext;
  bgProg: WebGLProgram;
  fxProg: WebGLProgram;
  quadBuf: WebGLBuffer;
  specTex: WebGLTexture;
  bgTex: WebGLTexture;
  bgTexKey: string;
  bgTexAspect: number;
  smoothedSpec: Float32Array;
  specBytes: Uint8Array;
  lastTime: number;
  bgUniforms: Record<string, WebGLUniformLocation | null>;
  fxUniforms: Record<string, WebGLUniformLocation | null>;
}

let cachedState: GLState | null | undefined; // undefined = not tried, null = unavailable
const bgThumbCache = new Map<string, string>();

function compileShader(gl: WebGLRenderingContext, type: number, src: string): WebGLShader | null {
  const sh = gl.createShader(type);
  if (!sh) return null;
  gl.shaderSource(sh, src);
  gl.compileShader(sh);
  if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
    gl.deleteShader(sh);
    return null;
  }
  return sh;
}

function linkProgram(gl: WebGLRenderingContext, vsSrc: string, fsSrc: string): WebGLProgram | null {
  const vs = compileShader(gl, gl.VERTEX_SHADER, vsSrc);
  const fs = compileShader(gl, gl.FRAGMENT_SHADER, fsSrc);
  if (!vs || !fs) return null;
  const prog = gl.createProgram();
  if (!prog) return null;
  gl.attachShader(prog, vs);
  gl.attachShader(prog, fs);
  gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
    gl.deleteProgram(prog);
    return null;
  }
  return prog;
}

function getGLState(): GLState | null {
  if (cachedState !== undefined) return cachedState;
  if (typeof document === 'undefined') {
    cachedState = null;
    return null;
  }
  try {
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 512;
    const gl = canvas.getContext('webgl', {
      alpha: true,
      antialias: false,
      depth: false,
      stencil: false,
      premultipliedAlpha: false,
      preserveDrawingBuffer: true,
      powerPreference: 'high-performance',
    });
    if (!gl) {
      cachedState = null;
      return null;
    }

    const bgProg = linkProgram(gl, VERT_SRC, BG_FRAG_SRC);
    const fxProg = linkProgram(gl, VERT_SRC, FX_FRAG_SRC);
    if (!bgProg || !fxProg) {
      cachedState = null;
      return null;
    }

    const quadBuf = gl.createBuffer();
    if (!quadBuf) {
      cachedState = null;
      return null;
    }
    gl.bindBuffer(gl.ARRAY_BUFFER, quadBuf);
    gl.bufferData(
      gl.ARRAY_BUFFER,
      new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]),
      gl.STATIC_DRAW
    );

    const specTex = gl.createTexture();
    const bgTex = gl.createTexture();
    if (!specTex || !bgTex) {
      cachedState = null;
      return null;
    }

    gl.bindTexture(gl.TEXTURE_2D, specTex);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);

    gl.bindTexture(gl.TEXTURE_2D, bgTex);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);

    const bgUniforms: Record<string, WebGLUniformLocation | null> = {
      uTime: gl.getUniformLocation(bgProg, 'uTime'),
      uRes: gl.getUniformLocation(bgProg, 'uRes'),
      uCenter: gl.getUniformLocation(bgProg, 'uCenter'),
      uColor1: gl.getUniformLocation(bgProg, 'uColor1'),
      uColor2: gl.getUniformLocation(bgProg, 'uColor2'),
      uBass: gl.getUniformLocation(bgProg, 'uBass'),
      uBeat: gl.getUniformLocation(bgProg, 'uBeat'),
      uMode: gl.getUniformLocation(bgProg, 'uMode'),
      uBgBlur: gl.getUniformLocation(bgProg, 'uBgBlur'),
      uHasBgTex: gl.getUniformLocation(bgProg, 'uHasBgTex'),
      uBgAspect: gl.getUniformLocation(bgProg, 'uBgAspect'),
      uBgTex: gl.getUniformLocation(bgProg, 'uBgTex'),
    };

    const fxUniforms: Record<string, WebGLUniformLocation | null> = {
      uTime: gl.getUniformLocation(fxProg, 'uTime'),
      uRes: gl.getUniformLocation(fxProg, 'uRes'),
      uCenter: gl.getUniformLocation(fxProg, 'uCenter'),
      uRadius: gl.getUniformLocation(fxProg, 'uRadius'),
      uColor1: gl.getUniformLocation(fxProg, 'uColor1'),
      uColor2: gl.getUniformLocation(fxProg, 'uColor2'),
      uBass: gl.getUniformLocation(fxProg, 'uBass'),
      uMid: gl.getUniformLocation(fxProg, 'uMid'),
      uHigh: gl.getUniformLocation(fxProg, 'uHigh'),
      uBeat: gl.getUniformLocation(fxProg, 'uBeat'),
      uGlow: gl.getUniformLocation(fxProg, 'uGlow'),
      uSparks: gl.getUniformLocation(fxProg, 'uSparks'),
      uDrawRays: gl.getUniformLocation(fxProg, 'uDrawRays'),
      uOpacity: gl.getUniformLocation(fxProg, 'uOpacity'),
      uSpectrum: gl.getUniformLocation(fxProg, 'uSpectrum'),
    };

    canvas.addEventListener('webglcontextlost', (e) => {
      e.preventDefault();
      cachedState = undefined;
    });

    cachedState = {
      canvas,
      gl,
      bgProg,
      fxProg,
      quadBuf,
      specTex,
      bgTex,
      bgTexKey: '',
      bgTexAspect: 1,
      smoothedSpec: new Float32Array(128),
      specBytes: new Uint8Array(128 * 4),
      lastTime: -1,
      bgUniforms,
      fxUniforms,
    };
    return cachedState;
  } catch {
    cachedState = null;
    return null;
  }
}

function hexToVec3(hex: string): [number, number, number] {
  const clean = hex.replace('#', '').trim();
  const full =
    clean.length === 3
      ? clean
          .split('')
          .map((c) => c + c)
          .join('')
      : clean;
  const num = parseInt(full, 16);
  if (!Number.isFinite(num) || full.length !== 6) return [1, 0.75, 0.28];
  return [((num >> 16) & 255) / 255, ((num >> 8) & 255) / 255, (num & 255) / 255];
}

function bgModeIndex(mode: VisualizerBgPresetId | undefined): number {
  switch (mode) {
    case 'custom-blur':
      return 0;
    case 'fire':
      return 1;
    case 'rain':
      return 2;
    case 'smoke':
      return 3;
    case 'stars':
      return 4;
    case 'sunset-sea':
      return 5;
    default:
      return 3;
  }
}

function ensureSize(state: GLState, targetW: number, targetH: number, maxDim = 768) {
  const scale = Math.min(1, maxDim / Math.max(1, targetW, targetH));
  const w = Math.max(64, Math.round(targetW * scale));
  const h = Math.max(64, Math.round(targetH * scale));
  if (state.canvas.width !== w || state.canvas.height !== h) {
    state.canvas.width = w;
    state.canvas.height = h;
  }
  state.gl.viewport(0, 0, w, h);
  return { w, h };
}

function bindQuad(gl: WebGLRenderingContext, prog: WebGLProgram, buf: WebGLBuffer) {
  const loc = gl.getAttribLocation(prog, 'aPos');
  gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  gl.enableVertexAttribArray(loc);
  gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
}

function uploadSmoothedSpectrum(
  state: GLState,
  time: number,
  beatPulse: number,
  envelopeVal: number,
  liveSpectrum?: Uint8Array | null
): { bass: number; mid: number; high: number } {
  const sameFrame = state.lastTime >= 0 && Math.abs(time - state.lastTime) < 0.0001;
  if (sameFrame) {
    const sm = state.smoothedSpec;
    let b = 0, m = 0, h = 0;
    for (let i = 0; i < 128; i++) {
      if (i < 22) b += sm[i];
      else if (i < 72) m += sm[i];
      else h += sm[i];
    }
    return { bass: Math.min(1, b / 22), mid: Math.min(1, m / 50), high: Math.min(1, h / 56) };
  }
  const reset = state.lastTime < 0 || Math.abs(time - state.lastTime) > 0.35;
  state.lastTime = time;

  const sm = state.smoothedSpec;
  const bytes = state.specBytes;
  const hasLive = Boolean(liveSpectrum && liveSpectrum.length >= 16);

  let bassSum = 0;
  let midSum = 0;
  let highSum = 0;

  for (let i = 0; i < 128; i++) {
    const u = i / 127;
    let target = 0;
    if (hasLive && liveSpectrum) {
      const maxBin = Math.max(8, Math.floor(liveSpectrum.length * 0.72));
      const exact = u * (maxBin - 1);
      const i0 = Math.floor(exact);
      const i1 = Math.min(maxBin - 1, i0 + 1);
      const frac = exact - i0;
      const raw = (liveSpectrum[i0] * (1 - frac) + liveSpectrum[i1] * frac) / 255;
      target = Math.pow(Math.max(0, raw), 0.9) * 0.95 + beatPulse * 0.24 * (1 - u * 0.55);
    } else {
      const baseEnv = envelopeVal > 0.01 ? envelopeVal : 0.4;
      const wave1 = 0.5 + 0.5 * Math.sin(time * (4.1 + u * 6.4) + u * 11.2);
      const wave2 = 0.5 + 0.5 * Math.cos(time * (2.3 + u * 3.8) - u * 6.7);
      const wave3 = 0.5 + 0.5 * Math.sin(time * (1.7 + u * 14.0));
      target =
        baseEnv * (0.35 + 0.65 * (wave1 * 0.5 + wave2 * 0.32 + wave3 * 0.18)) +
        beatPulse * 0.34 * (1 - u * 0.65);
    }
    target = Math.max(0.03, Math.min(1, target));

    if (reset) {
      sm[i] = target;
    } else {
      const k = target > sm[i] ? 0.56 : 0.16;
      sm[i] = sm[i] + (target - sm[i]) * k;
    }

    const byteVal = Math.max(0, Math.min(255, Math.round(sm[i] * 255)));
    bytes[i * 4] = byteVal;
    bytes[i * 4 + 1] = byteVal;
    bytes[i * 4 + 2] = byteVal;
    bytes[i * 4 + 3] = 255;

    if (i < 22) bassSum += sm[i];
    else if (i < 72) midSum += sm[i];
    else highSum += sm[i];
  }

  const gl = state.gl;
  gl.activeTexture(gl.TEXTURE0);
  gl.bindTexture(gl.TEXTURE_2D, state.specTex);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 128, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, bytes);

  return {
    bass: Math.min(1, bassSum / 22),
    mid: Math.min(1, midSum / 50),
    high: Math.min(1, highSum / 56),
  };
}

function maybeUploadBgImage(state: GLState, img?: HTMLImageElement | null): boolean {
  if (!img || !img.complete || img.naturalWidth <= 0 || img.naturalHeight <= 0) {
    return false;
  }
  const key = `${img.src}|${img.naturalWidth}x${img.naturalHeight}`;
  if (state.bgTexKey === key) return true;

  try {
    const gl = state.gl;
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, state.bgTex);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, 1);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, 0);
    state.bgTexKey = key;
    state.bgTexAspect = img.naturalWidth / img.naturalHeight;
    return true;
  } catch {
    return false;
  }
}

export function isWebGLVisualizerAvailable(): boolean {
  return Boolean(getGLState());
}

/**
 * Draws a rich cinematic WebGL background onto the target 2D canvas.
 * Returns true if WebGL rendered cleanly; false if caller should fall back to 2D.
 */
export function drawWebGLVisualizerBackground(params: {
  ctx: CanvasRenderingContext2D;
  width: number;
  height: number;
  time: number;
  config: VisualizerConfig;
  beatPulse: number;
  envelopeVal: number;
  liveSpectrum?: Uint8Array | null;
}): boolean {
  const state = getGLState();
  if (!state) return false;

  const { ctx, width, height, time, config, beatPulse, envelopeVal, liveSpectrum } = params;
  const { w, h } = ensureSize(state, width, height, 720);
  const { gl, bgProg, bgUniforms } = state;

  const bands = uploadSmoothedSpectrum(state, time, beatPulse, envelopeVal, liveSpectrum);
  const c1 = hexToVec3(config.color);
  const c2 = hexToVec3(config.useGradient ? config.color2 : config.color);

  // Use uploaded bg image if present; for 'custom-blur', fall back to cover image if user only picked circle photo!
  const bgImg =
    config.bgEl && config.bgEl.complete && config.bgEl.naturalWidth > 0
      ? config.bgEl
      : config.bgPreset === 'custom-blur'
      ? config.coverEl
      : null;
  const hasTex = maybeUploadBgImage(state, bgImg);

  gl.useProgram(bgProg);
  bindQuad(gl, bgProg, state.quadBuf);
  gl.disable(gl.BLEND);
  gl.clearColor(0, 0, 0, 1);
  gl.clear(gl.COLOR_BUFFER_BIT);

  gl.uniform1f(bgUniforms.uTime, time);
  gl.uniform2f(bgUniforms.uRes, w, h);
  // GL vUv origin is bottom-left while 2D canvas origin is top-left
  gl.uniform2f(bgUniforms.uCenter, config.x, 1 - config.y);
  gl.uniform3f(bgUniforms.uColor1, c1[0], c1[1], c1[2]);
  gl.uniform3f(bgUniforms.uColor2, c2[0], c2[1], c2[2]);
  gl.uniform1f(bgUniforms.uBass, bands.bass);
  gl.uniform1f(bgUniforms.uBeat, beatPulse);
  gl.uniform1f(bgUniforms.uMode, bgModeIndex(config.bgPreset));
  gl.uniform1f(bgUniforms.uBgBlur, Math.max(0, Math.min(1, config.bgBlur ?? 0.65)));
  gl.uniform1f(bgUniforms.uHasBgTex, hasTex ? 1 : 0);
  gl.uniform1f(bgUniforms.uBgAspect, state.bgTexAspect);
  gl.activeTexture(gl.TEXTURE1);
  gl.bindTexture(gl.TEXTURE_2D, state.bgTex);
  gl.uniform1i(bgUniforms.uBgTex, 1);

  gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);

  ctx.save();
  ctx.drawImage(state.canvas, 0, 0, width, height);
  ctx.restore();
  return true;
}

/**
 * Draws glowing WebGL radial rays, backlight halo, anamorphic lens flare,
 * and volumetric motion-blurred depth sparks with transparency over any video/backdrop.
 */
export function drawWebGLVisualizerFX(params: {
  ctx: CanvasRenderingContext2D;
  width: number;
  height: number;
  time: number;
  config: VisualizerConfig;
  beatPulse: number;
  envelopeVal: number;
  circleRadiusNorm: number;
  drawRays: boolean;
  liveSpectrum?: Uint8Array | null;
}): boolean {
  const state = getGLState();
  if (!state) return false;

  const {
    ctx,
    width,
    height,
    time,
    config,
    beatPulse,
    envelopeVal,
    circleRadiusNorm,
    drawRays,
    liveSpectrum,
  } = params;

  const { w, h } = ensureSize(state, width, height, 840);
  const { gl, fxProg, fxUniforms } = state;

  const bands = uploadSmoothedSpectrum(state, time, beatPulse, envelopeVal, liveSpectrum);
  const c1 = hexToVec3(config.color);
  const c2 = hexToVec3(config.useGradient ? config.color2 : config.color);

  gl.useProgram(fxProg);
  bindQuad(gl, fxProg, state.quadBuf);
  gl.disable(gl.BLEND);
  gl.clearColor(0, 0, 0, 0);
  gl.clear(gl.COLOR_BUFFER_BIT);

  gl.uniform1f(fxUniforms.uTime, time);
  gl.uniform2f(fxUniforms.uRes, w, h);
  gl.uniform2f(fxUniforms.uCenter, config.x, 1 - config.y);
  gl.uniform1f(fxUniforms.uRadius, Math.max(0.05, circleRadiusNorm));
  gl.uniform3f(fxUniforms.uColor1, c1[0], c1[1], c1[2]);
  gl.uniform3f(fxUniforms.uColor2, c2[0], c2[1], c2[2]);
  gl.uniform1f(fxUniforms.uBass, bands.bass);
  gl.uniform1f(fxUniforms.uMid, bands.mid);
  gl.uniform1f(fxUniforms.uHigh, bands.high);
  gl.uniform1f(fxUniforms.uBeat, beatPulse);
  gl.uniform1f(fxUniforms.uGlow, Math.max(0.2, Math.min(1.6, config.glowIntensity ?? 1.0)));
  gl.uniform1f(fxUniforms.uSparks, Math.max(0, Math.min(1.6, config.sparksIntensity ?? 1.0)));
  gl.uniform1f(fxUniforms.uDrawRays, drawRays ? 1 : 0);
  gl.uniform1f(fxUniforms.uOpacity, Math.max(0.1, Math.min(1, config.opacity)));
  gl.activeTexture(gl.TEXTURE0);
  gl.bindTexture(gl.TEXTURE_2D, state.specTex);
  gl.uniform1i(fxUniforms.uSpectrum, 0);

  gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);

  ctx.save();
  ctx.globalCompositeOperation = 'screen';
  ctx.drawImage(state.canvas, 0, 0, width, height);
  ctx.restore();
  return true;
}

/**
 * Generates and caches crisp static preview thumbnails for the 6 cinematic background presets
 * using the single shared WebGL context (zero extra contexts needed!).
 */
export function getBgPresetThumbnailUrl(
  preset: VisualizerBgPresetId,
  color: string,
  color2: string
): string | null {
  const key = `${preset}|${color}|${color2}`;
  const cached = bgThumbCache.get(key);
  if (cached) return cached;

  const state = getGLState();
  if (!state) return null;

  const tw = 160;
  const th = 100;
  const { gl, bgProg, bgUniforms } = state;
  state.canvas.width = tw;
  state.canvas.height = th;
  gl.viewport(0, 0, tw, th);

  const c1 = hexToVec3(color);
  const c2 = hexToVec3(color2);

  gl.useProgram(bgProg);
  bindQuad(gl, bgProg, state.quadBuf);
  gl.disable(gl.BLEND);
  gl.uniform1f(bgUniforms.uTime, 2.4);
  gl.uniform2f(bgUniforms.uRes, tw, th);
  gl.uniform2f(bgUniforms.uCenter, 0.5, 0.52);
  gl.uniform3f(bgUniforms.uColor1, c1[0], c1[1], c1[2]);
  gl.uniform3f(bgUniforms.uColor2, c2[0], c2[1], c2[2]);
  gl.uniform1f(bgUniforms.uBass, 0.45);
  gl.uniform1f(bgUniforms.uBeat, 0.25);
  gl.uniform1f(bgUniforms.uMode, bgModeIndex(preset));
  gl.uniform1f(bgUniforms.uBgBlur, 0.7);
  gl.uniform1f(bgUniforms.uHasBgTex, 0);
  gl.uniform1f(bgUniforms.uBgAspect, 1.6);
  gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);

  try {
    const url = state.canvas.toDataURL('image/jpeg', 0.78);
    bgThumbCache.set(key, url);
    return url;
  } catch {
    return null;
  }
}
