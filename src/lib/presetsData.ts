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
      estimatedDepthCm: 25,
      depthMinCm: 18,
      depthMaxCm: 35,
      estimable: true,
      imageIssues: [],
      confidencePercent: 75,
      confidenceLevel: 'MEDIUM',
      anchors: [
        {
          label: 'Elevated sidewalk / apron at KFC',
          observation:
            'Water reaches the lip of the elevated concrete apron (~15-20 cm above street level), leaving the platform dry where a person is standing.',
        },
        {
          label: 'Road kerb and median island',
          observation:
            'Standard 15 cm JKR kerbs bordering the road and landscaped median are fully submerged beneath the flood line.',
        },
      ],
      floodTier: 'MID',
      limitationNote:
        'Turbid floodwater conceals underlying road markings, potholes, and drain grates across the flooded carriageway.',
      summaryBm:
        'Banjir paras sederhana (~25 cm) menenggelamkan bebendul jalan di hadapan premis. Laluan tidak selamat untuk kenderaan sedan.',
      summaryEn:
        'Mid-tier floodwater (~25 cm) submerging standard road kerbs across the street. Hazardous for sedans and low-clearance vehicles.',
    },
  },
  {
    id: 'shah-alam-lorry',
    label: 'Shah Alam Lorry',
    location: 'Persiaran Budiman, Shah Alam',
    imagePath: '/presets/shah-alam-lorry.jpg',
    mapsBypassUrl:
      'https://www.google.com/maps/dir/?api=1&destination=Shah+Alam+Selangor&travelmode=driving&avoid=tolls',
    analysis: {
      estimatedDepthCm: 38,
      depthMinCm: 28,
      depthMaxCm: 48,
      estimable: true,
      imageIssues: ['rain haze / low visibility', 'distance blur'],
      confidencePercent: 65,
      confidenceLevel: 'MEDIUM',
      anchors: [
        {
          label: 'Small red lorry / truck cab',
          observation:
            'Floodwater covers the lower wheel hubs and approaches the lower front bumper line (~35-40 cm).',
        },
        {
          label: 'Foreground road kerb / verge',
          observation:
            'Roadside divider kerb is partially inundated with standing runoff water (~15 cm).',
        },
      ],
      floodTier: 'MID',
      limitationNote:
        'Heavy downpour and spray blur distant vehicles, reducing precision of wheel rim submersion visual markers.',
      summaryBm:
        'Banjir kilat paras sederhana (~38 cm) menenggelamkan sebahagian roda lori kecil; berbahaya kepada kenderaan sedan dan motosikal.',
      summaryEn:
        'Mid-tier flash flood (~38 cm) partially submerging small lorry wheels; hazardous for sedans and motorcycles.',
    },
  },
  {
    id: 'night-glare',
    label: 'Night Glare',
    location: 'Lebuhraya Persekutuan (Night)',
    imagePath: '/presets/night-glare.jpg',
    mapsBypassUrl:
      'https://www.google.com/maps/dir/?api=1&destination=Federal+Highway+Kuala+Lumpur&travelmode=driving',
    analysis: {
      estimatedDepthCm: 75,
      depthMinCm: 55,
      depthMaxCm: 105,
      estimable: true,
      imageIssues: ['night glare', 'low light', 'distance blur'],
      confidencePercent: 50,
      confidenceLevel: 'LOW',
      anchors: [
        {
          label: 'Submerged sedan (left mid-ground)',
          observation:
            'Floodwater reaches up to the bonnet and near the lower window line, fully submerging wheels and wheel arches (~70–85 cm).',
        },
        {
          label: 'Road kerbs and islands',
          observation:
            'Standard 15 cm kerbs and divider outlines are completely submerged beneath turbid water.',
        },
      ],
      floodTier: 'HIGH',
      limitationNote:
        'Severe night-time lighting glare, low ambient illumination, and distance to the submerged vehicles limit precise measurement of the water level against vehicle panels.',
      summaryBm:
        'BAHAYA: Banjir paras tinggi (~75 cm) menenggelamkan sebahagian besar badan kereta. Laluan tidak boleh dilalui oleh sebarang kenderaan.',
      summaryEn:
        'DANGER: High-tier floodwater (~75 cm) submerging vehicles past wheel arches towards window lines. Impassable to all vehicular traffic.',
    },
  },
  {
    id: 'apu-campus-dry',
    label: 'APU Campus Dry',
    location: 'APU, Bukit Jalil',
    imagePath: '/presets/apu-campus-dry.jpg',
    mapsBypassUrl:
      'https://www.google.com/maps/dir/?api=1&destination=Asia+Pacific+University+Bukit+Jalil&travelmode=driving',
    analysis: {
      estimatedDepthCm: 0,
      depthMinCm: 0,
      depthMaxCm: 0,
      estimable: true,
      imageIssues: [],
      confidencePercent: 95,
      confidenceLevel: 'HIGH',
      anchors: [
        {
          label: 'Road asphalt surface',
          observation:
            'Asphalt road is completely dry with visible tire marks and clear lane markings.',
        },
        {
          label: 'JKR concrete kerb',
          observation:
            'Roadside concrete kerb (~15 cm) is fully exposed with dry adjacent turf and landscaping.',
        },
      ],
      floodTier: 'LOW',
      limitationNote:
        'Clear daylight conditions with unobstructed view; road surface is completely dry.',
      summaryBm: 'Jalan raya kering sepenuhnya dan tiada tanda takungan air atau banjir.',
      summaryEn:
        'The road is completely dry with no standing water or flood conditions detected.',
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
