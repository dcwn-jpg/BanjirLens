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
  safeLimitCm: number;
  status: PassabilityStatus;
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
    } else if (obj instanceof THREE.Sprite) {
      obj.material.map?.dispose();
      obj.material.dispose();
    }
  });
}

function createTextSprite(text: string, color = '#e2e8f0', bg = 'rgba(15, 23, 42, 0.82)') {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 64;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = bg;
    ctx.beginPath();
    ctx.roundRect(4, 6, 248, 52, 12);
    ctx.fill();

    ctx.font = 'bold 30px system-ui, -apple-system, sans-serif';
    ctx.fillStyle = color;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, 128, 33);
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.needsUpdate = true;
  const material = new THREE.SpriteMaterial({
    map: texture,
    transparent: true,
    depthTest: false,
  });
  const sprite = new THREE.Sprite(material);
  sprite.scale.set(44, 11, 1);
  return sprite;
}

function createRectOutline(width: number, depth: number, y: number, colorHex: number, dashed = false) {
  const hw = width / 2;
  const hd = depth / 2;
  const points = [
    new THREE.Vector3(-hw, y, -hd),
    new THREE.Vector3(hw, y, -hd),
    new THREE.Vector3(hw, y, hd),
    new THREE.Vector3(-hw, y, hd),
  ];
  const geo = new THREE.BufferGeometry().setFromPoints(points);
  const mat = dashed
    ? new THREE.LineDashedMaterial({
        color: colorHex,
        dashSize: 14,
        gapSize: 10,
        transparent: true,
        opacity: 0.9,
      })
    : new THREE.LineBasicMaterial({
        color: colorHex,
        transparent: true,
        opacity: 0.95,
      });
  const loop = new THREE.LineLoop(geo, mat);
  if (dashed) {
    loop.computeLineDistances();
  }
  return loop;
}

export default function Water3DView({
  modelPath,
  realHeightCm,
  depthCm,
  depthMinCm,
  depthMaxCm,
  safeLimitCm,
  status,
}: Water3DViewProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [modelError, setModelError] = useState(false);

  const sceneRef = useRef<THREE.Scene | null>(null);
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
  const rendererRef = useRef<THREE.WebGLRenderer | null>(null);
  const controlsRef = useRef<OrbitControls | null>(null);
  const overlayGroupRef = useRef<THREE.Group | null>(null);
  const vehicleGroupRef = useRef<THREE.Group | null>(null);
  const referenceGroupRef = useRef<THREE.Group | null>(null);

  const framingRef = useRef<{
    distance: number;
    targetY: number;
    size: THREE.Vector3;
  }>({
    distance: 460,
    targetY: realHeightCm * 0.5,
    size: new THREE.Vector3(180, realHeightCm, 420),
  });

  const renderScene = useCallback(() => {
    const renderer = rendererRef.current;
    const scene = sceneRef.current;
    const camera = cameraRef.current;
    if (renderer && scene && camera) {
      renderer.render(scene, camera);
    }
  }, []);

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
    camera.position.set(460, realHeightCm * 0.5, 0);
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
    controls.target.set(0, realHeightCm * 0.5, 0);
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

    const onControlChange = () => renderScene();
    controls.addEventListener('change', onControlChange);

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
    groundMesh.position.y = 0;
    scene.add(groundMesh);

    const grid = new THREE.GridHelper(800, 16, 0x334155, 0x1e293b);
    grid.position.y = 0.2;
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
      resizeObserver.disconnect();
      controls.removeEventListener('change', onControlChange);
      controls.dispose();
      disposeObject3D(scene);
      renderer.dispose();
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
  }, [realHeightCm, renderScene]);

  // Load and scale vehicle model, compute framing, and build JKR kerb + ruler
  useEffect(() => {
    const vehicleGroup = vehicleGroupRef.current;
    const referenceGroup = referenceGroupRef.current;
    const camera = cameraRef.current;
    const controls = controlsRef.current;
    if (!vehicleGroup || !referenceGroup || !camera || !controls) return;

    let cancelled = false;
    setModelError(false);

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

        // Framing: fill ~70% of view width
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

  // Build / update JKR kerb and vertical cm ruler
  useEffect(() => {
    const referenceGroup = referenceGroupRef.current;
    if (!referenceGroup) return;

    while (referenceGroup.children.length > 0) {
      const child = referenceGroup.children[0];
      referenceGroup.remove(child);
      disposeObject3D(child);
    }

    const { size } = framingRef.current;

    // JKR kerb reference: 15cm high, 25cm wide, 200cm long, 60cm outside bounding box
    const kerbGeo = new THREE.BoxGeometry(25, 15, 200);
    const kerbMat = new THREE.MeshStandardMaterial({
      color: 0x64748b,
      roughness: 0.85,
      metalness: 0.1,
    });
    const kerbMesh = new THREE.Mesh(kerbGeo, kerbMat);
    const kerbX = -(size.x / 2 + 60 + 12.5);
    kerbMesh.position.set(kerbX, 7.5, 0);
    referenceGroup.add(kerbMesh);

    const kerbLabel = createTextSprite('JKR kerb 15 cm', '#f8fafc');
    kerbLabel.position.set(kerbX, 28, 0);
    referenceGroup.add(kerbLabel);

    // Vertical cm ruler at front-right corner of bounding box (offset 30cm outward)
    const maxRef = Math.max(100, (depthMaxCm ?? depthCm) + 10);
    const rulerTop = Math.ceil(maxRef / 10) * 10;
    const poleX = size.x / 2 + 30;
    const poleZ = size.z / 2 + 30;

    const poleGeo = new THREE.CylinderGeometry(1.5, 1.5, rulerTop, 8);
    const poleMat = new THREE.MeshBasicMaterial({ color: 0x94a3b8 });
    const poleMesh = new THREE.Mesh(poleGeo, poleMat);
    poleMesh.position.set(poleX, rulerTop / 2, poleZ);
    referenceGroup.add(poleMesh);

    for (let y = 0; y <= rulerTop; y += 10) {
      const isMajor = y % 20 === 0;
      const tickGeo = new THREE.BoxGeometry(isMajor ? 10 : 6, 1, 1);
      const tickMat = new THREE.MeshBasicMaterial({
        color: isMajor ? 0xf8fafc : 0x94a3b8,
      });
      const tickMesh = new THREE.Mesh(tickGeo, tickMat);
      tickMesh.position.set(poleX + (isMajor ? 5 : 3), y, poleZ);
      referenceGroup.add(tickMesh);

      if (isMajor && y > 0) {
        const label = createTextSprite(`${y} cm`, '#f8fafc');
        label.position.set(poleX + 30, y, poleZ);
        label.scale.set(34, 9, 1);
        referenceGroup.add(label);
      }
    }

    renderScene();
  }, [depthCm, depthMaxCm, modelPath, renderScene]);

  // Update water plane, range dashed outlines, and safe wading limit outline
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

    // Main water plane at y = depthCm
    const waterGeo = new THREE.CircleGeometry(395, 64);
    waterGeo.rotateX(-Math.PI / 2);
    const waterMat = new THREE.MeshBasicMaterial({
      color: colorHex,
      transparent: true,
      opacity: 0.35,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const waterMesh = new THREE.Mesh(waterGeo, waterMat);
    waterMesh.position.y = Math.max(0, depthCm);
    overlayGroup.add(waterMesh);

    // Thin dashed outlines at depthMinCm and depthMaxCm when range >= 6
    if (
      typeof depthMinCm === 'number' &&
      typeof depthMaxCm === 'number' &&
      depthMaxCm - depthMinCm >= 6
    ) {
      const minOutline = createRectOutline(
        size.x + 60,
        size.z + 60,
        Math.max(0, depthMinCm),
        colorHex,
        true
      );
      const maxOutline = createRectOutline(
        size.x + 60,
        size.z + 60,
        Math.max(0, depthMaxCm),
        colorHex,
        true
      );
      overlayGroup.add(minOutline);
      overlayGroup.add(maxOutline);
    }

    // Safe wading limit rectangular outline sized to vehicle bbox + 40cm margin
    const safeOutline = createRectOutline(
      size.x + 40,
      size.z + 40,
      Math.max(0, safeLimitCm),
      colorHex,
      false
    );
    overlayGroup.add(safeOutline);

    renderScene();
  }, [depthCm, depthMinCm, depthMaxCm, safeLimitCm, status, renderScene]);

  return (
    <div className="space-y-2">
      <div className="relative aspect-[16/10] w-full overflow-hidden rounded-lg border border-[#263248] bg-[#0B1120]">
        <div ref={containerRef} className="h-full w-full" />

        {/* Camera Preset Buttons */}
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
