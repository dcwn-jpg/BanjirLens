'use client';

import React, { useEffect, useRef, useState, useCallback } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/examples/jsm/loaders/DRACOLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { PassabilityStatus } from '@/lib/types';

export interface Water3DViewProps {
  modelPath: string;
  realHeightCm: number;
  depthCm: number;
  depthMinCm?: number;
  depthMaxCm?: number;
  displayDepthLabel?: string;
  safeLimitCm: number;
  status: PassabilityStatus;
}

interface ProjectedLabel {
  id: string;
  text: string;
  x: number;
  y: number;
}

const STATUS_HEX: Record<PassabilityStatus, number> = {
  SAFE: 0x10b981,
  CAUTION: 0xf59e0b,
  DANGER: 0xef4444,
  UNKNOWN: 0x64748b,
};

function disposeObject3D(root: THREE.Object3D) {
  root.traverse((obj) => {
    if (obj instanceof THREE.Mesh || obj instanceof THREE.Line || obj instanceof THREE.Points) {
      obj.geometry?.dispose();
      const mat = obj.material;
      if (Array.isArray(mat)) {
        mat.forEach((m) => m.dispose());
      } else if (mat) {
        mat.dispose();
      }
    }
  });
}

function createRectOutline(width: number, depth: number, y: number, colorHex: number) {
  const hw = width / 2;
  const hd = depth / 2;
  const points = [
    new THREE.Vector3(-hw, y, -hd),
    new THREE.Vector3(hw, y, -hd),
    new THREE.Vector3(hw, y, hd),
    new THREE.Vector3(-hw, y, hd),
  ];
  const geo = new THREE.BufferGeometry().setFromPoints(points);
  const mat = new THREE.LineDashedMaterial({
    color: colorHex,
    dashSize: 14,
    gapSize: 10,
    transparent: true,
    opacity: 0.9,
  });
  const loop = new THREE.LineLoop(geo, mat);
  loop.computeLineDistances();
  return loop;
}

export default function Water3DView({
  modelPath,
  realHeightCm,
  depthCm,
  depthMinCm,
  depthMaxCm,
  displayDepthLabel,
  safeLimitCm,
  status,
}: Water3DViewProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [modelError, setModelError] = useState(false);
  const [showDetails, setShowDetails] = useState(false);
  const [domLabels, setDomLabels] = useState<ProjectedLabel[]>([]);
  const [modelVersion, setModelVersion] = useState(0);

  const sceneRef = useRef<THREE.Scene | null>(null);
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
  const rendererRef = useRef<THREE.WebGLRenderer | null>(null);
  const controlsRef = useRef<OrbitControls | null>(null);
  const overlayGroupRef = useRef<THREE.Group | null>(null);
  const vehicleGroupRef = useRef<THREE.Group | null>(null);
  const referenceGroupRef = useRef<THREE.Group | null>(null);
  const vehicleBoxRef = useRef<THREE.Box3 | null>(null);
  const labelAnchorsRef = useRef<Array<{ id: string; text: string; pos: THREE.Vector3 }>>([]);

  const showDetailsRef = useRef(showDetails);
  showDetailsRef.current = showDetails;

  const isInteractingRef = useRef(false);
  const lastLabelsKeyRef = useRef('');
  const rafIdRef = useRef<number | null>(null);
  const renderRequestedRef = useRef(false);

  // Reusable math objects for label projection and box occlusion
  const rayRef = useRef(new THREE.Ray());
  const dirRef = useRef(new THREE.Vector3());
  const hitPointRef = useRef(new THREE.Vector3());
  const projVecRef = useRef(new THREE.Vector3());

  const framingRef = useRef<{
    distance: number;
    targetY: number;
    size: THREE.Vector3;
  }>({
    distance: 460,
    targetY: realHeightCm * 0.5,
    size: new THREE.Vector3(180, realHeightCm, 420),
  });

  const clearDomLabelsIfNeeded = useCallback(() => {
    if (lastLabelsKeyRef.current !== '') {
      lastLabelsKeyRef.current = '';
      setDomLabels([]);
    }
  }, []);

  const projectLabels = useCallback(() => {
    if (isInteractingRef.current) return;

    const container = containerRef.current;
    const camera = cameraRef.current;
    const anchors = labelAnchorsRef.current;
    if (!showDetailsRef.current || !container || !camera || anchors.length === 0) {
      clearDomLabelsIfNeeded();
      return;
    }

    const w = container.clientWidth;
    const h = container.clientHeight;
    if (w <= 0 || h <= 0) return;

    const next: ProjectedLabel[] = [];
    const vehicleBox = vehicleBoxRef.current;
    const ray = rayRef.current;
    const dir = dirRef.current;
    const hitPoint = hitPointRef.current;
    const projVec = projVecRef.current;

    for (const anchor of anchors) {
      projVec.copy(anchor.pos).project(camera);
      if (projVec.z > 1) continue;
      const x = Math.round((projVec.x * 0.5 + 0.5) * w);
      const y = Math.round((-projVec.y * 0.5 + 0.5) * h);
      if (x < 0 || x > w || y < 0 || y > h) continue;

      if (vehicleBox) {
        dir.copy(anchor.pos).sub(camera.position);
        const distToAnchor = dir.length();
        if (distToAnchor > 0.001) {
          ray.set(camera.position, dir.normalize());
          const hit = ray.intersectBox(vehicleBox, hitPoint);
          if (hit && hit.distanceTo(camera.position) < distToAnchor - 1) {
            continue;
          }
        }
      }

      next.push({ id: anchor.id, text: anchor.text, x, y });
    }

    const key = next.map((l) => `${l.id}:${l.x}:${l.y}`).join('|');
    if (key !== lastLabelsKeyRef.current) {
      lastLabelsKeyRef.current = key;
      setDomLabels(next);
    }
  }, [clearDomLabelsIfNeeded]);

  const renderScene = useCallback(() => {
    const renderer = rendererRef.current;
    const scene = sceneRef.current;
    const camera = cameraRef.current;
    if (renderer && scene && camera) {
      renderer.render(scene, camera);
      projectLabels();
    }
  }, [projectLabels]);

  const requestRender = useCallback(() => {
    renderRequestedRef.current = true;
    if (rafIdRef.current !== null) return;
    rafIdRef.current = requestAnimationFrame(() => {
      rafIdRef.current = null;
      if (renderRequestedRef.current) {
        renderRequestedRef.current = false;
        renderScene();
      }
    });
  }, [renderScene]);

  const setCameraPreset = useCallback(
    (preset: 'side' | 'front' | 'rear') => {
      const camera = cameraRef.current;
      const controls = controlsRef.current;
      if (!camera || !controls) return;

      const { distance, targetY } = framingRef.current;
      controls.target.set(0, targetY, 0);

      if (preset === 'side') {
        camera.position.set(distance, targetY, 0);
      } else if (preset === 'front') {
        camera.position.set(0, targetY, distance);
      } else {
        camera.position.set(0, targetY, -distance);
      }

      controls.update();
      renderScene();
    },
    [renderScene]
  );

  // Initialize Three.js scene, camera, renderer, controls, lights, and ground
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const width = Math.max(container.clientWidth, 1);
    const height = Math.max(container.clientHeight, 1);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x0b1120);
    sceneRef.current = scene;

    const camera = new THREE.PerspectiveCamera(35, width / height, 1, 5000);
    camera.position.set(460, 75, 0);
    cameraRef.current = camera;

    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setSize(width, height);
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    renderer.domElement.style.touchAction = 'pan-y';
    container.appendChild(renderer.domElement);
    rendererRef.current = renderer;

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.target.set(0, 75, 0);
    controls.enablePan = false;
    controls.enableZoom = true;
    controls.minDistance = 220;
    controls.maxDistance = 1200;
    controls.maxPolarAngle = Math.PI / 2 - 0.02;
    controls.minPolarAngle = 0.08;
    controls.touches = {
      ONE: THREE.TOUCH.ROTATE,
      TWO: THREE.TOUCH.DOLLY_PAN,
    };
    controls.update();
    controlsRef.current = controls;

    const onControlChange = () => requestRender();
    const onControlStart = () => {
      isInteractingRef.current = true;
      clearDomLabelsIfNeeded();
    };
    const onControlEnd = () => {
      isInteractingRef.current = false;
      projectLabels();
    };
    controls.addEventListener('change', onControlChange);
    controls.addEventListener('start', onControlStart);
    controls.addEventListener('end', onControlEnd);

    // Lighting
    const ambient = new THREE.AmbientLight(0xffffff, 1.0);
    scene.add(ambient);

    const keyLight = new THREE.DirectionalLight(0xffffff, 1.4);
    keyLight.position.set(250, 450, 300);
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0x93c5fd, 0.7);
    rimLight.position.set(-250, 220, -250);
    scene.add(rimLight);

    // Ground disc + grid at y = 0, radius 400
    const groundGeo = new THREE.CircleGeometry(400, 64);
    groundGeo.rotateX(-Math.PI / 2);
    const groundMat = new THREE.MeshStandardMaterial({
      color: 0x0f172a,
      roughness: 0.9,
      metalness: 0.1,
    });
    const groundMesh = new THREE.Mesh(groundGeo, groundMat);
    groundMesh.position.y = -0.6;
    scene.add(groundMesh);

    const grid = new THREE.GridHelper(800, 16, 0x334155, 0x1e293b);
    grid.position.y = -0.5;
    scene.add(grid);

    const vehicleGroup = new THREE.Group();
    scene.add(vehicleGroup);
    vehicleGroupRef.current = vehicleGroup;

    const referenceGroup = new THREE.Group();
    scene.add(referenceGroup);
    referenceGroupRef.current = referenceGroup;

    const overlayGroup = new THREE.Group();
    scene.add(overlayGroup);
    overlayGroupRef.current = overlayGroup;

    renderScene();

    const resizeObserver = new ResizeObserver((entries) => {
      for (const entry of entries) {
        const w = Math.max(entry.contentRect.width, 1);
        const h = Math.max(entry.contentRect.height, 1);
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
        renderer.setSize(w, h);
        renderScene();
      }
    });
    resizeObserver.observe(container);

    return () => {
      if (rafIdRef.current !== null) {
        cancelAnimationFrame(rafIdRef.current);
        rafIdRef.current = null;
      }
      resizeObserver.disconnect();
      controls.removeEventListener('change', onControlChange);
      controls.removeEventListener('start', onControlStart);
      controls.removeEventListener('end', onControlEnd);
      controls.dispose();
      disposeObject3D(scene);
      renderer.dispose();
      renderer.forceContextLoss();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
      sceneRef.current = null;
      cameraRef.current = null;
      rendererRef.current = null;
      controlsRef.current = null;
      overlayGroupRef.current = null;
      vehicleGroupRef.current = null;
      referenceGroupRef.current = null;
    };
  }, [clearDomLabelsIfNeeded, projectLabels, renderScene, requestRender]);

  // Load and scale vehicle model + compute framing
  useEffect(() => {
    const vehicleGroup = vehicleGroupRef.current;
    const camera = cameraRef.current;
    const controls = controlsRef.current;
    if (!vehicleGroup || !camera || !controls) return;

    let cancelled = false;
    setModelError(false);
    vehicleBoxRef.current = null;

    while (vehicleGroup.children.length > 0) {
      const child = vehicleGroup.children[0];
      vehicleGroup.remove(child);
      disposeObject3D(child);
    }

    const dracoLoader = new DRACOLoader();
    dracoLoader.setDecoderPath('https://www.gstatic.com/draco/versioned/decoders/1.5.7/');

    const loader = new GLTFLoader();
    loader.setDRACOLoader(dracoLoader);
    loader.setMeshoptDecoder(MeshoptDecoder);

    loader.load(
      modelPath,
      (gltf) => {
        if (cancelled) {
          disposeObject3D(gltf.scene);
          dracoLoader.dispose();
          return;
        }

        const model = gltf.scene;
        const box = new THREE.Box3().setFromObject(model);
        const rawSize = new THREE.Vector3();
        box.getSize(rawSize);

        if (rawSize.y > 0) {
          const uniformScale = realHeightCm / rawSize.y;
          model.scale.setScalar(uniformScale);
        }

        const scaledBox = new THREE.Box3().setFromObject(model);
        const center = new THREE.Vector3();
        const scaledSize = new THREE.Vector3();
        scaledBox.getCenter(center);
        scaledBox.getSize(scaledSize);

        model.position.x -= center.x;
        model.position.z -= center.z;
        model.position.y -= scaledBox.min.y;

        vehicleGroup.add(model);
        dracoLoader.dispose();

        vehicleBoxRef.current = new THREE.Box3().setFromObject(model);

        const maxDimension = Math.max(scaledSize.x, scaledSize.y, scaledSize.z);
        const fovRad = THREE.MathUtils.degToRad(camera.fov);
        const distance = (maxDimension / (2 * Math.tan(fovRad / 2))) * 1.35;
        const targetY = scaledSize.y * 0.5;

        framingRef.current = {
          distance,
          targetY,
          size: scaledSize,
        };

        controls.minDistance = distance * 0.6;
        controls.maxDistance = distance * 2.5;
        controls.target.set(0, targetY, 0);
        camera.position.set(distance, targetY, 0);
        controls.update();

        setModelVersion((v) => v + 1);
        renderScene();
      },
      undefined,
      () => {
        if (!cancelled) {
          setModelError(true);
        }
        dracoLoader.dispose();
        renderScene();
      }
    );

    return () => {
      cancelled = true;
    };
  }, [modelPath, realHeightCm, renderScene]);

  // Build / clear Details (measuring-pole.glb + ticks + JKR kerb)
  useEffect(() => {
    const referenceGroup = referenceGroupRef.current;
    if (!referenceGroup) return;

    let cancelled = false;

    while (referenceGroup.children.length > 0) {
      const child = referenceGroup.children[0];
      referenceGroup.remove(child);
      disposeObject3D(child);
    }
    labelAnchorsRef.current = [];

    if (!showDetails) {
      clearDomLabelsIfNeeded();
      renderScene();
      return;
    }

    const { size } = framingRef.current;
    const anchors: Array<{ id: string; text: string; pos: THREE.Vector3 }> = [];

    // JKR kerb reference: 15cm high, 25cm wide, 200cm long, 60cm outside bbox on side away from pole
    const kerbGeo = new THREE.BoxGeometry(25, 15, 200);
    const kerbMat = new THREE.MeshStandardMaterial({
      color: 0x64748b,
      roughness: 0.85,
      metalness: 0.1,
      depthTest: false,
    });
    const kerbMesh = new THREE.Mesh(kerbGeo, kerbMat);
    kerbMesh.renderOrder = 10;
    const kerbX = -(size.x / 2 + 60 + 12.5);
    kerbMesh.position.set(kerbX, 7.5, 0);
    referenceGroup.add(kerbMesh);
    anchors.push({
      id: 'kerb',
      text: 'JKR kerb 15 cm',
      pos: new THREE.Vector3(kerbX, 15, 0),
    });

    // Measuring pole: at corner of vehicle bbox (max x + 45cm, max z + 45cm)
    const poleHeightCm = Math.max(
      100,
      Math.ceil(((depthMaxCm ?? depthCm) + 10) / 10) * 10
    );
    const poleX = size.x / 2 + 45;
    const poleZ = size.z / 2 + 45;

    // Height tick marks every 10 cm as short thin lines + DOM labels every 20 cm
    for (let y = 0; y <= poleHeightCm; y += 10) {
      const isMajor = y % 20 === 0;
      const tickLen = isMajor ? 12 : 7;
      const tickGeo = new THREE.BufferGeometry().setFromPoints([
        new THREE.Vector3(poleX, y, poleZ),
        new THREE.Vector3(poleX, y, poleZ - tickLen),
      ]);
      const tickMat = new THREE.LineBasicMaterial({
        color: isMajor ? 0xf8fafc : 0x94a3b8,
        depthTest: false,
      });
      const tickLine = new THREE.Line(tickGeo, tickMat);
      tickLine.renderOrder = 10;
      referenceGroup.add(tickLine);

      if (isMajor && y > 0) {
        anchors.push({
          id: `ruler-${y}`,
          text: `${y} cm`,
          pos: new THREE.Vector3(poleX, y, poleZ - 22),
        });
      }
    }

    labelAnchorsRef.current = anchors;

    const dracoLoader = new DRACOLoader();
    dracoLoader.setDecoderPath('https://www.gstatic.com/draco/versioned/decoders/1.5.7/');

    const loader = new GLTFLoader();
    loader.setDRACOLoader(dracoLoader);
    loader.setMeshoptDecoder(MeshoptDecoder);

    loader.load(
      '/models/measuring-pole.glb',
      (gltf) => {
        if (cancelled) {
          disposeObject3D(gltf.scene);
          dracoLoader.dispose();
          return;
        }

        const poleModel = gltf.scene;
        const box = new THREE.Box3().setFromObject(poleModel);
        const rawSize = new THREE.Vector3();
        box.getSize(rawSize);

        if (rawSize.y > 0) {
          poleModel.scale.setScalar(poleHeightCm / rawSize.y);
        }

        const scaledBox = new THREE.Box3().setFromObject(poleModel);
        const center = new THREE.Vector3();
        scaledBox.getCenter(center);

        poleModel.position.x += poleX - center.x;
        poleModel.position.z += poleZ - center.z;
        poleModel.position.y -= scaledBox.min.y;

        poleModel.traverse((obj) => {
          if (obj instanceof THREE.Mesh) {
            obj.renderOrder = 10;
            const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
            mats.forEach((m) => {
              if (m) m.depthTest = false;
            });
          }
        });

        referenceGroup.add(poleModel);
        dracoLoader.dispose();
        renderScene();
      },
      undefined,
      () => {
        if (!cancelled) {
          const fallbackGeo = new THREE.CylinderGeometry(1.5, 1.5, poleHeightCm, 8);
          const fallbackMat = new THREE.MeshBasicMaterial({
            color: 0x94a3b8,
            depthTest: false,
          });
          const fallbackMesh = new THREE.Mesh(fallbackGeo, fallbackMat);
          fallbackMesh.renderOrder = 10;
          fallbackMesh.position.set(poleX, poleHeightCm / 2, poleZ);
          referenceGroup.add(fallbackMesh);
        }
        dracoLoader.dispose();
        renderScene();
      }
    );

    renderScene();

    return () => {
      cancelled = true;
      dracoLoader.dispose();
    };
  }, [showDetails, depthCm, depthMaxCm, modelPath, modelVersion, clearDomLabelsIfNeeded, renderScene]);

  // Update water plane, safe wading limit ring, and optional range dashed outlines
  useEffect(() => {
    const overlayGroup = overlayGroupRef.current;
    if (!overlayGroup) return;

    while (overlayGroup.children.length > 0) {
      const child = overlayGroup.children[0];
      overlayGroup.remove(child);
      disposeObject3D(child);
    }

    if (status === 'UNKNOWN') {
      renderScene();
      return;
    }

    const colorHex = STATUS_HEX[status];
    const { size } = framingRef.current;

    // Main water plane at y = depthCm + 0.2 (skip when depthCm < 1)
    if (depthCm >= 1) {
      const waterGeo = new THREE.CircleGeometry(395, 64);
      waterGeo.rotateX(-Math.PI / 2);
      const waterMat = new THREE.MeshBasicMaterial({
        color: colorHex,
        transparent: true,
        opacity: 0.35,
        side: THREE.DoubleSide,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -1,
        polygonOffsetUnits: -1,
      });
      const waterMesh = new THREE.Mesh(waterGeo, waterMat);
      waterMesh.renderOrder = 2;
      waterMesh.position.y = depthCm + 0.2;
      overlayGroup.add(waterMesh);
    }

    // Safe wading limit ring at y = safeLimitCm, radius = half bbox diagonal + 40 cm
    const halfDiag = Math.hypot(size.x, size.z) / 2;
    const ringRadius = halfDiag + 40;
    const ringGeo = new THREE.RingGeometry(ringRadius, ringRadius + 4, 64);
    ringGeo.rotateX(-Math.PI / 2);
    const ringMat = new THREE.MeshBasicMaterial({
      color: colorHex,
      transparent: true,
      opacity: 0.9,
      side: THREE.DoubleSide,
    });
    const ringMesh = new THREE.Mesh(ringGeo, ringMat);
    ringMesh.position.y = Math.max(0, safeLimitCm);
    overlayGroup.add(ringMesh);

    // Dashed outlines at depthMinCm and depthMaxCm only when Details is on and depthCm >= 1
    if (
      depthCm >= 1 &&
      showDetails &&
      typeof depthMinCm === 'number' &&
      typeof depthMaxCm === 'number' &&
      depthMaxCm - depthMinCm >= 6
    ) {
      const minOutline = createRectOutline(
        size.x + 60,
        size.z + 60,
        Math.max(0, depthMinCm),
        colorHex
      );
      const maxOutline = createRectOutline(
        size.x + 60,
        size.z + 60,
        Math.max(0, depthMaxCm),
        colorHex
      );
      overlayGroup.add(minOutline);
      overlayGroup.add(maxOutline);
    }

    renderScene();
  }, [depthCm, depthMinCm, depthMaxCm, safeLimitCm, status, showDetails, modelVersion, renderScene]);

  const depthText = displayDepthLabel ?? `${Math.max(0, Math.round(depthCm))} cm`;

  return (
    <div className="space-y-2">
      {/* HTML Chip Row above canvas */}
      <div className="flex flex-wrap items-center gap-2">
        <span className="inline-flex items-center rounded-full border border-[#263248] bg-[#0B1120] px-2.5 py-0.5 text-xs font-medium text-slate-200">
          Water {depthText}
        </span>
        <span className="inline-flex items-center rounded-full border border-[#263248] bg-[#0B1120] px-2.5 py-0.5 text-xs font-medium text-slate-200">
          Safe limit {safeLimitCm} cm
        </span>
      </div>

      <div className="relative aspect-[16/10] w-full overflow-hidden rounded-lg border border-[#263248] bg-[#0B1120]">
        <div ref={containerRef} className="h-full w-full" />

        {/* Projected DOM labels for Details mode */}
        {showDetails && domLabels.length > 0 && (
          <div className="pointer-events-none absolute inset-0 overflow-hidden">
            {domLabels.map((lbl) => (
              <span
                key={lbl.id}
                style={{
                  left: `${lbl.x}px`,
                  top: `${lbl.y}px`,
                  transform: 'translate(-50%, -50%)',
                }}
                className="absolute whitespace-nowrap rounded bg-[#0B1120]/85 px-1.5 py-0.5 text-[11px] font-semibold text-slate-100 ring-1 ring-[#263248]"
              >
                {lbl.text}
              </span>
            ))}
          </div>
        )}

        {/* Camera Preset Buttons + Details Switch */}
        <div className="absolute right-2.5 top-2.5 z-10 flex items-center gap-1 rounded-lg border border-[#263248] bg-[#0B1120]/85 p-1 backdrop-blur-sm">
          <button
            type="button"
            onClick={() => setCameraPreset('side')}
            className="rounded px-2 py-0.5 text-[11px] font-medium text-slate-300 transition hover:bg-slate-800 hover:text-white"
          >
            Side
          </button>
          <button
            type="button"
            onClick={() => setCameraPreset('front')}
            className="rounded px-2 py-0.5 text-[11px] font-medium text-slate-300 transition hover:bg-slate-800 hover:text-white"
          >
            Front
          </button>
          <button
            type="button"
            onClick={() => setCameraPreset('rear')}
            className="rounded px-2 py-0.5 text-[11px] font-medium text-slate-300 transition hover:bg-slate-800 hover:text-white"
          >
            Rear
          </button>
          <button
            type="button"
            onClick={() => setCameraPreset('side')}
            className="rounded px-2 py-0.5 text-[11px] font-medium text-sky-300 transition hover:bg-slate-800 hover:text-sky-200"
          >
            Reset
          </button>
          <button
            type="button"
            aria-pressed={showDetails}
            onClick={() => setShowDetails((prev) => !prev)}
            className={`ml-1 rounded px-2 py-0.5 text-[11px] font-medium transition ${
              showDetails
                ? 'bg-sky-500 text-slate-950'
                : 'border border-[#263248] text-slate-300 hover:bg-slate-800 hover:text-white'
            }`}
          >
            Details
          </button>
        </div>

        {status === 'UNKNOWN' && (
          <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
            <span className="rounded-lg border border-slate-600/60 bg-slate-900/85 px-3 py-1.5 text-xs font-medium text-slate-200">
              No reliable depth for this photo
            </span>
          </div>
        )}

        {modelError && (
          <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
            <span className="rounded-lg border border-red-500/40 bg-[#0B1120]/90 px-3 py-1.5 text-xs font-medium text-slate-300">
              3D model unavailable
            </span>
          </div>
        )}
      </div>

      <p className="text-[11px] text-slate-400">
        Model scaled to nominal vehicle height. Illustrative, not to measure.
      </p>
    </div>
  );
}
