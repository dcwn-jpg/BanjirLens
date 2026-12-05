import { FloodAnalysisResult, PresetItem } from './types';
import capturedPresetsData from './captured-presets.json';

interface CapturedPresetEntry {
  analysis: FloodAnalysisResult;
  timestamp: string;
}

const capturedPresets = capturedPresetsData as Record<string, CapturedPresetEntry>;

const BASE_PRESETS: PresetItem[] = [
  {
    id: 'kl-empty-road',
    label: 'KL Empty Road',
    location: 'Jalan Tun Razak / KL City',
    imagePath: '/presets/kl-empty-road.jpg',
    mapsBypassUrl:
      'https://www.google.com/maps/dir/?api=1&destination=Kuala+Lumpur+City+Centre&travelmode=driving&avoid=tolls',
    analysis: {
      estimatedDepthCm: 34,
      confidencePercent: 91,
      confidenceLevel: 'HIGH',
      anchors: [
        {
          label: 'Standard JKR Road Kerb (~15cm)',
          observation: 'Fully submerged beneath turbid floodwater line',
        },
        {
          label: 'No-Parking Sign Pole & Median',
          observation: 'Lower 34cm of pole base submerged with surface ripples',
        },
      ],
      floodTier: 'MID',
      limitationNote:
        'Optical estimate based on visible street landmarks; murky water may conceal open storm drains or potholes.',
      summaryBm:
        'Amaran Banjir Kilat (KL): Anggaran kedalaman air ~34cm. Tidak selamat untuk motosikal & kereta sedan.',
      summaryEn:
        'Flash Flood Warning (KL): Est. water depth ~34cm. Impassable for motorcycles & sedans.',
    },
  },
  {
    id: 'shah-alam-lorry',
    label: 'Shah Alam Lorry',
    location: 'Seksyen 13 / Shah Alam',
    imagePath: '/presets/shah-alam-lorry.jpg',
    mapsBypassUrl:
      'https://www.google.com/maps/dir/?api=1&destination=Shah+Alam+Selangor&travelmode=driving&avoid=tolls',
    analysis: {
      estimatedDepthCm: 38,
      confidencePercent: 89,
      confidenceLevel: 'HIGH',
      anchors: [
        {
          label: 'Commercial Lorry Wheel Hub',
          observation: 'Lower 35% of heavy tire sidewall submerged (~38cm)',
        },
        {
          label: 'Foreground Concrete Kerb (~15cm)',
          observation: 'Completely submerged; tall vehicle illusion risk for sedans',
        },
      ],
      floodTier: 'MID',
      limitationNote:
        'Commercial lorries create bow waves that temporarily raise effective water depth by 5–10cm for nearby low vehicles.',
      summaryBm:
        'Amaran Banjir Kilat (Shah Alam): Anggaran kedalaman air ~38cm. Lori boleh lalu tetapi BERBAHAYA untuk sedan & SUV.',
      summaryEn:
        'Flash Flood Warning (Shah Alam): Est. water depth ~38cm. Lorries can pass, but DANGEROUS for sedans & SUVs.',
    },
  },
  {
    id: 'night-glare',
    label: 'Night Glare',
    location: 'Shah Alam Night Underpass',
    imagePath: '/presets/night-glare.jpg',
    mapsBypassUrl:
      'https://www.google.com/maps/dir/?api=1&destination=Shah+Alam+Selangor&travelmode=driving',
    analysis: {
      estimatedDepthCm: 55,
      confidencePercent: 48,
      confidenceLevel: 'LOW',
      anchors: [
        {
          label: 'Submerged Vehicle Tail-Lights',
          observation: 'Waterline reaches lower bumper & wheel-arch (~55cm)',
        },
        {
          label: 'Nighttime Headlight Glare',
          observation: 'Heavy specular reflection obscures road kerb & drain edges',
        },
      ],
      floodTier: 'HIGH',
      limitationNote:
        'Low Confidence (48%): Severe nighttime glare, motion blur, and dark water reflections limit optical precision. Treat as high-risk.',
      summaryBm:
        'Amaran Banjir Malam: Anggaran kedalaman ~55cm (Keyakinan Rendah). Elakkan laluan ini serta-merta.',
      summaryEn:
        'Night Flood Warning: Est. depth ~55cm (Low Confidence due to glare). Avoid this route immediately.',
    },
  },
  {
    id: 'apu-campus-dry',
    label: 'APU Campus Dry',
    location: 'APU Block C, Bukit Jalil',
    imagePath: '/presets/apu-campus-dry.jpg',
    mapsBypassUrl:
      'https://www.google.com/maps/dir/?api=1&destination=Asia+Pacific+University+Bukit+Jalil&travelmode=driving',
    analysis: {
      estimatedDepthCm: 0,
      confidencePercent: 96,
      confidenceLevel: 'HIGH',
      anchors: [
        {
          label: 'Standard JKR Road Kerb (~15cm)',
          observation: 'Fully exposed & dry above asphalt surface',
        },
        {
          label: 'Storm Drain Grate',
          observation: 'Clear drainage with zero standing water accumulation',
        },
      ],
      floodTier: 'LOW',
      limitationNote:
        'Baseline dry-road calibration. Optical depth reading is 0cm with clear visibility.',
      summaryBm:
        'Status Jalan (APU Bukit Jalil): Jalan kering (0cm). Selamat untuk semua jenis kenderaan.',
      summaryEn:
        'Road Status (APU Bukit Jalil): Dry road surface (0cm). Safe for all vehicle classes.',
    },
  },
];

export const PRESETS: PresetItem[] = BASE_PRESETS.map((preset) => {
  const filename = preset.imagePath.split('/').pop() ?? '';
  const captured = filename ? capturedPresets[filename] : undefined;

  if (captured?.analysis) {
    return {
      ...preset,
      analysis: captured.analysis,
      provenance: 'live',
      capturedAt: captured.timestamp,
    };
  }

  return {
    ...preset,
    provenance: 'cached',
  };
});
