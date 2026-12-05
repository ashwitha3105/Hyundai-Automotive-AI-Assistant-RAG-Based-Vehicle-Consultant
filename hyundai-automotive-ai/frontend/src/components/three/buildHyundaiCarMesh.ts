import * as THREE from 'three';
import type { Car3DSpec, HyundaiPaintOption } from '../../utils/car3dSpecs';

export interface BuiltCarHandle {
  carGroup: THREE.Group;
  turntableGroup: THREE.Group;
  paintMaterials: THREE.MeshPhysicalMaterial[];
  dispose: () => void;
}

function createContactShadowTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    const grad = ctx.createRadialGradient(128, 256, 20, 128, 256, 124);
    grad.addColorStop(0, 'rgba(2, 6, 14, 0.9)');
    grad.addColorStop(0.55, 'rgba(2, 6, 14, 0.5)');
    grad.addColorStop(1, 'rgba(2, 6, 14, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createStageFloorTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createRadialGradient(256, 256, 20, 256, 256, 252);
    grad.addColorStop(0, '#1a2f4f');
    grad.addColorStop(0.45, '#0f1d34');
    grad.addColorStop(1, '#081120');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 512, 512);

    ctx.strokeStyle = 'rgba(148, 185, 235, 0.09)';
    ctx.lineWidth = 1.5;
    for (let r = 80; r <= 220; r += 46) {
      ctx.beginPath();
      ctx.arc(256, 256, r, 0, Math.PI * 2);
      ctx.stroke();
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function buildWheelGroup(
  radius: number,
  tireWidth: number,
  track: {
    tireMat: THREE.MeshStandardMaterial;
    alloyMat: THREE.MeshStandardMaterial;
    darkTrimMat: THREE.MeshStandardMaterial;
    caliperMat: THREE.MeshStandardMaterial;
  },
  isLeftSide: boolean
): THREE.Group {
  const wheel = new THREE.Group();

  const tireGeo = new THREE.CylinderGeometry(radius, radius, tireWidth, 28);
  tireGeo.rotateZ(Math.PI / 2);
  const tireMesh = new THREE.Mesh(tireGeo, track.tireMat);
  tireMesh.castShadow = true;
  tireMesh.receiveShadow = true;
  wheel.add(tireMesh);

  const sidewallGeo = new THREE.TorusGeometry(radius * 0.84, radius * 0.14, 10, 28);
  sidewallGeo.rotateY(Math.PI / 2);
  const outerSidewall = new THREE.Mesh(sidewallGeo, track.tireMat);
  outerSidewall.position.x = (isLeftSide ? -1 : 1) * (tireWidth * 0.34);
  wheel.add(outerSidewall);

  const barrelRadius = radius * 0.67;
  const barrelGeo = new THREE.CylinderGeometry(barrelRadius, barrelRadius, tireWidth * 0.88, 24);
  barrelGeo.rotateZ(Math.PI / 2);
  const barrel = new THREE.Mesh(barrelGeo, track.darkTrimMat);
  wheel.add(barrel);

  const caliperGeo = new THREE.BoxGeometry(tireWidth * 0.3, radius * 0.24, radius * 0.16);
  const caliper = new THREE.Mesh(caliperGeo, track.caliperMat);
  caliper.position.set((isLeftSide ? -1 : 1) * (tireWidth * 0.12), radius * 0.22, -radius * 0.22);
  wheel.add(caliper);

  const faceX = (isLeftSide ? -1 : 1) * (tireWidth * 0.45);
  const lipGeo = new THREE.TorusGeometry(barrelRadius * 0.96, 0.015, 8, 28);
  lipGeo.rotateY(Math.PI / 2);
  const lip = new THREE.Mesh(lipGeo, track.alloyMat);
  lip.position.x = faceX;
  wheel.add(lip);

  const spokeCount = 5;
  for (let i = 0; i < spokeCount; i++) {
    const angle = (i / spokeCount) * Math.PI * 2;
    const spokePair = new THREE.Group();
    spokePair.rotation.x = angle;

    for (const offset of [-0.022, 0.022]) {
      const spokeGeo = new THREE.BoxGeometry(0.022, barrelRadius * 0.88, 0.024);
      const spoke = new THREE.Mesh(spokeGeo, track.alloyMat);
      spoke.position.set(faceX, barrelRadius * 0.44, offset);
      spokePair.add(spoke);
    }
    wheel.add(spokePair);
  }

  const hubGeo = new THREE.CylinderGeometry(radius * 0.15, radius * 0.17, 0.034, 16);
  hubGeo.rotateZ(Math.PI / 2);
  const hub = new THREE.Mesh(hubGeo, track.alloyMat);
  hub.position.x = faceX;
  wheel.add(hub);

  return wheel;
}

const BODY_BEVEL_SIZE = 0.06;
const BODY_BEVEL_THICKNESS = 0.08;

function createLowerBodyGeometry(spec: Car3DSpec): THREE.ExtrudeGeometry {
  const halfLen = spec.length * 0.5;
  const gc = spec.groundClearance;
  const shoulderY = spec.height * spec.shoulderHeightRatio;
  const hoodY = gc + (shoulderY - gc) * 0.7;
  const noseStart = halfLen * (1 - spec.hoodLengthRatio * 2);
  const rearDeckEnd = -halfLen + spec.length * (spec.trunkLengthRatio + 0.08);

  const shape = new THREE.Shape();
  shape.moveTo(halfLen - 0.12, gc + 0.04);
  shape.quadraticCurveTo(halfLen - 0.02, gc + 0.16, halfLen - 0.07, hoodY - 0.05);
  shape.quadraticCurveTo(halfLen - spec.length * 0.14, hoodY + 0.05, noseStart, shoulderY);
  shape.lineTo(rearDeckEnd, shoulderY + 0.015);

  if (spec.bodyStyle === 'sedan') {
    shape.lineTo(-halfLen + 0.14, shoulderY - 0.03);
    shape.quadraticCurveTo(-halfLen + 0.02, shoulderY - 0.14, -halfLen + 0.04, gc + 0.16);
  } else {
    shape.lineTo(-halfLen + 0.1, shoulderY - 0.02);
    shape.quadraticCurveTo(-halfLen + 0.01, shoulderY * 0.68, -halfLen + 0.08, gc + 0.14);
  }

  shape.lineTo(-halfLen + 0.16, gc);
  shape.lineTo(halfLen - 0.16, gc);
  shape.closePath();

  const extrudeWidth = spec.width - BODY_BEVEL_THICKNESS * 2 - 0.04;
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: extrudeWidth,
    bevelEnabled: true,
    bevelSegments: 4,
    steps: 1,
    bevelSize: BODY_BEVEL_SIZE,
    bevelThickness: BODY_BEVEL_THICKNESS,
  });
  geo.translate(0, 0, -extrudeWidth * 0.5);
  geo.rotateY(-Math.PI / 2);
  geo.computeVertexNormals();
  return geo;
}

function createGreenhouseGeometry(
  spec: Car3DSpec,
  widthRatio: number,
  heightScale = 1,
  zInset = 0
): THREE.ExtrudeGeometry {
  const halfLen = spec.length * 0.5;
  const shoulderY = spec.height * spec.shoulderHeightRatio - 0.01;
  const roofY = shoulderY + (spec.height - shoulderY) * heightScale;

  const cowlZ = halfLen * (1 - spec.hoodLengthRatio * 1.98) - zInset;
  const roofFrontZ = cowlZ - spec.length * 0.16;
  const roofRearZ = roofFrontZ - spec.length * spec.roofLengthRatio;
  const cPillarZ =
    (spec.bodyStyle === 'sedan'
      ? roofRearZ - spec.length * 0.15
      : spec.bodyStyle === 'hatchback'
      ? -halfLen + 0.21
      : -halfLen + 0.18) + zInset;

  const shape = new THREE.Shape();
  shape.moveTo(cowlZ, shoulderY);
  shape.quadraticCurveTo(cowlZ - 0.13, (shoulderY + roofY) * 0.56, roofFrontZ, roofY);
  shape.quadraticCurveTo((roofFrontZ + roofRearZ) * 0.5, roofY + 0.03, roofRearZ, roofY - 0.015);
  shape.quadraticCurveTo((roofRearZ + cPillarZ) * 0.5, (roofY + shoulderY) * 0.56, cPillarZ, shoulderY);
  shape.closePath();

  const depth = spec.width * widthRatio - 0.08;
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: true,
    bevelSegments: 3,
    steps: 1,
    bevelSize: 0.03,
    bevelThickness: 0.04,
  });
  geo.translate(0, 0, -depth * 0.5);
  geo.rotateY(-Math.PI / 2);
  geo.computeVertexNormals();
  return geo;
}

export function buildHyundaiCarMesh(
  spec: Car3DSpec,
  paint: HyundaiPaintOption,
  isSoftwareGl: boolean
): BuiltCarHandle {
  const carGroup = new THREE.Group();
  const turntableGroup = new THREE.Group();
  const disposables: Array<{ dispose: () => void }> = [];

  const track = <T extends { dispose: () => void }>(item: T): T => {
    disposables.push(item);
    return item;
  };

  const bodyPaintMat = track(
    new THREE.MeshPhysicalMaterial({
      color: new THREE.Color(paint.hex),
      metalness: paint.metalness,
      roughness: paint.roughness,
      clearcoat: paint.clearcoat,
      clearcoatRoughness: 0.1,
      envMapIntensity: 1.35,
    })
  );

  const glassMat = track(
    isSoftwareGl
      ? new THREE.MeshStandardMaterial({
          color: '#0a1220',
          metalness: 0.45,
          roughness: 0.1,
          transparent: true,
          opacity: 0.86,
        })
      : new THREE.MeshPhysicalMaterial({
          color: '#0b1424',
          metalness: 0.18,
          roughness: 0.05,
          clearcoat: 1.0,
          transparent: true,
          opacity: 0.88,
          envMapIntensity: 1.6,
        })
  );

  const glossBlackMat = track(
    new THREE.MeshStandardMaterial({
      color: '#11161f',
      metalness: 0.45,
      roughness: 0.22,
    })
  );

  const matteCladdingMat = track(
    new THREE.MeshStandardMaterial({
      color: '#1d222c',
      metalness: 0.1,
      roughness: 0.78,
    })
  );

  const satinChromeMat = track(
    new THREE.MeshStandardMaterial({
      color: '#dbe3ee',
      metalness: 0.88,
      roughness: 0.2,
    })
  );

  const drlEmissiveMat = track(
    new THREE.MeshStandardMaterial({
      color: '#f5fbff',
      emissive: '#cceaff',
      emissiveIntensity: 2.1,
      roughness: 0.12,
    })
  );

  const tailLampMat = track(
    new THREE.MeshStandardMaterial({
      color: '#e11d38',
      emissive: '#ff1f3d',
      emissiveIntensity: 1.9,
      roughness: 0.18,
    })
  );

  const tireMat = track(
    new THREE.MeshStandardMaterial({
      color: '#14171c',
      metalness: 0.05,
      roughness: 0.88,
    })
  );

  const alloyMat = track(
    new THREE.MeshStandardMaterial({
      color: '#e5ecf5',
      metalness: 0.92,
      roughness: 0.16,
    })
  );

  const caliperMat = track(
    new THREE.MeshStandardMaterial({
      color: '#dc2626',
      metalness: 0.35,
      roughness: 0.35,
    })
  );

  // 1. Lower Sculpted Chassis Body + Hood Power Dome
  const lowerGeo = track(createLowerBodyGeometry(spec));
  const lowerBody = new THREE.Mesh(lowerGeo, bodyPaintMat);
  lowerBody.castShadow = true;
  lowerBody.receiveShadow = true;
  carGroup.add(lowerBody);

  const halfLen = spec.length * 0.5;
  const shoulderY = spec.height * spec.shoulderHeightRatio;
  const hoodY = spec.groundClearance + (shoulderY - spec.groundClearance) * 0.7;

  // Hood sculpted power dome ridge for crisp light reflections
  const hoodLen = spec.length * spec.hoodLengthRatio * 0.72;
  const cowlZ = halfLen * (1 - spec.hoodLengthRatio * 1.98);
  const hoodDome = new THREE.Mesh(
    track(new THREE.BoxGeometry(spec.width * 0.56, 0.055, hoodLen)),
    bodyPaintMat
  );
  hoodDome.position.set(0, (hoodY + shoulderY) * 0.5 + 0.03, cowlZ + hoodLen * 0.48);
  hoodDome.rotation.x = 0.09;
  carGroup.add(hoodDome);

  // 2. Cabin Glass Greenhouse + Painted Roof Shell + Window Beltline
  const glassGeo = track(createGreenhouseGeometry(spec, spec.cabinTaperTop * 0.88, 0.96, 0.01));
  const glassCabin = new THREE.Mesh(glassGeo, glassMat);
  glassCabin.castShadow = true;
  carGroup.add(glassCabin);

  // Thin painted roof crown only on upper roof section so dark side glass wraps visibly!
  const roofFrontZ = cowlZ - spec.length * 0.16;
  const roofRearZ = roofFrontZ - spec.length * spec.roofLengthRatio;
  const roofLen = Math.max(0.6, roofFrontZ - roofRearZ - 0.06);
  const roofCenterZ = (roofFrontZ + roofRearZ) * 0.5;
  const roofPanel = new THREE.Mesh(
    track(new THREE.BoxGeometry(spec.width * spec.cabinTaperTop * 0.74, 0.05, roofLen)),
    bodyPaintMat
  );
  roofPanel.position.set(0, spec.height + 0.005, roofCenterZ);
  carGroup.add(roofPanel);

  // Satin beltline trim bounded strictly within cabin window span
  const cPillarZ =
    spec.bodyStyle === 'sedan'
      ? roofRearZ - spec.length * 0.15
      : spec.bodyStyle === 'hatchback'
      ? -halfLen + 0.21
      : -halfLen + 0.18;
  const sillLen = Math.max(0.8, cowlZ - cPillarZ - 0.16);
  const sillCenterZ = (cowlZ + cPillarZ) * 0.5;
  const sillGeo = track(new THREE.BoxGeometry(0.024, 0.022, sillLen));
  for (const side of [-1, 1]) {
    const sill = new THREE.Mesh(sillGeo, satinChromeMat);
    sill.position.set(side * (spec.width * 0.455), shoulderY + 0.035, sillCenterZ);
    carGroup.add(sill);
  }

  // Gloss Black B-Pillar strut on side windows
  const pillarHeight = (spec.height - shoulderY) * 0.84;
  const bPillarGeo = track(new THREE.BoxGeometry(0.028, pillarHeight, 0.085));
  for (const side of [-1, 1]) {
    const bPillar = new THREE.Mesh(bPillarGeo, glossBlackMat);
    bPillar.position.set(side * (spec.width * spec.cabinTaperTop * 0.435), shoulderY + pillarHeight * 0.52, roofCenterZ + 0.1);
    carGroup.add(bPillar);
  }

  // Panoramic Sunroof Gloss Insert
  if (spec.hasPanoramicSunroof) {
    const sunroofLen = spec.length * spec.roofLengthRatio * 0.72;
    const sunroof = new THREE.Mesh(
      track(new THREE.BoxGeometry(spec.width * 0.48, 0.032, sunroofLen)),
      glossBlackMat
    );
    sunroof.position.set(0, spec.height + 0.02, roofCenterZ);
    carGroup.add(sunroof);
  }

  // Brushed Aluminum Roof Rails (SUVs)
  if (spec.hasRoofRails) {
    const railLen = spec.length * spec.roofLengthRatio * 0.86;
    const railGeo = track(new THREE.BoxGeometry(0.042, 0.044, railLen));
    for (const side of [-1, 1]) {
      const rail = new THREE.Mesh(railGeo, satinChromeMat);
      rail.position.set(side * spec.width * 0.34, spec.height + 0.034, roofCenterZ);
      carGroup.add(rail);
    }
  }

  // 3. Lower Rocker Cladding, Side Door Garnish, Door Handles & Wheel Arches
  const rocker = new THREE.Mesh(
    track(new THREE.BoxGeometry(spec.width + 0.02, 0.085, spec.length * 0.54)),
    matteCladdingMat
  );
  rocker.position.set(0, spec.groundClearance + 0.028, 0);
  carGroup.add(rocker);

  // Satin lower door trim + flush door handles
  const doorTrimGeo = track(new THREE.BoxGeometry(0.024, 0.036, spec.length * 0.36));
  const handleGeo = track(new THREE.BoxGeometry(0.034, 0.028, 0.15));
  for (const side of [-1, 1]) {
    const trim = new THREE.Mesh(doorTrimGeo, satinChromeMat);
    trim.position.set(side * (spec.width * 0.495), spec.groundClearance + 0.13, 0);
    carGroup.add(trim);

    for (const handleZ of [0.35, -0.45]) {
      const handle = new THREE.Mesh(handleGeo, satinChromeMat);
      handle.position.set(side * (spec.width * 0.495), shoulderY - 0.12, handleZ);
      carGroup.add(handle);
    }
  }

  // Wheel Arch Guards + 4 Multi-Part Wheels grounded at y = 0
  const wheelbase = spec.length * spec.wheelbaseRatio;
  const frontZ = wheelbase * 0.51;
  const rearZ = -wheelbase * 0.49;
  const trackHalf = spec.width * 0.5 - spec.tireWidth * 0.3;

  const wheelCoords: Array<{ x: number; z: number; left: boolean }> = [
    { x: -trackHalf, z: frontZ, left: true },
    { x: trackHalf, z: frontZ, left: false },
    { x: -trackHalf, z: rearZ, left: true },
    { x: trackHalf, z: rearZ, left: false },
  ];

  const archRadius = spec.wheelRadius + 0.065;
  const archGeo = track(
    new THREE.TorusGeometry(archRadius, 0.052, 8, 24, Math.PI * 1.08)
  );
  archGeo.rotateY(Math.PI / 2);

  // Inner wheel-well backing strictly behind the inner tire shoulder so alloy wheel face stays 100% visible
  const wellBackingGeo = track(
    new THREE.CylinderGeometry(spec.wheelRadius + 0.035, spec.wheelRadius + 0.035, spec.tireWidth * 0.55, 20)
  );
  wellBackingGeo.rotateZ(Math.PI / 2);

  for (const w of wheelCoords) {
    const wheelGroup = buildWheelGroup(
      spec.wheelRadius,
      spec.tireWidth,
      { tireMat, alloyMat, darkTrimMat: matteCladdingMat, caliperMat },
      w.left
    );
    wheelGroup.position.set(w.x, spec.wheelRadius, w.z);
    carGroup.add(wheelGroup);

    const arch = new THREE.Mesh(archGeo, matteCladdingMat);
    arch.position.set(w.left ? -spec.width * 0.49 : spec.width * 0.49, spec.wheelRadius, w.z);
    arch.rotation.x = -Math.PI * 0.04;
    carGroup.add(arch);

    const backing = new THREE.Mesh(wellBackingGeo, glossBlackMat);
    backing.position.set(
      w.left ? w.x + spec.tireWidth * 0.42 : w.x - spec.tireWidth * 0.42,
      spec.wheelRadius,
      w.z
    );
    carGroup.add(backing);
  }

  // 4. Side Mirrors
  const mirrorZ = cowlZ - 0.16;
  const mirrorGeo = track(new THREE.BoxGeometry(0.18, 0.095, 0.18));
  for (const side of [-1, 1]) {
    const mirror = new THREE.Mesh(mirrorGeo, bodyPaintMat);
    mirror.position.set(side * (spec.width * 0.5 + 0.065), shoulderY + 0.06, mirrorZ);
    carGroup.add(mirror);
  }

  // 5. Front Parametric Grille, Hyundai Horizon LED DRL Bar, Headlamps & Skid Plate
  // Positioned cleanly PROUD of the extruded bevel front face!
  const frontNoseZ = halfLen - 0.02 + BODY_BEVEL_SIZE - 0.015;
  const grilleWidth = spec.width * 0.56;
  const grilleHeight = (hoodY - spec.groundClearance) * 0.58;
  const grilleY = spec.groundClearance + grilleHeight * 0.68;

  const grilleFrame = new THREE.Mesh(
    track(new THREE.BoxGeometry(grilleWidth, grilleHeight, 0.07)),
    glossBlackMat
  );
  grilleFrame.position.set(0, grilleY, frontNoseZ);
  carGroup.add(grilleFrame);

  for (let i = -2; i <= 2; i++) {
    const slat = new THREE.Mesh(
      track(new THREE.BoxGeometry(grilleWidth * 0.92, 0.018, 0.082)),
      satinChromeMat
    );
    slat.position.set(0, grilleY + i * (grilleHeight * 0.16), frontNoseZ + 0.006);
    carGroup.add(slat);
  }

  // Front satin Hyundai emblem plate
  const emblem = new THREE.Mesh(
    track(new THREE.BoxGeometry(0.18, 0.075, 0.04)),
    satinChromeMat
  );
  emblem.position.set(0, hoodY + 0.02, frontNoseZ - 0.03);
  carGroup.add(emblem);

  // Front Horizon LED Light Bar or Twin DRL Signatures
  if (spec.hasConnectedLightBar) {
    const bar = new THREE.Mesh(
      track(new THREE.BoxGeometry(spec.width * 0.84, 0.04, 0.07)),
      drlEmissiveMat
    );
    bar.position.set(0, hoodY - 0.045, frontNoseZ);
    carGroup.add(bar);
  } else {
    const drlGeo = track(new THREE.BoxGeometry(spec.width * 0.24, 0.038, 0.075));
    for (const side of [-1, 1]) {
      const drl = new THREE.Mesh(drlGeo, drlEmissiveMat);
      drl.position.set(side * spec.width * 0.34, hoodY - 0.055, frontNoseZ);
      carGroup.add(drl);
    }
  }

  // Lower Quad / Projector Headlamps inside dark housings
  const lampBezelGeo = track(new THREE.BoxGeometry(0.26, 0.13, 0.065));
  const lampGeo = track(new THREE.BoxGeometry(0.21, 0.085, 0.076));
  for (const side of [-1, 1]) {
    const bezel = new THREE.Mesh(lampBezelGeo, glossBlackMat);
    bezel.position.set(side * spec.width * 0.37, grilleY + 0.04, frontNoseZ - 0.005);
    carGroup.add(bezel);

    const lamp = new THREE.Mesh(lampGeo, drlEmissiveMat);
    lamp.position.set(side * spec.width * 0.37, grilleY + 0.04, frontNoseZ + 0.008);
    carGroup.add(lamp);
  }

  // Front Satin Skid Plate
  const frontSkid = new THREE.Mesh(
    track(new THREE.BoxGeometry(spec.width * 0.58, 0.065, 0.11)),
    satinChromeMat
  );
  frontSkid.position.set(0, spec.groundClearance + 0.025, frontNoseZ - 0.02);
  carGroup.add(frontSkid);

  // 6. Rear Connected LED Tail-Lamp Bar & Diffuser (PROUD of rear bumper bevel!)
  const rearNoseZ = -(halfLen - 0.01 + BODY_BEVEL_SIZE - 0.015);
  const tailY = shoulderY - 0.07;

  if (spec.hasConnectedLightBar || spec.bodyStyle === 'suv-3row' || spec.bodyStyle === 'suv-compact') {
    const tailBar = new THREE.Mesh(
      track(new THREE.BoxGeometry(spec.width * 0.84, 0.046, 0.07)),
      tailLampMat
    );
    tailBar.position.set(0, tailY, rearNoseZ);
    carGroup.add(tailBar);
  }
  const tailWingGeo = track(new THREE.BoxGeometry(0.24, 0.1, 0.08));
  for (const side of [-1, 1]) {
    const wing = new THREE.Mesh(tailWingGeo, tailLampMat);
    wing.position.set(side * spec.width * 0.35, tailY, rearNoseZ);
    carGroup.add(wing);
  }

  const rearSkid = new THREE.Mesh(
    track(new THREE.BoxGeometry(spec.width * 0.6, 0.078, 0.1)),
    satinChromeMat
  );
  rearSkid.position.set(0, spec.groundClearance + 0.028, rearNoseZ + 0.02);
  carGroup.add(rearSkid);

  // 7. Showroom Turntable Plinth + Contact Shadow + Stage Floor
  const plinthMat = track(
    new THREE.MeshStandardMaterial({
      color: '#111a2b',
      metalness: 0.45,
      roughness: 0.42,
    })
  );
  const plinth = new THREE.Mesh(track(new THREE.CylinderGeometry(2.85, 2.95, 0.06, 64)), plinthMat);
  plinth.position.y = -0.03;
  plinth.receiveShadow = true;
  turntableGroup.add(plinth);

  const accentRingMat = track(
    new THREE.MeshStandardMaterial({
      color: '#38bdf8',
      emissive: '#0ea5e9',
      emissiveIntensity: 0.9,
      roughness: 0.25,
    })
  );
  const accentRingGeo = track(new THREE.TorusGeometry(2.85, 0.016, 10, 64));
  accentRingGeo.rotateX(Math.PI / 2);
  const accentRing = new THREE.Mesh(accentRingGeo, accentRingMat);
  accentRing.position.y = 0.002;
  turntableGroup.add(accentRing);

  const shadowTex = track(createContactShadowTexture());
  const shadowPlaneGeo = track(new THREE.PlaneGeometry(spec.width * 1.48, spec.length * 1.24));
  shadowPlaneGeo.rotateX(-Math.PI / 2);
  const shadowPlane = new THREE.Mesh(
    shadowPlaneGeo,
    track(
      new THREE.MeshBasicMaterial({
        map: shadowTex,
        transparent: true,
        depthWrite: false,
        opacity: 0.85,
      })
    )
  );
  shadowPlane.position.y = 0.02;
  carGroup.add(shadowPlane);

  const floorTex = track(createStageFloorTexture());
  const floorGeo = track(new THREE.CircleGeometry(14, 64));
  floorGeo.rotateX(-Math.PI / 2);
  const floor = new THREE.Mesh(
    floorGeo,
    track(
      new THREE.MeshStandardMaterial({
        map: floorTex,
        roughness: 0.72,
        metalness: 0.15,
      })
    )
  );
  floor.position.y = -0.062;
  floor.receiveShadow = true;
  turntableGroup.add(floor);

  turntableGroup.add(carGroup);

  return {
    carGroup,
    turntableGroup,
    paintMaterials: [bodyPaintMat],
    dispose: () => {
      for (const item of disposables) {
        item.dispose();
      }
    },
  };
}
