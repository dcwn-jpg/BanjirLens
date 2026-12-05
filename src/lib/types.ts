export type VehicleId = 'motorcycle' | 'sedan' | 'suv' | 'pickup';

export interface DamageItem {
  component: string;
  costRm: number;
}

export interface VehicleSpec {
  id: VehicleId;
  label: string;
  examples: string;
  safeLimitCm: number;
  cautionLimitCm: number;
  totalDamageRm: number;
  damageBreakdown: DamageItem[];
}

export type PassabilityStatus = 'SAFE' | 'CAUTION' | 'DANGER';

export interface VerdictResult {
  status: PassabilityStatus;
  lowConfidence: boolean;
  reason: string;
  headline: string;
  estimatedDepthCm: number;
  safeLimitCm: number;
  cautionLimitCm: number;
  totalDamageRm: number;
  damageBreakdown: DamageItem[];
}

export interface OpticalAnchor {
  label: string;
  observation: string;
}

export type FloodTier = 'LOW' | 'MID' | 'HIGH';
export type ConfidenceLevel = 'HIGH' | 'MEDIUM' | 'LOW';

export interface FloodAnalysisResult {
  estimatedDepthCm: number;
  confidencePercent: number;
  confidenceLevel: ConfidenceLevel;
  anchors: OpticalAnchor[];
  floodTier: FloodTier;
  limitationNote: string;
  summaryBm: string;
  summaryEn: string;
}

export interface PresetItem {
  id: string;
  label: string;
  location: string;
  imagePath: string;
  mapsBypassUrl: string;
  analysis: FloodAnalysisResult;
}
