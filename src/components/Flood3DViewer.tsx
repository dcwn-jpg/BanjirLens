'use client';

import React, { useEffect, useState } from 'react';
import { Box, Layers, RotateCcw } from 'lucide-react';
import { PassabilityStatus, VehicleId } from '@/lib/types';
import { VEHICLE_SPECS, VehicleProfile } from '@/lib/vehiclePhysics';

type ViewerMode = 'adas' | 'diorama';

interface Flood3DViewerProps {
  estimatedDepthCm: number;
  vehicleLabel: string;
  safeLimitCm: number;
  status: PassabilityStatus;
  lowConfidence: boolean;
  vehicleId?: VehicleId;
  vehicle?: VehicleProfile;
}

export default function Flood3DViewer({
  estimatedDepthCm,
  vehicleLabel,
  safeLimitCm,
  status,
  lowConfidence,
  vehicleId,
  vehicle,
}: Flood3DViewerProps) {
  const [mode, setMode] = useState<ViewerMode>('adas');
  const [modelAvailable, setModelAvailable] = useState<boolean | null>(null);
  const [viewerReady, setViewerReady] = useState(false);

  const activeVehicle: VehicleProfile =
    vehicle ??
    (vehicleId ? VEHICLE_SPECS[vehicleId] : undefined) ??
    Object.values(VEHICLE_SPECS).find(
      (v) => v.label === vehicleLabel || v.safeLimitCm === safeLimitCm
    ) ??
    VEHICLE_SPECS.sedan;

  const modelSrc =
    mode === 'adas' ? activeVehicle.modelPath : '/models/street-diorama.glb';

  useEffect(() => {
    import('@google/model-viewer')
      .then(() => setViewerReady(true))
      .catch(() => setViewerReady(false));
  }, []);

  useEffect(() => {
    let cancelled = false;
    setModelAvailable(null);
    fetch(modelSrc, { method: 'HEAD' })
      .then((res) => {
        if (!cancelled) setModelAvailable(res.ok);
      })
      .catch(() => {
        if (!cancelled) setModelAvailable(false);
      });
    return () => {
      cancelled = true;
    };
  }, [modelSrc]);

  const depthCm = Math.max(0, Math.round(estimatedDepthCm));
  const jkrKerbCm = 15;

  // ADAS 3D viewport overlay calibrated to vehicle side profile
  const { theta, groundPct, heightPct, realHeightCm } = activeVehicle.viewCalibration;
  const fixedOrbit = `${theta}deg 90deg auto`;
  const adasWaterPct = Math.min(100, groundPct + depthCm * (heightPct / realHeightCm));
  const adasIntakePct = Math.min(100, groundPct + safeLimitCm * (heightPct / realHeightCm));

  const statusColors =
    status === 'DANGER'
      ? {
          waterOverlay: 'border-red-400/80 bg-red-500/25',
          intakeLine: 'border-red-400 text-red-300 animate-pulse',
          intakeBadge: 'bg-red-500/20 border-red-500/40 text-red-200',
          hudFill: 'bg-red-500/60',
        }
      : status === 'CAUTION' || lowConfidence
        ? {
            waterOverlay: 'border-amber-400/80 bg-amber-500/20',
            intakeLine: 'border-amber-400 text-amber-300',
            intakeBadge: 'bg-amber-500/20 border-amber-500/40 text-amber-200',
            hudFill: 'bg-amber-500/60',
          }
        : {
            waterOverlay: 'border-emerald-400/80 bg-emerald-500/20',
            intakeLine: 'border-emerald-400 text-emerald-300',
            intakeBadge: 'bg-emerald-500/20 border-emerald-500/40 text-emerald-200',
            hudFill: 'bg-emerald-500/60',
          };

  // Bottom HUD bar scale
  const maxScaleCm = Math.max(80, depthCm + 10, safeLimitCm + 10);
  const waterPct = Math.min(100, Math.round((depthCm / maxScaleCm) * 100));
  const kerbPct = Math.min(100, Math.round((jkrKerbCm / maxScaleCm) * 100));
  const intakePct = Math.min(100, Math.round((safeLimitCm / maxScaleCm) * 100));

  return (
    <div className="rounded-xl border border-[#263248] bg-[#161F30] p-4">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Box className="h-4 w-4 text-sky-400" />
          <h3 className="text-sm font-semibold text-slate-100">
            {mode === 'adas'
              ? `ADAS 3D Clearance — ${activeVehicle.label}`
              : '15cm JKR Kerb Diorama (30m Stretch)'}
          </h3>
        </div>

        {/* Mode Toggle Pill */}
        <div
          role="tablist"
          aria-label="3D Viewer Mode"
          className="inline-flex rounded-lg border border-[#263248] bg-[#0B1120] p-0.5 text-xs"
        >
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'adas'}
            onClick={() => setMode('adas')}
            className={`rounded-md px-2.5 py-1 font-medium transition-colors ${
              mode === 'adas'
                ? 'bg-sky-500 text-slate-950'
                : 'text-slate-300 hover:text-white'
            }`}
          >
            ADAS Vehicle Clearance
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'diorama'}
            onClick={() => setMode('diorama')}
            className={`rounded-md px-2.5 py-1 font-medium transition-colors ${
              mode === 'diorama'
                ? 'bg-sky-500 text-slate-950'
                : 'text-slate-300 hover:text-white'
            }`}
          >
            15cm Kerb Diorama
          </button>
        </div>
      </div>

      {/* 3D Canvas or Clean Fallback */}
      <div className="relative aspect-[16/10] w-full overflow-hidden rounded-lg border border-[#263248] bg-[#0B1120]">
        {modelAvailable && viewerReady ? (
          mode === 'adas' ? (
            <model-viewer
              src={modelSrc}
              alt={`ADAS 3D clearance model for ${activeVehicle.label} at ${depthCm}cm`}
              camera-orbit={fixedOrbit}
              min-camera-orbit={fixedOrbit}
              max-camera-orbit={fixedOrbit}
              field-of-view="12deg"
              disable-zoom
              disable-pan
              disable-tap
              interaction-prompt="none"
              shadow-intensity="1"
              exposure="1.05"
              className="h-full w-full"
              style={{
                width: '100%',
                height: '100%',
                backgroundColor: '#0B1120',
                pointerEvents: 'none',
              }}
            />
          ) : (
            <model-viewer
              src={modelSrc}
              alt={`15cm JKR Kerb Diorama at ${depthCm}cm`}
              camera-controls
              auto-rotate
              shadow-intensity="1"
              exposure="1.05"
              className="h-full w-full"
              style={{ width: '100%', height: '100%', backgroundColor: '#0B1120' }}
            />
          )
        ) : (
          <div className="flex h-full flex-col items-center justify-center px-6 text-center">
            <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-full border border-sky-500/30 bg-sky-500/10 text-sky-400">
              <Layers className="h-6 w-6" />
            </div>
            <p className="text-sm font-semibold text-slate-200">
              3D Model Ready for <code className="text-sky-400">{modelSrc}</code>
            </p>
            <p className="mt-1 max-w-md text-xs text-slate-400">
              Drop your <code className="text-slate-300">.glb</code> asset into{' '}
              <code className="text-slate-300">public/models/</code> to enable interactive 360°
              inspection. The live ADAS clearance overlay &amp; HUD remain active.
            </p>
            <div className="mt-4 flex items-center gap-2 rounded-lg border border-[#263248] bg-[#161F30] px-3 py-1.5 text-xs text-slate-300">
              <RotateCcw className="h-3.5 w-3.5 text-sky-400" />
              <span>Drag to rotate • Scroll to zoom (when .glb loaded)</span>
            </div>
          </div>
        )}

        {/* ADAS Dynamic Rising Water-Level Overlay & Air Intake Limit Line */}
        {mode === 'adas' && (
          <div className="pointer-events-none absolute inset-0">
            {/* Translucent Rising Water Plane (0–90cm scale) */}
            {depthCm > 0 && (
              <div
                className={`absolute right-0 bottom-0 left-0 border-t transition-all duration-500 ${statusColors.waterOverlay}`}
                style={{ height: `${adasWaterPct}%` }}
              >
                <span className="absolute top-1.5 left-3 rounded bg-[#0B1120]/80 px-2 py-0.5 text-[11px] font-medium text-sky-200">
                  Water Level: {depthCm} cm
                </span>
              </div>
            )}

            {/* Dashed Horizontal Safe Wading Limit Reference Line */}
            <div
              className={`absolute right-0 left-0 border-t-2 border-dashed transition-all duration-300 ${statusColors.intakeLine}`}
              style={{ bottom: `${adasIntakePct}%` }}
            >
              <span
                className={`absolute -top-6 right-3 rounded border px-2 py-0.5 text-[11px] font-semibold backdrop-blur-sm ${statusColors.intakeBadge}`}
              >
                Safe Wading Limit ({safeLimitCm}cm)
              </span>
            </div>
          </div>
        )}
      </div>

      <p className="mt-1.5 text-right text-[11px] text-slate-400">
        Illustrative scale, not to measure
      </p>

      {/* HUD Comparison Bar: JKR Kerb (15cm) vs Vehicle Intake Limit vs Water Level */}
      <div className="mt-4 rounded-lg border border-[#263248] bg-[#0B1120] p-3">
        <div className="mb-2 flex items-center justify-between text-xs text-slate-400">
          <span>Depth Reference HUD</span>
          <span>Scale: 0 – {maxScaleCm} cm</span>
        </div>

        <div className="relative h-6 w-full overflow-hidden rounded-md bg-slate-800/80">
          {/* Water Level Fill */}
          <div
            className={`h-full transition-all duration-300 ${statusColors.hudFill}`}
            style={{ width: `${waterPct}%` }}
          />
          {/* JKR Kerb Marker (15cm) */}
          <div
            className="absolute top-0 bottom-0 w-0.5 bg-amber-400"
            style={{ left: `${kerbPct}%` }}
            title="JKR Kerb: 15 cm"
          />
          {/* Vehicle Intake Limit Marker */}
          <div
            className="absolute top-0 bottom-0 w-0.5 bg-emerald-400"
            style={{ left: `${intakePct}%` }}
            title={`${vehicleLabel} Intake Limit: ${safeLimitCm} cm`}
          />
        </div>

        <div className="mt-2.5 grid grid-cols-3 gap-2 text-xs">
          <div className="rounded border border-[#263248] bg-[#161F30] px-2.5 py-1.5">
            <span className="block text-[11px] text-amber-400">JKR Kerb</span>
            <span className="font-semibold text-slate-100">15 cm</span>
          </div>
          <div className="rounded border border-[#263248] bg-[#161F30] px-2.5 py-1.5">
            <span className="block text-[11px] text-emerald-400">
              Safe Wading Limit
            </span>
            <span className="font-semibold text-slate-100">{safeLimitCm} cm</span>
          </div>
          <div className="rounded border border-[#263248] bg-[#161F30] px-2.5 py-1.5">
            <span className="block text-[11px] text-sky-400">Est. Water Level</span>
            <span className="font-semibold text-slate-100">{depthCm} cm</span>
          </div>
        </div>
      </div>
    </div>
  );
}
