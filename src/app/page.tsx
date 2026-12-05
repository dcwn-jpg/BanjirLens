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
  const [apiErrorQuota, setApiErrorQuota] = useState(false);
  const [pendingImageUrl, setPendingImageUrl] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [whatsappFallbackText, setWhatsappFallbackText] = useState<string | null>(null);
  const [aboutOpen, setAboutOpen] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const aboutButtonRef = useRef<HTMLButtonElement>(null);

  const closeAbout = () => {
    setAboutOpen(false);
    setTimeout(() => aboutButtonRef.current?.focus(), 0);
  };

  const activePreset = useMemo(
    () => PRESETS.find((p) => p.id === selectedPresetId) ?? PRESETS[0],
    [selectedPresetId]
  );

  const activeImage = pendingImageUrl ?? customImageUrl ?? activePreset.imagePath;
  const activeAnalysis = customAnalysis ?? activePreset.analysis;
  const activeSpec = VEHICLE_SPECS[selectedVehicle];

  const verdict = useMemo(
    () =>
      evaluatePassability(
        activeSpec,
        activeAnalysis.estimatedDepthCm,
        activeAnalysis.confidencePercent,
        {
          depthMaxCm: activeAnalysis.depthMaxCm,
          estimable: activeAnalysis.estimable,
          depthMinCm: activeAnalysis.depthMinCm,
        }
      ),
    [
      activeSpec,
      activeAnalysis.estimatedDepthCm,
      activeAnalysis.confidencePercent,
      activeAnalysis.depthMaxCm,
      activeAnalysis.estimable,
      activeAnalysis.depthMinCm,
    ]
  );

  const handleSelectPreset = (presetId: string) => {
    setSelectedPresetId(presetId);
    setCustomImageUrl(null);
    setCustomAnalysis(null);
    setPendingImageUrl(null);
    setApiError(null);
    setApiErrorQuota(false);
    setWhatsappFallbackText(null);
  };

  const downscaleImageToJpeg = (
    dataUrl: string,
    maxSide = 1280,
    quality = 0.85
  ): Promise<{ dataUrl: string; base64: string; mimeType: 'image/jpeg' }> =>
    new Promise((resolve, reject) => {
      const img = new Image();
      img.onload = () => {
        const longest = Math.max(img.width, img.height);
        const scale = longest > maxSide ? maxSide / longest : 1;
        const targetWidth = Math.max(1, Math.round(img.width * scale));
        const targetHeight = Math.max(1, Math.round(img.height * scale));

        const canvas = document.createElement('canvas');
        canvas.width = targetWidth;
        canvas.height = targetHeight;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Canvas context unavailable.'));
          return;
        }
        ctx.drawImage(img, 0, 0, targetWidth, targetHeight);
        const jpegDataUrl = canvas.toDataURL('image/jpeg', quality);
        const [, base64 = ''] = jpegDataUrl.split(',');
        resolve({ dataUrl: jpegDataUrl, base64, mimeType: 'image/jpeg' });
      };
      img.onerror = () => reject(new Error('Failed to load image for resizing.'));
      img.src = dataUrl;
    });

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setApiError(null);
    setApiErrorQuota(false);
    setWhatsappFallbackText(null);
    setIsAnalyzing(true);

    const reader = new FileReader();
    reader.onload = async () => {
      const rawDataUrl = reader.result as string;
      setPendingImageUrl(rawDataUrl);

      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 30000);

      try {
        const { dataUrl, base64, mimeType } = await downscaleImageToJpeg(rawDataUrl, 1280, 0.85);

        const res = await fetch('/api/analyze', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ imageBase64: base64, mimeType }),
          signal: controller.signal,
        });

        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
          setApiErrorQuota(Boolean(data?.quota));
          throw new Error(
            typeof data?.error === 'string' && data.error
              ? data.error
              : "Couldn't analyze this photo. Try again or pick an example."
          );
        }

        setCustomImageUrl(dataUrl);
        setCustomAnalysis(data as FloodAnalysisResult);
      } catch (err) {
        setCustomImageUrl(null);
        setCustomAnalysis(null);
        if (err instanceof DOMException && err.name === 'AbortError') {
          setApiError('The AI service is busy right now. Please try again in a moment.');
        } else {
          setApiError(
            err instanceof Error && err.message
              ? err.message
              : "Couldn't analyze this photo. Try again or pick an example."
          );
        }
      } finally {
        clearTimeout(timeoutId);
        setPendingImageUrl(null);
        setIsAnalyzing(false);
        if (fileInputRef.current) fileInputRef.current.value = '';
      }
    };
    reader.onerror = () => {
      setPendingImageUrl(null);
      setIsAnalyzing(false);
      setApiError("Couldn't analyze this photo. Try again or pick an example.");
      if (fileInputRef.current) fileInputRef.current.value = '';
    };
    reader.readAsDataURL(file);
  };

  const handleCopyWhatsApp = async () => {
    const statusEmoji =
      verdict.status === 'UNKNOWN'
        ? '⚪'
        : verdict.status === 'SAFE'
          ? '🟢'
          : verdict.status === 'CAUTION'
            ? '🟡'
            : '🔴';
    const locationLabel = customImageUrl ? 'Custom Street Photo' : activePreset.location;
    const text = [
      `${statusEmoji} *BanjirLens MY Alert — ${locationLabel}*`,
      `Vehicle: ${activeSpec.label} (Limit: ${activeSpec.safeLimitCm}cm)`,
      verdict.status === 'UNKNOWN'
        ? 'Cannot assess this photo. Do not rely on it.'
        : `Est. water depth: ${/[-–]/.test(verdict.displayDepthLabel) ? verdict.displayDepthLabel : `~${verdict.displayDepthLabel}`} | Verdict: *${verdict.headline}*`,
      verdict.totalDamageRm > 0
        ? `Est. Hydrolock Risk: ${formatRm(verdict.totalDamageRm)}`
        : '',
      '',
      `🇲🇾 ${activeAnalysis.summaryBm}`,
      `🇬🇧 ${activeAnalysis.summaryEn}`,
    ]
      .filter(Boolean)
      .join('\n');

    try {
      if (typeof window !== 'undefined' && window.isSecureContext && navigator.clipboard) {
        await navigator.clipboard.writeText(text);
      } else {
        const textarea = document.createElement('textarea');
        textarea.value = text;
        textarea.setAttribute('readonly', '');
        textarea.style.position = 'fixed';
        textarea.style.opacity = '0';
        textarea.style.pointerEvents = 'none';
        document.body.appendChild(textarea);
        textarea.select();
        const ok = document.execCommand('copy');
        document.body.removeChild(textarea);
        if (!ok) {
          throw new Error('execCommand copy failed');
        }
      }
      setWhatsappFallbackText(null);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
      setWhatsappFallbackText(text);
    }
  };

  const verdictStyles =
    verdict.status === 'UNKNOWN'
      ? {
          container: 'border-slate-500/70 bg-slate-800/80',
          badge: 'bg-slate-600/30 text-slate-200 border-slate-400/40',
          icon: <AlertTriangle className="h-6 w-6 text-slate-300" />,
        }
      : verdict.status === 'SAFE'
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

  const confidenceBadgeClass = 'border-[#263248] bg-[#0B1120] text-slate-400';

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

            {whatsappFallbackText && (
              <div className="rounded-xl border border-[#263248] bg-[#161F30] p-3">
                <p className="mb-1.5 text-xs font-medium text-slate-300">
                  Press and hold to copy
                </p>
                <textarea
                  readOnly
                  autoFocus
                  rows={4}
                  value={whatsappFallbackText}
                  onFocus={(e) => e.currentTarget.select()}
                  className="w-full rounded-lg border border-[#263248] bg-[#0B1120] p-2 text-xs text-slate-200 focus:outline-none"
                />
              </div>
            )}
          </div>

          <button
            ref={aboutButtonRef}
            type="button"
            onClick={() => setAboutOpen(true)}
            className="self-start text-xs font-medium text-slate-400 transition hover:text-slate-200 sm:self-center"
          >
            About &amp; sources
          </button>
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
                      <div className="hidden text-[11px] text-slate-400 sm:block">{spec.examples}</div>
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
              className={`rounded-xl border p-5 sm:p-6 transition-colors ${verdictStyles.container}`}
            >
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div className="flex items-start gap-3.5">
                  <div className="mt-1 shrink-0 [&>svg]:h-8 [&>svg]:w-8">
                    {verdictStyles.icon}
                  </div>
                  <div>
                    <h2 className="text-2xl font-extrabold tracking-tight text-white sm:text-3xl">
                      {verdict.headline}
                    </h2>
                    <p className="mt-1.5 text-sm text-slate-200">
                      Safe up to {activeSpec.safeLimitCm} cm, dangerous above{' '}
                      {activeSpec.cautionLimitCm} cm
                    </p>
                    {verdict.lowConfidence && (
                      <p className="mt-2 inline-block rounded border border-amber-400/50 bg-amber-500/20 px-2 py-0.5 text-xs font-bold tracking-wide text-amber-300">
                        UNVERIFIED ESTIMATE: do not rely on this result
                      </p>
                    )}
                  </div>
                </div>

                <div className="text-right">
                  <div className="text-3xl font-black tracking-tight text-white sm:text-4xl">
                    {verdict.displayDepthLabel}
                  </div>
                  {verdict.lowConfidence && (
                    <div className="mt-0.5 text-[11px] font-medium text-amber-300">
                      worst-case estimate
                    </div>
                  )}
                </div>
              </div>

              {/* Itemized RM Damage Breakdown */}
              {verdict.totalDamageRm > 0 && (
                <div className="mt-4 rounded-lg border border-white/10 bg-[#0B1120]/70 p-3">
                  <div className="mb-2 flex items-center justify-between">
                    <span className="text-xs font-semibold uppercase tracking-wider text-slate-300">
                      {verdict.status === 'CAUTION'
                        ? 'Repair exposure if limit is exceeded'
                        : 'Estimated hydrolock & repair exposure'}
                    </span>
                    <span className="text-base font-extrabold text-slate-100">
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

            <p className="-mt-3 px-1 text-xs text-slate-400">
              Estimated from the photo, not measured. See the AI Optical Limitation note.
            </p>

            {/* Interactive 3D Street-Flood Cross-Section */}
            <Flood3DViewer
              estimatedDepthCm={verdict.estimatedDepthCm}
              depthMinCm={activeAnalysis.depthMinCm}
              depthMaxCm={activeAnalysis.depthMaxCm}
              displayDepthLabel={verdict.displayDepthLabel}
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

            {whatsappFallbackText && (
              <div className="rounded-xl border border-[#263248] bg-[#161F30] p-3">
                <p className="mb-1.5 text-xs font-medium text-slate-300">
                  Press and hold to copy
                </p>
                <textarea
                  readOnly
                  autoFocus
                  rows={4}
                  value={whatsappFallbackText}
                  onFocus={(e) => e.currentTarget.select()}
                  className="w-full rounded-lg border border-[#263248] bg-[#0B1120] p-2 text-xs text-slate-200 focus:outline-none"
                />
              </div>
            )}
          </div>

          {/* Left Column on Desktop / Second on Mobile: Photo + Upload + Anchors + AI Limitation */}
          <div className="order-2 flex flex-col gap-4 lg:order-1 lg:col-span-5">
            <section className="rounded-xl border border-[#263248] bg-[#161F30] p-4">
              {/* Examples Thumbnail Strip */}
              <div className="mb-3">
                <span className="mb-1.5 block text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                  Examples
                </span>
                <div className="grid grid-cols-4 gap-2">
                  {PRESETS.map((preset) => {
                    const isActive = !customImageUrl && selectedPresetId === preset.id;
                    return (
                      <button
                        key={preset.id}
                        type="button"
                        onClick={() => handleSelectPreset(preset.id)}
                        className={`group overflow-hidden rounded-lg border text-left transition ${
                          isActive
                            ? 'border-sky-400 bg-sky-500/10 ring-1 ring-sky-400'
                            : 'border-[#263248] bg-[#0B1120] hover:border-slate-600'
                        }`}
                      >
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={preset.imagePath}
                          alt={preset.label}
                          className="h-11 w-full object-cover"
                        />
                        <span
                          className={`block truncate px-1.5 py-1 text-[10px] font-medium ${
                            isActive ? 'text-sky-300' : 'text-slate-300'
                          }`}
                        >
                          {preset.label}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="mb-3 flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Eye className="h-4 w-4 text-slate-400" />
                  <h3 className="text-sm font-semibold text-slate-100">
                    {customImageUrl ? 'Custom Street Upload' : activePreset.location}
                  </h3>
                </div>
                <span
                  className={`rounded-full border px-2 py-0.5 text-[11px] font-medium ${confidenceBadgeClass}`}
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

              {!customImageUrl && !pendingImageUrl && (
                <div className="mt-2 flex items-center">
                  <span className="inline-flex items-center rounded-full border border-[#263248] bg-[#0B1120] px-2.5 py-0.5 text-[11px] font-medium text-slate-400">
                    {activePreset.provenance === 'live'
                      ? 'Live Gemini output'
                      : 'Cached demo value'}
                  </span>
                </div>
              )}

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
                  className="flex w-full items-center justify-center gap-2 rounded-lg bg-sky-500 px-4 py-2.5 text-xs font-semibold text-slate-950 transition hover:bg-sky-400 disabled:opacity-50"
                >
                  <Upload className="h-4 w-4" />
                  {isAnalyzing ? 'Analyzing Photo...' : 'Upload Custom Flood Photo'}
                </button>
                {apiError && (
                  <div className="mt-2 flex items-center justify-between gap-2 rounded-md border border-red-500/40 bg-red-500/10 px-3 py-2 text-xs text-red-200">
                    <span>{apiError}</span>
                    <div className="flex shrink-0 items-center gap-2">
                      {!apiErrorQuota && (
                        <button
                          type="button"
                          onClick={() => fileInputRef.current?.click()}
                          className="rounded border border-red-400/50 bg-red-500/20 px-2 py-0.5 font-semibold text-red-100 hover:bg-red-500/30"
                        >
                          Try again
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => {
                          setApiError(null);
                          setApiErrorQuota(false);
                        }}
                        aria-label="Dismiss error"
                        className="text-red-300 hover:text-white"
                      >
                        ×
                      </button>
                    </div>
                  </div>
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
                      <div className="text-xs font-semibold text-slate-100">
                        {anchor.label}
                      </div>
                      <div className="mt-0.5 text-xs text-slate-300">
                        {anchor.observation}
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Neutral AI Limitation Box */}
              <div className="mt-4 rounded-lg border border-[#263248] bg-[#0B1120] p-3">
                <div className="flex items-start gap-2">
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" />
                  <div>
                    <span className="text-xs font-semibold text-slate-200">
                      AI Optical Limitation
                    </span>
                    <p className="mt-0.5 text-xs text-slate-300">
                      {activeAnalysis.limitationNote}
                    </p>
                    {activeAnalysis.imageIssues && activeAnalysis.imageIssues.length > 0 && (
                      <div className="mt-2 flex flex-wrap gap-1.5">
                        {activeAnalysis.imageIssues.map((issue, idx) => (
                          <span
                            key={`${issue}-${idx}`}
                            className="rounded-full border border-[#263248] bg-[#161F30] px-2 py-0.5 text-[11px] font-medium text-slate-300"
                          >
                            {issue}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </section>
          </div>
        </div>
      </main>

      {aboutOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="about-modal-title"
          onKeyDown={(e) => {
            if (e.key === 'Escape') closeAbout();
          }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm"
          onClick={closeAbout}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="max-h-[85vh] w-full max-w-lg overflow-y-auto rounded-xl border border-[#263248] bg-[#161F30] p-5 text-slate-200 shadow-2xl"
          >
            <div className="mb-4 flex items-center justify-between gap-3 border-b border-[#263248] pb-3">
              <h2 id="about-modal-title" className="text-base font-bold text-white">
                About &amp; sources
              </h2>
              <button
                type="button"
                autoFocus
                onClick={closeAbout}
                className="rounded-md border border-[#263248] bg-[#0B1120] px-2.5 py-1 text-xs font-medium text-slate-300 transition hover:text-white"
              >
                Close
              </button>
            </div>

            <div className="space-y-4 text-xs leading-relaxed text-slate-300">
              <div>
                <h3 className="mb-1 font-semibold text-white">What this does</h3>
                <p>
                  BanjirLens MY estimates floodwater depth from a street photo and shows whether it
                  is passable for four vehicle classes. The estimate comes from an AI vision model;
                  the verdict and repair figures are calculated by fixed rules in code, not by the
                  AI.
                </p>
              </div>

              <div>
                <h3 className="mb-1 font-semibold text-white">AI and tools</h3>
                <p>
                  Google Gemini vision model for depth estimation (free tier; uploaded photos may
                  be used by Google to improve its products). Hi3D Agent for the 3D vehicle and
                  measuring-pole models, generated during the Hi3D Creator Workshop. Antigravity
                  CLI and Claude used as coding and planning assistants. Built with Next.js and
                  three.js. Example photo results were captured in advance; live uploads are
                  analysed on demand by a lighter model and may differ.
                </p>
              </div>

              <div>
                <h3 className="mb-1 font-semibold text-white">Data and photos</h3>
                <p>
                  Example photos are from news, social media and the builder&apos;s own camera, used
                  for demonstration. Repair costs are conservative estimates, not quotes.
                </p>
              </div>

              <div>
                <h3 className="mb-1 font-semibold text-white">Limitations</h3>
                <p>
                  Depth is optical and approximate; murky water can hide open drains and potholes;
                  night glare, heavy rain, composite or screenshot images and photos with no scale
                  reference reduce reliability; low-confidence results are flagged and never shown
                  as safe; the 3D view is illustrative, not to scale.
                </p>
              </div>

              <div>
                <h3 className="mb-1 font-semibold text-white">Not an official warning</h3>
                <p>
                  Not affiliated with MySiren, JPS, DBKL or any authority. Do not rely on it for
                  safety decisions.
                </p>
              </div>

              <p className="border-t border-[#263248] pt-3 text-[11px] text-slate-400">
                Built for the ATOX x TAMAPUSC Malaysia AI Hackathon 2026.
              </p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
