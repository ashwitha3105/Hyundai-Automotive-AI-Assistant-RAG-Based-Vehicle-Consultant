import {
  getWheelPositions,
  type Car3DSpec,
  type HyundaiPaintOption,
} from '../../utils/car3dSpecs';

interface Vec3 {
  x: number;
  y: number;
  z: number;
}

interface ProjectedPoly {
  pts: Array<{ x: number; y: number }>;
  depth: number;
  fill: string;
  stroke?: string;
  lineWidth?: number;
}

function shadeHex(hex: string, factor: number): string {
  const clean = hex.replace('#', '');
  const r = Math.min(255, Math.max(0, Math.round(parseInt(clean.slice(0, 2), 16) * factor)));
  const g = Math.min(255, Math.max(0, Math.round(parseInt(clean.slice(2, 4), 16) * factor)));
  const b = Math.min(255, Math.max(0, Math.round(parseInt(clean.slice(4, 6), 16) * factor)));
  return `rgb(${r}, ${g}, ${b})`;
}

function rotatePoint(p: Vec3, yaw: number, pitch: number): Vec3 {
  const cosY = Math.cos(yaw);
  const sinY = Math.sin(yaw);
  const x1 = p.x * cosY - p.z * sinY;
  const z1 = p.x * sinY + p.z * cosY;

  const cosP = Math.cos(pitch);
  const sinP = Math.sin(pitch);
  const y2 = p.y * cosP - z1 * sinP;
  const z2 = p.y * sinP + z1 * cosP;

  return { x: x1, y: y2, z: z2 };
}

function projectPoint(
  p: Vec3,
  width: number,
  height: number,
  yaw: number,
  pitch: number,
  zoom: number
): { x: number; y: number; z: number } {
  const r = rotatePoint({ x: p.x, y: p.y - 0.65, z: p.z }, yaw, pitch);
  const camDist = 6.2 / zoom;
  const scale = (Math.min(width, height) * 0.78) / (camDist - r.z * 0.55);
  return {
    x: width * 0.5 + r.x * scale,
    y: height * 0.53 - r.y * scale,
    z: r.z,
  };
}

function addBoxFaces(
  polys: ProjectedPoly[],
  cx: number,
  cy: number,
  cz: number,
  sx: number,
  sy: number,
  sz: number,
  colors: { top: string; front: string; rear: string; side: string; bottom?: string },
  width: number,
  height: number,
  yaw: number,
  pitch: number,
  zoom: number
) {
  const hx = sx * 0.5;
  const hy = sy * 0.5;
  const hz = sz * 0.5;

  const verts: Vec3[] = [
    { x: cx - hx, y: cy - hy, z: cz - hz }, // 0: L B Rear
    { x: cx + hx, y: cy - hy, z: cz - hz }, // 1: R B Rear
    { x: cx + hx, y: cy + hy, z: cz - hz }, // 2: R T Rear
    { x: cx - hx, y: cy + hy, z: cz - hz }, // 3: L T Rear
    { x: cx - hx, y: cy - hy, z: cz + hz }, // 4: L B Front
    { x: cx + hx, y: cy - hy, z: cz + hz }, // 5: R B Front
    { x: cx + hx, y: cy + hy, z: cz + hz }, // 6: R T Front
    { x: cx - hx, y: cy + hy, z: cz + hz }, // 7: L T Front
  ];

  const projected = verts.map((v) => projectPoint(v, width, height, yaw, pitch, zoom));
  const faces: Array<{ idx: [number, number, number, number]; fill: string }> = [
    { idx: [3, 2, 6, 7], fill: colors.top },
    { idx: [4, 5, 6, 7], fill: colors.front },
    { idx: [0, 1, 2, 3], fill: colors.rear },
    { idx: [0, 3, 7, 4], fill: colors.side },
    { idx: [1, 2, 6, 5], fill: colors.side },
  ];

  for (const f of faces) {
    const pts = f.idx.map((i) => projected[i]);
    const depth = pts.reduce((acc, p) => acc + p.z, 0) / pts.length;
    polys.push({
      pts: pts.map((p) => ({ x: p.x, y: p.y })),
      depth,
      fill: f.fill,
      stroke: 'rgba(255,255,255,0.08)',
      lineWidth: 0.75,
    });
  }
}

export function renderCarShowroom2D(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  spec: Car3DSpec,
  paint: HyundaiPaintOption,
  yaw: number,
  pitch: number,
  zoom: number
) {
  // Deep showroom background gradient
  const bg = ctx.createRadialGradient(
    width * 0.5,
    height * 0.56,
    20,
    width * 0.5,
    height * 0.56,
    Math.max(width, height) * 0.75
  );
  bg.addColorStop(0, '#182b47');
  bg.addColorStop(0.5, '#0c182c');
  bg.addColorStop(1, '#081120');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, width, height);

  // Turntable glowing plinth ring
  const ringPts: Array<{ x: number; y: number }> = [];
  const segs = 48;
  for (let i = 0; i < segs; i++) {
    const a = (i / segs) * Math.PI * 2;
    const pt = projectPoint(
      { x: Math.cos(a) * 2.85, y: 0, z: Math.sin(a) * 2.85 },
      width,
      height,
      yaw,
      pitch,
      zoom
    );
    ringPts.push({ x: pt.x, y: pt.y });
  }
  ctx.beginPath();
  ringPts.forEach((p, idx) => (idx === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
  ctx.closePath();
  ctx.fillStyle = 'rgba(15, 25, 43, 0.9)';
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = 'rgba(56, 189, 248, 0.75)';
  ctx.stroke();

  const polys: ProjectedPoly[] = [];
  const basePaint = paint.hex;
  const paintTop = shadeHex(basePaint, 1.2);
  const paintFront = shadeHex(basePaint, 0.95);
  const paintSide = shadeHex(basePaint, 0.78);
  const paintRear = shadeHex(basePaint, 0.68);

  const gc = spec.groundClearance;
  const shoulderY = spec.height * spec.shoulderHeightRatio;
  const lowerH = shoulderY - gc;

  // Lower body shell
  addBoxFaces(
    polys,
    0,
    gc + lowerH * 0.5,
    0,
    spec.width * 0.96,
    lowerH,
    spec.length * 0.96,
    { top: paintTop, front: paintFront, rear: paintRear, side: paintSide },
    width,
    height,
    yaw,
    pitch,
    zoom
  );

  // Upper glass greenhouse + roof cap
  const cabinH = spec.height - shoulderY;
  const cabinLen = spec.length * (spec.roofLengthRatio + 0.14);
  const cabinZ = -spec.length * 0.06;
  addBoxFaces(
    polys,
    0,
    shoulderY + cabinH * 0.48,
    cabinZ,
    spec.width * spec.cabinTaperTop * 0.92,
    cabinH * 0.92,
    cabinLen,
    {
      top: paintTop,
      front: '#111d30',
      rear: '#0f1929',
      side: '#101b2c',
    },
    width,
    height,
    yaw,
    pitch,
    zoom
  );

  // Front parametric grille + Horizon DRL light bar
  const halfLen = spec.length * 0.48;
  addBoxFaces(
    polys,
    0,
    gc + lowerH * 0.36,
    halfLen + 0.02,
    spec.width * 0.56,
    lowerH * 0.48,
    0.04,
    { top: '#1a202c', front: '#222b3a', rear: '#11161f', side: '#151b26' },
    width,
    height,
    yaw,
    pitch,
    zoom
  );
  addBoxFaces(
    polys,
    0,
    gc + lowerH * 0.74,
    halfLen + 0.025,
    spec.width * (spec.hasConnectedLightBar ? 0.84 : 0.72),
    0.045,
    0.04,
    { top: '#e0f4ff', front: '#f0f9ff', rear: '#bae6fd', side: '#bae6fd' },
    width,
    height,
    yaw,
    pitch,
    zoom
  );

  // Rear LED tail-lamp bar
  addBoxFaces(
    polys,
    0,
    shoulderY - 0.08,
    -halfLen - 0.02,
    spec.width * 0.82,
    0.06,
    0.04,
    { top: '#fb7185', front: '#f43f5e', rear: '#ff2340', side: '#e11d48' },
    width,
    height,
    yaw,
    pitch,
    zoom
  );

  // 4 Grounded Wheels
  for (const [wx, wy, wz] of getWheelPositions(spec)) {
    addBoxFaces(
      polys,
      wx,
      wy,
      wz,
      spec.tireWidth,
      spec.wheelRadius * 1.9,
      spec.wheelRadius * 1.9,
      { top: '#181c24', front: '#151820', rear: '#14171d', side: '#cbd5e1' },
      width,
      height,
      yaw,
      pitch,
      zoom
    );
  }

  // Painter's algorithm sort back-to-front
  polys.sort((a, b) => a.depth - b.depth);
  for (const poly of polys) {
    ctx.beginPath();
    poly.pts.forEach((pt, idx) => (idx === 0 ? ctx.moveTo(pt.x, pt.y) : ctx.lineTo(pt.x, pt.y)));
    ctx.closePath();
    ctx.fillStyle = poly.fill;
    ctx.fill();
    if (poly.stroke) {
      ctx.strokeStyle = poly.stroke;
      ctx.lineWidth = poly.lineWidth || 1;
      ctx.stroke();
    }
  }
}
