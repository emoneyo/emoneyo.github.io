import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RectAreaLightUniformsLib } from 'three/addons/lights/RectAreaLightUniformsLib.js';
import {
  ChevronDown,
  ChevronUp,
  RotateCcw,
  RotateCw,
  Sun,
  Moon,
  Pause,
  Play,
} from 'lucide-react';
import {
  afterDraw,
  createArchitecturalGridTexture,
  createBrushedBumpTexture,
  createContactShadowTexture,
  createEmvChipTexture,
  createFloorSpotlightTexture,
  createIdCardFaceTexture,
  createRoundedRectShape,
  createSatinRoughnessTexture,
  createStudioBackdropTexture,
  createStudioEnvironment,
  detectSoftwareWebGL,
  disposeObject3D,
  isWebGLAvailable,
  prefersReducedMotion,
} from './webglUtils';

export type CardMetalFinishId = 'gold' | 'sapphire' | 'emerald' | 'platinum' | 'rose';
type StudioMood = 'dark' | 'light';

const FINISH_PRESETS: {
  id: CardMetalFinishId;
  label: string;
  swatchClass: string;
  frameHex: number;
  primaryHex: string;
  secondaryHex: string;
  accentHex: string;
}[] = [
  {
    id: 'gold',
    label: 'Gold',
    swatchClass: 'bg-amber-400',
    frameHex: 0xf5c242,
    primaryHex: '#1b3886',
    secondaryHex: '#091533',
    accentHex: '#f5c242',
  },
  {
    id: 'sapphire',
    label: 'Sapphire',
    swatchClass: 'bg-sky-400',
    frameHex: 0x38bdf8,
    primaryHex: '#0369a1',
    secondaryHex: '#07243b',
    accentHex: '#7dd3fc',
  },
  {
    id: 'emerald',
    label: 'Emerald',
    swatchClass: 'bg-emerald-500',
    frameHex: 0x10b981,
    primaryHex: '#065f46',
    secondaryHex: '#02261e',
    accentHex: '#6ee7b7',
  },
  {
    id: 'platinum',
    label: 'Platinum',
    swatchClass: 'bg-slate-300',
    frameHex: 0xe2e8f0,
    primaryHex: '#1e293b',
    secondaryHex: '#060c1a',
    accentHex: '#e2e8f0',
  },
  {
    id: 'rose',
    label: 'Royal',
    swatchClass: 'bg-rose-400',
    frameHex: 0xfb7185,
    primaryHex: '#881337',
    secondaryHex: '#19143d',
    accentHex: '#fda4af',
  },
];

export interface InteractiveIdCard3DViewerProps {
  name: string;
  memberId: string;
  planTitle: string;
  priceLabel: string;
  categoryLabel: string;
  statusLabel: string;
  sponsorId: string;
  email: string;
  officeLine: string;
  qrDataUrl?: string;
  avatarUrl?: string;
  initialFinish?: CardMetalFinishId;
  compact?: boolean;
}

const _camGoal = new THREE.Vector3();
const _lookGoal = new THREE.Vector3();

function loadSafeImage(url?: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    if (!url || !url.trim()) {
      resolve(null);
      return;
    }
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = url;
  });
}

export const InteractiveIdCard3DViewer: React.FC<InteractiveIdCard3DViewerProps> = ({
  name,
  memberId,
  planTitle,
  priceLabel,
  categoryLabel,
  statusLabel,
  sponsorId,
  email,
  officeLine,
  qrDataUrl,
  avatarUrl,
  initialFinish = 'gold',
  compact = false,
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [webglReady, setWebglReady] = useState<boolean>(() => isWebGLAvailable());
  const [finishId, setFinishId] = useState<CardMetalFinishId>(initialFinish);
  const [exploded, setExploded] = useState<number>(0);
  const [flipped, setFlipped] = useState<boolean>(false);
  const [autoSpin, setAutoSpin] = useState<boolean>(() => !prefersReducedMotion());
  const [dockCollapsed, setDockCollapsed] = useState<boolean>(false);
  const [studioMood, setStudioMood] = useState<StudioMood>('dark');

  const explodedRef = useRef<number>(exploded);
  const flippedRef = useRef<boolean>(flipped);
  const autoSpinRef = useRef<boolean>(autoSpin);
  const moodRef = useRef<StudioMood>(studioMood);
  const resetReqRef = useRef<boolean>(false);
  const kickRef = useRef<(() => void) | null>(null);
  const applyMoodRef = useRef<((mood: StudioMood) => void) | null>(null);
  const updateCardTexturesRef = useRef<((finish: CardMetalFinishId) => void) | null>(null);

  const cardPropsRef = useRef({
    name,
    memberId,
    planTitle,
    priceLabel,
    categoryLabel,
    statusLabel,
    sponsorId,
    email,
    officeLine,
    qrDataUrl,
    avatarUrl,
  });

  useEffect(() => {
    setFinishId(initialFinish);
  }, [initialFinish]);

  useEffect(() => {
    explodedRef.current = exploded;
    kickRef.current?.();
  }, [exploded]);

  useEffect(() => {
    flippedRef.current = flipped;
    kickRef.current?.();
  }, [flipped]);

  useEffect(() => {
    autoSpinRef.current = autoSpin;
    kickRef.current?.();
  }, [autoSpin]);

  useEffect(() => {
    moodRef.current = studioMood;
    applyMoodRef.current?.(studioMood);
    kickRef.current?.();
  }, [studioMood]);

  useEffect(() => {
    cardPropsRef.current = {
      name,
      memberId,
      planTitle,
      priceLabel,
      categoryLabel,
      statusLabel,
      sponsorId,
      email,
      officeLine,
      qrDataUrl,
      avatarUrl,
    };
    updateCardTexturesRef.current?.(finishId);
  }, [
    name,
    memberId,
    planTitle,
    priceLabel,
    categoryLabel,
    statusLabel,
    sponsorId,
    email,
    officeLine,
    qrDataUrl,
    avatarUrl,
    finishId,
  ]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (e.key === 'h' || e.key === 'H') setDockCollapsed((p) => !p);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  useEffect(() => {
    const container = mountRef.current;
    if (!container || !isWebGLAvailable()) {
      setWebglReady(false);
      return;
    }

    const isSoftwareGl = detectSoftwareWebGL();
    const reducedMotion = prefersReducedMotion();

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        powerPreference: isSoftwareGl ? 'low-power' : 'high-performance',
        alpha: false,
      });
    } catch {
      setWebglReady(false);
      return;
    }

    const width = Math.max(container.clientWidth, 280);
    const height = Math.max(container.clientHeight, 240);
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(width, height, false);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.18;
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.outline = 'none';
    container.appendChild(renderer.domElement);

    const maxAniso = renderer.capabilities.getMaxAnisotropy();

    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#071024');
    scene.fog = new THREE.FogExp2('#071024', 0.048);

    const envMap = createStudioEnvironment(renderer);
    scene.environment = envMap;
    scene.environmentIntensity = 1.22;

    const defaultCamZ = compact ? 4.45 : 4.25;
    const camera = new THREE.PerspectiveCamera(34, width / height, 0.1, 60);
    camera.position.set(0.0, 0.34, defaultCamZ);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.target.set(0, 0.05, 0);
    controls.enableDamping = true;
    controls.dampingFactor = 0.065;
    controls.enablePan = false;
    controls.minDistance = 2.55;
    controls.maxDistance = 7.2;
    controls.minPolarAngle = 0.25;
    controls.maxPolarAngle = Math.PI * 0.72;
    controls.rotateSpeed = 0.72;
    controls.update();

    const brushedBump = createBrushedBumpTexture();
    const satinRough = createSatinRoughnessTexture(150, 24);

    // 1. Studio Cyclorama Dome & Floating Turntable Stage
    const darkDomeTex = createStudioBackdropTexture(
      '#060d1f',
      '#12264f',
      '#040916',
      'rgba(251, 191, 36, 0.14)',
      'rgba(56, 189, 248, 0.11)'
    );
    const lightDomeTex = createStudioBackdropTexture(
      '#dce5f1',
      '#f5f8fc',
      '#cfd9e7',
      'rgba(255, 255, 255, 0.65)',
      'rgba(254, 243, 199, 0.35)'
    );
    const domeMat = new THREE.MeshBasicMaterial({
      map: darkDomeTex,
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
    });
    scene.add(new THREE.Mesh(new THREE.SphereGeometry(22, 32, 20), domeMat));

    const stageY = -1.22;
    const discMat = new THREE.MeshPhysicalMaterial({
      color: '#0c1730',
      roughness: 0.3,
      roughnessMap: satinRough,
      metalness: 0.24,
      clearcoat: 0.55,
      clearcoatRoughness: 0.22,
    });
    const stageDisc = new THREE.Mesh(new THREE.CylinderGeometry(2.15, 2.28, 0.1, 72), discMat);
    stageDisc.position.y = stageY - 0.05;
    stageDisc.receiveShadow = true;
    scene.add(stageDisc);

    const stageTrimMat = new THREE.MeshPhysicalMaterial({
      color: '#f5c242',
      metalness: 0.94,
      roughness: 0.2,
      clearcoat: 0.4,
    });
    const stageTrim = new THREE.Mesh(new THREE.TorusGeometry(2.16, 0.011, 12, 96), stageTrimMat);
    stageTrim.rotation.x = Math.PI / 2;
    stageTrim.position.y = stageY;
    scene.add(stageTrim);

    const darkSpotTex = createFloorSpotlightTexture(
      'rgba(251, 191, 36, 0.2)',
      'rgba(56, 189, 248, 0.08)'
    );
    const lightSpotTex = createFloorSpotlightTexture(
      'rgba(255, 255, 255, 0.85)',
      'rgba(253, 230, 138, 0.2)'
    );
    const spotMat = new THREE.MeshBasicMaterial({
      map: darkSpotTex,
      transparent: true,
      depthWrite: false,
      opacity: 0.85,
    });
    const spotMesh = new THREE.Mesh(new THREE.PlaneGeometry(4.6, 4.6), spotMat);
    spotMesh.rotation.x = -Math.PI / 2;
    spotMesh.position.y = stageY + 0.002;
    scene.add(spotMesh);

    const darkDialTex = createArchitecturalGridTexture(
      'rgba(251, 191, 36, 0.24)',
      'rgba(148, 163, 184, 0.14)',
      maxAniso
    );
    const lightDialTex = createArchitecturalGridTexture(
      'rgba(180, 130, 24, 0.26)',
      'rgba(71, 85, 105, 0.16)',
      maxAniso
    );
    const dialMat = new THREE.MeshBasicMaterial({
      map: darkDialTex,
      transparent: true,
      depthWrite: false,
      opacity: 0.86,
    });
    const dialMesh = new THREE.Mesh(new THREE.PlaneGeometry(4.1, 4.1), dialMat);
    dialMesh.rotation.x = -Math.PI / 2;
    dialMesh.position.y = stageY + 0.004;
    scene.add(dialMesh);

    const shadowTex = createContactShadowTexture('2, 6, 23', 0.54);
    const cardShadowMat = new THREE.MeshBasicMaterial({
      map: shadowTex,
      transparent: true,
      depthWrite: false,
      opacity: 0.62,
    });
    const cardShadow = new THREE.Mesh(new THREE.PlaneGeometry(3.15, 1.55), cardShadowMat);
    cardShadow.rotation.x = -Math.PI / 2;
    cardShadow.position.y = stageY + 0.006;
    scene.add(cardShadow);

    // 2. Calibrated Studio Lighting & Softboxes
    const hemi = new THREE.HemisphereLight('#f2f6ff', '#1c2c4e', 0.95);
    scene.add(hemi);

    const keyLight = new THREE.DirectionalLight('#fff8ec', 2.25);
    keyLight.position.set(3.8, 5.2, 5.2);
    keyLight.castShadow = !isSoftwareGl;
    keyLight.shadow.mapSize.set(1024, 1024);
    keyLight.shadow.bias = -0.0004;
    scene.add(keyLight);

    const fillLight = new THREE.DirectionalLight('#cbe0ff', 1.15);
    fillLight.position.set(-4.5, 2.2, 3.8);
    scene.add(fillLight);

    const rimLight = new THREE.DirectionalLight('#fde68a', 1.4);
    rimLight.position.set(0.0, 3.5, -5.2);
    scene.add(rimLight);

    if (!isSoftwareGl) {
      RectAreaLightUniformsLib.init();
      const frontLeftSoftbox = new THREE.RectAreaLight('#fffdf7', 2.8, 2.6, 3.8);
      frontLeftSoftbox.position.set(-3.2, 1.8, 3.1);
      frontLeftSoftbox.lookAt(0, 0.1, 0);
      scene.add(frontLeftSoftbox);

      const frontRightSoftbox = new THREE.RectAreaLight('#dbeafe', 2.1, 2.8, 2.0);
      frontRightSoftbox.position.set(3.4, 2.1, 2.6);
      frontRightSoftbox.lookAt(0, 0.1, 0);
      scene.add(frontRightSoftbox);
    }

    // 3. Multi-Layer Precision 3D Smart ID Card Assembly
    const cardRoot = new THREE.Group();
    cardRoot.position.set(0, 0.08, 0);
    scene.add(cardRoot);

    const cW = 2.72;
    const cH = 1.7;
    const cD = 0.056;
    const cR = 0.135;

    const cardShape = createRoundedRectShape(cW, cH, cR);
    const chassisGeo = new THREE.ExtrudeGeometry(cardShape, {
      depth: cD,
      bevelEnabled: true,
      bevelThickness: 0.02,
      bevelSize: 0.018,
      bevelSegments: 5,
      curveSegments: 22,
    });
    chassisGeo.center();

    const initialPreset = FINISH_PRESETS.find((p) => p.id === finishId) || FINISH_PRESETS[0];
    const chassisMat = new THREE.MeshPhysicalMaterial({
      color: initialPreset.frameHex,
      metalness: 0.94,
      roughness: 0.21,
      bumpMap: brushedBump,
      bumpScale: 0.0045,
      clearcoat: 0.42,
      clearcoatRoughness: 0.16,
      anisotropy: 0.78,
    });
    const chassisMesh = new THREE.Mesh(chassisGeo, chassisMat);
    chassisMesh.castShadow = !isSoftwareGl;
    cardRoot.add(chassisMesh);

    // Subtle internal RFID antenna security coil core (revealed when user slides Layers > 0!)
    const coilGroup = new THREE.Group();
    const coilMat = new THREE.MeshPhysicalMaterial({
      color: '#fde047',
      metalness: 0.92,
      roughness: 0.18,
      emissive: '#d97706',
      emissiveIntensity: 0.2,
    });
    for (let i = 0; i < 3; i++) {
      const cw = cW - 0.34 - i * 0.14;
      const ch = cH - 0.3 - i * 0.12;
      const s = createRoundedRectShape(cw, ch, 0.08);
      const pts = s.getPoints(32).map((p) => new THREE.Vector3(p.x, p.y, 0));
      const loopCurve = new THREE.CatmullRomCurve3(pts, true);
      const wire = new THREE.Mesh(new THREE.TubeGeometry(loopCurve, 64, 0.006, 6, true), coilMat);
      coilGroup.add(wire);
    }
    const coreChipNode = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.2, 0.012), coilMat);
    coilGroup.add(coreChipNode);
    coilGroup.visible = false;
    cardRoot.add(coilGroup);

    // Rounded plate geometry with normalized [0..1] UVs for razor-sharp card faces
    const buildFacePlateGeo = (w: number, h: number, r: number) => {
      const shp = createRoundedRectShape(w, h, r);
      const geo = new THREE.ShapeGeometry(shp, 20);
      const pos = geo.attributes.position;
      const uvs = new Float32Array(pos.count * 2);
      for (let i = 0; i < pos.count; i++) {
        uvs[i * 2] = pos.getX(i) / w + 0.5;
        uvs[i * 2 + 1] = pos.getY(i) / h + 0.5;
      }
      geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
      return geo;
    };

    const faceGeo = buildFacePlateGeo(cW - 0.02, cH - 0.02, cR - 0.008);
    const frontFaceMat = new THREE.MeshPhysicalMaterial({
      roughness: 0.22,
      metalness: 0.12,
      clearcoat: 0.78,
      clearcoatRoughness: 0.1,
    });
    const backFaceMat = new THREE.MeshPhysicalMaterial({
      roughness: 0.24,
      metalness: 0.12,
      clearcoat: 0.72,
      clearcoatRoughness: 0.12,
    });

    const baseFaceZ = cD / 2 + 0.0215;
    const frontFaceMesh = new THREE.Mesh(faceGeo, frontFaceMat);
    frontFaceMesh.position.z = baseFaceZ;
    cardRoot.add(frontFaceMesh);

    const backFaceMesh = new THREE.Mesh(faceGeo, backFaceMat);
    backFaceMesh.rotation.y = Math.PI;
    backFaceMesh.position.z = -baseFaceZ;
    cardRoot.add(backFaceMesh);

    // Authentic 24K raised engraved EMV Smart Chip (clean lower-right zone, zero text overlap!)
    const emvTex = createEmvChipTexture(maxAniso);
    const emvChipGroup = new THREE.Group();
    const emvBase = new THREE.Mesh(
      new THREE.BoxGeometry(0.32, 0.24, 0.014),
      new THREE.MeshPhysicalMaterial({
        map: emvTex,
        metalness: 0.9,
        roughness: 0.2,
        clearcoat: 0.5,
        anisotropy: 0.65,
      })
    );
    emvChipGroup.add(emvBase);
    emvChipGroup.position.set(cW * 0.365, -cH * 0.195, baseFaceZ + 0.008);
    cardRoot.add(emvChipGroup);

    // Subtle floating optical glass shields (front & back — dramatically visible when exploded!)
    const glassMat = new THREE.MeshPhysicalMaterial({
      color: '#f8fafc',
      transparent: true,
      opacity: 0.075,
      roughness: 0.06,
      metalness: 0.05,
      clearcoat: 1.0,
      clearcoatRoughness: 0.04,
      depthWrite: false,
    });
    const frontGlass = new THREE.Mesh(faceGeo, glassMat);
    frontGlass.position.z = baseFaceZ + 0.018;
    cardRoot.add(frontGlass);

    const backGlass = new THREE.Mesh(faceGeo, glassMat);
    backGlass.rotation.y = Math.PI;
    backGlass.position.z = -(baseFaceZ + 0.018);
    cardRoot.add(backGlass);

    // Delicate metallic perimeter halo when exploded
    const glassRimGeo = new THREE.EdgesGeometry(new THREE.PlaneGeometry(cW - 0.08, cH - 0.08));
    const glassRimMat = new THREE.LineBasicMaterial({
      color: '#fef08a',
      transparent: true,
      opacity: 0.0,
    });
    const frontGlassRim = new THREE.LineSegments(glassRimGeo, glassRimMat);
    frontGlassRim.position.z = 0.002;
    frontGlass.add(frontGlassRim);

    // Texture update manager (clean disposal of previous textures + async avatar/QR load)
    let activeFrontTex: THREE.CanvasTexture | null = null;
    let activeBackTex: THREE.CanvasTexture | null = null;
    let texVersion = 0;

    const rebuildTextures = async (selectedFinish: CardMetalFinishId) => {
      const version = ++texVersion;
      const preset = FINISH_PRESETS.find((p) => p.id === selectedFinish) || FINISH_PRESETS[0];
      chassisMat.color.setHex(preset.frameHex);
      stageTrimMat.color.setHex(preset.frameHex);

      const cp = cardPropsRef.current;
      const applyFaces = (avatarImg?: HTMLImageElement | null, qrImg?: HTMLImageElement | null) => {
        if (disposed || version !== texVersion) return;
        const nextFront = createIdCardFaceTexture(
          {
            ...cp,
            primaryHex: preset.primaryHex,
            secondaryHex: preset.secondaryHex,
            accentHex: preset.accentHex,
            avatarImg,
            qrImg,
          },
          'front',
          maxAniso
        );
        const nextBack = createIdCardFaceTexture(
          {
            ...cp,
            primaryHex: preset.primaryHex,
            secondaryHex: preset.secondaryHex,
            accentHex: preset.accentHex,
            avatarImg,
            qrImg,
          },
          'back',
          maxAniso
        );
        if (activeFrontTex) activeFrontTex.dispose();
        if (activeBackTex) activeBackTex.dispose();
        activeFrontTex = nextFront;
        activeBackTex = nextBack;
        frontFaceMat.map = nextFront;
        backFaceMat.map = nextBack;
        frontFaceMat.needsUpdate = true;
        backFaceMat.needsUpdate = true;
        kick();
      };

      // Immediate crisp render with monogram/procedural QR fallback
      applyFaces(null, null);

      if (cp.avatarUrl || cp.qrDataUrl) {
        const [av, qr] = await Promise.all([
          loadSafeImage(cp.avatarUrl),
          loadSafeImage(cp.qrDataUrl),
        ]);
        if ((av || qr) && !disposed && version === texVersion) {
          applyFaces(av, qr);
        }
      }
    };

    updateCardTexturesRef.current = (fid) => {
      void rebuildTextures(fid);
    };

    // 4. Studio Mood Switcher
    const applyMood = (mood: StudioMood) => {
      if (mood === 'light') {
        scene.background = new THREE.Color('#e6ecf5');
        scene.fog = new THREE.FogExp2('#e6ecf5', 0.032);
        domeMat.map = lightDomeTex;
        discMat.color.set('#f8fafc');
        discMat.metalness = 0.06;
        discMat.roughness = 0.24;
        spotMat.map = lightSpotTex;
        dialMat.map = lightDialTex;
        dialMat.opacity = 0.72;
        cardShadowMat.opacity = 0.25;
        hemi.color.set('#ffffff');
        hemi.groundColor.set('#cbd5e1');
        hemi.intensity = 1.28;
        scene.environmentIntensity = 1.08;
        renderer.toneMappingExposure = 1.05;
      } else {
        scene.background = new THREE.Color('#071024');
        scene.fog = new THREE.FogExp2('#071024', 0.048);
        domeMat.map = darkDomeTex;
        discMat.color.set('#0c1730');
        discMat.metalness = 0.24;
        discMat.roughness = 0.3;
        spotMat.map = darkSpotTex;
        dialMat.map = darkDialTex;
        dialMat.opacity = 0.86;
        cardShadowMat.opacity = 0.62;
        hemi.color.set('#f2f6ff');
        hemi.groundColor.set('#1c2c4e');
        hemi.intensity = 0.95;
        scene.environmentIntensity = 1.22;
        renderer.toneMappingExposure = 1.18;
      }
      domeMat.needsUpdate = true;
      spotMat.needsUpdate = true;
      dialMat.needsUpdate = true;
    };
    applyMoodRef.current = applyMood;

    // 5. Render Loop
    let disposed = false;
    let rafId = 0;
    let timers: number[] = [];
    let isVisible = true;
    let isInteracting = false;
    let elapsed = 0;
    let curExplode = 0;
    let curFlipYaw = 0;
    let lastTime = performance.now();

    const registerTimer = (id: number) => timers.push(id);
    const clearTimers = () => {
      for (const id of timers) window.clearTimeout(id);
      timers = [];
    };

    const updateScene = (dt: number) => {
      if (autoSpinRef.current && !reducedMotion && !isInteracting) {
        elapsed += dt;
      }

      const alpha = 1 - Math.exp(-8.0 * Math.max(dt, 0.016));
      let transitioning = false;

      // Smooth exploded-layers animation
      const targetEx = explodedRef.current;
      if (Math.abs(targetEx - curExplode) > 0.002) {
        curExplode += (targetEx - curExplode) * alpha;
        transitioning = true;
      } else {
        curExplode = targetEx;
      }

      const sep = curExplode * 0.42;
      frontFaceMesh.position.z = baseFaceZ + sep * 0.62;
      backFaceMesh.position.z = -(baseFaceZ + sep * 0.62);
      emvChipGroup.position.z = baseFaceZ + 0.008 + sep * 1.15;
      frontGlass.position.z = baseFaceZ + 0.018 + sep * 1.55;
      backGlass.position.z = -(baseFaceZ + 0.018 + sep * 1.25);
      glassMat.opacity = 0.065 + curExplode * 0.14;
      glassRimMat.opacity = curExplode * 0.55;
      coilGroup.visible = curExplode > 0.04;
      coilGroup.position.z = sep * 0.22;

      // Smooth flip animation + automatic 3/4 tilt when exploded so layers pop clearly!
      const targetFlip = flippedRef.current ? Math.PI : 0;
      if (Math.abs(targetFlip - curFlipYaw) > 0.003) {
        curFlipYaw += (targetFlip - curFlipYaw) * alpha;
        transitioning = true;
      } else {
        curFlipYaw = targetFlip;
      }

      const hover = reducedMotion ? 0 : Math.sin(elapsed * 1.4) * 0.045;
      const idleYaw =
        autoSpinRef.current && !reducedMotion && curExplode < 0.05
          ? Math.sin(elapsed * 0.62) * 0.28
          : 0;
      const explodeYawTilt = curExplode * 0.64;
      const explodePitchTilt = -curExplode * 0.13;

      cardRoot.position.y = 0.08 + hover;
      cardRoot.rotation.y = curFlipYaw + idleYaw + explodeYawTilt;
      cardRoot.rotation.x =
        (reducedMotion ? 0 : Math.sin(elapsed * 0.95) * 0.035) + explodePitchTilt;

      const sScale = 1 - hover * 0.9 + curExplode * 0.12;
      cardShadow.scale.set(sScale, sScale, 1);

      if (resetReqRef.current) {
        _camGoal.set(0.0, 0.34, defaultCamZ);
        _lookGoal.set(0, 0.05, 0);
        camera.position.lerp(_camGoal, alpha);
        controls.target.lerp(_lookGoal, alpha);
        if (camera.position.distanceTo(_camGoal) < 0.015) {
          camera.position.copy(_camGoal);
          controls.target.copy(_lookGoal);
          resetReqRef.current = false;
        } else {
          transitioning = true;
        }
      }

      controls.update();
      return transitioning;
    };

    const renderFrame = () => {
      if (disposed || !isVisible) return;
      const now = performance.now();
      const dt = Math.min((now - lastTime) / 1000, 0.05);
      lastTime = now;

      const transitioning = updateScene(dt);
      renderer.render(scene, camera);

      const keepRunning = autoSpinRef.current || isInteracting || transitioning;
      if (isSoftwareGl) {
        if (keepRunning) afterDraw(renderer, renderFrame, registerTimer, isInteracting ? 42 : 110);
      } else if (keepRunning) {
        rafId = window.requestAnimationFrame(renderFrame);
      }
    };

    const kick = () => {
      if (disposed || !isVisible) return;
      if (isSoftwareGl) {
        clearTimers();
        lastTime = performance.now();
        registerTimer(window.setTimeout(renderFrame, 0));
      } else {
        window.cancelAnimationFrame(rafId);
        lastTime = performance.now();
        rafId = window.requestAnimationFrame(renderFrame);
      }
    };
    kickRef.current = kick;

    const onStart = () => {
      isInteracting = true;
      resetReqRef.current = false;
      kick();
    };
    const onEnd = () => {
      isInteracting = false;
      kick();
    };
    controls.addEventListener('start', onStart);
    controls.addEventListener('end', onEnd);

    const ro = new ResizeObserver((entries) => {
      if (disposed) return;
      for (const e of entries) {
        const w = Math.max(Math.floor(e.contentRect.width), 240);
        const h = Math.max(Math.floor(e.contentRect.height), 220);
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
        renderer.setSize(w, h, false);
        kick();
      }
    });
    ro.observe(container);

    const io = new IntersectionObserver(
      (entries) => {
        isVisible = Boolean(entries[0]?.isIntersecting);
        if (isVisible) kick();
      },
      { threshold: 0.05 }
    );
    io.observe(container);

    applyMood(moodRef.current);
    void rebuildTextures(finishId);
    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }
    updateScene(0);
    renderer.render(scene, camera);
    kick();

    return () => {
      disposed = true;
      kickRef.current = null;
      applyMoodRef.current = null;
      updateCardTexturesRef.current = null;
      window.cancelAnimationFrame(rafId);
      clearTimers();
      ro.disconnect();
      io.disconnect();
      controls.removeEventListener('start', onStart);
      controls.removeEventListener('end', onEnd);
      controls.dispose();
      darkDomeTex.dispose();
      lightDomeTex.dispose();
      darkSpotTex.dispose();
      lightSpotTex.dispose();
      darkDialTex.dispose();
      lightDialTex.dispose();
      brushedBump.dispose();
      satinRough.dispose();
      shadowTex.dispose();
      emvTex.dispose();
      if (activeFrontTex) activeFrontTex.dispose();
      if (activeBackTex) activeBackTex.dispose();
      disposeObject3D(scene);
      envMap.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, [compact]);

  const handleReset = () => {
    setExploded(0);
    setFlipped(false);
    setAutoSpin(!prefersReducedMotion());
    resetReqRef.current = true;
    kickRef.current?.();
  };

  if (!webglReady) {
    return (
      <div
        className={`w-full ${
          compact ? 'h-[260px]' : 'h-[340px]'
        } rounded-2xl border border-white/15 bg-gradient-to-br from-[#0e1b3b] to-[#060d20] flex flex-col items-center justify-center p-6 text-center`}
      >
        <p className="text-xs font-bold uppercase tracking-widest text-amber-300">
          Smart Member ID · 3D Studio
        </p>
        <p className="text-lg font-black text-white mt-1">{name}</p>
        <p className="text-xs text-slate-300 font-mono mt-0.5">{memberId}</p>
      </div>
    );
  }

  const isLight = studioMood === 'light';

  return (
    <div
      className={`relative w-full ${
        compact ? 'h-[290px] sm:h-[330px]' : 'h-[350px] sm:h-[420px]'
      } rounded-2xl overflow-hidden select-none transition-colors duration-300 ${
        isLight
          ? 'border border-slate-300/90 bg-[#e6ecf5] shadow-[0_22px_52px_-14px_rgba(15,23,42,0.24)]'
          : 'border border-white/15 bg-[#071024] shadow-[0_26px_64px_-14px_rgba(2,6,23,0.72)]'
      }`}
    >
      <div
        ref={mountRef}
        className="w-full h-full cursor-grab active:cursor-grabbing"
        aria-label={`Interactive 3D Smart ID Card for ${name}`}
      />

      {/* Minimal unboxed top-left caption */}
      <div className="pointer-events-none absolute top-3.5 left-4 z-10 flex flex-col">
        <span
          className={`text-[11px] font-extrabold uppercase tracking-[0.16em] ${
            isLight ? 'text-amber-700' : 'text-amber-300/95'
          }`}
        >
          3D Smart ID Studio
        </span>
        <span
          className={`text-[11px] font-medium ${
            isLight ? 'text-slate-600' : 'text-slate-300/80'
          }`}
        >
          {flipped ? 'Back · QR Verify' : 'Front · Brushed Metal'} · Drag 360°
        </span>
      </div>

      {/* Top-right studio mood switch */}
      <button
        type="button"
        onClick={() => setStudioMood((m) => (m === 'dark' ? 'light' : 'dark'))}
        title={isLight ? 'Switch to Midnight Studio' : 'Switch to Pearl Light Studio'}
        className={`absolute top-3 right-3.5 z-10 inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-[11px] font-semibold border transition-colors ${
          isLight
            ? 'bg-white/95 text-slate-800 border-slate-300 hover:bg-slate-50 shadow-sm'
            : 'bg-[#0b152e]/92 text-slate-100 border-white/15 hover:bg-[#132247]'
        }`}
      >
        {isLight ? <Moon className="w-3.5 h-3.5 text-indigo-600" /> : <Sun className="w-3.5 h-3.5 text-amber-300" />}
        <span>{isLight ? 'Dark' : 'Light'}</span>
      </button>

      {/* Sleek collapsible bottom control dock (solid rgba, ZERO backdrop-blur) */}
      <div className="absolute bottom-3 left-1/2 -translate-x-1/2 z-10 max-w-[96%]">
        {dockCollapsed ? (
          <button
            type="button"
            onClick={() => setDockCollapsed(false)}
            className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-[11px] font-semibold border transition-colors ${
              isLight
                ? 'bg-white/95 text-slate-800 border-slate-300 shadow-md hover:bg-slate-50'
                : 'bg-[#0a142c]/92 text-slate-100 border-white/15 shadow-lg hover:bg-[#132247]'
            }`}
          >
            <ChevronUp className="w-3.5 h-3.5" />
            <span>Card Studio Controls</span>
          </button>
        ) : (
          <div
            className={`flex flex-wrap items-center justify-center gap-1.5 rounded-xl px-2.5 py-1.5 border ${
              isLight
                ? 'bg-white/95 border-slate-300/95 shadow-[0_10px_28px_-6px_rgba(15,23,42,0.18)]'
                : 'bg-[#0a142c]/92 border-white/15 shadow-[0_12px_32px_-6px_rgba(0,0,0,0.6)]'
            }`}
          >
            {/* Metal Finish Swatches */}
            <div className="flex items-center gap-1 pr-1" role="group" aria-label="Card metal finish">
              {FINISH_PRESETS.map((preset) => {
                const active = finishId === preset.id;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => setFinishId(preset.id)}
                    title={`${preset.label} Finish`}
                    aria-label={`${preset.label} Finish`}
                    className={`w-5 h-5 rounded-full border transition-transform ${preset.swatchClass} ${
                      active
                        ? isLight
                          ? 'scale-110 border-slate-900 ring-2 ring-slate-900/20'
                          : 'scale-110 border-white ring-2 ring-amber-300/60'
                        : isLight
                          ? 'border-slate-300 hover:scale-105'
                          : 'border-white/30 hover:scale-105'
                    }`}
                  />
                );
              })}
            </div>

            <span className={`h-4 w-px ${isLight ? 'bg-slate-300' : 'bg-white/15'}`} aria-hidden="true" />

            {/* Exploded 3D Layers slider */}
            <label
              className={`inline-flex items-center gap-1.5 text-[11px] font-semibold px-1 ${
                isLight ? 'text-slate-700' : 'text-slate-200'
              }`}
            >
              <span>Layers</span>
              <input
                type="range"
                min={0}
                max={1}
                step={0.02}
                value={exploded}
                onChange={(e) => setExploded(parseFloat(e.target.value))}
                className="w-16 sm:w-20 accent-amber-400 cursor-pointer h-1.5"
                aria-label="Explode 3D card layers"
              />
            </label>

            <span className={`h-4 w-px ${isLight ? 'bg-slate-300' : 'bg-white/15'}`} aria-hidden="true" />

            <button
              type="button"
              onClick={() => setFlipped((f) => !f)}
              className={`inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-semibold transition-colors ${
                flipped
                  ? isLight
                    ? 'bg-slate-900 text-amber-300'
                    : 'bg-amber-400 text-slate-950'
                  : isLight
                    ? 'text-slate-700 hover:bg-slate-100'
                    : 'text-slate-200 hover:bg-white/10'
              }`}
            >
              <RotateCw className="w-3 h-3" />
              <span>Flip</span>
            </button>

            <button
              type="button"
              onClick={() => setAutoSpin((s) => !s)}
              title={autoSpin ? 'Pause motion' : 'Resume motion'}
              className={`inline-flex items-center justify-center rounded-lg p-1 transition-colors ${
                isLight ? 'text-slate-700 hover:bg-slate-100' : 'text-slate-200 hover:bg-white/10'
              }`}
            >
              {autoSpin ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
            </button>

            <button
              type="button"
              onClick={handleReset}
              title="Reset card view"
              className={`inline-flex items-center justify-center rounded-lg p-1 transition-colors ${
                isLight ? 'text-slate-700 hover:bg-slate-100' : 'text-slate-200 hover:bg-white/10'
              }`}
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </button>

            <button
              type="button"
              onClick={() => setDockCollapsed(true)}
              title="Hide controls (H)"
              className={`inline-flex items-center justify-center rounded-lg p-1 transition-colors ${
                isLight ? 'text-slate-500 hover:bg-slate-100' : 'text-slate-400 hover:bg-white/10'
              }`}
            >
              <ChevronDown className="w-3.5 h-3.5" />
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
