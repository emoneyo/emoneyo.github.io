import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

let cachedSoftwareGl: boolean | null = null;
let cachedWebGlAvailable: boolean | null = null;

/**
 * Probes WebGL2 availability once without leaking active contexts.
 */
export function isWebGLAvailable(): boolean {
  if (cachedWebGlAvailable !== null) return cachedWebGlAvailable;
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    cachedWebGlAvailable = false;
    return false;
  }
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2') || canvas.getContext('webgl');
    if (!gl) {
      cachedWebGlAvailable = false;
      return false;
    }
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    cachedWebGlAvailable = true;
    return true;
  } catch {
    cachedWebGlAvailable = false;
    return false;
  }
}

/**
 * Detects software WebGL renderers (SwiftShader, llvmpipe, WARP, etc.)
 * strictly from the GPU renderer string (never user agent).
 */
export function detectSoftwareWebGL(): boolean {
  if (cachedSoftwareGl !== null) return cachedSoftwareGl;
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    cachedSoftwareGl = true;
    return true;
  }
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2');
    if (!gl) {
      cachedSoftwareGl = true;
      return true;
    }
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) || '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    cachedSoftwareGl = /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    return cachedSoftwareGl;
  } catch {
    cachedSoftwareGl = true;
    return true;
  }
}

export function prefersReducedMotion(): boolean {
  if (typeof window === 'undefined' || !window.matchMedia) return false;
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

/**
 * Waits for software WebGL draw completion via fenceSync before scheduling the next frame.
 */
export function afterDraw(
  renderer: THREE.WebGLRenderer,
  cb: () => void,
  registerTimer: (id: number) => void,
  pauseMs = 80
): void {
  const rawCtx = renderer.getContext();
  if (!rawCtx || !('fenceSync' in rawCtx)) {
    registerTimer(window.setTimeout(cb, pauseMs));
    return;
  }
  const gl = rawCtx as WebGL2RenderingContext;
  const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
  gl.flush();
  const poll = () => {
    try {
      const state = sync ? gl.getSyncParameter(sync, gl.SYNC_STATUS) : gl.SIGNALED;
      if (state === gl.UNSIGNALED) {
        registerTimer(window.setTimeout(poll, 5));
      } else {
        if (sync) gl.deleteSync(sync);
        registerTimer(window.setTimeout(cb, pauseMs));
      }
    } catch {
      registerTimer(window.setTimeout(cb, pauseMs));
    }
  };
  registerTimer(window.setTimeout(poll, 5));
}

/**
 * Generates a zero-dependency procedural studio environment map using RoomEnvironment.
 */
export function createStudioEnvironment(renderer: THREE.WebGLRenderer): THREE.Texture {
  const pmremGenerator = new THREE.PMREMGenerator(renderer);
  const envScene = new RoomEnvironment();
  const envRT = pmremGenerator.fromScene(envScene, 0.035);
  envScene.dispose();
  pmremGenerator.dispose();
  return envRT.texture;
}

/**
 * Creates a rounded rectangle THREE.Shape centered at (0, 0).
 */
export function createRoundedRectShape(width: number, height: number, radius: number): THREE.Shape {
  const s = new THREE.Shape();
  const x = -width / 2;
  const y = -height / 2;
  const r = Math.min(radius, width / 2, height / 2);
  s.moveTo(x + r, y);
  s.lineTo(x + width - r, y);
  s.quadraticCurveTo(x + width, y, x + width, y + r);
  s.lineTo(x + width, y + height - r);
  s.quadraticCurveTo(x + width, y + height, x + width - r, y + height);
  s.lineTo(x + r, y + height);
  s.quadraticCurveTo(x, y + height, x, y + height - r);
  s.lineTo(x, y + r);
  s.quadraticCurveTo(x, y, x + r, y);
  return s;
}

function drawRoundedRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
): void {
  const rad = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.lineTo(x + w - rad, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + rad);
  ctx.lineTo(x + w, y + h - rad);
  ctx.quadraticCurveTo(x + w, y + h, x + w - rad, y + h);
  ctx.lineTo(x + rad, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - rad);
  ctx.lineTo(x, y + rad);
  ctx.quadraticCurveTo(x, y, x + rad, y);
  ctx.closePath();
}

/**
 * Smooth studio cyclorama gradient texture for a BackSide backdrop sphere.
 * Eliminates harsh flat dark voids and creates a soft key-lit horizon glow.
 */
export function createStudioBackdropTexture(
  topHex = '#070e21',
  midHex = '#112147',
  bottomHex = '#050a18',
  keyGlowRgba = 'rgba(251, 191, 36, 0.14)',
  coolGlowRgba = 'rgba(56, 189, 248, 0.12)'
): THREE.CanvasTexture {
  const w = 1024;
  const h = 512;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  const vg = ctx.createLinearGradient(0, 0, 0, h);
  vg.addColorStop(0.0, topHex);
  vg.addColorStop(0.34, midHex);
  vg.addColorStop(0.54, midHex);
  vg.addColorStop(0.76, bottomHex);
  vg.addColorStop(1.0, bottomHex);
  ctx.fillStyle = vg;
  ctx.fillRect(0, 0, w, h);

  // Broad warm radial key glow at horizon center
  const g1 = ctx.createRadialGradient(w * 0.5, h * 0.44, 16, w * 0.5, h * 0.44, w * 0.36);
  g1.addColorStop(0, keyGlowRgba);
  g1.addColorStop(0.55, 'rgba(0,0,0,0)');
  ctx.fillStyle = g1;
  ctx.fillRect(0, 0, w, h);

  // Subtle side cool studio wrap glow for dimensional separation
  const g2 = ctx.createRadialGradient(w * 0.24, h * 0.42, 10, w * 0.24, h * 0.42, w * 0.30);
  g2.addColorStop(0, coolGlowRgba);
  g2.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g2;
  ctx.fillRect(0, 0, w, h);

  const g3 = ctx.createRadialGradient(w * 0.78, h * 0.42, 10, w * 0.78, h * 0.42, w * 0.28);
  g3.addColorStop(0, coolGlowRgba);
  g3.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g3;
  ctx.fillRect(0, 0, w, h);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Soft radial floor bounce light pool placed beneath pedestals & floating heroes.
 */
export function createFloorSpotlightTexture(
  innerRgba = 'rgba(253, 224, 71, 0.22)',
  midRgba = 'rgba(56, 189, 248, 0.08)'
): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, size, size);

  const cx = size / 2;
  const g = ctx.createRadialGradient(cx, cx, 8, cx, cx, cx);
  g.addColorStop(0.0, innerRgba);
  g.addColorStop(0.38, midRgba);
  g.addColorStop(0.75, 'rgba(0, 0, 0, 0)');
  g.addColorStop(1.0, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Silky multi-stop ambient occlusion contact shadow texture.
 */
export function createContactShadowTexture(color = '2, 6, 23', maxAlpha = 0.62): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const half = size / 2;

  const g = ctx.createRadialGradient(half, half, 4, half, half, half);
  g.addColorStop(0.0, `rgba(${color}, ${maxAlpha})`);
  g.addColorStop(0.32, `rgba(${color}, ${(maxAlpha * 0.62).toFixed(3)})`);
  g.addColorStop(0.64, `rgba(${color}, ${(maxAlpha * 0.2).toFixed(3)})`);
  g.addColorStop(1.0, `rgba(${color}, 0)`);

  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Fine horizontal brushed metal bump map (linear data, NoColorSpace).
 */
export function createBrushedBumpTexture(): THREE.CanvasTexture {
  const w = 512;
  const h = 512;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#808080';
  ctx.fillRect(0, 0, w, h);

  // Fine deterministic micro-brush striations
  let seed = 4219;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  for (let y = 0; y < h; y++) {
    const shade = Math.floor(114 + rand() * 28);
    ctx.fillStyle = `rgb(${shade},${shade},${shade})`;
    ctx.fillRect(0, y, w, 1);
  }
  for (let i = 0; i < 650; i++) {
    const y = Math.floor(rand() * h);
    const x = Math.floor(rand() * w);
    const len = 40 + rand() * 190;
    const bright = rand() > 0.5 ? 168 : 92;
    ctx.fillStyle = `rgba(${bright},${bright},${bright},0.22)`;
    ctx.fillRect(x, y, len, 1);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.NoColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 2);
  tex.needsUpdate = true;
  return tex;
}

/**
 * Subtle satin micro-roughness variation map (linear data, NoColorSpace).
 */
export function createSatinRoughnessTexture(baseValue = 165, spread = 24): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  const img = ctx.createImageData(size, size);
  let seed = 9187;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
  for (let i = 0; i < img.data.length; i += 4) {
    const v = Math.max(0, Math.min(255, Math.floor(baseValue + (rand() - 0.5) * spread)));
    img.data[i] = v;
    img.data[i + 1] = v;
    img.data[i + 2] = v;
    img.data[i + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.NoColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 3);
  tex.needsUpdate = true;
  return tex;
}

/**
 * Minimalist luxury concentric compass / dial floor texture with smooth radial fade.
 * Replaces cluttered square grids with razor-clean architectural rings & precision ticks.
 */
export function createArchitecturalGridTexture(
  primaryRingRgba = 'rgba(251, 191, 36, 0.24)',
  secondaryRingRgba = 'rgba(148, 163, 184, 0.14)',
  maxAnisotropy = 4
): THREE.CanvasTexture {
  const size = 1024;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, size, size);

  const cx = size / 2;
  const cy = size / 2;

  // Delicate concentric rings
  const ringSpecs: { r: number; width: number; color: string; dash?: number[] }[] = [
    { r: 120, width: 1.5, color: primaryRingRgba },
    { r: 196, width: 1.0, color: secondaryRingRgba },
    { r: 274, width: 1.6, color: primaryRingRgba },
    { r: 348, width: 1.0, color: secondaryRingRgba, dash: [6, 10] },
    { r: 422, width: 1.1, color: secondaryRingRgba },
    { r: 482, width: 0.9, color: secondaryRingRgba },
  ];

  for (const spec of ringSpecs) {
    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, spec.r, 0, Math.PI * 2);
    ctx.lineWidth = spec.width;
    ctx.strokeStyle = spec.color;
    if (spec.dash) ctx.setLineDash(spec.dash);
    ctx.stroke();
    ctx.restore();
  }

  // Fine watch-dial degree ticks around outer mid ring
  ctx.save();
  ctx.translate(cx, cy);
  for (let i = 0; i < 72; i++) {
    const angle = (i / 72) * Math.PI * 2;
    const isMajor = i % 6 === 0;
    const isQuarter = i % 18 === 0;
    const rIn = isQuarter ? 256 : isMajor ? 264 : 269;
    const rOut = isQuarter ? 286 : isMajor ? 281 : 277;
    ctx.beginPath();
    ctx.moveTo(Math.cos(angle) * rIn, Math.sin(angle) * rIn);
    ctx.lineTo(Math.cos(angle) * rOut, Math.sin(angle) * rOut);
    ctx.strokeStyle = isMajor ? primaryRingRgba : secondaryRingRgba;
    ctx.lineWidth = isQuarter ? 1.8 : isMajor ? 1.3 : 0.9;
    ctx.stroke();
  }

  // 4 ultra-subtle cardinal hairlines outside the center podium
  for (let i = 0; i < 4; i++) {
    const angle = (i / 4) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(Math.cos(angle) * 294, Math.sin(angle) * 294);
    ctx.lineTo(Math.cos(angle) * 468, Math.sin(angle) * 468);
    ctx.strokeStyle = secondaryRingRgba;
    ctx.lineWidth = 1.0;
    ctx.stroke();
  }
  ctx.restore();

  // Soft circular alpha mask so edges dissolve cleanly into the studio floor
  ctx.save();
  ctx.globalCompositeOperation = 'destination-in';
  const mask = ctx.createRadialGradient(cx, cy, size * 0.14, cx, cy, size * 0.5);
  mask.addColorStop(0.0, 'rgba(255,255,255,0.95)');
  mask.addColorStop(0.65, 'rgba(255,255,255,0.75)');
  mask.addColorStop(0.88, 'rgba(255,255,255,0.22)');
  mask.addColorStop(1.0, 'rgba(255,255,255,0)');
  ctx.fillStyle = mask;
  ctx.fillRect(0, 0, size, size);
  ctx.restore();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.min(8, maxAnisotropy);
  tex.needsUpdate = true;
  return tex;
}

/**
 * Authentic engraved 24K gold EMV smart-card chip contact plate texture.
 */
export function createEmvChipTexture(maxAnisotropy = 4): THREE.CanvasTexture {
  const w = 256;
  const h = 192;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  const g = ctx.createLinearGradient(0, 0, w, h);
  g.addColorStop(0.0, '#fef08a');
  g.addColorStop(0.32, '#f5c451');
  g.addColorStop(0.66, '#d99a1c');
  g.addColorStop(1.0, '#fde68a');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);

  // Subtle horizontal brushed sheen
  for (let y = 0; y < h; y += 2) {
    ctx.fillStyle = y % 4 === 0 ? 'rgba(255,255,255,0.08)' : 'rgba(120,53,15,0.06)';
    ctx.fillRect(0, y, w, 1);
  }

  // Engraved dark-bronze contact pad grooves
  ctx.strokeStyle = 'rgba(92, 54, 8, 0.72)';
  ctx.lineWidth = 5;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  // Outer perimeter bevel groove
  drawRoundedRectPath(ctx, 10, 10, w - 20, h - 20, 22);
  ctx.stroke();

  // Horizontal dividers
  ctx.beginPath();
  ctx.moveTo(10, h * 0.34);
  ctx.lineTo(w * 0.36, h * 0.34);
  ctx.moveTo(w * 0.64, h * 0.34);
  ctx.lineTo(w - 10, h * 0.34);

  ctx.moveTo(10, h * 0.66);
  ctx.lineTo(w * 0.36, h * 0.66);
  ctx.moveTo(w * 0.64, h * 0.66);
  ctx.lineTo(w - 10, h * 0.66);

  // Center shield lines
  ctx.moveTo(w * 0.36, 10);
  ctx.lineTo(w * 0.36, h - 10);
  ctx.moveTo(w * 0.64, 10);
  ctx.lineTo(w * 0.64, h - 10);
  ctx.stroke();

  // Inner rounded contact core
  ctx.fillStyle = 'rgba(254, 240, 138, 0.45)';
  drawRoundedRectPath(ctx, w * 0.36, h * 0.31, w * 0.28, h * 0.38, 12);
  ctx.fill();
  ctx.stroke();

  // Fine specular edge highlight along grooves
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.35)';
  ctx.lineWidth = 1.5;
  drawRoundedRectPath(ctx, 13, 13, w - 26, h - 26, 20);
  ctx.stroke();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.min(8, maxAnisotropy);
  tex.needsUpdate = true;
  return tex;
}

/**
 * Helper to draw circular engraved text cleanly around a coin rim.
 */
function drawCircularText(
  ctx: CanvasRenderingContext2D,
  text: string,
  cx: number,
  cy: number,
  radius: number,
  startAngle: number,
  arcSpan: number,
  bottomHalf = false
): void {
  const chars = text.split('');
  const step = chars.length > 1 ? arcSpan / (chars.length - 1) : 0;
  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (let i = 0; i < chars.length; i++) {
    const angle = bottomHalf ? startAngle - i * step : startAngle + i * step;
    ctx.save();
    ctx.translate(cx + Math.cos(angle) * radius, cy + Math.sin(angle) * radius);
    ctx.rotate(bottomHalf ? angle - Math.PI / 2 : angle + Math.PI / 2);
    ctx.fillText(chars[i], 0, 0);
    ctx.restore();
  }
  ctx.restore();
}

/**
 * Ultra-sharp 1024×1024 embossed 24K Gold Rupee Medallion face texture.
 * Features radial brushed gold rim, micro-beaded pearls, royal sapphire guilloché inner field,
 * engraved rim legend, and sculpted layered ₹ emblem.
 */
export function createRupeeCoinTexture(size = 1024, maxAnisotropy = 4): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const cx = size / 2;
  const cy = size / 2;
  const r = size * 0.49;

  // Base 24K brushed gold conic-style layered gradient
  const rimGrad = ctx.createLinearGradient(0, 0, size, size);
  rimGrad.addColorStop(0.0, '#fff7c2');
  rimGrad.addColorStop(0.22, '#f7c948');
  rimGrad.addColorStop(0.48, '#d49419');
  rimGrad.addColorStop(0.72, '#fde047');
  rimGrad.addColorStop(1.0, '#b5740c');
  ctx.fillStyle = rimGrad;
  ctx.fillRect(0, 0, size, size);

  // Subtle radial starburst sheen on gold bezel
  ctx.save();
  ctx.translate(cx, cy);
  for (let i = 0; i < 180; i++) {
    const a = (i / 180) * Math.PI * 2;
    const wave = Math.sin(a * 4) * 0.5 + 0.5;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    ctx.strokeStyle =
      i % 2 === 0
        ? `rgba(255, 252, 225, ${(0.03 + wave * 0.06).toFixed(3)})`
        : `rgba(120, 62, 6, ${(0.02 + (1 - wave) * 0.05).toFixed(3)})`;
    ctx.lineWidth = size * 0.004;
    ctx.stroke();
  }
  ctx.restore();

  // Outer sculpted bevel ring
  ctx.beginPath();
  ctx.arc(cx, cy, r * 0.945, 0, Math.PI * 2);
  ctx.strokeStyle = 'rgba(255, 250, 210, 0.75)';
  ctx.lineWidth = size * 0.014;
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(cx, cy, r * 0.918, 0, Math.PI * 2);
  ctx.strokeStyle = 'rgba(115, 62, 6, 0.58)';
  ctx.lineWidth = size * 0.008;
  ctx.stroke();

  // 72 precision gold pearl micro-beads inside outer lip
  const beadCount = 72;
  const beadRingR = r * 0.875;
  const beadR = size * 0.0075;
  for (let i = 0; i < beadCount; i++) {
    const a = (i / beadCount) * Math.PI * 2;
    const bx = cx + Math.cos(a) * beadRingR;
    const by = cy + Math.sin(a) * beadRingR;
    const bg = ctx.createRadialGradient(bx - beadR * 0.35, by - beadR * 0.35, 1, bx, by, beadR);
    bg.addColorStop(0, '#fffbeb');
    bg.addColorStop(0.55, '#f5c040');
    bg.addColorStop(1, '#7c4508');
    ctx.fillStyle = bg;
    ctx.beginPath();
    ctx.arc(bx, by, beadR, 0, Math.PI * 2);
    ctx.fill();
  }

  // Engraved metallic legend band (top + bottom)
  ctx.font = `800 ${Math.round(size * 0.036)}px "Inter", system-ui, -apple-system, sans-serif`;
  // Shadow pass for engraved recess depth
  ctx.fillStyle = 'rgba(255, 248, 198, 0.65)';
  drawCircularText(ctx, 'EARN MONEY ONLINE', cx, cy + 2, r * 0.775, -Math.PI * 0.82, Math.PI * 0.64, false);
  drawCircularText(ctx, 'VERIFIED • REWARD VAULT', cx, cy + 2, r * 0.775, Math.PI * 0.84, Math.PI * 0.68, true);

  ctx.fillStyle = '#5c3105';
  drawCircularText(ctx, 'EARN MONEY ONLINE', cx, cy, r * 0.775, -Math.PI * 0.82, Math.PI * 0.64, false);
  drawCircularText(ctx, 'VERIFIED • REWARD VAULT', cx, cy, r * 0.775, Math.PI * 0.84, Math.PI * 0.68, true);

  // Small diamond separators at 3 and 9 o'clock
  for (const side of [-1, 1]) {
    const dx = cx + side * r * 0.775;
    const ds = size * 0.015;
    ctx.save();
    ctx.translate(dx, cy);
    ctx.rotate(Math.PI / 4);
    ctx.fillStyle = '#6c3a06';
    ctx.fillRect(-ds / 2, -ds / 2, ds, ds);
    ctx.restore();
  }

  // Inner metallic step ring surrounding the royal sapphire inlay
  const inlayR = r * 0.665;
  ctx.beginPath();
  ctx.arc(cx, cy, inlayR + size * 0.012, 0, Math.PI * 2);
  ctx.strokeStyle = 'rgba(104, 54, 4, 0.68)';
  ctx.lineWidth = size * 0.016;
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(cx, cy, inlayR + size * 0.005, 0, Math.PI * 2);
  ctx.strokeStyle = '#fef3c7';
  ctx.lineWidth = size * 0.006;
  ctx.stroke();

  // Deep royal sapphire enamel center disc
  const enamelGrad = ctx.createRadialGradient(
    cx - inlayR * 0.28,
    cy - inlayR * 0.3,
    inlayR * 0.06,
    cx,
    cy,
    inlayR
  );
  enamelGrad.addColorStop(0.0, '#1e429f');
  enamelGrad.addColorStop(0.45, '#10245e');
  enamelGrad.addColorStop(0.85, '#091538');
  enamelGrad.addColorStop(1.0, '#050b21');
  ctx.beginPath();
  ctx.arc(cx, cy, inlayR, 0, Math.PI * 2);
  ctx.fillStyle = enamelGrad;
  ctx.fill();

  // Precision concentric guilloché rosette inside sapphire enamel
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, inlayR * 0.96, 0, Math.PI * 2);
  ctx.clip();
  ctx.translate(cx, cy);
  const petals = 36;
  for (let i = 0; i < petals; i++) {
    const a = (i / petals) * Math.PI * 2;
    ctx.save();
    ctx.rotate(a);
    ctx.beginPath();
    ctx.ellipse(inlayR * 0.42, 0, inlayR * 0.56, inlayR * 0.14, 0, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(251, 191, 36, 0.11)';
    ctx.lineWidth = 1.6;
    ctx.stroke();
    ctx.restore();
  }
  // Subtle inner gold hairline rings
  ctx.beginPath();
  ctx.arc(0, 0, inlayR * 0.89, 0, Math.PI * 2);
  ctx.strokeStyle = 'rgba(253, 224, 71, 0.42)';
  ctx.lineWidth = 2.4;
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(0, 0, inlayR * 0.83, 0, Math.PI * 2);
  ctx.strokeStyle = 'rgba(147, 197, 253, 0.22)';
  ctx.lineWidth = 1.4;
  ctx.stroke();

  // Diagonal glass-enamel lacquer gleam
  const gleam = ctx.createLinearGradient(-inlayR, -inlayR, inlayR * 0.6, inlayR * 0.6);
  gleam.addColorStop(0.0, 'rgba(255,255,255,0.16)');
  gleam.addColorStop(0.38, 'rgba(255,255,255,0.03)');
  gleam.addColorStop(0.55, 'rgba(255,255,255,0)');
  ctx.fillStyle = gleam;
  ctx.fillRect(-inlayR, -inlayR, inlayR * 2, inlayR * 2);
  ctx.restore();

  // Deeply sculpted multi-layer embossed ₹ symbol
  const glyphSize = Math.round(size * 0.415);
  ctx.font = `900 ${glyphSize}px "Inter", "Segoe UI", system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const gx = cx;
  const gy = cy + size * 0.018;

  // Ambient soft drop shadow into sapphire field
  ctx.save();
  ctx.shadowColor = 'rgba(2, 6, 23, 0.85)';
  ctx.shadowBlur = size * 0.045;
  ctx.shadowOffsetX = 0;
  ctx.shadowOffsetY = size * 0.018;
  ctx.fillStyle = '#6b3b06';
  ctx.fillText('₹', gx, gy);
  ctx.restore();

  // Extruded dark-gold depth offset
  ctx.fillStyle = '#854d0e';
  ctx.fillText('₹', gx + 4, gy + 7);
  ctx.fillStyle = '#a16207';
  ctx.fillText('₹', gx + 2, gy + 4);

  // Main 24K champagne-gold metallic face gradient
  const symGrad = ctx.createLinearGradient(gx - glyphSize * 0.35, gy - glyphSize * 0.45, gx + glyphSize * 0.35, gy + glyphSize * 0.45);
  symGrad.addColorStop(0.0, '#fffef0');
  symGrad.addColorStop(0.24, '#fef08a');
  symGrad.addColorStop(0.52, '#f5b935');
  symGrad.addColorStop(0.78, '#d98a12');
  symGrad.addColorStop(1.0, '#fde68a');
  ctx.fillStyle = symGrad;
  ctx.fillText('₹', gx, gy);

  // Crisp bright specular rim stroke around ₹
  ctx.strokeStyle = 'rgba(255, 252, 226, 0.78)';
  ctx.lineWidth = size * 0.005;
  ctx.strokeText('₹', gx - 1, gy - 1);

  // Subtle top star mark inside inlay
  ctx.fillStyle = 'rgba(254, 240, 138, 0.88)';
  ctx.font = `700 ${Math.round(size * 0.036)}px system-ui, sans-serif`;
  ctx.fillText('★  24K  ★', cx, cy + inlayR * 0.67);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.min(8, maxAnisotropy);
  tex.needsUpdate = true;
  return tex;
}

export interface ProceduralIdCardData {
  name: string;
  memberId: string;
  planTitle: string;
  priceLabel: string;
  categoryLabel: string;
  statusLabel: string;
  sponsorId: string;
  email: string;
  officeLine: string;
  primaryHex: string;
  secondaryHex: string;
  accentHex: string;
  avatarImg?: HTMLImageElement | null;
  qrImg?: HTMLImageElement | null;
}

/**
 * Generates an ultra-sharp 1280×800 Smart Digital ID Card front or back face texture.
 * Designed with refined editorial typography, hairline metallic borders, micro-guilloché arcs,
 * clean holographic seal, and high-contrast verification details.
 */
export function createIdCardFaceTexture(
  data: ProceduralIdCardData,
  side: 'front' | 'back',
  maxAnisotropy = 4
): THREE.CanvasTexture {
  const w = 1280;
  const h = 800;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  // Rich deep directional satin background gradient
  const bg = ctx.createLinearGradient(0, 0, w, h);
  bg.addColorStop(0.0, data.secondaryHex);
  bg.addColorStop(0.45, data.primaryHex);
  bg.addColorStop(1.0, data.secondaryHex);
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  // Soft studio highlight sweep behind card face
  const glowA = ctx.createRadialGradient(w * 0.16, h * 0.14, 20, w * 0.16, h * 0.14, w * 0.62);
  glowA.addColorStop(0, 'rgba(255, 255, 255, 0.14)');
  glowA.addColorStop(0.55, 'rgba(255, 255, 255, 0.03)');
  glowA.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = glowA;
  ctx.fillRect(0, 0, w, h);

  const glowB = ctx.createRadialGradient(w * 0.88, h * 0.88, 20, w * 0.88, h * 0.88, w * 0.55);
  glowB.addColorStop(0, `${data.accentHex}33`);
  glowB.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = glowB;
  ctx.fillRect(0, 0, w, h);

  // Fine architectural guilloché curves
  ctx.save();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.055)';
  ctx.lineWidth = 1.6;
  for (let i = 0; i < 12; i++) {
    ctx.beginPath();
    ctx.arc(w * 0.92, h * 0.5, 160 + i * 54, Math.PI * 0.55, Math.PI * 1.45);
    ctx.stroke();
  }
  ctx.strokeStyle = `${data.accentHex}18`;
  ctx.lineWidth = 1.2;
  for (let i = 0; i < 8; i++) {
    ctx.beginPath();
    ctx.arc(w * 0.08, h * 1.05, 190 + i * 52, Math.PI * 1.25, Math.PI * 1.98);
    ctx.stroke();
  }
  ctx.restore();

  // Micro horizontal satin grain
  for (let y = 0; y < h; y += 3) {
    ctx.fillStyle = y % 6 === 0 ? 'rgba(255,255,255,0.018)' : 'rgba(0,0,0,0.018)';
    ctx.fillRect(0, y, w, 1);
  }

  // Hairline metallic inner border frame
  drawRoundedRectPath(ctx, 26, 26, w - 52, h - 52, 34);
  ctx.strokeStyle = `${data.accentHex}75`;
  ctx.lineWidth = 2.2;
  ctx.stroke();

  drawRoundedRectPath(ctx, 36, 36, w - 72, h - 72, 26);
  ctx.strokeStyle = 'rgba(255,255,255,0.12)';
  ctx.lineWidth = 1.1;
  ctx.stroke();

  if (side === 'front') {
    // Top luxury dark-glass header strip
    ctx.save();
    drawRoundedRectPath(ctx, 26, 26, w - 52, 138, 34);
    ctx.fillStyle = 'rgba(2, 6, 23, 0.34)';
    ctx.fill();
    ctx.restore();

    // Accent hairline divider below header
    const divGrad = ctx.createLinearGradient(56, 0, w - 56, 0);
    divGrad.addColorStop(0, `${data.accentHex}00`);
    divGrad.addColorStop(0.2, `${data.accentHex}cc`);
    divGrad.addColorStop(0.8, `${data.accentHex}cc`);
    divGrad.addColorStop(1, `${data.accentHex}00`);
    ctx.fillStyle = divGrad;
    ctx.fillRect(56, 162, w - 112, 2.5);

    // Brand circular emblem (clean embossed gold coin icon)
    const lx = 104;
    const ly = 96;
    const lr = 38;
    const lGrad = ctx.createLinearGradient(lx - lr, ly - lr, lx + lr, ly + lr);
    lGrad.addColorStop(0, '#fef9c3');
    lGrad.addColorStop(0.5, data.accentHex);
    lGrad.addColorStop(1, '#b45309');
    ctx.beginPath();
    ctx.arc(lx, ly, lr, 0, Math.PI * 2);
    ctx.fillStyle = lGrad;
    ctx.fill();
    ctx.beginPath();
    ctx.arc(lx, ly, lr - 6, 0, Math.PI * 2);
    ctx.fillStyle = '#091538';
    ctx.fill();
    ctx.fillStyle = '#fef08a';
    ctx.font = '900 40px "Inter", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('₹', lx, ly + 2);

    // Brand Title
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
    ctx.fillStyle = '#ffffff';
    ctx.font = '800 36px "Inter", system-ui, sans-serif';
    ctx.fillText('EARN MONEY ONLINE', 162, 92);

    ctx.fillStyle = data.accentHex;
    ctx.font = '700 18px "Inter", system-ui, sans-serif';
    ctx.letterSpacing = '3px';
    ctx.fillText('OFFICIAL SMART MEMBER ID', 164, 124);
    ctx.letterSpacing = '0px';

    // Top-right category & price emblem (crisp architectural tag)
    const tagW = 286;
    const tagH = 74;
    const tagX = w - 58 - tagW;
    const tagY = 58;
    drawRoundedRectPath(ctx, tagX, tagY, tagW, tagH, 16);
    ctx.fillStyle = 'rgba(2, 6, 23, 0.52)';
    ctx.fill();
    ctx.strokeStyle = `${data.accentHex}aa`;
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.textAlign = 'center';
    ctx.fillStyle = data.accentHex;
    ctx.font = '800 16px "Inter", system-ui, sans-serif';
    ctx.fillText((data.categoryLabel || 'PREMIUM').toUpperCase().slice(0, 18), tagX + tagW / 2, tagY + 29);
    ctx.fillStyle = '#ffffff';
    ctx.font = '900 28px "Inter", system-ui, sans-serif';
    ctx.fillText((data.priceLabel || '₹100').slice(0, 14), tagX + tagW / 2, tagY + 60);

    // Left circular portrait frame (below space where 3D EMV chip sits nicely? No, portrait left, chip below or top-right)
    // Keep exact EMV chip zone reserved at upper-left-center (x: 112..250, y: 232..328) OR place portrait cleanly on right?
    // Portrait on left (cx: 205, cy: 400, r: 122) — crisp, balanced; 3D viewer places EMV chip at left-below or top-right-middle.
    const px = 212;
    const py = 408;
    const pr = 128;

    // Outer subtle gold halo around avatar
    const halo = ctx.createRadialGradient(px, py, pr * 0.8, px, py, pr * 1.24);
    halo.addColorStop(0, `${data.accentHex}55`);
    halo.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(px, py, pr * 1.24, 0, Math.PI * 2);
    ctx.fill();

    // Double metallic portrait ring
    ctx.beginPath();
    ctx.arc(px, py, pr + 8, 0, Math.PI * 2);
    const pRingGrad = ctx.createLinearGradient(px - pr, py - pr, px + pr, py + pr);
    pRingGrad.addColorStop(0, '#fef9c3');
    pRingGrad.addColorStop(0.5, data.accentHex);
    pRingGrad.addColorStop(1, '#ffffff');
    ctx.fillStyle = pRingGrad;
    ctx.fill();

    ctx.save();
    ctx.beginPath();
    ctx.arc(px, py, pr, 0, Math.PI * 2);
    ctx.clip();
    if (data.avatarImg && data.avatarImg.complete && data.avatarImg.naturalWidth > 0) {
      const iw = data.avatarImg.naturalWidth;
      const ih = data.avatarImg.naturalHeight;
      const scale = Math.max((pr * 2) / iw, (pr * 2) / ih);
      const dw = iw * scale;
      const dh = ih * scale;
      ctx.drawImage(data.avatarImg, px - dw / 2, py - dh / 2, dw, dh);
    } else {
      const avBg = ctx.createLinearGradient(px - pr, py - pr, px + pr, py + pr);
      avBg.addColorStop(0, '#1e3a8a');
      avBg.addColorStop(1, '#091538');
      ctx.fillStyle = avBg;
      ctx.fillRect(px - pr, py - pr, pr * 2, pr * 2);

      const initials = (data.name || 'M')
        .trim()
        .split(/\s+/)
        .map((p) => p[0] || '')
        .join('')
        .toUpperCase()
        .slice(0, 2);
      ctx.fillStyle = '#fef08a';
      ctx.font = '900 94px "Inter", system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(initials || 'EM', px, py + 4);
    }
    ctx.restore();

    // Verified status label below portrait (clean bordered badge, no pulsing dot)
    const statusText = (data.statusLabel || 'VERIFIED ACTIVE').toUpperCase().slice(0, 20);
    const isPending = /PEND|HOLD|REVIEW|BAN|REJECT/i.test(statusText);
    const stColor = isPending ? '#fbbf24' : '#34d399';
    drawRoundedRectPath(ctx, px - 122, py + pr + 26, 244, 46, 23);
    ctx.fillStyle = 'rgba(2, 6, 23, 0.62)';
    ctx.fill();
    ctx.strokeStyle = stColor;
    ctx.lineWidth = 2;
    ctx.stroke();

    // Small check icon
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = stColor;
    ctx.font = '800 18px "Inter", system-ui, sans-serif';
    ctx.fillText(`${isPending ? '◆' : '✓'}  ${statusText}`, px, py + pr + 49);

    // Member identity typography column
    const colX = 402;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';

    ctx.fillStyle = 'rgba(226, 232, 240, 0.72)';
    ctx.font = '700 18px "Inter", system-ui, sans-serif';
    ctx.fillText('CARDHOLDER NAME', colX, 250);

    // Auto-fit name size so long names never overflow
    const displayName = (data.name || 'Verified Member').trim().toUpperCase();
    let nameFont = 56;
    ctx.font = `900 ${nameFont}px "Inter", system-ui, sans-serif`;
    while (ctx.measureText(displayName).width > 790 && nameFont > 32) {
      nameFont -= 3;
      ctx.font = `900 ${nameFont}px "Inter", system-ui, sans-serif`;
    }
    ctx.fillStyle = '#ffffff';
    ctx.fillText(displayName, colX, 314);

    // Gold accent underline under name
    const ulGrad = ctx.createLinearGradient(colX, 0, colX + 340, 0);
    ulGrad.addColorStop(0, data.accentHex);
    ulGrad.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = ulGrad;
    ctx.fillRect(colX, 336, 340, 4);

    // Structured Member ID highlight panel
    drawRoundedRectPath(ctx, colX, 368, 520, 108, 18);
    ctx.fillStyle = 'rgba(2, 6, 23, 0.44)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.16)';
    ctx.lineWidth = 1.6;
    ctx.stroke();

    ctx.fillStyle = data.accentHex;
    ctx.font = '700 17px "Inter", system-ui, sans-serif';
    ctx.fillText('UNIQUE MEMBER ID', colX + 26, 404);

    ctx.fillStyle = '#ffffff';
    ctx.font = '900 44px "JetBrains Mono", "Inter", ui-monospace, monospace';
    ctx.fillText((data.memberId || 'EMO-000001').toUpperCase().slice(0, 18), colX + 26, 454);

    // Compact metadata grid: Active Plan + Sponsor ID
    ctx.fillStyle = 'rgba(226, 232, 240, 0.68)';
    ctx.font = '700 16px "Inter", system-ui, sans-serif';
    ctx.fillText('MEMBERSHIP PLAN', colX, 526);
    ctx.fillText('SPONSOR ID', colX + 390, 526);

    ctx.fillStyle = '#f8fafc';
    ctx.font = '800 28px "Inter", system-ui, sans-serif';
    ctx.fillText((data.planTitle || 'Starter Plan').slice(0, 22), colX, 562);
    ctx.fillStyle = '#fef08a';
    ctx.font = '800 26px "JetBrains Mono", ui-monospace, monospace';
    ctx.fillText((data.sponsorId || 'DIRECT').toUpperCase().slice(0, 16), colX + 390, 562);

    // Iridescent holographic security medallion on right
    const hx = w - 168;
    const hy = 422;
    const hr = 70;
    const hGrad = ctx.createLinearGradient(hx - hr, hy - hr, hx + hr, hy + hr);
    hGrad.addColorStop(0.0, 'rgba(56, 189, 248, 0.55)');
    hGrad.addColorStop(0.35, 'rgba(250, 204, 21, 0.65)');
    hGrad.addColorStop(0.68, 'rgba(52, 211, 153, 0.55)');
    hGrad.addColorStop(1.0, 'rgba(192, 132, 252, 0.55)');
    ctx.save();
    ctx.beginPath();
    ctx.arc(hx, hy, hr, 0, Math.PI * 2);
    ctx.fillStyle = hGrad;
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.62)';
    ctx.lineWidth = 2.5;
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(hx, hy, hr * 0.76, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(2, 6, 23, 0.35)';
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.fillStyle = '#091538';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = '900 22px "Inter", system-ui, sans-serif';
    ctx.fillText('EMO', hx, hy - 8);
    ctx.font = '800 12px "Inter", system-ui, sans-serif';
    ctx.fillText('AUTHENTIC', hx, hy + 14);
    ctx.restore();

    // Footer metadata bar
    ctx.fillStyle = 'rgba(2, 6, 23, 0.45)';
    ctx.fillRect(28, h - 116, w - 56, 88);
    ctx.fillStyle = `${data.accentHex}88`;
    ctx.fillRect(56, h - 116, w - 112, 1.8);

    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = 'rgba(226, 232, 240, 0.85)';
    ctx.font = '600 21px "Inter", system-ui, sans-serif';
    const safeFooterContact =
      data.email && !data.email.includes('@')
        ? data.email
        : 'VERIFIED IN-APP SUPPORT DESK';
    ctx.fillText(safeFooterContact.slice(0, 40), 68, h - 72);

    ctx.textAlign = 'right';
    ctx.fillStyle = data.accentHex;
    ctx.font = '800 19px "Inter", system-ui, sans-serif';
    ctx.fillText('3-LEVEL VERIFIED NETWORK  •  24K SMART PASS', w - 68, h - 72);
  } else {
    // BACK SIDE — Clean luxury magnetic stripe + high-contrast QR verification panel
    ctx.fillStyle = '#030712';
    ctx.fillRect(28, 86, w - 56, 108);

    // Metallic security sheen along magnetic strip edges
    const stripGrad = ctx.createLinearGradient(0, 0, w, 0);
    stripGrad.addColorStop(0, `${data.accentHex}33`);
    stripGrad.addColorStop(0.5, `${data.accentHex}dd`);
    stripGrad.addColorStop(1, `${data.accentHex}33`);
    ctx.fillStyle = stripGrad;
    ctx.fillRect(28, 86, w - 56, 3);
    ctx.fillRect(28, 194, w - 56, 3);

    // Left: Authorization & crisp guidelines panel
    const bx = 76;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
    ctx.fillStyle = data.accentHex;
    ctx.font = '800 22px "Inter", system-ui, sans-serif';
    ctx.fillText('AUTHORIZED SIGNATURE & VERIFICATION', bx, 268);

    // Signature bar
    drawRoundedRectPath(ctx, bx, 286, 650, 74, 12);
    ctx.fillStyle = 'rgba(248, 250, 252, 0.92)';
    ctx.fill();
    ctx.fillStyle = '#0f172a';
    ctx.font = 'italic 700 32px Georgia, serif';
    ctx.fillText((data.name || 'Verified Member').slice(0, 28), bx + 26, 334);

    // Verification details
    ctx.fillStyle = 'rgba(226, 232, 240, 0.92)';
    ctx.font = '700 24px "Inter", system-ui, sans-serif';
    ctx.fillText(`Member ID:  ${(data.memberId || 'EMO-000001').toUpperCase()}`, bx, 424);
    ctx.fillText(`Plan Tier:  ${(data.planTitle || 'Starter Plan')} (${data.priceLabel || '₹100'})`, bx, 466);
    ctx.fillText(`Sponsor ID: ${(data.sponsorId || 'DIRECT').toUpperCase()}`, bx, 508);

    ctx.fillStyle = 'rgba(203, 213, 225, 0.78)';
    ctx.font = '500 20px "Inter", system-ui, sans-serif';
    ctx.fillText('This official digital smart ID card belongs to a registered member of', bx, 574);
    ctx.fillText('Earn Money Online. Scan the QR code to verify active membership status.', bx, 604);

    // Right: Crisp elevated QR plate
    const qSize = 310;
    const qx = w - 82 - qSize;
    const qy = 266;
    drawRoundedRectPath(ctx, qx - 20, qy - 20, qSize + 40, qSize + 86, 24);
    ctx.fillStyle = '#ffffff';
    ctx.fill();
    ctx.strokeStyle = data.accentHex;
    ctx.lineWidth = 4;
    ctx.stroke();

    if (data.qrImg && data.qrImg.complete && data.qrImg.naturalWidth > 0) {
      ctx.drawImage(data.qrImg, qx, qy, qSize, qSize);
    } else {
      // Crisp deterministic procedural QR matrix fallback
      const cells = 21;
      const cell = qSize / cells;
      let seed = 0;
      const key = data.memberId || 'EMO-000001';
      for (let i = 0; i < key.length; i++) seed = (seed * 31 + key.charCodeAt(i)) % 999983;

      ctx.fillStyle = '#091538';
      const drawFinder = (r0: number, c0: number) => {
        ctx.fillRect(qx + c0 * cell, qy + r0 * cell, cell * 7, cell * 7);
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(qx + (c0 + 1) * cell, qy + (r0 + 1) * cell, cell * 5, cell * 5);
        ctx.fillStyle = '#091538';
        ctx.fillRect(qx + (c0 + 2) * cell, qy + (r0 + 2) * cell, cell * 3, cell * 3);
      };
      drawFinder(0, 0);
      drawFinder(0, cells - 7);
      drawFinder(cells - 7, 0);

      for (let r = 0; r < cells; r++) {
        for (let c = 0; c < cells; c++) {
          const inFinder =
            (r < 8 && c < 8) || (r < 8 && c >= cells - 8) || (r >= cells - 8 && c < 8);
          if (inFinder) continue;
          seed = (seed * 16807) % 2147483647;
          if ((seed & 3) === 0 || (r + c) % 5 === 0) {
            ctx.fillRect(qx + c * cell + 0.5, qy + r * cell + 0.5, cell - 1, cell - 1);
          }
        }
      }
    }

    ctx.fillStyle = '#0f172a';
    ctx.textAlign = 'center';
    ctx.font = '800 18px "Inter", system-ui, sans-serif';
    ctx.fillText('SCAN TO VERIFY', qx + qSize / 2, qy + qSize + 40);

    // Bottom office bar
    ctx.fillStyle = 'rgba(2, 6, 23, 0.48)';
    ctx.fillRect(28, h - 108, w - 56, 80);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = 'rgba(226, 232, 240, 0.88)';
    ctx.font = '600 20px "Inter", system-ui, sans-serif';
    ctx.fillText((data.officeLine || 'Earn Money Online • Official Support Desk').slice(0, 82), w / 2, h - 68);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.min(8, maxAnisotropy);
  tex.needsUpdate = true;
  return tex;
}

/**
 * Recursively disposes geometries, materials, and texture maps on a Three.js hierarchy.
 */
export function disposeObject3D(root: THREE.Object3D): void {
  root.traverse((obj) => {
    if (obj instanceof THREE.Mesh || obj instanceof THREE.Line || obj instanceof THREE.Points) {
      obj.geometry?.dispose();
      const materials = Array.isArray(obj.material) ? obj.material : [obj.material];
      for (const mat of materials) {
        if (!mat) continue;
        const m = mat as unknown as Record<string, unknown>;
        const mapKeys = [
          'map',
          'bumpMap',
          'roughnessMap',
          'metalnessMap',
          'normalMap',
          'emissiveMap',
          'alphaMap',
          'aoMap',
          'envMap',
          'clearcoatMap',
          'clearcoatRoughnessMap',
        ];
        for (const k of mapKeys) {
          const tex = m[k];
          if (tex && tex instanceof THREE.Texture) {
            tex.dispose();
          }
        }
        mat.dispose();
      }
    }
  });
}
