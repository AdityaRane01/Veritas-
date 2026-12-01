import { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { RotateCcw, Layers, Box, Compass } from 'lucide-react';
import { spatialStore, useSpatialState } from '../spatial/spatialStore.ts';
import type { GalaxyEdge, GalaxyNode } from './types.ts';

interface Galaxy3DCanvasProps {
  nodes: GalaxyNode[];
  edges: GalaxyEdge[];
  selectedNodeId: string | null;
  onSelectNode: (node: GalaxyNode) => void;
  title: string;
  mode: 'evidence' | 'source';
}

const NODE_COLORS: Record<string, number> = {
  claim: 0x3b82f6,
  assertion: 0x7c3aed,
  supporting: 0x22d3ee,
  primary: 0x10b981,
  secondary: 0x38bdf8,
  contradicting: 0xf43f5e,
  missing: 0xf59e0b,
  syndicated: 0xf59e0b,
};

const NODE_HEX_CSS: Record<string, string> = {
  claim: '#3b82f6',
  assertion: '#a78bfa',
  supporting: '#22d3ee',
  primary: '#10b981',
  secondary: '#38bdf8',
  contradicting: '#f43f5e',
  missing: '#f59e0b',
  syndicated: '#f59e0b',
};

const EDGE_COLORS: Record<string, number> = {
  supported: 0x22d3ee,
  contradicted: 0xf43f5e,
  missing: 0xf59e0b,
  mixed: 0x818cf8,
};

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

function createLabelSprite(text: string, colorCss: string, maxAnisotropy: number): {
  sprite: THREE.Sprite;
  texture: THREE.CanvasTexture;
  material: THREE.SpriteMaterial;
} {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 112;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    const shortText = text.length > 26 ? `${text.slice(0, 25)}…` : text;
    ctx.font = '600 26px "Plus Jakarta Sans", system-ui, sans-serif';
    const measured = Math.min(470, Math.max(150, ctx.measureText(shortText).width + 44));
    const x = (canvas.width - measured) / 2;
    const y = 24;
    const h = 58;
    const r = 12;

    ctx.fillStyle = 'rgba(7, 11, 20, 0.86)';
    ctx.strokeStyle = colorCss;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + measured - r, y);
    ctx.quadraticCurveTo(x + measured, y, x + measured, y + r);
    ctx.lineTo(x + measured, y + h - r);
    ctx.quadraticCurveTo(x + measured, y + h, x + measured - r, y + h);
    ctx.lineTo(x + r, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - r);
    ctx.lineTo(x, y + r);
    ctx.quadraticCurveTo(x, y, x + r, y);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#f1f5f9';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(shortText, canvas.width / 2, y + h / 2 + 1);
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = Math.min(4, maxAnisotropy);
  const material = new THREE.SpriteMaterial({
    map: texture,
    transparent: true,
    depthWrite: false,
    depthTest: false,
  });
  const sprite = new THREE.Sprite(material);
  sprite.scale.set(2.2, 0.48, 1);
  return { sprite, texture, material };
}

function computeGalaxyPositions(nodes: GalaxyNode[], edges: GalaxyEdge[]): Map<string, THREE.Vector3> {
  const map = new Map<string, THREE.Vector3>();
  if (!nodes.length) return map;

  const root = nodes.find((n) => n.kind === 'claim') || nodes[0];
  map.set(root.id, new THREE.Vector3(0, 0, 0));

  const ring1 = nodes.filter(
    (n) => n.id !== root.id && (n.kind === 'assertion' || n.kind === 'primary')
  );
  const ring2 = nodes.filter(
    (n) => n.id !== root.id && n.kind !== 'assertion' && n.kind !== 'primary'
  );

  // Place Ring 1 evenly in an orbital constellation around the core
  ring1.forEach((node, idx) => {
    const angle = (idx / Math.max(1, ring1.length)) * Math.PI * 2;
    const radius = 3.2;
    const y = Math.sin(angle * 2) * 0.95;
    map.set(node.id, new THREE.Vector3(Math.cos(angle) * radius, y, Math.sin(angle) * radius));
  });

  // Group Ring 2 near their parent edge if present, else outer orbital shell
  const parentCounts = new Map<string, number>();
  ring2.forEach((node, idx) => {
    const incoming = edges.find((e) => e.to === node.id && map.has(e.from) && e.from !== root.id);
    if (incoming) {
      const parentPos = map.get(incoming.from)!;
      const count = parentCounts.get(incoming.from) || 0;
      parentCounts.set(incoming.from, count + 1);
      const baseAngle = Math.atan2(parentPos.z, parentPos.x);
      const spreadAngle = baseAngle + (count - 0.5) * 0.62;
      const r = 5.7 + (count % 2) * 0.65;
      const yOffset = ((count % 3) - 1) * 1.15;
      map.set(
        node.id,
        new THREE.Vector3(Math.cos(spreadAngle) * r, parentPos.y * 0.5 + yOffset, Math.sin(spreadAngle) * r)
      );
    } else {
      const angle = (idx / Math.max(1, ring2.length)) * Math.PI * 2 + 0.35;
      const radius = 4.9 + (idx % 2) * 0.8;
      const y = ((idx % 3) - 1) * 1.25;
      map.set(node.id, new THREE.Vector3(Math.cos(angle) * radius, y, Math.sin(angle) * radius));
    }
  });

  return map;
}

const _camGoalPos = new THREE.Vector3();
const _camGoalTarget = new THREE.Vector3();
const _pulsePos = new THREE.Vector3();
const _dummy = new THREE.Object3D();

export function Galaxy3DCanvas({
  nodes,
  edges,
  selectedNodeId,
  onSelectNode,
  title,
  mode,
}: Galaxy3DCanvasProps) {
  const spatial = useSpatialState();
  const containerRef = useRef<HTMLDivElement | null>(null);
  const onSelectRef = useRef(onSelectNode);
  onSelectRef.current = onSelectNode;
  const selectedIdRef = useRef(selectedNodeId);
  selectedIdRef.current = selectedNodeId;
  const reducedMotionRef = useRef(spatial.reducedMotion);
  reducedMotionRef.current = spatial.reducedMotion;

  const [use2DFallback, setUse2DFallback] = useState(false);
  const [hoveredLabel, setHoveredLabel] = useState<string>('');
  const [resetSignal, setResetSignal] = useState(0);

  const positions = useMemo(() => computeGalaxyPositions(nodes, edges), [nodes, edges]);

  // Signal background WebGL core to pause while foreground 3D galaxy is active
  useEffect(() => {
    if (!use2DFallback) {
      spatialStore.setForeground3DActive(true);
      return () => {
        spatialStore.setForeground3DActive(false);
      };
    }
    return undefined;
  }, [use2DFallback]);

  useEffect(() => {
    if (use2DFallback) return;
    const container = containerRef.current;
    if (!container || !nodes.length) return;

    const isSoftwareGl = detectSoftwareWebGL();
    const isMobile = window.innerWidth < 768;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        alpha: true,
        powerPreference: 'high-performance',
      });
    } catch {
      setUse2DFallback(true);
      return;
    }

    const width = Math.max(320, container.clientWidth);
    const height = Math.max(340, container.clientHeight);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.15;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, isMobile ? 1.5 : 2));
    renderer.setSize(width, height);
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    renderer.domElement.style.display = 'block';
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.fog = new THREE.FogExp2(0x050814, 0.028);

    const camera = new THREE.PerspectiveCamera(48, width / height, 0.1, 120);
    camera.position.set(0, 4.4, 11.2);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.06;
    controls.minDistance = 3.2;
    controls.maxDistance = 24;
    controls.enablePan = true;

    // Studio environment reflection for metallic rings and core nodes
    const pmrem = new THREE.PMREMGenerator(renderer);
    const envTarget = pmrem.fromScene(new RoomEnvironment(), 0.04);
    scene.environment = envTarget.texture;
    pmrem.dispose();

    // Balanced 3-point warm/cool studio lighting
    const hemi = new THREE.HemisphereLight(0x93c5fd, 0x070b14, 0.9);
    const keyLight = new THREE.DirectionalLight(0xf8fafc, 1.4);
    keyLight.position.set(8, 12, 10);
    const rimLight = new THREE.DirectionalLight(0x22d3ee, 0.9);
    rimLight.position.set(-9, -4, -8);
    scene.add(hemi, keyLight, rimLight);

    // Subtle orbital reference rings on XZ plane
    const disposablesGeo: THREE.BufferGeometry[] = [];
    const disposablesMat: THREE.Material[] = [];
    const disposablesTex: THREE.Texture[] = [];

    [3.2, 5.7].forEach((radius, idx) => {
      const g = new THREE.RingGeometry(radius - 0.014, radius + 0.014, 96);
      const m = new THREE.MeshBasicMaterial({
        color: idx === 0 ? 0x3b82f6 : 0x22d3ee,
        transparent: true,
        opacity: 0.16,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      const mesh = new THREE.Mesh(g, m);
      mesh.rotation.x = -Math.PI / 2;
      scene.add(mesh);
      disposablesGeo.push(g);
      disposablesMat.push(m);
    });

    // Background starfield (InstancedMesh, low overhead)
    const starCount = isMobile ? 120 : 240;
    const starGeo = new THREE.OctahedronGeometry(0.03, 0);
    const starMat = new THREE.MeshBasicMaterial({
      color: 0x94a3b8,
      transparent: true,
      opacity: 0.45,
      depthWrite: false,
    });
    const stars = new THREE.InstancedMesh(starGeo, starMat, starCount);
    for (let i = 0; i < starCount; i++) {
      const r = 10 + (i % 7) * 2.1;
      const a = i * 2.39996;
      const y = ((i % 13) - 6) * 1.4;
      _dummy.position.set(Math.cos(a) * r, y, Math.sin(a) * r);
      _dummy.scale.setScalar(0.6 + (i % 4) * 0.25);
      _dummy.updateMatrix();
      stars.setMatrixAt(i, _dummy.matrix);
    }
    stars.instanceMatrix.needsUpdate = true;
    stars.computeBoundingSphere();
    scene.add(stars);
    disposablesGeo.push(starGeo);
    disposablesMat.push(starMat);

    // Composite 3-part procedural nodes (Core + Orbital Halo Ring + Beacon Pin + Sprite Label)
    const clickableMeshes: THREE.Object3D[] = [];
    const nodeGroups = new Map<
      string,
      {
        group: THREE.Group;
        halo: THREE.Mesh;
        coreMat: THREE.MeshPhysicalMaterial;
        node: GalaxyNode;
      }
    >();

    const sharedCoreGeo = new THREE.IcosahedronGeometry(0.42, 3);
    const sharedHaloGeo = new THREE.TorusGeometry(0.62, 0.028, 12, 48);
    const sharedPinGeo = new THREE.CylinderGeometry(0.018, 0.018, 0.34, 8);
    const sharedHitGeo = new THREE.SphereGeometry(0.74, 12, 12);
    const hitMat = new THREE.MeshBasicMaterial({ visible: false });
    disposablesGeo.push(sharedCoreGeo, sharedHaloGeo, sharedPinGeo, sharedHitGeo);
    disposablesMat.push(hitMat);

    const maxAniso = renderer.capabilities.getMaxAnisotropy();

    nodes.forEach((node) => {
      const pos = positions.get(node.id) || new THREE.Vector3();
      const baseColor = NODE_COLORS[node.kind] ?? 0x38bdf8;
      const cssColor = NODE_HEX_CSS[node.kind] ?? '#38bdf8';
      const scaleMul = node.kind === 'claim' ? 1.38 : node.kind === 'assertion' || node.kind === 'primary' ? 1.08 : 0.88;

      const group = new THREE.Group();
      group.position.copy(pos);
      group.scale.setScalar(scaleMul);

      const coreMat = new THREE.MeshPhysicalMaterial({
        color: baseColor,
        emissive: baseColor,
        emissiveIntensity: node.kind === 'claim' ? 0.55 : 0.32,
        metalness: 0.35,
        roughness: 0.18,
        clearcoat: 0.9,
        clearcoatRoughness: 0.15,
      });
      const coreMesh = new THREE.Mesh(sharedCoreGeo, coreMat);
      group.add(coreMesh);

      const haloMat = new THREE.MeshStandardMaterial({
        color: 0xe2e8f0,
        emissive: baseColor,
        emissiveIntensity: 0.75,
        metalness: 0.85,
        roughness: 0.22,
      });
      const haloMesh = new THREE.Mesh(sharedHaloGeo, haloMat);
      haloMesh.rotation.x = Math.PI * 0.38;
      group.add(haloMesh);

      const pinMesh = new THREE.Mesh(sharedPinGeo, haloMat);
      pinMesh.position.y = 0.54;
      group.add(pinMesh);

      // Invisible simplified raycast collision proxy on dedicated layer 1
      const hitMesh = new THREE.Mesh(sharedHitGeo, hitMat);
      hitMesh.layers.set(1);
      hitMesh.userData = { galaxyNode: node };
      group.add(hitMesh);
      clickableMeshes.push(hitMesh);

      const { sprite, texture, material } = createLabelSprite(node.label, cssColor, maxAniso);
      sprite.position.set(0, 1.05, 0);
      group.add(sprite);

      disposablesMat.push(coreMat, haloMat, material);
      disposablesTex.push(texture);

      scene.add(group);
      nodeGroups.set(node.id, { group, halo: haloMesh, coreMat, node });
    });

    // Curved 3D Relationship Edges + Traveling Signal Pulses
    const edgeCurves: THREE.QuadraticBezierCurve3[] = [];
    edges.forEach((edge) => {
      const fromPos = positions.get(edge.from);
      const toPos = positions.get(edge.to);
      if (!fromPos || !toPos) return;

      const mid = fromPos.clone().add(toPos).multiplyScalar(0.5);
      mid.y += 0.45;
      const curve = new THREE.QuadraticBezierCurve3(fromPos, mid, toPos);
      edgeCurves.push(curve);

      const pts = curve.getPoints(24);
      const lineGeo = new THREE.BufferGeometry().setFromPoints(pts);
      const lineMat = new THREE.LineBasicMaterial({
        color: EDGE_COLORS[edge.tone] ?? 0x64748b,
        transparent: true,
        opacity: 0.52,
      });
      const line = new THREE.Line(lineGeo, lineMat);
      scene.add(line);
      disposablesGeo.push(lineGeo);
      disposablesMat.push(lineMat);
    });

    const pulseCount = edgeCurves.length;
    const pulseGeo = new THREE.SphereGeometry(0.065, 8, 8);
    const pulseMat = new THREE.MeshBasicMaterial({
      color: 0x67e8f9,
      transparent: true,
      opacity: 0.9,
    });
    const pulseInst = pulseCount > 0 ? new THREE.InstancedMesh(pulseGeo, pulseMat, pulseCount) : null;
    if (pulseInst) {
      pulseInst.frustumCulled = false;
      scene.add(pulseInst);
    }
    disposablesGeo.push(pulseGeo);
    disposablesMat.push(pulseMat);

    // Raycaster on dedicated layer 1
    const raycaster = new THREE.Raycaster();
    raycaster.layers.set(1);
    const pointer = new THREE.Vector2();
    let pointerDownX = 0;
    let pointerDownY = 0;
    let lastHoverTime = 0;

    // Smooth camera focus transition state (cancelled immediately when user orbits)
    let transitionActive = false;
    controls.addEventListener('start', () => {
      transitionActive = false;
    });

    const focusOnPosition = (targetPos: THREE.Vector3) => {
      _camGoalTarget.copy(targetPos);
      _camGoalPos.set(targetPos.x + 2.4, targetPos.y + 2.2, targetPos.z + 5.2);
      transitionActive = true;
    };

    const getCanvasPointer = (ev: PointerEvent) => {
      const rect = renderer.domElement.getBoundingClientRect();
      pointer.x = ((ev.clientX - rect.left) / Math.max(1, rect.width)) * 2 - 1;
      pointer.y = -((ev.clientY - rect.top) / Math.max(1, rect.height)) * 2 + 1;
    };

    const onPointerDown = (ev: PointerEvent) => {
      pointerDownX = ev.clientX;
      pointerDownY = ev.clientY;
    };

    const onPointerUp = (ev: PointerEvent) => {
      const moveDist = Math.hypot(ev.clientX - pointerDownX, ev.clientY - pointerDownY);
      if (moveDist > 7) return; // Ignore orbit drags
      getCanvasPointer(ev);
      raycaster.setFromCamera(pointer, camera);
      const hits = raycaster.intersectObjects(clickableMeshes, false);
      if (hits.length > 0) {
        const hitNode = hits[0].object.userData?.galaxyNode as GalaxyNode | undefined;
        if (hitNode) {
          onSelectRef.current(hitNode);
          const pos = positions.get(hitNode.id);
          if (pos) focusOnPosition(pos);
          requestRender();
        }
      }
    };

    const onPointerMove = (ev: PointerEvent) => {
      const now = performance.now();
      if (now - lastHoverTime < 45) return;
      lastHoverTime = now;
      getCanvasPointer(ev);
      raycaster.setFromCamera(pointer, camera);
      const hits = raycaster.intersectObjects(clickableMeshes, false);
      if (hits.length > 0) {
        const hitNode = hits[0].object.userData?.galaxyNode as GalaxyNode | undefined;
        renderer.domElement.style.cursor = 'pointer';
        setHoveredLabel(hitNode ? hitNode.label : '');
      } else {
        renderer.domElement.style.cursor = 'grab';
        setHoveredLabel('');
      }
    };

    const onResize = () => {
      if (!container) return;
      const w = Math.max(320, container.clientWidth);
      const h = Math.max(340, container.clientHeight);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
      requestRender();
    };

    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    renderer.domElement.addEventListener('pointerup', onPointerUp);
    renderer.domElement.addEventListener('pointermove', onPointerMove);
    window.addEventListener('resize', onResize, { passive: true });

    let disposed = false;
    let frameId = 0;
    let renderBusy = false;
    let renderDirty = false;
    let lastTime = performance.now();
    let elapsed = 0;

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
        frameId = window.setTimeout(cb, 85);
      }
    };

    const drawStep = (dt: number) => {
      const reduced = reducedMotionRef.current;
      elapsed += dt * (reduced ? 0 : 1);

      if (transitionActive) {
        const a = 1 - Math.exp(-5.5 * dt);
        camera.position.lerp(_camGoalPos, a);
        controls.target.lerp(_camGoalTarget, a);
        if (camera.position.distanceTo(_camGoalPos) < 0.05) {
          transitionActive = false;
        }
      }

      controls.update();

      const curSelected = selectedIdRef.current;
      nodeGroups.forEach((entry, id) => {
        const isSel = id === curSelected;
        entry.coreMat.emissiveIntensity = isSel ? 1.05 : entry.node.kind === 'claim' ? 0.55 : 0.3;
        if (!reduced) {
          entry.halo.rotation.z += dt * (isSel ? 1.6 : 0.55);
        }
      });

      if (pulseInst && edgeCurves.length) {
        edgeCurves.forEach((curve, idx) => {
          const t = (elapsed * 0.28 + idx * 0.17) % 1;
          curve.getPoint(t, _pulsePos);
          _dummy.position.copy(_pulsePos);
          _dummy.scale.setScalar(reduced ? 0.001 : 1);
          _dummy.updateMatrix();
          pulseInst.setMatrixAt(idx, _dummy.matrix);
        });
        pulseInst.instanceMatrix.needsUpdate = true;
      }

      renderer.render(scene, camera);
    };

    function requestRender() {
      if (disposed) return;
      if (renderBusy) {
        renderDirty = true;
        return;
      }
      renderBusy = true;
      frameId = window.requestAnimationFrame(() => {
        if (disposed) return;
        renderDirty = false;
        const now = performance.now();
        const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
        lastTime = now;
        drawStep(dt);
        const done = () => {
          renderBusy = false;
          if (renderDirty || transitionActive) requestRender();
        };
        if (isSoftwareGl) afterDraw(done);
        else done();
      });
    }

    const onControlChange = () => {
      if (isSoftwareGl || reducedMotionRef.current) {
        requestRender();
      }
    };
    controls.addEventListener('change', onControlChange);

    // Continuous smooth loop on hardware GPU (when motion allowed), on-demand on software GL / reduced motion
    const tick = () => {
      if (disposed) return;
      if (document.hidden) {
        frameId = window.setTimeout(tick, 300);
        return;
      }
      const now = performance.now();
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;
      drawStep(dt);

      if (isSoftwareGl || reducedMotionRef.current) {
        if (transitionActive) {
          if (isSoftwareGl) afterDraw(tick);
          else frameId = window.requestAnimationFrame(tick);
        }
        return;
      }
      frameId = window.requestAnimationFrame(tick);
    };

    if (isSoftwareGl || reducedMotionRef.current) {
      requestRender();
    } else {
      tick();
    }

    return () => {
      disposed = true;
      window.cancelAnimationFrame(frameId);
      window.clearTimeout(frameId);
      controls.removeEventListener('change', onControlChange);
      controls.dispose();
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      renderer.domElement.removeEventListener('pointerup', onPointerUp);
      renderer.domElement.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('resize', onResize);

      disposablesGeo.forEach((g) => g.dispose());
      disposablesMat.forEach((m) => m.dispose());
      disposablesTex.forEach((t) => t.dispose());
      envTarget.dispose();
      renderer.dispose();
    };
  }, [nodes, edges, positions, use2DFallback, resetSignal]);

  const legendItems =
    mode === 'evidence'
      ? [
          { label: 'Claim Core', color: '#3b82f6' },
          { label: 'Assertion', color: '#a78bfa' },
          { label: 'Supporting', color: '#22d3ee' },
          { label: 'Contradicting', color: '#f43f5e' },
          { label: 'Missing Gap', color: '#f59e0b' },
        ]
      : [
          { label: 'Investigated Topic', color: '#3b82f6' },
          { label: 'Primary Original', color: '#10b981' },
          { label: 'Secondary Report', color: '#38bdf8' },
          { label: 'Syndicated / Echo', color: '#f59e0b' },
        ];

  return (
    <div className="galaxy-stage">
      <div className="galaxy-stage-bar">
        <div className="galaxy-stage-title">
          <Compass size={15} aria-hidden="true" />
          <span>{title}</span>
          <span className="mono subtle" style={{ fontSize: '0.72rem' }}>
            · {nodes.length} nodes · {edges.length} links
          </span>
        </div>
        <div className="galaxy-stage-actions">
          <button
            type="button"
            className="btn btn-sm"
            onClick={() => setUse2DFallback((prev) => !prev)}
            title="Toggle between interactive 3D WebGL Galaxy and lightweight 2D Graph"
          >
            {use2DFallback ? <Box size={13} /> : <Layers size={13} />}
            <span>{use2DFallback ? 'Switch to 3D' : '2D Map Mode'}</span>
          </button>
          {!use2DFallback && (
            <button
              type="button"
              className="btn btn-sm"
              onClick={() => setResetSignal((n) => n + 1)}
              title="Reset 3D camera view"
            >
              <RotateCcw size={13} />
              <span>Reset View</span>
            </button>
          )}
        </div>
      </div>

      {use2DFallback ? (
        <div className="galaxy-2d-fallback" role="region" aria-label={`${title} 2D interactive node map`}>
          <svg viewBox="0 0 680 380" className="galaxy-2d-svg" aria-hidden="true">
            {edges.map((e, idx) => {
              const fromIdx = nodes.findIndex((n) => n.id === e.from);
              const toIdx = nodes.findIndex((n) => n.id === e.to);
              if (fromIdx === -1 || toIdx === -1) return null;
              const p1 = get2DPoint(fromIdx, nodes.length);
              const p2 = get2DPoint(toIdx, nodes.length);
              const stroke =
                e.tone === 'supported'
                  ? '#22d3ee'
                  : e.tone === 'contradicted'
                  ? '#f43f5e'
                  : e.tone === 'missing'
                  ? '#f59e0b'
                  : '#818cf8';
              return (
                <line
                  key={`${e.from}-${e.to}-${idx}`}
                  x1={p1.x}
                  y1={p1.y}
                  x2={p2.x}
                  y2={p2.y}
                  stroke={stroke}
                  strokeOpacity={0.45}
                  strokeWidth={1.6}
                />
              );
            })}
          </svg>
          <div className="galaxy-2d-nodes">
            {nodes.map((node, idx) => {
              const pt = get2DPoint(idx, nodes.length);
              const active = node.id === selectedNodeId;
              const col = NODE_HEX_CSS[node.kind] || '#38bdf8';
              return (
                <button
                  key={node.id}
                  type="button"
                  onClick={() => onSelectNode(node)}
                  className={`galaxy-2d-node-btn${active ? ' is-selected' : ''}`}
                  style={{
                    left: `${(pt.x / 680) * 100}%`,
                    top: `${(pt.y / 380) * 100}%`,
                    borderColor: col,
                  }}
                >
                  <span className="galaxy-legend-swatch" style={{ backgroundColor: col }} />
                  <span>{node.label.length > 22 ? `${node.label.slice(0, 21)}…` : node.label}</span>
                </button>
              );
            })}
          </div>
        </div>
      ) : (
        <div className="galaxy-canvas-shell">
          <div
            ref={containerRef}
            className="galaxy-canvas-mount"
            role="application"
            aria-label={`${title}. Drag to rotate, scroll to zoom, click any node to inspect evidence.`}
          />
          {hoveredLabel && (
            <div className="galaxy-hover-readout mono" aria-live="polite">
              Inspect: {hoveredLabel}
            </div>
          )}
          <div className="galaxy-controls-hint mono">
            Drag to rotate · Scroll to zoom · Click any node to inspect
          </div>
        </div>
      )}

      {/* Accessible keyboard-navigable node strip & legend */}
      <div className="galaxy-footer">
        <div className="galaxy-legend">
          {legendItems.map((it) => (
            <span key={it.label} className="galaxy-legend-item">
              <span className="galaxy-legend-swatch" style={{ backgroundColor: it.color }} />
              <span>{it.label}</span>
            </span>
          ))}
        </div>
        <div className="galaxy-node-pills" role="list" aria-label="Quick select galaxy nodes">
          {nodes.map((n) => (
            <button
              key={n.id}
              type="button"
              onClick={() => onSelectNode(n)}
              className={`galaxy-quick-btn${selectedNodeId === n.id ? ' is-active' : ''}`}
              style={{
                borderColor: selectedNodeId === n.id ? NODE_HEX_CSS[n.kind] || '#22d3ee' : undefined,
              }}
            >
              <span
                className="galaxy-legend-swatch"
                style={{ backgroundColor: NODE_HEX_CSS[n.kind] || '#38bdf8' }}
              />
              <span>{n.label.length > 24 ? `${n.label.slice(0, 23)}…` : n.label}</span>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}

function get2DPoint(idx: number, total: number): { x: number; y: number } {
  if (idx === 0) return { x: 340, y: 190 };
  const angle = ((idx - 1) / Math.max(1, total - 1)) * Math.PI * 2 - Math.PI / 2;
  const rx = idx % 2 === 1 ? 195 : 265;
  const ry = idx % 2 === 1 ? 115 : 148;
  return {
    x: 340 + Math.cos(angle) * rx,
    y: 190 + Math.sin(angle) * ry,
  };
}
