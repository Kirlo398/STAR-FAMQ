import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

export type SceneVariant = 'public' | 'media' | 'promo' | 'drift' | 'aim' | 'admin';

interface Scene3DProps {
  variant: SceneVariant;
  liteMode: boolean;
}

interface WebGLCaps {
  supported: boolean;
  software: boolean;
}

function getWebGLCapabilities(): WebGLCaps {
  if (typeof document === 'undefined') return { supported: false, software: true };
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2') || canvas.getContext('webgl');
    if (!gl) return { supported: false, software: true };
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) || '');
    const software = /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    return { supported: true, software };
  } catch {
    return { supported: false, software: true };
  }
}

/** Гостра чотирипроменева зірка зі скошеними гранями */
function createStarGeometry(long: number, short: number, depth: number) {
  const shape = new THREE.Shape();
  const points: [number, number][] = [
    [0, long],
    [0.18, 0.36],
    [short, 0],
    [0.18, -0.36],
    [0, -long],
    [-0.18, -0.36],
    [-short, 0],
    [-0.18, 0.36],
  ];
  shape.moveTo(points[0][0], points[0][1]);
  points.slice(1).forEach(([x, y]) => shape.lineTo(x, y));
  shape.closePath();
  const geometry = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelThickness: 0.12,
    bevelSize: 0.06,
    bevelSegments: 2,
  });
  geometry.center();
  return geometry;
}

/** Кристалічна шестипроменева сніжинка для сторінки дрифту */
function createPrismBarGeometry(length: number, radius: number) {
  const geo = new THREE.CylinderGeometry(radius, radius, length, 6);
  geo.center();
  return geo;
}

// Модульні перевикористовувані об'єкти для уникнення GC у циклі рендеру
const _tmpMatrix = new THREE.Matrix4();
const _tmpDummy = new THREE.Object3D();

export function Scene3D({ variant, liteMode }: Scene3DProps) {
  const hostRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;

    const caps = getWebGLCapabilities();
    if (!caps.supported) return;
    const isSoftwareGl = caps.software;
    const isHeavyPage = variant === 'drift' || variant === 'aim';
    const isSubtlePage = variant === 'admin';

    let renderer: THREE.WebGLRenderer | null = null;
    const disposables: Array<{ dispose: () => void }> = [];
    let frame = 0;
    let timeoutId = 0;
    let disposed = false;

    const cleanupDom = () => {
      if (renderer?.domElement.parentNode === host) {
        host.removeChild(renderer.domElement);
      }
    };

    try {
      renderer = new THREE.WebGLRenderer({
        alpha: true,
        antialias: !liteMode && !isSoftwareGl && !isHeavyPage,
        powerPreference: isHeavyPage ? 'low-power' : 'high-performance',
      });
      const activeRenderer = renderer;
      activeRenderer.outputColorSpace = THREE.SRGBColorSpace;
      activeRenderer.toneMapping = THREE.ACESFilmicToneMapping;
      activeRenderer.toneMappingExposure = isSubtlePage ? 0.92 : 1.16;
      activeRenderer.setPixelRatio(
        isSoftwareGl || isHeavyPage
          ? 1
          : Math.min(window.devicePixelRatio || 1, liteMode ? 1 : 1.75)
      );
      host.innerHTML = '';
      host.appendChild(activeRenderer.domElement);

      const scene = new THREE.Scene();
      scene.fog = new THREE.FogExp2(0x04060d, 0.032);
      const camera = new THREE.PerspectiveCamera(44, 1, 0.1, 65);
      camera.position.set(0, 0.2, 10.6);

      try {
        const pmrem = new THREE.PMREMGenerator(activeRenderer);
        const room = new RoomEnvironment();
        const envTarget = pmrem.fromScene(room, 0.04);
        scene.environment = envTarget.texture;
        room.dispose();
        pmrem.dispose();
        disposables.push(envTarget);
      } catch {
        // Fallback до базового освітлення без env map
      }

      // 3-точкове студійне освітлення + автономна світлова хвиля
      const hemiLight = new THREE.HemisphereLight(0xdbeafe, 0x0b1022, 0.78);
      scene.add(hemiLight);

      const iceKey = new THREE.DirectionalLight(0x7dd3fc, 2.2);
      iceKey.position.set(5, 6, 4);
      scene.add(iceKey);

      const warmAccent = new THREE.DirectionalLight(0xf3e8ff, 1.35);
      warmAccent.position.set(-5, 3.5, 2.5);
      scene.add(warmAccent);

      const indigoRim = new THREE.DirectionalLight(0x818cf8, 2.5);
      indigoRim.position.set(-6, -2.5, -4);
      scene.add(indigoRim);

      const platinumSweep = new THREE.PointLight(0xeef6ff, 15, 26, 1.5);
      platinumSweep.position.set(0, 2, 5);
      scene.add(platinumSweep);

      const auraLight = new THREE.PointLight(0x7dd3fc, 8, 28, 1.4);
      auraLight.position.set(3, 1.5, 2);
      scene.add(auraLight);

      const chrome = new THREE.MeshPhysicalMaterial({
        color: 0xeaf1ff,
        metalness: 0.96,
        roughness: 0.14,
        clearcoat: 1,
        clearcoatRoughness: 0.08,
        envMapIntensity: 1.25,
      });
      const brushedSlate = new THREE.MeshStandardMaterial({
        color: 0x3b486b,
        metalness: 0.88,
        roughness: 0.42,
        envMapIntensity: 0.95,
      });
      const iceGlass = new THREE.MeshPhysicalMaterial({
        color: 0xbae6fd,
        metalness: 0.2,
        roughness: 0.1,
        transparent: true,
        opacity: isSubtlePage ? 0.24 : 0.38,
        clearcoat: 1,
        clearcoatRoughness: 0.06,
        depthWrite: false,
      });
      const rimWireMat = new THREE.MeshStandardMaterial({
        color: 0x818cf8,
        metalness: 0.82,
        roughness: 0.24,
        transparent: true,
        opacity: isSubtlePage ? 0.38 : 0.58,
      });
      const cyanGlowLineMat = new THREE.MeshBasicMaterial({
        color: 0x7dd3fc,
        transparent: true,
        opacity: isSubtlePage ? 0.22 : 0.42,
        wireframe: true,
      });
      disposables.push(chrome, brushedSlate, iceGlass, rimWireMat, cyanGlowLineMat);

      const track = <T extends THREE.BufferGeometry>(g: T) => {
        disposables.push(g);
        return g;
      };

      // Головна багатокомпонентна 3D-скульптура для кожної сторінки
      const hero = new THREE.Group();
      scene.add(hero);
      const spinners: Array<{ obj: THREE.Object3D; rx: number; ry: number; rz: number }> = [];
      const pulseWaves: THREE.Mesh[] = [];
      const tunnelRings: THREE.Mesh[] = [];

      const addSpinner = (obj: THREE.Object3D, rx: number, ry: number, rz = 0) => {
        hero.add(obj);
        spinners.push({ obj, rx, ry, rz });
      };

      if (variant === 'public') {
        // 1. Композитна платинова зірка + внутрішнє кристалічне ядро + 2 гіро-кільця + вузол + сателіти
        hero.add(new THREE.Mesh(track(createStarGeometry(2.15, 1.25, 0.28)), chrome));
        const innerCore = new THREE.Mesh(track(new THREE.OctahedronGeometry(0.44)), brushedSlate);
        addSpinner(innerCore, 0.008, -0.012, 0.005);

        const outerHalo = new THREE.Mesh(
          track(new THREE.TorusGeometry(2.18, 0.028, 12, 96)),
          iceGlass
        );
        outerHalo.rotation.x = 0.62;
        addSpinner(outerHalo, 0.003, 0.0055, 0.0015);

        const innerGyro = new THREE.Mesh(
          track(new THREE.TorusGeometry(1.66, 0.018, 10, 84)),
          rimWireMat
        );
        innerGyro.rotation.y = 0.85;
        addSpinner(innerGyro, -0.004, 0.007, 0.002);

        const energyRibbon = new THREE.Mesh(
          track(new THREE.TorusKnotGeometry(1.22, 0.018, 72, 8, 2, 3)),
          cyanGlowLineMat
        );
        addSpinner(energyRibbon, 0.0015, -0.0035, 0.002);

        const satGeo = track(new THREE.OctahedronGeometry(0.14));
        const satRing = new THREE.Group();
        for (let i = 0; i < 4; i += 1) {
          const angle = (i / 4) * Math.PI * 2;
          const sat = new THREE.Mesh(satGeo, i % 2 === 0 ? chrome : rimWireMat);
          sat.position.set(Math.cos(angle) * 2.55, Math.sin(angle) * 2.55, 0);
          satRing.add(sat);
        }
        addSpinner(satRing, 0.001, 0.002, 0.008);
      } else if (variant === 'media') {
        // 2. Голографічний центр трансляцій: 3 орбіти + імпульсне ядро + хвилі ефіру + маяки
        const radii = [0.92, 1.48, 2.04];
        radii.forEach((radius, i) => {
          const mat = i === 0 ? chrome : i === 1 ? iceGlass : rimWireMat;
          const ring = new THREE.Mesh(
            track(new THREE.TorusGeometry(radius, i === 0 ? 0.068 : 0.032, 14, 96)),
            mat
          );
          ring.rotation.set(i * 0.85, i * 0.65, 0);
          addSpinner(ring, 0.0035 + i * 0.0015, 0.0055 - i * 0.001, 0.002);
        });
        const core = new THREE.Mesh(track(new THREE.OctahedronGeometry(0.42)), chrome);
        addSpinner(core, 0.01, 0.014, 0.004);

        const beaconGeo = track(new THREE.SphereGeometry(0.11, 14, 14));
        const beaconGroup = new THREE.Group();
        for (let i = 0; i < 3; i += 1) {
          const angle = (i / 3) * Math.PI * 2;
          const beacon = new THREE.Mesh(beaconGeo, i === 0 ? chrome : rimWireMat);
          beacon.position.set(Math.cos(angle) * 2.4, Math.sin(angle) * 2.4, 0);
          beaconGroup.add(beacon);
        }
        addSpinner(beaconGroup, 0.002, 0.003, -0.007);

        const waveGeo = track(new THREE.RingGeometry(0.55, 0.64, 48));
        for (let i = 0; i < 2; i += 1) {
          const waveMat = new THREE.MeshBasicMaterial({
            color: i === 0 ? 0x7dd3fc : 0xa5b4fc,
            side: THREE.DoubleSide,
            transparent: true,
            opacity: 0.3,
            depthWrite: false,
          });
          disposables.push(waveMat);
          const wave = new THREE.Mesh(waveGeo, waveMat);
          wave.userData = { phase: i * Math.PI };
          hero.add(wave);
          pulseWaves.push(wave);
        }
      } else if (variant === 'promo') {
        // 3. Кристалічна призма-сейф + каркас + 6 монет + нахилений сапфіровий ореол
        const prism = new THREE.Mesh(track(new THREE.OctahedronGeometry(1.18)), chrome);
        addSpinner(prism, 0.004, 0.0085, 0.002);

        const shell = new THREE.Mesh(
          track(new THREE.OctahedronGeometry(1.52, 0)),
          cyanGlowLineMat
        );
        addSpinner(shell, -0.003, -0.006, 0.0025);

        const ring = new THREE.Mesh(
          track(new THREE.TorusGeometry(2.18, 0.025, 12, 96)),
          iceGlass
        );
        ring.rotation.x = 0.45;
        addSpinner(ring, 0.002, 0.004, -0.003);

        const coinGeo = track(new THREE.CylinderGeometry(0.36, 0.36, 0.09, 28));
        const coinsGroup = new THREE.Group();
        for (let i = 0; i < 6; i += 1) {
          const coin = new THREE.Mesh(coinGeo, i % 2 === 0 ? chrome : brushedSlate);
          const angle = (i / 6) * Math.PI * 2;
          coin.position.set(Math.cos(angle) * 2.25, Math.sin(angle) * 2.25, 0);
          coin.rotation.x = Math.PI * 0.35;
          coinsGroup.add(coin);
        }
        addSpinner(coinsGroup, 0.0025, -0.003, 0.006);
      } else if (variant === 'drift') {
        // 4. Льодовий тунель швидкості + сніжні призми на периферії (центр вільний для гри)
        const gateGeo = track(new THREE.TorusGeometry(2.2, 0.03, 8, 48));
        for (let i = 0; i < 5; i += 1) {
          const gate = new THREE.Mesh(gateGeo, i % 2 === 0 ? iceGlass : rimWireMat);
          gate.position.set(0, 0, -i * 2.4);
          gate.rotation.z = i * 0.28;
          hero.add(gate);
          tunnelRings.push(gate);
        }

        const flakeGroup = new THREE.Group();
        const barGeo = track(createPrismBarGeometry(2.1, 0.045));
        for (let i = 0; i < 3; i += 1) {
          const bar = new THREE.Mesh(barGeo, chrome);
          bar.rotation.z = (i * Math.PI) / 3;
          flakeGroup.add(bar);
        }
        addSpinner(flakeGroup, 0.003, 0.006, 0.004);
      } else if (variant === 'aim') {
        // 5. Тактична сфера прицілювання з кільцями та гострими вістрями
        const outerCal = new THREE.Mesh(
          track(new THREE.TorusGeometry(2.05, 0.028, 10, 72)),
          rimWireMat
        );
        addSpinner(outerCal, 0.0025, 0.0045, 0.003);

        const innerCal = new THREE.Mesh(
          track(new THREE.TorusGeometry(1.38, 0.022, 10, 64)),
          iceGlass
        );
        addSpinner(innerCal, -0.004, 0.0035, -0.004);

        const bladesGroup = new THREE.Group();
        const bladeGeo = track(new THREE.ConeGeometry(0.11, 0.72, 4));
        for (let i = 0; i < 4; i += 1) {
          const blade = new THREE.Mesh(bladeGeo, chrome);
          const angle = (i * Math.PI) / 2;
          blade.position.set(Math.cos(angle) * 1.72, Math.sin(angle) * 1.72, 0);
          blade.rotation.z = angle + Math.PI / 2;
          bladesGroup.add(blade);
        }
        addSpinner(bladesGroup, 0.001, 0.002, 0.0075);

        const targetCore = new THREE.Mesh(track(new THREE.OctahedronGeometry(0.32)), chrome);
        addSpinner(targetCore, 0.012, -0.015, 0.005);
      } else {
        // 6. Адмін-панель: стримана архітектурна цитадель безпеки
        const vaultCore = new THREE.Mesh(
          track(new THREE.IcosahedronGeometry(1.1, 0)),
          brushedSlate
        );
        addSpinner(vaultCore, 0.002, 0.0035, 0.001);

        const wireCage = new THREE.Mesh(
          track(new THREE.IcosahedronGeometry(1.48, 0)),
          cyanGlowLineMat
        );
        addSpinner(wireCage, -0.0015, -0.0025, 0.001);

        const ringA = new THREE.Mesh(
          track(new THREE.TorusGeometry(2.05, 0.016, 10, 84)),
          rimWireMat
        );
        ringA.rotation.x = 0.75;
        addSpinner(ringA, 0.0015, 0.003, 0);

        const ringB = new THREE.Mesh(
          track(new THREE.TorusGeometry(1.72, 0.012, 10, 72)),
          iceGlass
        );
        ringB.rotation.y = 0.65;
        addSpinner(ringB, -0.002, 0.0025, 0.0015);
      }

      // Instanced кристалічні осколки по краях екрану (1 draw call!)
      const shardCount = isSubtlePage ? 12 : isHeavyPage || liteMode ? 14 : 26;
      const shardGeo = track(createStarGeometry(0.36, 0.14, 0.04));
      const shardMesh = new THREE.InstancedMesh(shardGeo, chrome, shardCount);
      shardMesh.frustumCulled = false;
      const shardData = Array.from({ length: shardCount }, (_, i) => {
        const side = i % 2 === 0 ? 1 : -1;
        const spread = 0.56 + ((i * 37) % 100) / 180;
        const yBase = ((i * 53) % 100) / 100 * 12 - 6;
        const z = -1.8 - ((i * 29) % 100) / 100 * 6.5;
        const scale = 0.4 + ((i * 19) % 100) / 140;
        const speed = 0.22 + ((i * 41) % 100) / 260;
        const phase = i * 1.37;
        return { side, spread, yBase, z, scale, speed, phase };
      });
      scene.add(shardMesh);

      // Зоряний пил з м’яким плавно-кольоровим відблиском
      const dustCount = isSubtlePage ? 42 : isHeavyPage || liteMode ? 48 : 110;
      const dustPos = new Float32Array(dustCount * 3);
      for (let i = 0; i < dustCount; i += 1) {
        dustPos[i * 3] = (Math.random() - 0.5) * 26;
        dustPos[i * 3 + 1] = (Math.random() - 0.5) * 15;
        dustPos[i * 3 + 2] = -2 - Math.random() * 11;
      }
      const dustGeo = track(new THREE.BufferGeometry());
      dustGeo.setAttribute('position', new THREE.BufferAttribute(dustPos, 3));
      const dustMat = new THREE.PointsMaterial({
        color: variant === 'promo' ? 0xe0e7ff : 0xcfe8ff,
        size: isSubtlePage ? 0.036 : 0.052,
        transparent: true,
        opacity: isSubtlePage ? 0.3 : 0.48,
        depthWrite: false,
      });
      disposables.push(dustMat);
      const dustPoints = new THREE.Points(dustGeo, dustMat);
      scene.add(dustPoints);

      let cachedHalfWidth = 8;
      const resize = () => {
        if (disposed) return;
        const width = Math.max(1, window.innerWidth);
        const height = Math.max(1, window.innerHeight);
        activeRenderer.setSize(width, height);
        camera.aspect = width / height;
        camera.updateProjectionMatrix();
        cachedHalfWidth = Math.tan((camera.fov * Math.PI) / 360) * camera.position.z * camera.aspect;
        const narrow = width < 768;
        if (variant === 'admin') {
          hero.position.set(cachedHalfWidth * 0.72, narrow ? 2.4 : 1.15, -2.5);
          hero.scale.setScalar(narrow ? 0.42 : 0.72);
        } else if (isHeavyPage) {
          hero.position.set(narrow ? cachedHalfWidth * 0.74 : cachedHalfWidth * 0.84, narrow ? 2.6 : 0.95, -2.4);
          hero.scale.setScalar(narrow ? 0.36 : 0.68);
        } else {
          hero.position.set(narrow ? cachedHalfWidth * 0.66 : cachedHalfWidth * 0.78, narrow ? 2.5 : 0.75, -1.6);
          hero.scale.setScalar(narrow ? 0.4 : 0.82);
        }
      };
      resize();

      // ЛИШЕ скрол-паралакс — ЖОДНОГО відстеження курсора!
      let scrollRatio = 0;
      const onScroll = () => {
        const docH = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
        scrollRatio = THREE.MathUtils.clamp(window.scrollY / docH, 0, 1);
      };
      const onContextLost = (event: Event) => {
        event.preventDefault();
        disposed = true;
        cancelAnimationFrame(frame);
        clearTimeout(timeoutId);
      };

      window.addEventListener('resize', resize);
      window.addEventListener('scroll', onScroll, { passive: true });
      activeRenderer.domElement.addEventListener('webglcontextlost', onContextLost);
      onScroll();

      let last = performance.now();
      let time = 0;

      const afterDraw = (cb: () => void) => {
        if (disposed) return;
        try {
          const gl = activeRenderer.getContext() as WebGL2RenderingContext;
          if (
            typeof WebGL2RenderingContext !== 'undefined' &&
            gl instanceof WebGL2RenderingContext &&
            typeof gl.fenceSync === 'function'
          ) {
            const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
            gl.flush();
            let attempts = 0;
            const poll = () => {
              if (disposed) {
                if (sync) gl.deleteSync(sync);
                return;
              }
              attempts += 1;
              const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
              if (state === gl.UNSIGNALED && attempts < 24) {
                timeoutId = window.setTimeout(poll, 8);
              } else {
                if (sync) gl.deleteSync(sync);
                timeoutId = window.setTimeout(cb, 85);
              }
            };
            timeoutId = window.setTimeout(poll, 8);
            return;
          }
        } catch {
          // Фолбек на таймер
        }
        timeoutId = window.setTimeout(cb, 90);
      };

      const render = () => {
        if (disposed) return;
        const now = performance.now();
        const delta = now - last;
        if (!isSoftwareGl && (liteMode || isHeavyPage) && delta < 30) {
          frame = requestAnimationFrame(render);
          return;
        }
        last = now;
        const dt = Math.min(delta, 100) / 1000;
        time += dt;

        // Автономний кінематографічний проліт камери (без прив’язки до мишки)
        const targetCamZ = 10.6 - scrollRatio * 1.2;
        const targetCamX = Math.sin(time * 0.22) * 0.35;
        const targetCamY = Math.cos(time * 0.18) * 0.22 + (0.25 - scrollRatio * 0.55);
        camera.position.z = THREE.MathUtils.damp(camera.position.z, targetCamZ, 2.5, dt);
        camera.position.x = THREE.MathUtils.damp(camera.position.x, targetCamX, 2.2, dt);
        camera.position.y = THREE.MathUtils.damp(camera.position.y, targetCamY, 2.2, dt);

        // Автономне плавне обертання та дихання головної скульптури
        const baseHeroY = window.innerWidth < 768 ? 2.5 : variant === 'admin' ? 1.15 : 0.78;
        hero.position.y = baseHeroY + Math.sin(time * 0.75) * 0.28;
        hero.rotation.y = Math.sin(time * 0.42) * 0.52 + time * 0.16 + scrollRatio * 0.9;
        hero.rotation.x = Math.sin(time * 0.28) * 0.16;

        for (let i = 0; i < spinners.length; i += 1) {
          const s = spinners[i];
          s.obj.rotation.x += s.rx * (dt * 60);
          s.obj.rotation.y += s.ry * (dt * 60);
          s.obj.rotation.z += s.rz * (dt * 60);
        }

        // Хвилі сигналу на сторінці Медіа
        for (let i = 0; i < pulseWaves.length; i += 1) {
          const w = pulseWaves[i];
          const phase = ((time * 0.42 + w.userData.phase / (Math.PI * 2)) % 1);
          w.scale.setScalar(1 + phase * 3.8);
          const mat = w.material as THREE.MeshBasicMaterial;
          mat.opacity = (1 - phase) * 0.34;
        }

        // Тунельний рух кілець швидкості на сторінці Дрифту
        for (let i = 0; i < tunnelRings.length; i += 1) {
          const gate = tunnelRings[i];
          gate.position.z += dt * 2.1;
          gate.rotation.z += dt * (i % 2 === 0 ? 0.35 : -0.35);
          if (gate.position.z > 2.2) {
            gate.position.z = -9.8;
          }
        }

        // Оновлення Instanced кристалічних осколків без алокацій
        for (let i = 0; i < shardCount; i += 1) {
          const d = shardData[i];
          _tmpDummy.position.set(
            d.side * d.spread * (cachedHalfWidth + 0.9),
            d.yBase + Math.sin(time * d.speed + d.phase) * 0.65 + scrollRatio * 1.4,
            d.z
          );
          _tmpDummy.rotation.set(
            time * d.speed * 0.9 + d.phase,
            time * d.speed * 1.2 + d.phase * 0.7,
            time * d.speed * 0.5
          );
          _tmpDummy.scale.setScalar(d.scale);
          _tmpDummy.updateMatrix();
          _tmpMatrix.copy(_tmpDummy.matrix);
          shardMesh.setMatrixAt(i, _tmpMatrix);
        }
        shardMesh.instanceMatrix.needsUpdate = true;

        dustPoints.rotation.y = time * 0.022;
        dustPoints.rotation.x = Math.sin(time * 0.14) * 0.05;
        dustPoints.position.y = -scrollRatio * 0.9;

        // Автономні переливи студійного світла
        platinumSweep.position.set(
          Math.sin(time * 0.62) * 7.5,
          Math.cos(time * 0.44) * 3.8,
          4.6
        );
        const pulse = Math.sin(time * 0.9) * 0.5 + 0.5;
        auraLight.intensity = 5 + pulse * 13;
        auraLight.position.set(
          Math.cos(time * 0.52) * 6.5,
          Math.sin(time * 0.36) * 2.8,
          2.8
        );

        try {
          activeRenderer.render(scene, camera);
        } catch {
          disposed = true;
          return;
        }

        if (isSoftwareGl) afterDraw(render);
        else frame = requestAnimationFrame(render);
      };

      frame = requestAnimationFrame(render);

      return () => {
        disposed = true;
        cancelAnimationFrame(frame);
        clearTimeout(timeoutId);
        window.removeEventListener('resize', resize);
        window.removeEventListener('scroll', onScroll);
        activeRenderer.domElement.removeEventListener('webglcontextlost', onContextLost);
        disposables.forEach((item) => item.dispose());
        activeRenderer.dispose();
        cleanupDom();
      };
    } catch {
      disposed = true;
      cancelAnimationFrame(frame);
      clearTimeout(timeoutId);
      disposables.forEach((item) => item.dispose());
      renderer?.dispose();
      cleanupDom();
      return undefined;
    }
  }, [variant, liteMode]);

  return <div ref={hostRef} aria-hidden="true" className="scene-3d" />;
}
