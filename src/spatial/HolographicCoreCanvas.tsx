import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  MODULE_META,
  STATUS_SIGNALS,
  spatialStore,
  useSpatialState,
} from './spatialStore.ts';

// Pre-allocated math helpers outside the render loop (zero per-frame GC)
const _vec3A = new THREE.Vector3();
const _vec3B = new THREE.Vector3();
const _camPos = new THREE.Vector3(0, 0.25, 5.5);
const _camTarget = new THREE.Vector3(0, 0, 0);
const _corePos = new THREE.Vector3(0, 0.12, 0);
const _targetCamPos = new THREE.Vector3();
const _targetCamLook = new THREE.Vector3();
const _targetCorePos = new THREE.Vector3();
const _targetPrimary = new THREE.Color();
const _targetSecondary = new THREE.Color();
const _targetRim = new THREE.Color();
const _dummy = new THREE.Object3D();
const _tmpColor = new THREE.Color();

const CORE_VERTEX_SHADER = /* glsl */ `
  uniform float uTime;
  uniform float uTurbulence;
  uniform float uAmp;
  uniform vec2 uPointer;

  varying vec3 vNormal;
  varying vec3 vWorldPos;
  varying float vNoise;
  varying vec2 vUv;

  // Compact 3D Simplex Noise (Ashima Arts)
  vec3 mod289(vec3 x) { return x - floor(x * (1.0 / 289.0)) * 289.0; }
  vec4 mod289(vec4 x) { return x - floor(x * (1.0 / 289.0)) * 289.0; }
  vec4 permute(vec4 x) { return mod289(((x * 34.0) + 1.0) * x); }
  vec4 taylorInvSqrt(vec4 r) { return 1.79284291400159 - 0.85373472095314 * r; }

  float snoise(vec3 v) {
    const vec2 C = vec2(1.0 / 6.0, 1.0 / 3.0);
    const vec4 D = vec4(0.0, 0.5, 1.0, 2.0);
    vec3 i  = floor(v + dot(v, C.yyy));
    vec3 x0 = v - i + dot(i, C.xxx);
    vec3 g  = step(x0.yzx, x0.xyz);
    vec3 l  = 1.0 - g;
    vec3 i1 = min(g.xyz, l.zxy);
    vec3 i2 = max(g.xyz, l.zxy);
    vec3 x1 = x0 - i1 + C.xxx;
    vec3 x2 = x0 - i2 + C.yyy;
    vec3 x3 = x0 - D.yyy;
    i = mod289(i);
    vec4 p = permute(permute(permute(
              i.z + vec4(0.0, i1.z, i2.z, 1.0))
            + i.y + vec4(0.0, i1.y, i2.y, 1.0))
            + i.x + vec4(0.0, i1.x, i2.x, 1.0));
    float n_ = 0.142857142857;
    vec3 ns = n_ * D.wyz - D.xzx;
    vec4 j = p - 49.0 * floor(p * ns.z * ns.z);
    vec4 x_ = floor(j * ns.z);
    vec4 y_ = floor(j - 7.0 * x_);
    vec4 x = x_ * ns.x + ns.yyyy;
    vec4 y = y_ * ns.x + ns.yyyy;
    vec4 h = 1.0 - abs(x) - abs(y);
    vec4 b0 = vec4(x.xy, y.xy);
    vec4 b1 = vec4(x.zw, y.zw);
    vec4 s0 = floor(b0) * 2.0 + 1.0;
    vec4 s1 = floor(b1) * 2.0 + 1.0;
    vec4 sh = -step(h, vec4(0.0));
    vec4 a0 = b0.xzyw + s0.xzyw * sh.xxyy;
    vec4 a1 = b1.xzyw + s1.xzyw * sh.zzww;
    vec3 p0 = vec3(a0.xy, h.x);
    vec3 p1 = vec3(a0.zw, h.y);
    vec3 p2 = vec3(a1.xy, h.z);
    vec3 p3 = vec3(a1.zw, h.w);
    vec4 norm = taylorInvSqrt(vec4(dot(p0, p0), dot(p1, p1), dot(p2, p2), dot(p3, p3)));
    p0 *= norm.x; p1 *= norm.y; p2 *= norm.z; p3 *= norm.w;
    vec4 m = max(0.6 - vec4(dot(x0, x0), dot(x1, x1), dot(x2, x2), dot(x3, x3)), 0.0);
    m = m * m;
    return 42.0 * dot(m * m, vec4(dot(p0, x0), dot(p1, x1), dot(p2, x2), dot(p3, x3)));
  }

  float fbm(vec3 p) {
    float v = 0.0;
    float a = 0.55;
    for (int i = 0; i < 3; i++) {
      v += a * snoise(p);
      p = p * 2.05 + vec3(1.7, -1.2, 0.9);
      a *= 0.5;
    }
    return v;
  }

  void main() {
    vUv = uv;
    vec3 p = position;
    float t = uTime * (0.32 + uTurbulence * 0.28);
    vec3 samplePos = normalize(p) * (1.45 + uTurbulence * 0.35) + vec3(t * 0.45, -t * 0.32, t * 0.25);
    float n = fbm(samplePos);

    // Subtle pointer field ripple
    float pointerInfluence = dot(normalize(p), normalize(vec3(uPointer.x * 0.85, uPointer.y * 0.85, 1.0)));
    float disp = n * uAmp + smoothstep(0.55, 1.0, pointerInfluence) * (uAmp * 0.32);

    vec3 displaced = p + normal * disp;
    vNoise = n;

    // Approximate perturbed normal via finite offset along tangent
    vec3 worldPosition = (modelMatrix * vec4(displaced, 1.0)).xyz;
    vWorldPos = worldPosition;
    vNormal = normalize(mat3(modelMatrix) * normalize(normal + vec3(n * 0.22)));

    gl_Position = projectionMatrix * viewMatrix * vec4(worldPosition, 1.0);
  }
`;

const CORE_FRAGMENT_SHADER = /* glsl */ `
  uniform float uTime;
  uniform float uPulseSpeed;
  uniform float uIsLight;
  uniform vec3 uPrimaryColor;
  uniform vec3 uSecondaryColor;
  uniform vec3 uRimColor;

  varying vec3 vNormal;
  varying vec3 vWorldPos;
  varying float vNoise;
  varying vec2 vUv;

  void main() {
    vec3 N = normalize(vNormal);
    vec3 V = normalize(cameraPosition - vWorldPos);
    float ndotv = clamp(dot(N, V), 0.0, 1.0);

    // Multi-tier Fresnel rim glow
    float fresnelSharp = pow(1.0 - ndotv, 3.2);
    float fresnelWide = pow(1.0 - ndotv, 1.55);

    // Obsidian base core (adapts subtly in light mode while staying dark glass obsidian)
    vec3 obsidianBase = mix(vec3(0.015, 0.02, 0.038), vec3(0.06, 0.085, 0.14), uIsLight);

    // Subtle internal energy veins driven by 3D noise
    float ridge = smoothstep(0.08, 0.58, abs(vNoise));
    float sweep = 0.5 + 0.5 * sin(vWorldPos.y * 9.0 - uTime * uPulseSpeed * 1.8);
    float scanBand = smoothstep(0.86, 0.99, sweep) * 0.32;

    // Combine cobalt/violet/cyan functional signals on the rim & ridges
    vec3 rimMix = mix(uSecondaryColor, uPrimaryColor, clamp(vNoise * 0.5 + 0.5, 0.0, 1.0));
    vec3 color = obsidianBase;
    color += uSecondaryColor * ridge * 0.22 * fresnelWide;
    color += rimMix * fresnelWide * 0.72;
    color += uRimColor * fresnelSharp * 1.45;
    color += uPrimaryColor * scanBand * (0.35 + fresnelWide * 0.85);

    // Subtle crisp top-left studio specular glint
    vec3 L = normalize(vec3(-0.6, 0.8, 0.9));
    vec3 H = normalize(L + V);
    float spec = pow(max(dot(N, H), 0.0), 42.0);
    color += vec3(0.88, 0.95, 1.0) * spec * 0.28;

    gl_FragColor = vec4(color, 0.98);
  }
`;

function detectSoftwareWebGL(): boolean {
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2') || canvas.getContext('webgl');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) || '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

export function HolographicCoreCanvas() {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const spatial = useSpatialState();
  const stateRef = useRef(spatial);
  stateRef.current = spatial;

  const [webglFailed, setWebglFailed] = useState(false);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const isSoftwareGl = detectSoftwareWebGL();
    spatialStore.setSoftwareGl(isSoftwareGl);

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        alpha: true,
        powerPreference: 'high-performance',
      });
    } catch {
      setWebglFailed(true);
      return;
    }

    const isMobileViewport = window.innerWidth < 768;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.12;
    renderer.setPixelRatio(
      isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, isMobileViewport ? 1.5 : 2)
    );
    renderer.setSize(window.innerWidth, window.innerHeight);
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    renderer.domElement.style.display = 'block';
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    // Scene & Camera
    const scene = new THREE.Scene();
    scene.fog = new THREE.FogExp2(0x030407, 0.055);

    const camera = new THREE.PerspectiveCamera(
      42,
      window.innerWidth / Math.max(1, window.innerHeight),
      0.1,
      100
    );
    camera.position.copy(_camPos);

    // Procedural Studio Environment Map for metallic orbital hardware
    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const envTarget = pmremGenerator.fromScene(new RoomEnvironment(), 0.04);
    scene.environment = envTarget.texture;
    pmremGenerator.dispose();

    // Three-point studio lighting rig
    const hemiLight = new THREE.HemisphereLight(0x93c5fd, 0x05070e, 0.85);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xe0f2fe, 1.35);
    keyLight.position.set(5, 6, 7);
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0x7c3aed, 1.1);
    rimLight.position.set(-6, -3, -5);
    scene.add(rimLight);

    // =========================================================================
    // COMPOSITE HOLOGRAPHIC INTELLIGENCE CORE (THREE.Group)
    // =========================================================================
    const coreGroup = new THREE.Group();
    scene.add(coreGroup);

    // 1. Primary Obsidian Core Sphere with Custom GLSL Fresnel + 3D Noise Shader
    const sphereDetail = isMobileViewport ? 28 : 44;
    const coreGeo = new THREE.IcosahedronGeometry(1.16, sphereDetail);
    const coreMat = new THREE.ShaderMaterial({
      vertexShader: CORE_VERTEX_SHADER,
      fragmentShader: CORE_FRAGMENT_SHADER,
      transparent: true,
      uniforms: {
        uTime: { value: 0 },
        uTurbulence: { value: STATUS_SIGNALS.idle.turbulence },
        uAmp: { value: STATUS_SIGNALS.idle.displacement },
        uPulseSpeed: { value: STATUS_SIGNALS.idle.pulseSpeed },
        uPointer: { value: new THREE.Vector2(0, 0) },
        uIsLight: { value: 0 },
        uPrimaryColor: { value: new THREE.Color(STATUS_SIGNALS.idle.primaryHex) },
        uSecondaryColor: { value: new THREE.Color(STATUS_SIGNALS.idle.secondaryHex) },
        uRimColor: { value: new THREE.Color(STATUS_SIGNALS.idle.rimHex) },
      },
    });
    const coreSphere = new THREE.Mesh(coreGeo, coreMat);
    coreGroup.add(coreSphere);

    // 2. Inner Geodesic Telemetry Lattice Shell
    const latticeGeo = new THREE.IcosahedronGeometry(1.31, 2);
    const latticeEdges = new THREE.EdgesGeometry(latticeGeo);
    const latticeMat = new THREE.LineBasicMaterial({
      color: 0x3b82f6,
      transparent: true,
      opacity: 0.2,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const latticeMesh = new THREE.LineSegments(latticeEdges, latticeMat);
    coreGroup.add(latticeMesh);

    // 3. Precision Orbital Telemetry Rings (3 concentric gimbal assemblies)
    const ringPivot1 = new THREE.Group();
    const ringPivot2 = new THREE.Group();
    const ringPivot3 = new THREE.Group();
    coreGroup.add(ringPivot1, ringPivot2, ringPivot3);

    const metallicRingMat = new THREE.MeshPhysicalMaterial({
      color: 0x1e293b,
      metalness: 0.92,
      roughness: 0.18,
      clearcoat: 0.8,
      clearcoatRoughness: 0.2,
    });

    const accentFilamentMat = new THREE.MeshStandardMaterial({
      color: 0x22d3ee,
      emissive: 0x22d3ee,
      emissiveIntensity: 1.4,
      metalness: 0.4,
      roughness: 0.35,
      transparent: true,
      opacity: 0.85,
    });

    const secondaryFilamentMat = new THREE.MeshStandardMaterial({
      color: 0x7c3aed,
      emissive: 0x7c3aed,
      emissiveIntensity: 1.25,
      metalness: 0.35,
      roughness: 0.45,
      transparent: true,
      opacity: 0.72,
    });

    // Ring 1: Primary Equatorial Gimbal (solid dark titanium ring + glowing cyan filament)
    const r1Geo = new THREE.TorusGeometry(1.72, 0.012, 12, 128);
    const r1Mesh = new THREE.Mesh(r1Geo, metallicRingMat);
    const r1GlowGeo = new THREE.TorusGeometry(1.72, 0.005, 8, 128, Math.PI * 1.35);
    const r1Glow = new THREE.Mesh(r1GlowGeo, accentFilamentMat);
    ringPivot1.add(r1Mesh, r1Glow);
    ringPivot1.rotation.set(Math.PI * 0.36, 0.2, 0);

    // Degree tick marks on Ring 1 (InstancedMesh)
    const tickCount = 48;
    const tickGeo = new THREE.BoxGeometry(0.008, 0.055, 0.008);
    const tickMat = new THREE.MeshStandardMaterial({
      color: 0x64748b,
      emissive: 0x3b82f6,
      emissiveIntensity: 0.55,
      metalness: 0.7,
      roughness: 0.35,
    });
    const tickInst = new THREE.InstancedMesh(tickGeo, tickMat, tickCount);
    for (let i = 0; i < tickCount; i++) {
      const a = (i / tickCount) * Math.PI * 2;
      const major = i % 6 === 0;
      _dummy.position.set(Math.cos(a) * 1.79, Math.sin(a) * 1.79, 0);
      _dummy.rotation.set(0, 0, a - Math.PI / 2);
      _dummy.scale.set(major ? 1.4 : 0.85, major ? 1.55 : 0.75, 1);
      _dummy.updateMatrix();
      tickInst.setMatrixAt(i, _dummy.matrix);
    }
    tickInst.instanceMatrix.needsUpdate = true;
    tickInst.computeBoundingSphere();
    ringPivot1.add(tickInst);

    // Ring 2: Inclined Polar Telemetry Track + 3 Orbital Sensor Nodes
    const r2Geo = new THREE.TorusGeometry(2.08, 0.007, 10, 128);
    const r2Mesh = new THREE.Mesh(r2Geo, secondaryFilamentMat);
    ringPivot2.add(r2Mesh);

    const nodeGeo = new THREE.OctahedronGeometry(0.042, 0);
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * Math.PI * 2;
      const node = new THREE.Mesh(nodeGeo, accentFilamentMat);
      node.position.set(Math.cos(a) * 2.08, Math.sin(a) * 2.08, 0);
      ringPivot2.add(node);
    }
    ringPivot2.rotation.set(-Math.PI * 0.28, Math.PI * 0.22, 0.4);

    // Ring 3: Outer NASA-Eyes Horizon Reticle Ring (segmented arcs)
    const r3Arc1 = new THREE.Mesh(
      new THREE.TorusGeometry(2.55, 0.0055, 8, 96, Math.PI * 0.58),
      accentFilamentMat
    );
    const r3Arc2 = new THREE.Mesh(
      new THREE.TorusGeometry(2.55, 0.0055, 8, 96, Math.PI * 0.58),
      secondaryFilamentMat
    );
    r3Arc2.rotation.z = Math.PI;
    ringPivot3.add(r3Arc1, r3Arc2);
    ringPivot3.rotation.set(Math.PI * 0.44, -0.18, 0.2);

    // =========================================================================
    // ~1,000 SMOOTH FLOATING INSTANCED DATA PARTICLES
    // =========================================================================
    const particleCount = isMobileViewport ? 560 : 1000;
    const pGeo = new THREE.OctahedronGeometry(0.022, 0);
    const pMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.72,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const particlesMesh = new THREE.InstancedMesh(pGeo, pMat, particleCount);
    particlesMesh.frustumCulled = false;

    const pRadius = new Float32Array(particleCount);
    const pTheta = new Float32Array(particleCount);
    const pPhi = new Float32Array(particleCount);
    const pSpeed = new Float32Array(particleCount);
    const pScale = new Float32Array(particleCount);
    const pPhase = new Float32Array(particleCount);

    const paletteHexes = [0x22d3ee, 0x3b82f6, 0x7c3aed, 0x94a3b8, 0x67e8f9];

    for (let i = 0; i < particleCount; i++) {
      // Deterministic pseudo-random shell distribution around the observatory core
      const r = 2.05 + Math.pow(Math.random(), 1.35) * 4.4;
      const theta = Math.random() * Math.PI * 2;
      const u = Math.random() * 2 - 1;
      const phi = Math.acos(u);

      pRadius[i] = r;
      pTheta[i] = theta;
      pPhi[i] = phi;
      pSpeed[i] = (0.04 + Math.random() * 0.12) * (Math.random() > 0.5 ? 1 : -1);
      pScale[i] = 0.45 + Math.random() * 1.15;
      pPhase[i] = Math.random() * Math.PI * 2;

      _tmpColor.setHex(paletteHexes[i % paletteHexes.length]);
      particlesMesh.setColorAt(i, _tmpColor);

      _dummy.position.set(
        r * Math.sin(phi) * Math.cos(theta),
        r * Math.cos(phi) * 0.72,
        r * Math.sin(phi) * Math.sin(theta)
      );
      _dummy.scale.setScalar(pScale[i]);
      _dummy.updateMatrix();
      particlesMesh.setMatrixAt(i, _dummy.matrix);
    }
    particlesMesh.instanceMatrix.needsUpdate = true;
    if (particlesMesh.instanceColor) particlesMesh.instanceColor.needsUpdate = true;
    scene.add(particlesMesh);

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    // Pointer & Direct Drag Interaction (empty space allows direct core drag)
    const pointerTarget = { x: 0, y: 0 };
    const pointerSmooth = { x: 0, y: 0 };
    const dragOffset = { x: 0, y: 0 };
    const dragTarget = { x: 0, y: 0 };
    let isDragging = false;
    let lastDragX = 0;
    let lastDragY = 0;

    const onPointerMove = (e: PointerEvent) => {
      const nx = (e.clientX / Math.max(1, window.innerWidth)) * 2 - 1;
      const ny = -(e.clientY / Math.max(1, window.innerHeight)) * 2 + 1;
      pointerTarget.x = THREE.MathUtils.clamp(nx, -1, 1);
      pointerTarget.y = THREE.MathUtils.clamp(ny, -1, 1);

      if (isDragging) {
        const dx = e.clientX - lastDragX;
        const dy = e.clientY - lastDragY;
        lastDragX = e.clientX;
        lastDragY = e.clientY;
        dragTarget.y += dx * 0.006;
        dragTarget.x = THREE.MathUtils.clamp(dragTarget.x + dy * 0.005, -0.75, 0.75);
      }
    };

    const onCanvasPointerDown = (e: PointerEvent) => {
      isDragging = true;
      lastDragX = e.clientX;
      lastDragY = e.clientY;
    };

    const onPointerUp = () => {
      isDragging = false;
    };

    const onResize = () => {
      const w = window.innerWidth;
      const h = Math.max(1, window.innerHeight);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
      renderer.setPixelRatio(
        isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, w < 768 ? 1.5 : 2)
      );
    };

    let contextLost = false;
    const onContextLost = (ev: Event) => {
      ev.preventDefault();
      contextLost = true;
    };
    const onContextRestored = () => {
      contextLost = false;
    };

    window.addEventListener('pointermove', onPointerMove, { passive: true });
    window.addEventListener('pointerup', onPointerUp, { passive: true });
    window.addEventListener('resize', onResize, { passive: true });
    renderer.domElement.addEventListener('pointerdown', onCanvasPointerDown);
    renderer.domElement.addEventListener('webglcontextlost', onContextLost);
    renderer.domElement.addEventListener('webglcontextrestored', onContextRestored);

    // Animation loop with exponential damping + software-WebGL fence pacing
    let frameId = 0;
    let disposed = false;
    let lastTime = performance.now();
    let elapsed = 0;
    let currentSpinSpeed = STATUS_SIGNALS.idle.spinSpeed;
    let currentScale = MODULE_META.home.coreScale;

    const afterDraw = (cb: () => void) => {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      if (gl && typeof gl.fenceSync === 'function') {
        const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
        gl.flush();
        const poll = () => {
          if (disposed) return;
          const st = sync ? gl.getSyncParameter(sync, gl.SYNC_STATUS) : gl.SIGNALED;
          if (st === gl.UNSIGNALED) {
            frameId = window.setTimeout(poll, 6);
          } else {
            if (sync) gl.deleteSync(sync);
            frameId = window.setTimeout(cb, 80);
          }
        };
        frameId = window.setTimeout(poll, 6);
      } else {
        frameId = window.setTimeout(cb, 90);
      }
    };

    const tick = () => {
      if (disposed) return;
      if (contextLost || document.hidden || stateRef.current.foreground3DActive) {
        frameId = window.setTimeout(tick, 320);
        return;
      }

      const now = performance.now();
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;

      const cur = stateRef.current;
      const mod = MODULE_META[cur.activeModule] || MODULE_META.home;
      const sig = STATUS_SIGNALS[cur.coreStatus] || STATUS_SIGNALS.idle;
      const isLight = cur.telemetry.theme === 'light';
      const motionMul = cur.reducedMotion ? 0.08 : 1.0;

      elapsed += dt * motionMul;

      // Update scene fog color smoothly for light/dark theme
      if (scene.fog instanceof THREE.FogExp2) {
        _tmpColor.setHex(isLight ? 0xeef2f8 : 0x030407);
        scene.fog.color.lerp(_tmpColor, 1 - Math.exp(-5 * dt));
      }

      // Smooth pointer & drag damping
      pointerSmooth.x = THREE.MathUtils.damp(pointerSmooth.x, pointerTarget.x, 4.5, dt);
      pointerSmooth.y = THREE.MathUtils.damp(pointerSmooth.y, pointerTarget.y, 4.5, dt);
      dragOffset.x = THREE.MathUtils.damp(dragOffset.x, dragTarget.x, 5.5, dt);
      dragOffset.y = THREE.MathUtils.damp(dragOffset.y, dragTarget.y, 5.5, dt);
      if (!isDragging) {
        dragTarget.x = THREE.MathUtils.damp(dragTarget.x, 0, 1.4, dt);
        dragTarget.y = THREE.MathUtils.damp(dragTarget.y, 0, 1.4, dt);
      }

      // Smoothly interpolate shader uniforms for CoreStatus
      _targetPrimary.set(sig.primaryHex);
      _targetSecondary.set(sig.secondaryHex);
      _targetRim.set(sig.rimHex);

      const colorAlpha = 1 - Math.exp(-3.4 * dt);
      coreMat.uniforms.uPrimaryColor.value.lerp(_targetPrimary, colorAlpha);
      coreMat.uniforms.uSecondaryColor.value.lerp(_targetSecondary, colorAlpha);
      coreMat.uniforms.uRimColor.value.lerp(_targetRim, colorAlpha);
      coreMat.uniforms.uTurbulence.value = THREE.MathUtils.damp(
        coreMat.uniforms.uTurbulence.value,
        sig.turbulence,
        3.2,
        dt
      );
      coreMat.uniforms.uAmp.value = THREE.MathUtils.damp(
        coreMat.uniforms.uAmp.value,
        cur.reducedMotion ? 0.035 : sig.displacement,
        3.2,
        dt
      );
      coreMat.uniforms.uPulseSpeed.value = THREE.MathUtils.damp(
        coreMat.uniforms.uPulseSpeed.value,
        sig.pulseSpeed,
        3.0,
        dt
      );
      coreMat.uniforms.uTime.value = elapsed;
      coreMat.uniforms.uPointer.value.set(pointerSmooth.x, pointerSmooth.y);
      coreMat.uniforms.uIsLight.value = THREE.MathUtils.damp(
        coreMat.uniforms.uIsLight.value,
        isLight ? 1 : 0,
        5,
        dt
      );

      // Sync ring & lattice colors smoothly with active signal
      accentFilamentMat.color.lerp(_targetPrimary, colorAlpha);
      accentFilamentMat.emissive.lerp(_targetPrimary, colorAlpha);
      secondaryFilamentMat.color.lerp(_targetSecondary, colorAlpha);
      secondaryFilamentMat.emissive.lerp(_targetSecondary, colorAlpha);
      latticeMat.color.lerp(_targetRim, colorAlpha);
      rimLight.color.lerp(_targetPrimary, colorAlpha);

      // Smooth module camera & core choreography
      const mobileZBoost = window.innerWidth < 768 ? 1.35 : 0;
      _targetCamPos.set(
        mod.cameraPos[0] + pointerSmooth.x * (cur.reducedMotion ? 0.08 : 0.42),
        mod.cameraPos[1] + pointerSmooth.y * (cur.reducedMotion ? 0.06 : 0.28),
        mod.cameraPos[2] + mobileZBoost
      );
      _targetCamLook.set(mod.cameraTarget[0], mod.cameraTarget[1], mod.cameraTarget[2]);
      _targetCorePos.set(
        window.innerWidth < 960 ? 0 : mod.coreOffset[0],
        mod.coreOffset[1],
        mod.coreOffset[2]
      );

      const camAlpha = 1 - Math.exp(-3.0 * dt);
      _camPos.lerp(_targetCamPos, camAlpha);
      _camTarget.lerp(_targetCamLook, camAlpha);
      _corePos.lerp(_targetCorePos, camAlpha);

      camera.position.copy(_camPos);
      camera.lookAt(_camTarget);

      currentScale = THREE.MathUtils.damp(
        currentScale,
        window.innerWidth < 640 ? mod.coreScale * 0.85 : mod.coreScale,
        3.5,
        dt
      );
      coreGroup.position.copy(_corePos);
      coreGroup.scale.setScalar(currentScale);

      // Core & Orbital Ring rotations
      currentSpinSpeed = THREE.MathUtils.damp(currentSpinSpeed, sig.spinSpeed, 3.0, dt);
      const spinDt = dt * currentSpinSpeed * motionMul;

      coreSphere.rotation.y += spinDt * 0.65;
      coreSphere.rotation.x = dragOffset.x + pointerSmooth.y * 0.16;
      coreGroup.rotation.y = THREE.MathUtils.damp(
        coreGroup.rotation.y,
        dragOffset.y + pointerSmooth.x * 0.22,
        4.0,
        dt
      );

      latticeMesh.rotation.y -= spinDt * 0.42;
      latticeMesh.rotation.z += spinDt * 0.2;

      ringPivot1.rotation.z += spinDt * 0.85;
      ringPivot2.rotation.z -= spinDt * 1.15;
      ringPivot2.rotation.y += spinDt * 0.3;
      ringPivot3.rotation.z += spinDt * 0.35;

      // Update floating instanced data particles (reacting subtly to mouse & status speed)
      const pMotion = cur.reducedMotion ? 0.02 : 1.0;
      const mouseWorldX = pointerSmooth.x * 2.4;
      const mouseWorldY = pointerSmooth.y * 1.6;
      const speedBoost = cur.coreStatus === 'scanning' ? 2.4 : 1.0;

      for (let i = 0; i < particleCount; i++) {
        pTheta[i] += pSpeed[i] * dt * speedBoost * pMotion;
        const r = pRadius[i];
        const th = pTheta[i];
        const ph = pPhi[i];
        const sinPhi = Math.sin(ph);

        let x = _corePos.x + r * sinPhi * Math.cos(th);
        let y = _corePos.y + r * Math.cos(ph) * 0.72 + Math.sin(elapsed * 0.9 + pPhase[i]) * 0.08;
        let z = _corePos.z + r * sinPhi * Math.sin(th);

        // Gentle mouse parallax/repulsion field
        _vec3A.set(x - mouseWorldX, y - mouseWorldY, 0);
        const distSq = _vec3A.lengthSq();
        if (distSq < 2.25 && distSq > 0.001) {
          const force = (1.0 - distSq / 2.25) * 0.28;
          _vec3B.copy(_vec3A).normalize().multiplyScalar(force);
          x += _vec3B.x;
          y += _vec3B.y;
        }

        _dummy.position.set(x, y, z);
        _dummy.rotation.set(elapsed * 0.5 + pPhase[i], th, 0);
        const twinkle = 0.8 + 0.3 * Math.sin(elapsed * 2.0 + pPhase[i]);
        _dummy.scale.setScalar(pScale[i] * twinkle);
        _dummy.updateMatrix();
        particlesMesh.setMatrixAt(i, _dummy.matrix);
      }
      particlesMesh.instanceMatrix.needsUpdate = true;

      renderer.render(scene, camera);

      if (isSoftwareGl) {
        afterDraw(tick);
      } else {
        frameId = window.requestAnimationFrame(tick);
      }
    };

    tick();

    return () => {
      disposed = true;
      window.cancelAnimationFrame(frameId);
      window.clearTimeout(frameId);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('resize', onResize);
      renderer.domElement.removeEventListener('pointerdown', onCanvasPointerDown);
      renderer.domElement.removeEventListener('webglcontextlost', onContextLost);
      renderer.domElement.removeEventListener('webglcontextrestored', onContextRestored);

      coreGeo.dispose();
      coreMat.dispose();
      latticeGeo.dispose();
      latticeEdges.dispose();
      latticeMat.dispose();
      r1Geo.dispose();
      r1GlowGeo.dispose();
      r2Geo.dispose();
      nodeGeo.dispose();
      tickGeo.dispose();
      tickMat.dispose();
      metallicRingMat.dispose();
      accentFilamentMat.dispose();
      secondaryFilamentMat.dispose();
      pGeo.dispose();
      pMat.dispose();
      envTarget.dispose();
      renderer.dispose();
    };
  }, []);

  if (webglFailed) {
    const sig = STATUS_SIGNALS[spatial.coreStatus] || STATUS_SIGNALS.idle;
    return (
      <div
        className="spatial-bg-fallback"
        aria-hidden="true"
        style={{
          position: 'fixed',
          inset: 0,
          zIndex: 0,
          pointerEvents: 'none',
          background: `radial-gradient(circle at 50% 45%, ${sig.primaryHex}24 0%, #030407 58%)`,
        }}
      />
    );
  }

  return (
    <div
      ref={mountRef}
      id="veritas-3d-canvas-host"
      aria-hidden="true"
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 0,
        width: '100vw',
        height: '100vh',
        overflow: 'hidden',
        pointerEvents: 'auto',
      }}
    />
  );
}
