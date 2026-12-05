import { VehicleId, VehicleSpec, VerdictResult } from './types';

export interface ViewCalibration {
  theta: number;
  groundPct: number;
  heightPct: number;
  realHeightCm: number;
}

export interface VehicleProfile extends VehicleSpec {
  modelPath: string;
  viewCalibration: ViewCalibration;
}

export const VEHICLE_ORDER: VehicleId[] = ['motorcycle', 'sedan', 'suv', 'pickup'];

export const VEHICLE_SPECS: Record<VehicleId, VehicleProfile> = {
  motorcycle: {
    id: 'motorcycle',
    label: 'Motorcycle',
    examples: 'Kapcai / Scooter',
    safeLimitCm: 15,
    cautionLimitCm: 20,
    totalDamageRm: 1800,
    modelPath: '/models/motorcycle.glb',
    // TODO: tune groundPct and heightPct by eye against rendered .glb
    viewCalibration: { theta: 90, groundPct: 24, heightPct: 50, realHeightCm: 110 },
    damageBreakdown: [
      { component: 'Engine', costRm: 1100 },
      { component: 'ECU/Wiring', costRm: 450 },
      { component: 'Alternator/Interior', costRm: 250 },
    ],
  },
  sedan: {
    id: 'sedan',
    label: 'Hatchback / Sedan',
    examples: 'Myvi / Bezza / City / Vios',
    safeLimitCm: 20,
    cautionLimitCm: 25,
    totalDamageRm: 12500,
    modelPath: '/models/sedan.glb',
    // TODO: tune groundPct and heightPct by eye against rendered .glb
    viewCalibration: { theta: 90, groundPct: 31, heightPct: 34, realHeightCm: 145 },
    damageBreakdown: [
      { component: 'Engine', costRm: 7500 },
      { component: 'ECU/Wiring', costRm: 3500 },
      { component: 'Alternator/Interior', costRm: 1500 },
    ],
  },
  suv: {
    id: 'suv',
    label: 'Crossover / SUV',
    examples: 'X50 / Ativa / HR-V',
    safeLimitCm: 35,
    cautionLimitCm: 42,
    totalDamageRm: 16500,
    modelPath: '/models/suv.glb',
    // TODO: tune groundPct and heightPct by eye against rendered .glb
    viewCalibration: { theta: 90, groundPct: 31, heightPct: 33, realHeightCm: 165 },
    damageBreakdown: [
      { component: 'Engine', costRm: 9500 },
      { component: 'ECU/Wiring', costRm: 4500 },
      { component: 'Alternator/Interior', costRm: 2500 },
    ],
  },
  pickup: {
    id: 'pickup',
    label: '4x4 Pickup',
    examples: 'Hilux / Triton / Ranger',
    safeLimitCm: 70,
    cautionLimitCm: 80,
    totalDamageRm: 22000,
    modelPath: '/models/pickup.glb',
    // TODO: tune groundPct and heightPct by eye against rendered .glb
    viewCalibration: { theta: 90, groundPct: 30, heightPct: 30, realHeightCm: 180 },
    damageBreakdown: [
      { component: 'Engine', costRm: 13000 },
      { component: 'ECU/Wiring', costRm: 5500 },
      { component: 'Alternator/Interior', costRm: 3500 },
    ],
  },
};

export const OPTICAL_MARGIN_CM = 5;
export const LOW_CONFIDENCE_THRESHOLD = 60;

/**
 * Deterministic passability and itemized RM damage calculation.
 * Never delegates safety math to the LLM.
 *
 * Applies a 5 cm optical margin below `safeLimitCm` to account for camera
 * perspective/ripple error, and caps any low-confidence (<60%) SAFE verdict
 * to CAUTION so unverified estimates never display "SAFE TO PASS".
 */
export function evaluatePassability(
  vehicle: VehicleProfile,
  depthCm: number,
  confidencePercent: number,
  opts?: { depthMaxCm?: number; estimable?: boolean; depthMinCm?: number }
): VerdictResult {
  const depth = Math.max(0, Math.round(depthCm));
  const hasRange =
    opts?.depthMinCm != null &&
    opts?.depthMaxCm != null &&
    opts.depthMaxCm - opts.depthMinCm >= 6;
  const displayDepthLabel = hasRange
    ? `${Math.max(0, Math.round(opts!.depthMinCm!))}-${Math.max(0, Math.round(opts!.depthMaxCm!))} cm`
    : `${depth} cm`;

  if (opts?.estimable === false) {
    return {
      status: 'UNKNOWN',
      lowConfidence: true,
      reason: 'This photo cannot be judged reliably. Do not rely on it.',
      headline: 'CANNOT ASSESS',
      estimatedDepthCm: depth,
      displayDepthLabel,
      safeLimitCm: vehicle.safeLimitCm,
      cautionLimitCm: vehicle.cautionLimitCm,
      totalDamageRm: 0,
      damageBreakdown: [],
    };
  }

  const lowConfidence = confidencePercent < LOW_CONFIDENCE_THRESHOLD;
  const verdictDepth =
    lowConfidence && opts?.depthMaxCm != null
      ? Math.max(0, Math.round(opts.depthMaxCm))
      : depth;

  let status: VerdictResult['status'];
  let reason: string;

  if (verdictDepth > vehicle.cautionLimitCm) {
    status = 'DANGER';
    reason = `Water (~${verdictDepth} cm) exceeds ${vehicle.label} maximum limit (${vehicle.cautionLimitCm} cm).`;
  } else if (verdictDepth > vehicle.safeLimitCm - OPTICAL_MARGIN_CM) {
    status = 'CAUTION';
    reason = `Estimate is within ${OPTICAL_MARGIN_CM} cm of ${vehicle.label}'s safe limit (${vehicle.safeLimitCm} cm).`;
  } else {
    status = 'SAFE';
    reason =
      verdictDepth === 0
        ? 'Dry road surface detected — normal driving conditions.'
        : `Water (~${verdictDepth} cm) is well below ${vehicle.label}'s safe limit (${vehicle.safeLimitCm} cm).`;
  }

  if (lowConfidence && status === 'SAFE') {
    status = 'CAUTION';
    reason = 'Low-confidence estimate, cannot be confirmed safe.';
  }

  const headline =
    status === 'SAFE'
      ? 'SAFE TO PASS'
      : status === 'CAUTION'
        ? 'PROCEED WITH CAUTION'
        : 'DO NOT CROSS';

  return {
    status,
    lowConfidence,
    reason,
    headline,
    estimatedDepthCm: depth,
    displayDepthLabel,
    safeLimitCm: vehicle.safeLimitCm,
    cautionLimitCm: vehicle.cautionLimitCm,
    totalDamageRm: status === 'SAFE' ? 0 : vehicle.totalDamageRm,
    damageBreakdown: status === 'SAFE' ? [] : vehicle.damageBreakdown,
  };
}

export function formatRm(amount: number): string {
  return `RM ${amount.toLocaleString('en-MY')}`;
}
