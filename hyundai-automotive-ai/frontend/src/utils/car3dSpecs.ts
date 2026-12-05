export type CarBodyStyle = 'suv-3row' | 'suv-compact' | 'hatchback' | 'sedan';

export type CameraAngleId = 'hero' | 'side' | 'front' | 'rear';

export interface Car3DSpec {
  id: string;
  displayName: string;
  bodyStyle: CarBodyStyle;
  tagline: string;
  length: number;
  width: number;
  height: number;
  wheelRadius: number;
  tireWidth: number;
  groundClearance: number;
  wheelbaseRatio: number;
  hoodLengthRatio: number;
  roofLengthRatio: number;
  trunkLengthRatio: number;
  shoulderHeightRatio: number;
  cabinTaperTop: number;
  hasRoofRails: boolean;
  hasPanoramicSunroof: boolean;
  hasConnectedLightBar: boolean;
  defaultPaintId: string;
}

export interface HyundaiPaintOption {
  id: string;
  name: string;
  hex: string;
  swatchHex: string;
  metalness: number;
  roughness: number;
  clearcoat: number;
}

export interface CameraPreset {
  id: CameraAngleId;
  label: string;
  position: [number, number, number];
  target: [number, number, number];
}

export const HYUNDAI_PAINTS: HyundaiPaintOption[] = [
  {
    id: 'starry-night',
    name: 'Starry Night',
    hex: '#163566',
    swatchHex: '#1b3f78',
    metalness: 0.72,
    roughness: 0.24,
    clearcoat: 0.92,
  },
  {
    id: 'titan-grey',
    name: 'Titan Grey',
    hex: '#5d6573',
    swatchHex: '#646d7a',
    metalness: 0.74,
    roughness: 0.27,
    clearcoat: 0.88,
  },
  {
    id: 'fiery-red',
    name: 'Fiery Red',
    hex: '#b91c25',
    swatchHex: '#c81e28',
    metalness: 0.58,
    roughness: 0.25,
    clearcoat: 0.92,
  },
  {
    id: 'atlas-white',
    name: 'Atlas White',
    hex: '#edf1f7',
    swatchHex: '#f1f5f9',
    metalness: 0.18,
    roughness: 0.26,
    clearcoat: 0.88,
  },
  {
    id: 'abyss-black',
    name: 'Abyss Black',
    hex: '#191d26',
    swatchHex: '#1a1f29',
    metalness: 0.62,
    roughness: 0.22,
    clearcoat: 0.95,
  },
  {
    id: 'ranger-khaki',
    name: 'Ranger Khaki',
    hex: '#4f5a47',
    swatchHex: '#55614c',
    metalness: 0.45,
    roughness: 0.32,
    clearcoat: 0.8,
  },
];

export const CAMERA_PRESETS: CameraPreset[] = [
  {
    id: 'hero',
    label: 'Hero 3/4',
    position: [4.55, 1.85, 4.65],
    target: [0, 0.7, 0],
  },
  {
    id: 'side',
    label: 'Profile',
    position: [5.75, 1.25, 0.02],
    target: [0, 0.68, 0],
  },
  {
    id: 'front',
    label: 'Front',
    position: [0.02, 1.32, 5.25],
    target: [0, 0.68, 0],
  },
  {
    id: 'rear',
    label: 'Rear',
    position: [0.02, 1.42, -5.25],
    target: [0, 0.68, 0],
  },
];

export const DEFAULT_CAR_MODELS: Car3DSpec[] = [
  {
    id: 'hyundai-alcazar',
    displayName: 'Hyundai Alcazar',
    bodyStyle: 'suv-3row',
    tagline: '3-Row Executive SUV',
    length: 4.56,
    width: 1.82,
    height: 1.72,
    wheelRadius: 0.37,
    tireWidth: 0.23,
    groundClearance: 0.22,
    wheelbaseRatio: 0.61,
    hoodLengthRatio: 0.27,
    roofLengthRatio: 0.56,
    trunkLengthRatio: 0.06,
    shoulderHeightRatio: 0.61,
    cabinTaperTop: 0.82,
    hasRoofRails: true,
    hasPanoramicSunroof: true,
    hasConnectedLightBar: true,
    defaultPaintId: 'starry-night',
  },
  {
    id: 'hyundai-creta',
    displayName: 'Hyundai Creta',
    bodyStyle: 'suv-compact',
    tagline: 'Mid-Size Connected SUV',
    length: 4.33,
    width: 1.8,
    height: 1.65,
    wheelRadius: 0.36,
    tireWidth: 0.22,
    groundClearance: 0.21,
    wheelbaseRatio: 0.6,
    hoodLengthRatio: 0.28,
    roofLengthRatio: 0.49,
    trunkLengthRatio: 0.07,
    shoulderHeightRatio: 0.62,
    cabinTaperTop: 0.81,
    hasRoofRails: true,
    hasPanoramicSunroof: true,
    hasConnectedLightBar: true,
    defaultPaintId: 'titan-grey',
  },
  {
    id: 'hyundai-i20',
    displayName: 'Hyundai i20',
    bodyStyle: 'hatchback',
    tagline: 'Sporty Premium Hatchback',
    length: 4.02,
    width: 1.77,
    height: 1.5,
    wheelRadius: 0.32,
    tireWidth: 0.2,
    groundClearance: 0.16,
    wheelbaseRatio: 0.64,
    hoodLengthRatio: 0.25,
    roofLengthRatio: 0.51,
    trunkLengthRatio: 0.05,
    shoulderHeightRatio: 0.62,
    cabinTaperTop: 0.79,
    hasRoofRails: false,
    hasPanoramicSunroof: true,
    hasConnectedLightBar: false,
    defaultPaintId: 'fiery-red',
  },
  {
    id: 'hyundai-aura',
    displayName: 'Hyundai Aura',
    bodyStyle: 'sedan',
    tagline: 'Compact Urban Sedan',
    length: 4.08,
    width: 1.72,
    height: 1.51,
    wheelRadius: 0.31,
    tireWidth: 0.19,
    groundClearance: 0.16,
    wheelbaseRatio: 0.61,
    hoodLengthRatio: 0.26,
    roofLengthRatio: 0.39,
    trunkLengthRatio: 0.19,
    shoulderHeightRatio: 0.61,
    cabinTaperTop: 0.78,
    hasRoofRails: false,
    hasPanoramicSunroof: false,
    hasConnectedLightBar: false,
    defaultPaintId: 'atlas-white',
  },
];

export function getCar3DSpec(modelName: string): Car3DSpec {
  const normalized = modelName.trim().toLowerCase();

  const exact = DEFAULT_CAR_MODELS.find(
    (m) => m.displayName.toLowerCase() === normalized || normalized.includes(m.displayName.replace('Hyundai ', '').toLowerCase())
  );
  if (exact) return exact;

  if (normalized.includes('tucson') || normalized.includes('santa') || normalized.includes('palisade')) {
    return {
      ...DEFAULT_CAR_MODELS[0],
      id: `custom-${normalized.replace(/\s+/g, '-')}`,
      displayName: modelName.trim(),
      tagline: 'Flagship Hyundai SUV',
    };
  }

  if (normalized.includes('venue') || normalized.includes('exter') || normalized.includes('kona') || normalized.includes('ioniq')) {
    return {
      ...DEFAULT_CAR_MODELS[1],
      id: `custom-${normalized.replace(/\s+/g, '-')}`,
      displayName: modelName.trim(),
      tagline: 'Hyundai Crossover SUV',
      length: 4.18,
      height: 1.62,
    };
  }

  if (normalized.includes('verna') || normalized.includes('elantra') || normalized.includes('sonata')) {
    return {
      ...DEFAULT_CAR_MODELS[3],
      id: `custom-${normalized.replace(/\s+/g, '-')}`,
      displayName: modelName.trim(),
      tagline: 'Hyundai Fastback Sedan',
      length: 4.5,
      width: 1.78,
      hasConnectedLightBar: true,
      hasPanoramicSunroof: true,
      defaultPaintId: 'abyss-black',
    };
  }

  if (normalized.includes('nios') || normalized.includes('i10') || normalized.includes('hatch')) {
    return {
      ...DEFAULT_CAR_MODELS[2],
      id: `custom-${normalized.replace(/\s+/g, '-')}`,
      displayName: modelName.trim(),
      tagline: 'Hyundai Compact Hatchback',
      length: 3.85,
    };
  }

  return {
    ...DEFAULT_CAR_MODELS[1],
    id: `custom-${normalized.replace(/\s+/g, '-') || 'hyundai'}`,
    displayName: modelName.trim() || 'Hyundai Creta',
  };
}

export function getPaintOption(paintId?: string): HyundaiPaintOption {
  return HYUNDAI_PAINTS.find((p) => p.id === paintId) || HYUNDAI_PAINTS[0];
}

export function getWheelPositions(spec: Car3DSpec): Array<[number, number, number]> {
  const wheelbase = spec.length * spec.wheelbaseRatio;
  const frontZ = wheelbase * 0.51;
  const rearZ = -wheelbase * 0.49;
  const trackHalf = spec.width * 0.5 - spec.tireWidth * 0.36;
  const wheelY = spec.wheelRadius;
  return [
    [-trackHalf, wheelY, frontZ],
    [trackHalf, wheelY, frontZ],
    [-trackHalf, wheelY, rearZ],
    [trackHalf, wheelY, rearZ],
  ];
}
