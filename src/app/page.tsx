'use client';

import React, { useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Bike,
  Car,
  CheckCircle2,
  Copy,
  Check,
  ExternalLink,
  Eye,
  Loader2,
  MapPin,
  ShieldAlert,
  Truck,
  Upload,
  Waves,
} from 'lucide-react';
import Flood3DViewer from '@/components/Flood3DViewer';
import { PRESETS } from '@/lib/presetsData';
import { FloodAnalysisResult, VehicleId } from '@/lib/types';
import {
  evaluatePassability,
  formatRm,
  VEHICLE_ORDER,
  VEHICLE_SPECS,
} from '@/lib/vehiclePhysics';

const VEHICLE_ICONS: Record<VehicleId, React.ReactNode> = {
  motorcycle: <Bike className="h-4 w-4" />,
  sedan: <Car className="h-4 w-4" />,
  suv: <Car className="h-4 w-4" />,
  pickup: <Truck className="h-4 w-4" />,
};

export default function HomePage() {
  const [selectedPresetId, setSelectedPresetId] = useState<string>(PRESETS[0].id);
  const [selectedVehicle, setSelectedVehicle] = useState<VehicleId>('sedan');
  const [customImageUrl, setCustomImageUrl] = useState<string | null>(null);
  const [customAnalysis, setCustomAnalysis] = useState<FloodAnalysisResult | null>(null);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [apiError, setApiError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const activePreset = useMemo(
    () => PRESETS.find((p) => p.id === selectedPresetId) ?? PRESETS[0],
    [selectedPresetId]
  );

  const activeImage = customImageUrl ?? activePreset.imagePath;
  const activeAnalysis = customAnalysis ?? activePreset.analysis;
  const activeSpec = VEHICLE_SPECS[selectedVehicle];

  const verdict = useMemo(
    () =>
      evaluatePassability(
        activeSpec,
        activeAnalysis.estimatedDepthCm,
        activeAnalysis.confidencePercent
      ),
    [activeSpec, activeAnalysis.estimatedDepthCm, activeAnalysis.confidencePercent]
  );

  const handleSelectPreset = (presetId: string) => {
    setSelectedPresetId(presetId);
    setCustomImageUrl(null);
    setCustomAnalysis(null);
    setApiError(null);
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setApiError(null);
    setIsAnalyzing(true);

    const reader = new FileReader();
    reader.onload = async () => {
      try {
        const dataUrl = reader.result as string;
        setCustomImageUrl(dataUrl);

        const [header, base64] = dataUrl.split(',');
        const mimeMatch = header.match(/data:(.*?);base64/);
        const mimeType = mimeMatch ? mimeMatch[1] : file.type || 'image/jpeg';

        const res = await fetch('/api/analyze', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ imageBase64: base64, mimeType }),
        });

        const data = await res.json();
        if (!res.ok) {
          throw new Error(data.error || 'Failed to analyze image');
        }

        setCustomAnalysis(data as FloodAnalysisResult);
      } catch (err) {
        setApiError(
          err instanceof Error ? err.message : 'Unable to analyze uploaded image.'
        );
      } finally {
        setIsAnalyzing(false);
        if (fileInputRef.current) fileInputRef.current.value = '';
      }
    };
    reader.readAsDataURL(file);
  };

  const handleCopyWhatsApp = async () => {
    const statusEmoji =
      verdict.status === 'SAFE'
        ? '🟢'
        : verdict.status === 'CAUTION'
          ? '🟡'
          : '🔴';
    const locationLabel = customImageUrl ? 'Custom Street Photo' : activePreset.location;
    const text = [
      `${statusEmoji} *BanjirLens MY Alert — ${locationLabel}*`,
      `Vehicle: ${activeSpec.label} (Limit: ${activeSpec.safeLimitCm}cm)`,
      `Est. Water Depth: ~${verdict.estimatedDepthCm}cm | Verdict: *${verdict.headline}*`,
      verdict.totalDamageRm > 0
        ? `Est. Hydrolock Risk: ${formatRm(verdict.totalDamageRm)}`
        : '',
      '',
      `🇲🇾 ${activeAnalysis.summaryBm}`,
      `🇬🇧 ${activeAnalysis.summaryEn}`,
    ]
      .filter(Boolean)
      .join('\n');

    await navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const verdictStyles =
    verdict.status === 'SAFE'
      ? {
          container: 'border-emerald-500/70 bg-[#064E3B]/70',
          badge: 'bg-emerald-500/20 text-emerald-300 border-emerald-400/40',
          icon: <CheckCircle2 className="h-6 w-6 text-emerald-400" />,
        }
      : verdict.status === 'CAUTION'
        ? {
            container: 'border-amber-500/70 bg-[#78350F]/70',
            badge: 'bg-amber-500/20 text-amber-300 border-amber-400/40',
            icon: <AlertTriangle className="h-6 w-6 text-amber-400" />,
          }
        : {
            container: 'border-red-500/70 bg-[#7F1D1D]/70',
            badge: 'bg-red-500/20 text-red-300 border-red-400/40',
            icon: <ShieldAlert className="h-6 w-6 text-red-400" />,
          };

  const confidenceBadgeClass =
    activeAnalysis.confidenceLevel === 'HIGH'
      ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-300'
      : activeAnalysis.confidenceLevel === 'MEDIUM'
        ? 'border-amber-500/40 bg-amber-500/15 text-amber-300'
        : 'border-red-500/40 bg-red-500/15 text-red-300';

  return (
    <div className="min-h-screen bg-[#0B1120] text-slate-100">
      {/* Header Bar */}
      <header className="border-b border-[#263248] bg-[#0B1120]/95 backdrop-blur">
        <div className="mx-auto flex max-w-7xl flex-col gap-3 px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-sky-500/15 text-sky-400 ring-1 ring-sky-400/30">
              <Waves className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-lg font-bold tracking-tight text-white">
                BanjirLens <span className="text-sky-400">MY</span>
              </h1>
              <p className="text-xs text-slate-400">
                AI Flash-Flood Passability & 3D Depth Triage
              </p>
            </div>
          </div>

          {/* 1-Click Preset Pills */}
          <div className="flex flex-wrap items-center gap-1.5">
            {PRESETS.map((preset) => {
              const isActive = !customImageUrl && selectedPresetId === preset.id;
              return (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => handleSelectPreset(preset.id)}
                  className={`rounded-full px-3 py-1.5 text-xs font-medium transition ${
                    isActive
                      ? 'bg-sky-400/20 text-sky-300 ring-1 ring-sky-400'
                      : 'bg-[#161F30] text-slate-300 ring-1 ring-[#263248] hover:bg-slate-800'
                  }`}
                >
                  {preset.label}
                </button>
              );
            })}
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-4 py-5">
        {/* Top Vehicle Selector Strip */}
        <section className="mb-5">
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
            {VEHICLE_ORDER.map((vId) => {
              const spec = VEHICLE_SPECS[vId];
              const isSelected = selectedVehicle === vId;
              return (
                <button
                  key={vId}
                  type="button"
                  onClick={() => setSelectedVehicle(vId)}
                  className={`flex items-center justify-between rounded-xl border px-3.5 py-2.5 text-left transition ${
                    isSelected
                      ? 'border-[#38BDF8] bg-[#38BDF8]/15 shadow-[0_0_16px_rgba(56,189,248,0.2)]'
                      : 'border-[#263248] bg-[#161F30] hover:border-slate-600'
                  }`}
                >
                  <div className="flex items-center gap-2.5">
                    <span
                      className={`rounded-lg p-1.5 ${
                        isSelected
                          ? 'bg-sky-400/20 text-sky-300'
                          : 'bg-[#0B1120] text-slate-400'
                      }`}
                    >
                      {VEHICLE_ICONS[vId]}
                    </span>
                    <div>
                      <div
                        className={`text-xs font-semibold sm:text-sm ${
                          isSelected ? 'text-[#7DD3FC]' : 'text-slate-100'
                        }`}
                      >
                        {spec.label}
                      </div>
                      <div className="text-[11px] text-slate-400">{spec.examples}</div>
                    </div>
                  </div>
                  <span
                    className={`rounded-md px-2 py-0.5 text-xs font-bold ${
                      isSelected
                        ? 'bg-sky-400/25 text-sky-200'
                        : 'bg-[#0B1120] text-slate-300'
                    }`}
                  >
                    {spec.safeLimitCm}cm
                  </span>
                </button>
              );
            })}
          </div>
        </section>

        {/* Main 2-Column Grid: Mobile stacks Verdict (order-1) above Photo (order-2); Desktop places Photo Left (lg:order-1) & Verdict+3D+Actions Right (lg:order-2) */}
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
          {/* Right Column on Desktop / Top on Mobile: Verdict + 3D Viewer + Actions */}
          <div className="order-1 flex flex-col gap-5 lg:order-2 lg:col-span-7">
            {/* Passability Verdict Banner */}
            <section
              className={`rounded-xl border p-4 transition-colors ${verdictStyles.container}`}
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="flex items-start gap-3">
                  <div className="mt-0.5">{verdictStyles.icon}</div>
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="text-xl font-extrabold tracking-tight text-white">
                        {verdict.headline}
                      </h2>
                      <span
                        className={`rounded-full border px-2.5 py-0.5 text-xs font-semibold ${verdictStyles.badge}`}
                      >
                        Est. {verdict.estimatedDepthCm} cm vs {verdict.safeLimitCm} cm Limit
                      </span>
                    </div>
                    <p className="mt-1 text-sm text-slate-200">{verdict.reason}</p>
                    {verdict.lowConfidence && (
                      <p className="mt-1.5 inline-block rounded border border-amber-400/50 bg-amber-500/20 px-2 py-0.5 text-xs font-bold tracking-wide text-amber-300">
                        UNVERIFIED ESTIMATE: do not rely on this result
                      </p>
                    )}
                  </div>
                </div>
              </div>

              {/* Itemized RM Damage Breakdown */}
              {verdict.totalDamageRm > 0 && (
                <div className="mt-4 rounded-lg border border-white/10 bg-[#0B1120]/70 p-3">
                  <div className="mb-2 flex items-center justify-between">
                    <span className="text-xs font-semibold uppercase tracking-wider text-slate-300">
                      Estimated Hydrolock & Repair Exposure
                    </span>
                    <span className="text-base font-extrabold text-red-300">
                      {formatRm(verdict.totalDamageRm)}
                    </span>
                  </div>
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                    {verdict.damageBreakdown.map((item) => (
                      <div
                        key={item.component}
                        className="flex items-center justify-between rounded-md border border-[#263248] bg-[#161F30] px-2.5 py-1.5 text-xs"
                      >
                        <span className="text-slate-300">{item.component}</span>
                        <span className="font-semibold text-slate-100">
                          {formatRm(item.costRm)}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </section>

            {/* Interactive 3D Street-Flood Cross-Section */}
            <Flood3DViewer
              estimatedDepthCm={verdict.estimatedDepthCm}
              vehicleLabel={activeSpec.label}
              safeLimitCm={activeSpec.safeLimitCm}
              vehicleId={selectedVehicle}
              status={verdict.status}
              lowConfidence={verdict.lowConfidence}
            />

            {/* Action Row */}
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <button
                type="button"
                onClick={handleCopyWhatsApp}
                className="flex items-center justify-center gap-2 rounded-xl bg-[#10B981] px-4 py-3 text-sm font-semibold text-slate-950 transition hover:bg-emerald-400"
              >
                {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
                {copied ? 'Copied WhatsApp Alert!' : 'Copy WhatsApp Alert (BM/EN)'}
              </button>

              <a
                href={
                  customImageUrl
                    ? 'https://www.google.com/maps/dir/?api=1&travelmode=driving'
                    : activePreset.mapsBypassUrl
                }
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center justify-center gap-2 rounded-xl border border-[#263248] bg-[#161F30] px-4 py-3 text-sm font-semibold text-slate-100 transition hover:border-sky-400/50 hover:bg-slate-800"
              >
                <MapPin className="h-4 w-4 text-sky-400" />
                Open Maps Bypass
                <ExternalLink className="h-3.5 w-3.5 text-slate-400" />
              </a>
            </div>
          </div>

          {/* Left Column on Desktop / Second on Mobile: Photo + Upload + Anchors + AI Limitation */}
          <div className="order-2 flex flex-col gap-4 lg:order-1 lg:col-span-5">
            <section className="rounded-xl border border-[#263248] bg-[#161F30] p-4">
              <div className="mb-3 flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Eye className="h-4 w-4 text-sky-400" />
                  <h3 className="text-sm font-semibold text-slate-100">
                    {customImageUrl ? 'Custom Street Upload' : activePreset.location}
                  </h3>
                </div>
                <span
                  className={`rounded-full border px-2.5 py-0.5 text-xs font-semibold ${confidenceBadgeClass}`}
                >
                  {activeAnalysis.confidenceLevel} ({activeAnalysis.confidencePercent}%)
                </span>
              </div>

              {/* Flood Photo */}
              <div className="relative overflow-hidden rounded-lg border border-[#263248] bg-[#0B1120]">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={activeImage}
                  alt="Flooded street scene"
                  className="h-60 w-full object-cover sm:h-72"
                />
                {isAnalyzing && (
                  <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-[#0B1120]/80 backdrop-blur-sm">
                    <Loader2 className="h-7 w-7 animate-spin text-sky-400" />
                    <span className="text-xs font-medium text-sky-200">
                      Analyzing JKR kerb & wheel anchors...
                    </span>
                  </div>
                )}
              </div>

              {/* Custom Image Upload */}
              <div className="mt-3">
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  onChange={handleFileUpload}
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  disabled={isAnalyzing}
                  className="flex w-full items-center justify-center gap-2 rounded-lg border border-dashed border-sky-400/40 bg-[#0B1120] px-4 py-2.5 text-xs font-semibold text-sky-300 transition hover:border-sky-400 hover:bg-sky-500/10 disabled:opacity-50"
                >
                  <Upload className="h-4 w-4" />
                  {isAnalyzing ? 'Analyzing Photo...' : 'Upload Custom Flood Photo (Gemini Vision)'}
                </button>
                {apiError && (
                  <p className="mt-2 rounded-md border border-red-500/40 bg-red-500/10 px-3 py-1.5 text-xs text-red-300">
                    {apiError}
                  </p>
                )}
              </div>

              {/* Optical Anchor Tags */}
              <div className="mt-4">
                <h4 className="mb-2 text-xs font-semibold uppercase tracking-wider text-slate-400">
                  Optical Depth Anchors
                </h4>
                <div className="flex flex-col gap-2">
                  {activeAnalysis.anchors.map((anchor, idx) => (
                    <div
                      key={`${anchor.label}-${idx}`}
                      className="rounded-lg border border-[#263248] bg-[#0B1120] px-3 py-2"
                    >
                      <div className="text-xs font-semibold text-sky-300">
                        {anchor.label}
                      </div>
                      <div className="mt-0.5 text-xs text-slate-300">
                        {anchor.observation}
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Explicit Amber AI Limitation Box */}
              <div className="mt-4 rounded-lg border border-amber-500/40 bg-amber-500/10 p-3">
                <div className="flex items-start gap-2">
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
                  <div>
                    <span className="text-xs font-semibold text-amber-300">
                      AI Optical Limitation
                    </span>
                    <p className="mt-0.5 text-xs text-amber-100/90">
                      {activeAnalysis.limitationNote}
                    </p>
                  </div>
                </div>
              </div>
            </section>
          </div>
        </div>
      </main>
    </div>
  );
}
