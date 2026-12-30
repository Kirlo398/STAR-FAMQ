import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import {
  createAsphaltRoadTexture,
  createBuildingFacadeTexture,
  createSnowGroundTexture,
  createSoftGlowTexture,
} from './textures';

export const ROAD_WIDTH = 14.8;
export const LANE_COUNT = 4;
export const LANE_WIDTH = ROAD_WIDTH / LANE_COUNT;
export const HIGHWAY_LENGTH = 260;

export function probeSoftwareWebGL(): boolean {
  if (typeof document === 'undefined') return false;
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2') || canvas.getContext('webgl');
    if (!gl) return true;
    const dbg = gl.getExtension('WEBGL_debug_renderer_info');
    const rendererStr = dbg
      ? String(gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) || '')
      : String(gl.getParameter(gl.RENDERER) || '');
    const isSoft = /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(rendererStr);
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return isSoft;
  } catch {
    return false;
  }
}

export function createStudioEnvironment(renderer: THREE.WebGLRenderer): THREE.Texture {
  const pmrem = new THREE.PMREMGenerator(renderer);
  const room = new RoomEnvironment();
  const envTex = pmrem.fromScene(room, 0.04).texture;
  room.dispose();
  pmrem.dispose();
  return envTex;
}

export function laneToWorldX(laneIndex: number): number {
  return -ROAD_WIDTH / 2 + LANE_WIDTH * (laneIndex + 0.5);
}

export interface LosSantosWorld {
  roadTex: THREE.CanvasTexture;
  snowTex: THREE.CanvasTexture;
  lampPairs: THREE.Group[];
  palmPairs: THREE.Group[];
  skylineBlocks: THREE.Group[];
  snowPoints: THREE.Points;
  snowPositions: Float32Array;
  neonEdgeLeftMat: THREE.MeshBasicMaterial;
  neonEdgeRightMat: THREE.MeshBasicMaterial;
  updateScroll: (distanceDelta: number, dt: number, steerInput: number, isNitro: boolean) => void;
  updateNewYearCountdown: (
    days: number,
    hours: number,
    minutes: number,
    seconds: number,
    targetYear: number
  ) => void;
  dispose: () => void;
}

export function buildLosSantosNightWorld(
  scene: THREE.Scene,
  maxAnisotropy: number
): LosSantosWorld {
  // Deep night icy sky + exponential horizon fog
  scene.background = new THREE.Color(0x050814);
  scene.fog = new THREE.FogExp2(0x060a18, 0.0092);

  // Studio-tuned night lighting rig
  const hemiLight = new THREE.HemisphereLight(0x93c5fd, 0x0f172a, 0.72);
  scene.add(hemiLight);

  const keyMoonLight = new THREE.DirectionalLight(0xdbeafe, 1.35);
  keyMoonLight.position.set(16, 28, 14);
  keyMoonLight.castShadow = true;
  keyMoonLight.shadow.mapSize.set(1024, 1024);
  keyMoonLight.shadow.camera.near = 2;
  keyMoonLight.shadow.camera.far = 90;
  keyMoonLight.shadow.camera.left = -18;
  keyMoonLight.shadow.camera.right = 18;
  keyMoonLight.shadow.camera.top = 24;
  keyMoonLight.shadow.camera.bottom = -24;
  keyMoonLight.shadow.bias = -0.0004;
  scene.add(keyMoonLight);

  const rimVioletLight = new THREE.DirectionalLight(0xc084fc, 0.75);
  rimVioletLight.position.set(-14, 10, -18);
  scene.add(rimVioletLight);

  // Snowy landscape floor extending to the fog horizon
  const snowTex = createSnowGroundTexture(maxAnisotropy);
  const snowFloor = new THREE.Mesh(
    new THREE.PlaneGeometry(420, 420),
    new THREE.MeshStandardMaterial({
      map: snowTex,
      roughness: 0.9,
      metalness: 0.05,
    })
  );
  snowFloor.rotation.x = -Math.PI / 2;
  snowFloor.position.set(0, -0.02, -90);
  snowFloor.receiveShadow = true;
  scene.add(snowFloor);

  // Main 4-lane snowy asphalt highway
  const roadTex = createAsphaltRoadTexture(maxAnisotropy);
  const roadMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(ROAD_WIDTH, HIGHWAY_LENGTH),
    new THREE.MeshStandardMaterial({
      map: roadTex,
      roughness: 0.42,
      metalness: 0.18,
    })
  );
  roadMesh.rotation.x = -Math.PI / 2;
  roadMesh.position.set(0, 0, -90);
  roadMesh.receiveShadow = true;
  scene.add(roadMesh);

  // Frosted concrete highway barriers + neon edge strips
  const curbGeo = new THREE.BoxGeometry(0.65, 0.55, HIGHWAY_LENGTH);
  const curbMat = new THREE.MeshStandardMaterial({
    color: 0x334155,
    roughness: 0.78,
  });
  const leftCurb = new THREE.Mesh(curbGeo, curbMat);
  leftCurb.position.set(-ROAD_WIDTH / 2 - 0.35, 0.27, -90);
  const rightCurb = new THREE.Mesh(curbGeo, curbMat);
  rightCurb.position.set(ROAD_WIDTH / 2 + 0.35, 0.27, -90);
  scene.add(leftCurb, rightCurb);

  const neonEdgeLeftMat = new THREE.MeshBasicMaterial({ color: 0x7dd3fc });
  const neonEdgeRightMat = new THREE.MeshBasicMaterial({ color: 0xc084fc });
  const stripGeo = new THREE.BoxGeometry(0.1, 0.1, HIGHWAY_LENGTH);
  const leftStrip = new THREE.Mesh(stripGeo, neonEdgeLeftMat);
  leftStrip.position.set(-ROAD_WIDTH / 2 - 0.02, 0.52, -90);
  const rightStrip = new THREE.Mesh(stripGeo, neonEdgeRightMat);
  rightStrip.position.set(ROAD_WIDTH / 2 + 0.02, 0.52, -90);
  scene.add(leftStrip, rightStrip);

  // Repeating Streetlamp Pairs along highway shoulders
  const lampPairs: THREE.Group[] = [];
  const poleMat = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    roughness: 0.4,
    metalness: 0.85,
  });
  const cyanLampMat = new THREE.MeshBasicMaterial({ color: 0x7dd3fc });
  const violetLampMat = new THREE.MeshBasicMaterial({ color: 0xd8b4fe });

  const lampCount = 10;
  const lampSpacing = 24;
  for (let i = 0; i < lampCount; i++) {
    const pair = new THREE.Group();
    pair.position.z = 20 - i * lampSpacing;

    [-1, 1].forEach((side) => {
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.13, 6.4, 8), poleMat);
      pole.position.set(side * (ROAD_WIDTH / 2 + 1.05), 3.2, 0);
      pair.add(pole);

      const arm = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.1, 0.12), poleMat);
      arm.position.set(side * (ROAD_WIDTH / 2 + 0.28), 6.25, 0);
      pair.add(arm);

      const head = new THREE.Mesh(
        new THREE.BoxGeometry(0.65, 0.1, 0.28),
        side < 0 ? cyanLampMat : violetLampMat
      );
      head.position.set(side * (ROAD_WIDTH / 2 - 0.35), 6.18, 0);
      pair.add(head);
    });

    scene.add(pair);
    lampPairs.push(pair);
  }

  // Snow-dusted Los Santos Palm Trees flanking the boulevard
  const palmPairs: THREE.Group[] = [];
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x3f2e21, roughness: 0.9 });
  const frondMat = new THREE.MeshStandardMaterial({
    color: 0x1e3a34,
    emissive: 0x0f172a,
    roughness: 0.75,
  });
  const snowCapMat = new THREE.MeshStandardMaterial({
    color: 0xe2e8f0,
    roughness: 0.5,
  });

  const palmCount = 8;
  const palmSpacing = 30;
  for (let i = 0; i < palmCount; i++) {
    const pair = new THREE.Group();
    pair.position.z = 12 - i * palmSpacing;

    [-1, 1].forEach((side) => {
      const tree = new THREE.Group();
      tree.position.set(side * (ROAD_WIDTH / 2 + 5.2 + (i % 2) * 1.5), 0, 0);

      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.32, 7.6, 8), trunkMat);
      trunk.position.y = 3.8;
      trunk.rotation.z = side * -0.05;
      tree.add(trunk);

      for (let f = 0; f < 5; f++) {
        const frond = new THREE.Mesh(new THREE.ConeGeometry(0.45, 2.8, 5), frondMat);
        const angle = (f / 5) * Math.PI * 2;
        frond.position.set(Math.cos(angle) * 1.0, 7.45, Math.sin(angle) * 1.0);
        frond.rotation.z = -Math.cos(angle) * 1.15;
        frond.rotation.x = Math.sin(angle) * 1.15;
        tree.add(frond);
      }

      const snowCrown = new THREE.Mesh(new THREE.SphereGeometry(0.55, 8, 6), snowCapMat);
      snowCrown.scale.set(1.6, 0.45, 1.6);
      snowCrown.position.y = 7.75;
      tree.add(snowCrown);

      pair.add(tree);
    });

    scene.add(pair);
    palmPairs.push(pair);
  }

  // Distant Los Santos Downtown Skyscrapers scrolling past in background
  const facadeTex = createBuildingFacadeTexture(maxAnisotropy);
  const bldgMat = new THREE.MeshStandardMaterial({
    map: facadeTex,
    emissive: 0x38bdf8,
    emissiveMap: facadeTex,
    emissiveIntensity: 0.42,
    roughness: 0.35,
    metalness: 0.5,
  });

  const skylineBlocks: THREE.Group[] = [];
  const blockCount = 7;
  const blockSpacing = 36;
  for (let i = 0; i < blockCount; i++) {
    const row = new THREE.Group();
    row.position.z = 10 - i * blockSpacing;

    [-1, 1].forEach((side, sIdx) => {
      const h1 = 18 + ((i * 11 + sIdx * 7) % 24);
      const w1 = 8 + ((i * 5) % 5);
      const d1 = 9 + ((i * 3) % 5);
      const b1 = new THREE.Mesh(new THREE.BoxGeometry(w1, h1, d1), bldgMat);
      b1.position.set(side * (ROAD_WIDTH / 2 + 16 + ((i * 3) % 6)), h1 / 2 - 0.1, 0);
      row.add(b1);

      const h2 = 24 + ((i * 13 + sIdx * 5) % 26);
      const b2 = new THREE.Mesh(new THREE.BoxGeometry(9, h2, 10), bldgMat);
      b2.position.set(side * (ROAD_WIDTH / 2 + 30 + ((i * 7) % 8)), h2 / 2 - 0.1, -14);
      row.add(b2);
    });

    scene.add(row);
    skylineBlocks.push(row);
  }

  // Overhead Highway Neon Gantry ("ВСТИГНИ ДО НОВОГО РОКУ" live 3D portal)
  const gantryCanvas = document.createElement('canvas');
  gantryCanvas.width = 768;
  gantryCanvas.height = 192;
  const gantryCtx = gantryCanvas.getContext('2d')!;
  const gantryTex = new THREE.CanvasTexture(gantryCanvas);
  gantryTex.colorSpace = THREE.SRGBColorSpace;
  gantryTex.anisotropy = Math.min(8, Math.max(1, maxAnisotropy));

  let lastDrawnKey = '';
  const drawGantrySign = (
    days: number,
    hours: number,
    minutes: number,
    seconds: number,
    targetYear: number
  ) => {
    const key = `${targetYear}-${days}-${hours}-${minutes}-${seconds}`;
    if (key === lastDrawnKey) return;
    lastDrawnKey = key;

    gantryCtx.fillStyle = '#050814';
    gantryCtx.fillRect(0, 0, 768, 192);

    const grad = gantryCtx.createLinearGradient(0, 0, 768, 0);
    grad.addColorStop(0, 'rgba(56, 189, 248, 0.22)');
    grad.addColorStop(0.5, 'rgba(168, 85, 247, 0.2)');
    grad.addColorStop(1, 'rgba(56, 189, 248, 0.22)');
    gantryCtx.fillStyle = grad;
    gantryCtx.fillRect(0, 0, 768, 192);

    gantryCtx.strokeStyle = '#7dd3fc';
    gantryCtx.lineWidth = 6;
    gantryCtx.strokeRect(8, 8, 752, 176);

    gantryCtx.textAlign = 'center';
    gantryCtx.textBaseline = 'middle';
    gantryCtx.fillStyle = '#7dd3fc';
    gantryCtx.font = '800 28px "JetBrains Mono", monospace';
    gantryCtx.fillText(`★ STAR FAMQ · ВСТИГНИ ДО НОВОГО РОКУ ${targetYear} ★`, 384, 52);

    const d = String(days).padStart(2, '0');
    const h = String(hours).padStart(2, '0');
    const m = String(minutes).padStart(2, '0');
    const sec = String(seconds).padStart(2, '0');
    gantryCtx.shadowColor = 'rgba(56, 189, 248, 0.85)';
    gantryCtx.shadowBlur = 14;
    gantryCtx.fillStyle = '#ffffff';
    gantryCtx.font = '900 62px "JetBrains Mono", monospace';
    gantryCtx.fillText(`${d}Д : ${h}Г : ${m}ХВ : ${sec}С`, 384, 126);
    gantryCtx.shadowBlur = 0;

    gantryTex.needsUpdate = true;
  };
  drawGantrySign(21, 10, 0, 0, new Date().getFullYear() + 1);

  const gantryGroup = new THREE.Group();
  gantryGroup.position.z = -58;
  const gantrySpan = ROAD_WIDTH + 2.4;
  [-gantrySpan / 2, gantrySpan / 2].forEach((px) => {
    const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.42, 7.6, 0.42), poleMat);
    pillar.position.set(px, 3.8, 0);
    gantryGroup.add(pillar);
  });
  const trussBeam = new THREE.Mesh(new THREE.BoxGeometry(gantrySpan + 0.6, 0.38, 0.42), poleMat);
  trussBeam.position.set(0, 7.55, 0);
  gantryGroup.add(trussBeam);

  const signBoardFrame = new THREE.Mesh(
    new THREE.BoxGeometry(11.6, 2.55, 0.34),
    new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.3, metalness: 0.8 })
  );
  signBoardFrame.position.set(0, 6.25, 0.25);
  const signScreen = new THREE.Mesh(
    new THREE.PlaneGeometry(11.2, 2.3),
    new THREE.MeshBasicMaterial({ map: gantryTex })
  );
  signScreen.position.set(0, 6.25, 0.43);
  gantryGroup.add(signBoardFrame, signScreen);
  scene.add(gantryGroup);

  // 3D Falling Snow Particle System
  const snowCount = 520;
  const snowPositions = new Float32Array(snowCount * 3);
  for (let i = 0; i < snowCount; i++) {
    snowPositions[i * 3] = (Math.random() - 0.5) * 44;
    snowPositions[i * 3 + 1] = Math.random() * 18;
    snowPositions[i * 3 + 2] = 14 - Math.random() * 110;
  }
  const snowGeo = new THREE.BufferGeometry();
  snowGeo.setAttribute('position', new THREE.BufferAttribute(snowPositions, 3));
  const glowSprite = createSoftGlowTexture();
  const snowPoints = new THREE.Points(
    snowGeo,
    new THREE.PointsMaterial({
      color: 0xf1f5f9,
      map: glowSprite,
      size: 0.34,
      transparent: true,
      opacity: 0.78,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    })
  );
  scene.add(snowPoints);

  const updateScroll = (
    distanceDelta: number,
    dt: number,
    steerInput: number,
    isNitro: boolean
  ) => {
    // Scroll asphalt & snowy terrain textures backward (+V / -V)
    roadTex.offset.y += distanceDelta * 0.042;
    snowTex.offset.y += distanceDelta * 0.04;

    neonEdgeLeftMat.color.setHex(isNitro ? 0x38bdf8 : 0x7dd3fc);
    neonEdgeRightMat.color.setHex(isNitro ? 0x7dd3fc : 0xc084fc);

    // Advance streetlamps, palms & skyscrapers toward +Z camera and wrap back
    const totalLampSpan = lampCount * lampSpacing;
    for (const pair of lampPairs) {
      pair.position.z += distanceDelta;
      if (pair.position.z > 24) {
        pair.position.z -= totalLampSpan;
      }
    }

    const totalPalmSpan = palmCount * palmSpacing;
    for (const pair of palmPairs) {
      pair.position.z += distanceDelta;
      if (pair.position.z > 24) {
        pair.position.z -= totalPalmSpan;
      }
    }

    const totalSkySpan = blockCount * blockSpacing;
    for (const row of skylineBlocks) {
      row.position.z += distanceDelta;
      if (row.position.z > 30) {
        row.position.z -= totalSkySpan;
      }
    }

    // Advance New Year overhead countdown portal
    gantryGroup.position.z += distanceDelta;
    if (gantryGroup.position.z > 24) {
      gantryGroup.position.z -= 165;
    }

    // Blow 3D snowflakes dynamically with car speed & lateral drift
    const posAttr = snowPoints.geometry.getAttribute('position') as THREE.BufferAttribute;
    for (let i = 0; i < snowCount; i++) {
      const idx = i * 3;
      snowPositions[idx] -= steerInput * 4.5 * dt;
      snowPositions[idx + 1] -= (2.8 + (i % 4) * 0.6) * dt;
      snowPositions[idx + 2] += distanceDelta * 0.85 + 6 * dt;

      if (snowPositions[idx + 1] < 0) {
        snowPositions[idx + 1] = 17.5;
        snowPositions[idx] = (Math.random() - 0.5) * 44;
      }
      if (snowPositions[idx + 2] > 16) {
        snowPositions[idx + 2] = -95 - Math.random() * 15;
        snowPositions[idx] = (Math.random() - 0.5) * 44;
      }
    }
    posAttr.needsUpdate = true;
  };

  const dispose = () => {
    roadTex.dispose();
    snowTex.dispose();
    facadeTex.dispose();
    glowSprite.dispose();
    gantryTex.dispose();
  };

  return {
    roadTex,
    snowTex,
    lampPairs,
    palmPairs,
    skylineBlocks,
    snowPoints,
    snowPositions,
    neonEdgeLeftMat,
    neonEdgeRightMat,
    updateScroll,
    updateNewYearCountdown: drawGantrySign,
    dispose,
  };
}
