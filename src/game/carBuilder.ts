import * as THREE from 'three';
import {
  createCarbonFiberTexture,
  createCashBadgeTexture,
  createLspdDoorTexture,
  createSoftGlowTexture,
  createStarFamqHoodTexture,
  createStarFamqPlateTexture,
  createStarFamqRoofSpoilerTexture,
} from './textures';

export interface PlayerCarRig {
  group: THREE.Group;
  bodyTiltGroup: THREE.Group;
  frontLeftPivot: THREE.Group;
  frontRightPivot: THREE.Group;
  wheelMeshes: THREE.Object3D[];
  underglowMesh: THREE.Mesh;
  underglowMat: THREE.MeshBasicMaterial;
  underglowLight: THREE.PointLight;
  neonTubeMat: THREE.MeshBasicMaterial;
  neonAccentMat: THREE.MeshStandardMaterial;
  nitroFlames: THREE.Mesh[];
  headlightSpots: THREE.SpotLight[];
  taillightMat: THREE.MeshStandardMaterial;
  trimMat: THREE.MeshStandardMaterial;
}

export interface PoliceRig {
  group: THREE.Group;
  redLight: THREE.Mesh;
  blueLight: THREE.Mesh;
  redMat: THREE.MeshStandardMaterial;
  blueMat: THREE.MeshStandardMaterial;
  wheels: THREE.Object3D[];
}

function createF90BodyGeometry(): THREE.ExtrudeGeometry {
  // BMW M5 F90 crisp 3-box performance sedan side silhouette (front at -X -> rotated to -Z)
  const shape = new THREE.Shape();
  shape.moveTo(-2.22, 0.24);
  shape.lineTo(-2.28, 0.42);
  shape.lineTo(-2.22, 0.68); // aggressive upright BMW M5 nose
  shape.bezierCurveTo(-1.85, 0.77, -1.35, 0.81, -0.84, 0.84); // sculpted long hood
  shape.bezierCurveTo(-0.56, 1.06, -0.34, 1.27, -0.05, 1.29); // steep A-pillar
  shape.bezierCurveTo(0.38, 1.31, 0.76, 1.28, 1.04, 1.22); // M carbon roofline
  shape.bezierCurveTo(1.24, 1.08, 1.42, 0.94, 1.56, 0.9); // Hofmeister C-pillar drop
  shape.lineTo(2.1, 0.87); // crisp rear trunk deck
  shape.lineTo(2.16, 0.92); // subtle trunk lip kick
  shape.lineTo(2.22, 0.48);
  shape.lineTo(2.06, 0.22);
  shape.lineTo(-2.12, 0.22);
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 1.74,
    bevelEnabled: true,
    bevelThickness: 0.11,
    bevelSize: 0.075,
    bevelSegments: 5,
    curveSegments: 18,
  });

  geo.center();
  geo.rotateY(-Math.PI / 2);
  geo.computeBoundingBox();
  if (geo.boundingBox) {
    geo.translate(0, 0.22 - geo.boundingBox.min.y, 0);
  }
  geo.computeVertexNormals();
  return geo;
}

function createF90CabinGeometry(): THREE.ExtrudeGeometry {
  const shape = new THREE.Shape();
  shape.moveTo(-0.82, 0.82);
  shape.bezierCurveTo(-0.52, 1.08, -0.3, 1.26, -0.04, 1.28);
  shape.bezierCurveTo(0.4, 1.29, 0.76, 1.26, 1.02, 1.2);
  shape.bezierCurveTo(1.24, 1.05, 1.4, 0.91, 1.52, 0.84);
  shape.lineTo(1.25, 0.8);
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 1.4,
    bevelEnabled: true,
    bevelThickness: 0.06,
    bevelSize: 0.04,
    bevelSegments: 4,
    curveSegments: 14,
  });
  geo.center();
  geo.rotateY(-Math.PI / 2);
  geo.translate(0, 1.04, 0.18);
  geo.computeVertexNormals();
  return geo;
}

function createCurvedSportsBodyGeometry(): THREE.ExtrudeGeometry {
  const shape = new THREE.Shape();
  shape.moveTo(-2.12, 0.24);
  shape.lineTo(-2.18, 0.36);
  shape.bezierCurveTo(-2.1, 0.62, -1.78, 0.72, -1.2, 0.78);
  shape.bezierCurveTo(-0.85, 0.82, -0.58, 1.08, -0.2, 1.24);
  shape.bezierCurveTo(0.25, 1.28, 0.72, 1.22, 1.22, 0.94);
  shape.bezierCurveTo(1.58, 0.88, 1.92, 0.86, 2.08, 0.84);
  shape.lineTo(2.14, 0.42);
  shape.lineTo(1.96, 0.22);
  shape.lineTo(1.42, 0.22);
  shape.lineTo(-1.42, 0.22);
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 1.66,
    bevelEnabled: true,
    bevelThickness: 0.12,
    bevelSize: 0.08,
    bevelSegments: 5,
    curveSegments: 20,
  });

  geo.center();
  geo.rotateY(-Math.PI / 2);
  geo.computeBoundingBox();
  if (geo.boundingBox) {
    geo.translate(0, 0.22 - geo.boundingBox.min.y, 0);
  }
  geo.computeVertexNormals();
  return geo;
}

function createCurvedCabinCanopyGeometry(): THREE.ExtrudeGeometry {
  const shape = new THREE.Shape();
  shape.moveTo(-0.78, 0.76);
  shape.bezierCurveTo(-0.5, 1.08, -0.2, 1.22, 0.16, 1.23);
  shape.bezierCurveTo(0.58, 1.22, 0.96, 1.08, 1.26, 0.84);
  shape.lineTo(1.05, 0.76);
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 1.32,
    bevelEnabled: true,
    bevelThickness: 0.08,
    bevelSize: 0.05,
    bevelSegments: 4,
    curveSegments: 16,
  });
  geo.center();
  geo.rotateY(-Math.PI / 2);
  geo.translate(0, 0.98, 0.12);
  geo.computeVertexNormals();
  return geo;
}

function createWheelAssembly(
  radius = 0.35,
  width = 0.28,
  caliperMatOverride?: THREE.MeshStandardMaterial
): THREE.Group {
  const wheel = new THREE.Group();

  const tireMat = new THREE.MeshStandardMaterial({
    color: 0x090a0e,
    roughness: 0.84,
    metalness: 0.1,
  });
  const rimMat = new THREE.MeshStandardMaterial({
    color: 0xe2e8f0,
    roughness: 0.15,
    metalness: 0.95,
  });
  const rotorMat = new THREE.MeshStandardMaterial({
    color: 0x94a3b8,
    roughness: 0.32,
    metalness: 0.88,
  });
  const caliperMat =
    caliperMatOverride ??
    new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x0ea5e9,
      emissiveIntensity: 0.55,
      roughness: 0.3,
      metalness: 0.7,
    });

  // Wide low-profile rubber tire
  const tireGeo = new THREE.CylinderGeometry(radius, radius, width, 26);
  tireGeo.rotateZ(Math.PI / 2);
  const tire = new THREE.Mesh(tireGeo, tireMat);
  tire.castShadow = true;
  wheel.add(tire);

  // Inner forged alloy rim barrel
  const rimGeo = new THREE.CylinderGeometry(radius * 0.68, radius * 0.68, width + 0.015, 22);
  rimGeo.rotateZ(Math.PI / 2);
  const rim = new THREE.Mesh(rimGeo, rimMat);
  wheel.add(rim);

  // Brake disc rotor + glowing M brake caliper
  const rotorGeo = new THREE.CylinderGeometry(radius * 0.5, radius * 0.5, width * 0.72, 18);
  rotorGeo.rotateZ(Math.PI / 2);
  const rotor = new THREE.Mesh(rotorGeo, rotorMat);
  wheel.add(rotor);

  const caliperGeo = new THREE.BoxGeometry(width * 0.88, radius * 0.34, radius * 0.24);
  const caliper = new THREE.Mesh(caliperGeo, caliperMat);
  caliper.position.set(0, radius * 0.24, radius * 0.26);
  wheel.add(caliper);

  // M Competition Y-Spoke star lattice (10 angled spokes)
  const spokeGeo = new THREE.BoxGeometry(width + 0.028, radius * 1.24, 0.036);
  for (let i = 0; i < 5; i++) {
    const spokeA = new THREE.Mesh(spokeGeo, rimMat);
    spokeA.rotation.x = (i * Math.PI) / 5 + 0.14;
    const spokeB = new THREE.Mesh(spokeGeo, rimMat);
    spokeB.rotation.x = (i * Math.PI) / 5 - 0.14;
    wheel.add(spokeA, spokeB);
  }

  // Center M hub cap
  const hubGeo = new THREE.CylinderGeometry(0.085, 0.085, width + 0.04, 16);
  hubGeo.rotateZ(Math.PI / 2);
  const hub = new THREE.Mesh(hubGeo, caliperMat);
  wheel.add(hub);

  return wheel;
}

export function buildPlayerDriftCar(maxAnisotropy: number): PlayerCarRig {
  const root = new THREE.Group();
  const bodyTiltGroup = new THREE.Group();
  root.add(bodyTiltGroup);

  const hoodTex = createStarFamqHoodTexture(maxAnisotropy);
  const spoilerTex = createStarFamqRoofSpoilerTexture(maxAnisotropy);
  const plateTex = createStarFamqPlateTexture(maxAnisotropy);
  const carbonTex = createCarbonFiberTexture(maxAnisotropy);
  const glowTex = createSoftGlowTexture();

  // BMW Individual Frozen Black Satin Metallic paint
  const frozenBlackPaint = new THREE.MeshPhysicalMaterial({
    color: 0x10121a,
    roughness: 0.32,
    metalness: 0.58,
    clearcoat: 0.82,
    clearcoatRoughness: 0.18,
  });

  // Woven Carbon Fiber material for M5 Competition Bodykit ("Тюнінг обвіси")
  const carbonMat = new THREE.MeshPhysicalMaterial({
    map: carbonTex,
    color: 0x262936,
    roughness: 0.36,
    metalness: 0.42,
    clearcoat: 0.9,
    clearcoatRoughness: 0.12,
  });

  const chromeTrimMat = new THREE.MeshStandardMaterial({
    color: 0xe4e4e7,
    roughness: 0.14,
    metalness: 0.96,
    emissive: 0x38bdf8,
    emissiveIntensity: 0.22,
  });

  // Dynamic Neon Materials (updated live by selected neon color preset & nitro state)
  const neonTubeMat = new THREE.MeshBasicMaterial({
    color: 0xa855f7,
  });

  const neonAccentMat = new THREE.MeshStandardMaterial({
    color: 0xc084fc,
    emissive: 0xa855f7,
    emissiveIntensity: 2.3,
    roughness: 0.2,
    metalness: 0.5,
  });

  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0x05070e,
    roughness: 0.06,
    metalness: 0.18,
    clearcoat: 1.0,
    clearcoatRoughness: 0.04,
    transparent: true,
    opacity: 0.93,
  });

  // 1. BMW M5 F90 Sculpted Sedan Chassis
  const bodyMesh = new THREE.Mesh(createF90BodyGeometry(), frozenBlackPaint);
  bodyMesh.castShadow = true;
  bodyMesh.receiveShadow = true;
  bodyTiltGroup.add(bodyMesh);

  // 2. Sculpted M5 Greenhouse Cabin + Carbon Fiber M Roof + Shark-Fin Antenna
  const canopyMesh = new THREE.Mesh(createF90CabinGeometry(), glassMat);
  canopyMesh.castShadow = true;
  bodyTiltGroup.add(canopyMesh);

  const carbonRoof = new THREE.Mesh(new THREE.BoxGeometry(1.36, 0.045, 1.24), carbonMat);
  carbonRoof.position.set(0, 1.325, 0.26);
  bodyTiltGroup.add(carbonRoof);

  const sharkFin = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.16, 4), carbonMat);
  sharkFin.rotation.x = -0.35;
  sharkFin.position.set(0, 1.38, 0.72);
  bodyTiltGroup.add(sharkFin);

  // Hood Power-Dome + Twin Carbon Hood Air Louvers
  const powerDome = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.055, 1.15), frozenBlackPaint);
  powerDome.position.set(0, 0.83, -1.42);
  powerDome.rotation.x = 0.08;
  bodyTiltGroup.add(powerDome);

  [-0.5, 0.5].forEach((vx) => {
    const vent = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.03, 0.34), carbonMat);
    vent.position.set(vx, 0.82, -1.34);
    vent.rotation.x = 0.08;
    bodyTiltGroup.add(vent);
  });

  // 3. BMW M5 F90 Widebody Fender Flares + Carbon Lip Trim + M Side Gills
  const flareGeo = new THREE.TorusGeometry(0.45, 0.095, 10, 22, Math.PI);
  flareGeo.rotateY(Math.PI / 2);
  const flareCarbonGeo = new THREE.TorusGeometry(0.47, 0.032, 8, 22, Math.PI);
  flareCarbonGeo.rotateY(Math.PI / 2);

  const flarePositions: [number, number, number][] = [
    [-0.95, 0.36, -1.36],
    [0.95, 0.36, -1.36],
    [-0.98, 0.38, 1.28],
    [0.98, 0.38, 1.28],
  ];
  for (const [fx, fy, fz] of flarePositions) {
    const flare = new THREE.Mesh(flareGeo, frozenBlackPaint);
    flare.position.set(fx, fy, fz);
    const carbonArch = new THREE.Mesh(flareCarbonGeo, carbonMat);
    carbonArch.position.set(fx + (fx < 0 ? -0.025 : 0.025), fy, fz);
    bodyTiltGroup.add(flare, carbonArch);
  }

  // Side Fender M-Gills with glowing neon bar
  [-0.98, 0.98].forEach((gx) => {
    const gill = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.14, 0.34), carbonMat);
    gill.position.set(gx, 0.62, -0.84);
    const gillNeon = new THREE.Mesh(new THREE.BoxGeometry(0.058, 0.035, 0.28), neonAccentMat);
    gillNeon.position.set(gx, 0.62, -0.84);
    bodyTiltGroup.add(gill, gillNeon);
  });

  // 4. Aggressive BMW M5 Carbon Front Splitter, Bumper Intakes & Corner Canards
  const frontSplitter = new THREE.Mesh(new THREE.BoxGeometry(2.14, 0.065, 0.5), carbonMat);
  frontSplitter.position.set(0, 0.2, -2.18);
  bodyTiltGroup.add(frontSplitter);

  // Splitter front neon edge strip
  const frontNeonBar = new THREE.Mesh(new THREE.BoxGeometry(2.04, 0.03, 0.04), neonTubeMat);
  frontNeonBar.position.set(0, 0.19, -2.42);
  bodyTiltGroup.add(frontNeonBar);

  // Double-tier carbon front aero canards (dive planes on corners)
  [-1.02, 1.02].forEach((cx) => {
    const canard1 = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.03, 0.32), carbonMat);
    canard1.position.set(cx, 0.36, -2.14);
    canard1.rotation.z = cx < 0 ? 0.24 : -0.24;
    const canard2 = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.028, 0.26), carbonMat);
    canard2.position.set(cx, 0.48, -2.1);
    canard2.rotation.z = cx < 0 ? 0.24 : -0.24;
    const winglet = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.22, 0.28), carbonMat);
    winglet.position.set(cx < 0 ? -1.07 : 1.07, 0.28, -2.22);
    bodyTiltGroup.add(canard1, canard2, winglet);
  });

  // Side Skirts + Carbon Skirt Blades + Rear Skirt Aero Winglets + Side Neon Tubes
  [-1.0, 1.0].forEach((sx) => {
    const skirt = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.075, 2.02), carbonMat);
    skirt.position.set(sx, 0.21, -0.02);
    const sideWinglet = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.22, 0.32), carbonMat);
    sideWinglet.position.set(sx < 0 ? -1.08 : 1.08, 0.29, 0.82);
    const sideNeonTube = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.04, 1.94), neonTubeMat);
    sideNeonTube.position.set(sx < 0 ? -0.98 : 0.98, 0.175, -0.02);
    bodyTiltGroup.add(skirt, sideWinglet, sideNeonTube);
  });

  // BMW M Horn Twin-Stalk Carbon Side Mirrors
  [-0.93, 0.93].forEach((mx) => {
    const mirrorHousing = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.09, 0.15), carbonMat);
    mirrorHousing.position.set(mx, 0.92, -0.58);
    const hornTip = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, 0.12), carbonMat);
    hornTip.position.set(mx < 0 ? mx + 0.07 : mx - 0.07, 0.96, -0.57);
    bodyTiltGroup.add(mirrorHousing, hornTip);
  });

  // 5. Iconic BMW M5 Illuminated Twin-Kidney Grille + Laser LCI Headlights
  [-0.24, 0.24].forEach((kx) => {
    const grilleFrame = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.28, 0.08), carbonMat);
    grilleFrame.position.set(kx, 0.56, -2.28);
    const grilleNeon = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.31, 0.04), neonAccentMat);
    grilleNeon.position.set(kx, 0.56, -2.265);
    bodyTiltGroup.add(grilleNeon, grilleFrame);

    for (let slat = -0.14; slat <= 0.14; slat += 0.07) {
      const slatMesh = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.24, 0.09), chromeTrimMat);
      slatMesh.position.set(kx + slat, 0.56, -2.29);
      bodyTiltGroup.add(slatMesh);
    }
  });

  const headlightMat = new THREE.MeshStandardMaterial({
    color: 0xf0f9ff,
    emissive: 0xbae6fd,
    emissiveIntensity: 2.9,
  });
  const headlightSpots: THREE.SpotLight[] = [];

  [-0.68, 0.68].forEach((hx) => {
    // Double LCI laser DRL L-bars
    const housing = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.13, 0.1), carbonMat);
    housing.position.set(hx, 0.56, -2.24);
    const drlOuter = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.032, 0.11), headlightMat);
    drlOuter.position.set(hx, 0.515, -2.255);
    const drlInner = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.065, 0.11), headlightMat);
    drlInner.position.set(hx < 0 ? hx + 0.09 : hx - 0.09, 0.565, -2.255);
    bodyTiltGroup.add(housing, drlOuter, drlInner);

    const spot = new THREE.SpotLight(0xe0f2fe, 58, 48, Math.PI / 4.6, 0.55, 1.4);
    spot.position.set(hx, 0.6, -2.2);
    spot.target.position.set(hx * 1.15, 0, -19);
    bodyTiltGroup.add(spot, spot.target);
    headlightSpots.push(spot);
  });

  // 6. Prominent STAR FAMQ Branding Decals (Hood + Rear Window Banner + Side Doors + Plate)
  const hoodDecal = new THREE.Mesh(
    new THREE.PlaneGeometry(1.18, 1.18),
    new THREE.MeshStandardMaterial({
      map: hoodTex,
      roughness: 0.3,
      metalness: 0.35,
      emissive: 0x38bdf8,
      emissiveMap: hoodTex,
      emissiveIntensity: 0.4,
    })
  );
  hoodDecal.rotation.x = -Math.PI / 2 + 0.08;
  hoodDecal.position.set(0, 0.865, -1.42);
  bodyTiltGroup.add(hoodDecal);

  const roofBanner = new THREE.Mesh(
    new THREE.PlaneGeometry(1.36, 0.35),
    new THREE.MeshBasicMaterial({
      map: spoilerTex,
      side: THREE.DoubleSide,
    })
  );
  roofBanner.position.set(0, 1.16, 1.12);
  roofBanner.rotation.x = -0.52;
  bodyTiltGroup.add(roofBanner);

  const sideDecalMat = new THREE.MeshStandardMaterial({
    map: spoilerTex,
    roughness: 0.32,
    metalness: 0.38,
    emissive: 0x38bdf8,
    emissiveMap: spoilerTex,
    emissiveIntensity: 0.34,
  });
  [-0.99, 0.99].forEach((sx) => {
    const sideDecal = new THREE.Mesh(new THREE.PlaneGeometry(1.32, 0.3), sideDecalMat);
    sideDecal.position.set(sx, 0.56, 0.04);
    sideDecal.rotation.y = sx < 0 ? -Math.PI / 2 : Math.PI / 2;
    bodyTiltGroup.add(sideDecal);
  });

  // 7. Carbon Ducktail Lip + Twin-Strut Swan-Neck GT Wing + STAR FAMQ Decal
  const ducktail = new THREE.Mesh(new THREE.BoxGeometry(1.76, 0.11, 0.18), carbonMat);
  ducktail.position.set(0, 0.94, 2.08);
  ducktail.rotation.x = -0.28;
  bodyTiltGroup.add(ducktail);

  const wingBlade = new THREE.Mesh(new THREE.BoxGeometry(2.14, 0.075, 0.44), carbonMat);
  wingBlade.position.set(0, 1.24, 2.04);
  wingBlade.rotation.x = 0.14;
  wingBlade.castShadow = true;
  bodyTiltGroup.add(wingBlade);

  const wingTopLabel = new THREE.Mesh(
    new THREE.PlaneGeometry(1.96, 0.36),
    new THREE.MeshBasicMaterial({ map: spoilerTex })
  );
  wingTopLabel.rotation.x = -Math.PI / 2 + 0.14;
  wingTopLabel.position.set(0, 1.285, 2.04);
  bodyTiltGroup.add(wingTopLabel);

  [-0.62, 0.62].forEach((wx) => {
    const strut = new THREE.Mesh(new THREE.BoxGeometry(0.065, 0.36, 0.24), chromeTrimMat);
    strut.position.set(wx, 1.07, 1.97);
    bodyTiltGroup.add(strut);
    const endplate = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.26, 0.56), carbonMat);
    endplate.position.set(wx < 0 ? -1.08 : 1.08, 1.22, 2.04);
    const endplateNeon = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.03, 0.48), neonTubeMat);
    endplateNeon.position.set(wx < 0 ? -1.08 : 1.08, 1.12, 2.04);
    bodyTiltGroup.add(endplate, endplateNeon);
  });

  // 8. Rear M5 Competition Diffuser + F1 Brake LED + License Plate + F90 LCI L-Taillights + Quad Exhausts
  const rearDiffuser = new THREE.Mesh(new THREE.BoxGeometry(1.88, 0.22, 0.26), carbonMat);
  rearDiffuser.position.set(0, 0.3, 2.13);
  bodyTiltGroup.add(rearDiffuser);

  // 4 aggressive vertical diffuser shark fins
  [-0.3, -0.1, 0.1, 0.3].forEach((fx) => {
    const fin = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.2, 0.32), carbonMat);
    fin.position.set(fx, 0.27, 2.18);
    bodyTiltGroup.add(fin);
  });

  // Rear diffuser neon light bar + center F1 motorsport rain brake LED
  const rearNeonBar = new THREE.Mesh(new THREE.BoxGeometry(1.82, 0.03, 0.04), neonTubeMat);
  rearNeonBar.position.set(0, 0.19, 2.26);
  bodyTiltGroup.add(rearNeonBar);

  const taillightMat = new THREE.MeshStandardMaterial({
    color: 0xff1e38,
    emissive: 0xff1e38,
    emissiveIntensity: 2.5,
    roughness: 0.18,
  });

  const f1RainLed = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.11, 0.05), taillightMat);
  f1RainLed.position.set(0, 0.29, 2.265);
  bodyTiltGroup.add(f1RainLed);

  const plateMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(0.7, 0.22),
    new THREE.MeshBasicMaterial({ map: plateTex })
  );
  plateMesh.position.set(0, 0.52, 2.235);
  bodyTiltGroup.add(plateMesh);

  // Signature BMW F90 LCI 3D L-shaped taillights
  [-0.64, 0.64].forEach((tx) => {
    const tailHousing = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.14, 0.08), carbonMat);
    tailHousing.position.set(tx, 0.72, 2.19);
    const tailLBar = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.045, 0.095), taillightMat);
    tailLBar.position.set(tx, 0.69, 2.2);
    const tailOuterHook = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.12, 0.095), taillightMat);
    tailOuterHook.position.set(tx < 0 ? tx - 0.2 : tx + 0.2, 0.73, 2.2);
    bodyTiltGroup.add(tailHousing, tailLBar, tailOuterHook);
  });

  // Quad M Competition Titanium/Chrome Exhaust Tips + Nitro Flame Cones
  const nitroFlames: THREE.Mesh[] = [];
  const exhaustGeo = new THREE.CylinderGeometry(0.068, 0.078, 0.24, 14);
  exhaustGeo.rotateX(Math.PI / 2);
  const flameGeo = new THREE.ConeGeometry(0.1, 1.05, 10);
  flameGeo.rotateX(Math.PI / 2);
  const flameMat = new THREE.MeshBasicMaterial({
    color: 0x7dd3fc,
    transparent: true,
    opacity: 0.9,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });

  [-0.66, -0.49, 0.49, 0.66].forEach((ex, idx) => {
    const tip = new THREE.Mesh(exhaustGeo, chromeTrimMat);
    tip.position.set(ex, 0.27, 2.22);
    bodyTiltGroup.add(tip);

    if (idx === 0 || idx === 3) {
      const flame = new THREE.Mesh(flameGeo, flameMat);
      flame.position.set(ex < 0 ? -0.57 : 0.57, 0.27, 2.78);
      flame.visible = false;
      bodyTiltGroup.add(flame);
      nitroFlames.push(flame);
    }
  });

  // 9. Forged M Competition Y-Spoke Wheels + Neon Brake Calipers
  const frontLeftPivot = new THREE.Group();
  frontLeftPivot.position.set(-0.96, 0.35, -1.36);
  const frontLeftWheel = createWheelAssembly(0.35, 0.27, neonAccentMat);
  frontLeftPivot.add(frontLeftWheel);

  const frontRightPivot = new THREE.Group();
  frontRightPivot.position.set(0.96, 0.35, -1.36);
  const frontRightWheel = createWheelAssembly(0.35, 0.27, neonAccentMat);
  frontRightPivot.add(frontRightWheel);

  const rearLeftWheel = createWheelAssembly(0.37, 0.32, neonAccentMat);
  rearLeftWheel.position.set(-0.99, 0.37, 1.28);

  const rearRightWheel = createWheelAssembly(0.37, 0.32, neonAccentMat);
  rearRightWheel.position.set(0.99, 0.37, 1.28);

  root.add(frontLeftPivot, frontRightPivot, rearLeftWheel, rearRightWheel);

  // 10. Multi-Zone Ground Underglow + Dynamic Neon PointLight on Road + Contact Shadow
  const underglowMat = new THREE.MeshBasicMaterial({
    map: glowTex,
    color: 0xa855f7,
    transparent: true,
    opacity: 0.86,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const underglowMesh = new THREE.Mesh(new THREE.PlaneGeometry(4.2, 6.4), underglowMat);
  underglowMesh.rotation.x = -Math.PI / 2;
  underglowMesh.position.set(0, 0.028, 0);
  root.add(underglowMesh);

  const underglowLight = new THREE.PointLight(0xa855f7, 7.5, 9.5, 1.6);
  underglowLight.position.set(0, 0.36, 0);
  root.add(underglowLight);

  const contactShadow = new THREE.Mesh(
    new THREE.PlaneGeometry(2.65, 4.9),
    new THREE.MeshBasicMaterial({
      map: glowTex,
      color: 0x000000,
      transparent: true,
      opacity: 0.82,
      depthWrite: false,
    })
  );
  contactShadow.rotation.x = -Math.PI / 2;
  contactShadow.position.set(0, 0.015, 0);
  root.add(contactShadow);

  return {
    group: root,
    bodyTiltGroup,
    frontLeftPivot,
    frontRightPivot,
    wheelMeshes: [frontLeftWheel, frontRightWheel, rearLeftWheel, rearRightWheel],
    underglowMesh,
    underglowMat,
    underglowLight,
    neonTubeMat,
    neonAccentMat,
    nitroFlames,
    headlightSpots,
    taillightMat,
    trimMat: chromeTrimMat,
  };
}

export function buildPoliceCruiser(maxAnisotropy: number): PoliceRig {
  const group = new THREE.Group();
  const doorTex = createLspdDoorTexture(maxAnisotropy);

  const blackMat = new THREE.MeshPhysicalMaterial({
    color: 0x090a0f,
    roughness: 0.34,
    metalness: 0.4,
    clearcoat: 0.55,
  });
  const whiteMat = new THREE.MeshPhysicalMaterial({
    color: 0xf1f5f9,
    roughness: 0.3,
    metalness: 0.15,
    clearcoat: 0.65,
  });
  const glassMat = new THREE.MeshStandardMaterial({
    color: 0x0f172a,
    roughness: 0.1,
    metalness: 0.5,
  });

  // Main body
  const chassis = new THREE.Mesh(new THREE.BoxGeometry(1.94, 0.62, 4.35), blackMat);
  chassis.position.y = 0.54;
  chassis.castShadow = true;
  group.add(chassis);

  // White LSPD doors/center block + roof
  const midSection = new THREE.Mesh(new THREE.BoxGeometry(1.97, 0.6, 1.9), whiteMat);
  midSection.position.set(0, 0.55, 0);
  group.add(midSection);

  const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.62, 0.48, 2.0), glassMat);
  cabin.position.set(0, 1.06, 0.08);
  group.add(cabin);

  const roof = new THREE.Mesh(new THREE.BoxGeometry(1.56, 0.08, 1.55), whiteMat);
  roof.position.set(0, 1.32, 0.08);
  group.add(roof);

  // LSPD door badges
  const doorMat = new THREE.MeshBasicMaterial({ map: doorTex });
  [-0.99, 0.99].forEach((dx) => {
    const door = new THREE.Mesh(new THREE.PlaneGeometry(1.45, 0.5), doorMat);
    door.position.set(dx, 0.55, 0);
    door.rotation.y = dx < 0 ? -Math.PI / 2 : Math.PI / 2;
    group.add(door);
  });

  // Ram bullbar on front & rear bumper
  const bullbar = new THREE.Mesh(
    new THREE.BoxGeometry(1.2, 0.34, 0.2),
    new THREE.MeshStandardMaterial({ color: 0x3f3f46, metalness: 0.8, roughness: 0.3 })
  );
  bullbar.position.set(0, 0.42, 2.24);
  group.add(bullbar);

  // Flashing Red/Blue Lightbar
  const redMat = new THREE.MeshStandardMaterial({
    color: 0xef4444,
    emissive: 0xef4444,
    emissiveIntensity: 3.0,
  });
  const blueMat = new THREE.MeshStandardMaterial({
    color: 0x3b82f6,
    emissive: 0x38bdf8,
    emissiveIntensity: 0.4,
  });
  const redLight = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.14, 0.26), redMat);
  redLight.position.set(-0.34, 1.42, 0.05);
  const blueLight = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.14, 0.26), blueMat);
  blueLight.position.set(0.34, 1.42, 0.05);
  group.add(redLight, blueLight);

  // Wheels
  const wheels: THREE.Object3D[] = [];
  const wheelPos: [number, number, number][] = [
    [-0.95, 0.34, -1.35],
    [0.95, 0.34, -1.35],
    [-0.95, 0.34, 1.35],
    [0.95, 0.34, 1.35],
  ];
  for (const [wx, wy, wz] of wheelPos) {
    const w = createWheelAssembly(0.34, 0.24);
    w.position.set(wx, wy, wz);
    group.add(w);
    wheels.push(w);
  }

  return { group, redLight, blueLight, redMat, blueMat, wheels };
}

export function buildGangMuscleCar(): { group: THREE.Group; wheels: THREE.Object3D[] } {
  const group = new THREE.Group();

  const purpleMat = new THREE.MeshPhysicalMaterial({
    color: 0x3b0764,
    roughness: 0.3,
    metalness: 0.55,
    clearcoat: 0.85,
  });
  const stripeMat = new THREE.MeshStandardMaterial({
    color: 0xd8b4fe,
    roughness: 0.25,
    metalness: 0.6,
  });
  const glassMat = new THREE.MeshStandardMaterial({
    color: 0x050507,
    roughness: 0.08,
    metalness: 0.5,
  });

  const body = new THREE.Mesh(createCurvedSportsBodyGeometry(), purpleMat);
  body.rotation.y = Math.PI; // Facing toward player!
  body.castShadow = true;
  group.add(body);

  const cabin = new THREE.Mesh(createCurvedCabinCanopyGeometry(), glassMat);
  cabin.rotation.y = Math.PI;
  group.add(cabin);

  const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.04, 3.8), stripeMat);
  stripe.position.set(0, 0.82, 0);
  group.add(stripe);

  // Aggressive violet headlights pointing at player (+Z)
  const headMat = new THREE.MeshStandardMaterial({
    color: 0xf5d0fe,
    emissive: 0xd946ef,
    emissiveIntensity: 2.5,
  });
  [-0.6, 0.6].forEach((hx) => {
    const h = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.1, 0.08), headMat);
    h.position.set(hx, 0.52, 2.12);
    group.add(h);
  });

  const wheels: THREE.Object3D[] = [];
  const wheelPos: [number, number, number][] = [
    [-0.92, 0.34, -1.26],
    [0.92, 0.34, -1.26],
    [-0.92, 0.34, 1.3],
    [0.92, 0.34, 1.3],
  ];
  for (const [wx, wy, wz] of wheelPos) {
    const w = createWheelAssembly(0.34, 0.25);
    w.position.set(wx, wy, wz);
    group.add(w);
    wheels.push(w);
  }

  return { group, wheels };
}

export function buildIceBarrierMesh(): THREE.Group {
  const group = new THREE.Group();
  const baseMat = new THREE.MeshStandardMaterial({
    color: 0x334155,
    roughness: 0.85,
  });
  const iceMat = new THREE.MeshPhysicalMaterial({
    color: 0x7dd3fc,
    emissive: 0x0284c7,
    emissiveIntensity: 0.65,
    roughness: 0.14,
    metalness: 0.1,
    clearcoat: 1.0,
    transparent: true,
    opacity: 0.88,
  });

  const base = new THREE.Mesh(new THREE.BoxGeometry(2.55, 0.38, 0.85), baseMat);
  base.position.y = 0.19;
  base.castShadow = true;
  group.add(base);

  const shardSpecs = [
    { x: -0.82, h: 1.05, r: 0.34, rz: 0.14 },
    { x: -0.25, h: 1.45, r: 0.42, rz: -0.08 },
    { x: 0.35, h: 1.25, r: 0.38, rz: 0.09 },
    { x: 0.86, h: 0.98, r: 0.3, rz: -0.16 },
  ];
  for (const s of shardSpecs) {
    const crystal = new THREE.Mesh(new THREE.ConeGeometry(s.r, s.h, 5), iceMat);
    crystal.position.set(s.x, 0.3 + s.h * 0.45, 0);
    crystal.rotation.z = s.rz;
    crystal.castShadow = true;
    group.add(crystal);
  }

  return group;
}

export function buildSpikeStripMesh(): THREE.Group {
  const group = new THREE.Group();
  const railMat = new THREE.MeshStandardMaterial({
    color: 0x18181b,
    roughness: 0.5,
    metalness: 0.6,
  });
  const spikeMat = new THREE.MeshStandardMaterial({
    color: 0xf8fafc,
    roughness: 0.15,
    metalness: 0.95,
    emissive: 0x7dd3fc,
    emissiveIntensity: 0.25,
  });
  const warnMat = new THREE.MeshStandardMaterial({
    color: 0xf59e0b,
    emissive: 0xf59e0b,
    emissiveIntensity: 1.5,
  });

  const rail = new THREE.Mesh(new THREE.BoxGeometry(2.7, 0.12, 0.38), railMat);
  rail.position.y = 0.06;
  group.add(rail);

  const spikeGeo = new THREE.ConeGeometry(0.08, 0.36, 4);
  for (let x = -1.1; x <= 1.1; x += 0.275) {
    const spike = new THREE.Mesh(spikeGeo, spikeMat);
    spike.position.set(x, 0.26, 0);
    group.add(spike);
  }

  [-1.32, 1.32].forEach((ex) => {
    const cap = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.18, 0.44), warnMat);
    cap.position.set(ex, 0.09, 0);
    group.add(cap);
  });

  return group;
}

export function buildCollectibleMesh(
  kind: 'star' | 'case' | 'snowflake',
  maxAnisotropy: number
): THREE.Group {
  const group = new THREE.Group();

  if (kind === 'star') {
    const starShape = new THREE.Shape();
    for (let i = 0; i < 8; i++) {
      const a = (i * Math.PI) / 4 - Math.PI / 2;
      const rad = i % 2 === 0 ? 0.68 : 0.22;
      const px = Math.cos(a) * rad;
      const py = Math.sin(a) * rad;
      if (i === 0) starShape.moveTo(px, py);
      else starShape.lineTo(px, py);
    }
    starShape.closePath();

    const starGeo = new THREE.ExtrudeGeometry(starShape, {
      depth: 0.16,
      bevelEnabled: true,
      bevelThickness: 0.05,
      bevelSize: 0.04,
      bevelSegments: 3,
    });
    starGeo.center();

    const starMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.12,
      metalness: 0.9,
      emissive: 0x38bdf8,
      emissiveIntensity: 0.85,
    });
    const starMesh = new THREE.Mesh(starGeo, starMat);
    starMesh.position.y = 0.9;
    group.add(starMesh);

    const halo = new THREE.Mesh(
      new THREE.TorusGeometry(0.82, 0.04, 10, 28),
      new THREE.MeshBasicMaterial({ color: 0x7dd3fc })
    );
    halo.position.y = 0.9;
    halo.rotation.x = Math.PI / 2;
    group.add(halo);
  } else if (kind === 'case') {
    const badgeTex = createCashBadgeTexture(maxAnisotropy);
    const bodyMat = new THREE.MeshStandardMaterial({
      color: 0x18181b,
      roughness: 0.35,
      metalness: 0.75,
    });
    const badgeMat = new THREE.MeshStandardMaterial({
      map: badgeTex,
      emissive: 0x10b981,
      emissiveMap: badgeTex,
      emissiveIntensity: 0.7,
    });

    const box = new THREE.Mesh(new THREE.BoxGeometry(1.02, 0.72, 0.36), bodyMat);
    box.position.y = 0.88;
    group.add(box);

    const badge = new THREE.Mesh(new THREE.PlaneGeometry(0.66, 0.56), badgeMat);
    badge.position.set(0, 0.88, 0.185);
    const badgeBack = badge.clone();
    badgeBack.position.z = -0.185;
    badgeBack.rotation.y = Math.PI;
    group.add(badge, badgeBack);

    const handle = new THREE.Mesh(
      new THREE.TorusGeometry(0.18, 0.04, 8, 16, Math.PI),
      new THREE.MeshStandardMaterial({ color: 0xe4e4e7, metalness: 0.9, roughness: 0.2 })
    );
    handle.position.set(0, 1.24, 0);
    group.add(handle);
  } else {
    const snowMat = new THREE.MeshStandardMaterial({
      color: 0xe0f2fe,
      emissive: 0x38bdf8,
      emissiveIntensity: 0.95,
      roughness: 0.18,
      metalness: 0.4,
    });
    const core = new THREE.Group();
    core.position.y = 0.9;
    const armGeo = new THREE.BoxGeometry(0.12, 1.28, 0.12);
    for (let i = 0; i < 3; i++) {
      const arm = new THREE.Mesh(armGeo, snowMat);
      arm.rotation.z = (i * Math.PI) / 3;
      core.add(arm);
    }
    const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.28, 0), snowMat);
    core.add(gem);
    group.add(core);
  }

  return group;
}
