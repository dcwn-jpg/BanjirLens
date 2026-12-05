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

const SIDE_CAMERA_POS = new THREE.Vector3(460, 145, 0);
const FRONT_CAMERA_POS = new THREE.Vector3(0, 145, 460);
const REAR_CAMERA_POS = new THREE.Vector3(0, 145, -460);
const TARGET_POS = new THREE.Vector3(0, 60, 0);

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

  const renderScene = useCallback(() => {
    const renderer = rendererRef.current;
    const scene = sceneRef.current;
    const camera = cameraRef.current;
    if (renderer && scene && camera) {
      renderer.render(scene, camera);
    }
  }, []);

  const setCameraView = useCallback(
    (pos: THREE.Vector3) => {
      const camera = cameraRef.current;
      const controls = controlsRef.current;
      if (!camera || !controls) return;
      camera.position.copy(pos);
      controls.target.copy(TARGET_POS);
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

    const camera = new THREE.PerspectiveCamera(35, width / height, 1, 4000);
    camera.position.copy(SIDE_CAMERA_POS);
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
    controls.target.copy(TARGET_POS);
    controls.enablePan = false;
    controls.enableZoom = true;
    controls.minDistance = 220;
    controls.maxDistance = 900;
    controls.maxPolarAngle = Math.PI / 2 - 0.03;
    controls.minPolarAngle = 0.1;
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
    };
  }, [renderScene]);

  // Load and scale vehicle model
  useEffect(() => {
    const vehicleGroup = vehicleGroupRef.current;
    if (!vehicleGroup) return;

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
        const size = new THREE.Vector3();
        box.getSize(size);

        if (size.y > 0) {
          const uniformScale = realHeightCm / size.y;
          model.scale.setScalar(uniformScale);
        }

        const scaledBox = new THREE.Box3().setFromObject(model);
        const center = new THREE.Vector3();
        scaledBox.getCenter(center);

        model.position.x -= center.x;
        model.position.z -= center.z;
        model.position.y -= scaledBox.min.y;

        vehicleGroup.add(model);
        dracoLoader.dispose();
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

  // Update water planes & safe wading limit ring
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

    // Primary water plane at y = depthCm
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

    // Optional uncertainty upper bound plane at y = depthMaxCm
    if (
      typeof depthMinCm === 'number' &&
      typeof depthMaxCm === 'number' &&
      depthMaxCm - depthMinCm >= 6
    ) {
      const maxGeo = new THREE.CircleGeometry(395, 64);
      maxGeo.rotateX(-Math.PI / 2);
      const maxMat = new THREE.MeshBasicMaterial({
        color: colorHex,
        transparent: true,
        opacity: 0.14,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      const maxMesh = new THREE.Mesh(maxGeo, maxMat);
      maxMesh.position.y = Math.max(0, depthMaxCm);
      overlayGroup.add(maxMesh);
    }

    // Safe wading limit ring at y = safeLimitCm
    const ringGeo = new THREE.RingGeometry(180, 188, 64);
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
            onClick={() => setCameraView(SIDE_CAMERA_POS)}
            className="rounded px-2 py-0.5 text-[11px] font-medium text-slate-300 transition hover:bg-slate-800 hover:text-white"
          >
            Side
          </button>
          <button
            type="button"
            onClick={() => setCameraView(FRONT_CAMERA_POS)}
            className="rounded px-2 py-0.5 text-[11px] font-medium text-slate-300 transition hover:bg-slate-800 hover:text-white"
          >
            Front
          </button>
          <button
            type="button"
            onClick={() => setCameraView(REAR_CAMERA_POS)}
            className="rounded px-2 py-0.5 text-[11px] font-medium text-slate-300 transition hover:bg-slate-800 hover:text-white"
          >
            Rear
          </button>
          <button
            type="button"
            onClick={() => setCameraView(SIDE_CAMERA_POS)}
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
