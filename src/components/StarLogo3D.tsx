import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { RectAreaLightUniformsLib } from 'three/addons/lights/RectAreaLightUniformsLib.js';
import { STAR_LOGO_SRC } from '../config/siteConfig';

interface StarLogo3DProps {
  /** Легкий режим (відключає WebGL та лишає оптимізовану CSS 3D-анімацію) */
  liteMode?: boolean;
  /** Масштаб / висота контейнера */
  className?: string;
}

const LOGO_ASPECT = 1536 / 1024; // 1.5
const DEPTH_LAYERS = 16;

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

function createRadialShadowTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createRadialGradient(
      size / 2,
      size / 2,
      size * 0.04,
      size / 2,
      size / 2,
      size * 0.5
    );
    grad.addColorStop(0, 'rgba(125, 211, 252, 0.3)');
    grad.addColorStop(0.42, 'rgba(129, 140, 248, 0.13)');
    grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function createSpecularMaskTexture(): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#d4d4d4';
    ctx.fillRect(0, 0, size, size);
    const sheen = ctx.createLinearGradient(0, 0, size, size);
    sheen.addColorStop(0, 'rgba(255,255,255,0.48)');
    sheen.addColorStop(0.45, 'rgba(120,120,120,0.34)');
    sheen.addColorStop(0.55, 'rgba(255,255,255,0.82)');
    sheen.addColorStop(1, 'rgba(160,160,160,0.28)');
    ctx.fillStyle = sheen;
    ctx.fillRect(0, 0, size, size);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.NoColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Автономний CSS 3D-фолбек без прив'язки до курсора.
 */
function StarLogoLite({ className }: { className?: string }) {
  return (
    <div
      className={`relative flex items-center justify-center select-none ${className || ''}`}
      style={{ perspective: '1000px' }}
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-[10%] bottom-[8%] h-[24%] rounded-full"
        style={{
          background:
            'radial-gradient(ellipse at center, rgba(125,211,252,0.24) 0%, rgba(129,140,248,0.09) 50%, transparent 76%)',
          filter: 'blur(22px)',
        }}
      />
      <div
        className="relative w-full max-w-[540px] animate-logo-float"
        style={{ transformStyle: 'preserve-3d' }}
      >
        <img
          src={STAR_LOGO_SRC}
          alt=""
          aria-hidden="true"
          draggable={false}
          referrerPolicy="no-referrer"
          className="pointer-events-none absolute inset-0 w-full h-auto object-contain opacity-30 brightness-0 invert-[0.2]"
          style={{ transform: 'translate3d(0, 8px, -18px)' }}
        />
        <img
          src={STAR_LOGO_SRC}
          alt=""
          aria-hidden="true"
          draggable={false}
          referrerPolicy="no-referrer"
          className="pointer-events-none absolute inset-0 w-full h-auto object-contain opacity-45 brightness-0 invert-[0.45]"
          style={{ transform: 'translate3d(0, 4px, -9px)' }}
        />
        <img
          src={STAR_LOGO_SRC}
          alt="Об’ємний логотип STAR famQ"
          draggable={false}
          referrerPolicy="no-referrer"
          className="relative w-full h-auto object-contain star-logo-shadow contrast-125"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 overflow-hidden"
          style={{
            WebkitMaskImage: `url(${STAR_LOGO_SRC})`,
            maskImage: `url(${STAR_LOGO_SRC})`,
            WebkitMaskSize: 'contain',
            maskSize: 'contain',
            WebkitMaskRepeat: 'no-repeat',
            maskRepeat: 'no-repeat',
            WebkitMaskPosition: 'center',
            maskPosition: 'center',
          }}
        >
          <div className="star-chrome-sweep absolute -inset-y-4 w-1/3 bg-gradient-to-r from-transparent via-[#bae6fd]/65 to-transparent -skew-x-12" />
        </div>
      </div>
    </div>
  );
}

export function StarLogo3D({ liteMode = false, className }: StarLogo3DProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [webglUnavailable, setWebglUnavailable] = useState(false);

  useEffect(() => {
    if (liteMode) return;
    const container = mountRef.current;
    if (!container) return;

    const caps = getWebGLCapabilities();
    if (!caps.supported) {
      setWebglUnavailable(true);
      return;
    }

    const isSoftwareGl = caps.software;
    const disposables: Array<{ dispose: () => void }> = [];
    let renderer: THREE.WebGLRenderer | null = null;
    let frameId = 0;
    let disposed = false;

    try {
      const scene = new THREE.Scene();

      const width = Math.max(240, container.clientWidth || 640);
      const height = Math.max(200, container.clientHeight || 420);

      const camera = new THREE.PerspectiveCamera(34, width / height, 0.1, 40);
      camera.position.set(0, 0.08, 6.2);

      renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        alpha: true,
        powerPreference: 'high-performance',
      });
      const activeRenderer = renderer;
      activeRenderer.setClearColor(0x000000, 0);
      activeRenderer.outputColorSpace = THREE.SRGBColorSpace;
      activeRenderer.toneMapping = THREE.ACESFilmicToneMapping;
      activeRenderer.toneMappingExposure = 1.2;
      activeRenderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
      activeRenderer.setSize(width, height);
      activeRenderer.shadowMap.enabled = false;

      const domCanvas = activeRenderer.domElement;
      domCanvas.style.width = '100%';
      domCanvas.style.height = '100%';
      domCanvas.style.display = 'block';
      container.innerHTML = '';
      container.appendChild(domCanvas);

      try {
        const pmremGenerator = new THREE.PMREMGenerator(activeRenderer);
        const roomEnv = new RoomEnvironment();
        const envTarget = pmremGenerator.fromScene(roomEnv, 0.04);
        scene.environment = envTarget.texture;
        roomEnv.dispose();
        pmremGenerator.dispose();
        disposables.push(envTarget);
      } catch {
        // Fallback без середовища
      }

      // Студійна 3-точкова світлова схема з автономним переливом відблисків
      const hemiLight = new THREE.HemisphereLight(0xf0f6ff, 0x0b1124, 0.94);
      scene.add(hemiLight);

      const keyLight = new THREE.DirectionalLight(0xf4f8ff, 2.35);
      keyLight.position.set(3.2, 4.0, 5.2);
      scene.add(keyLight);

      const fillLight = new THREE.DirectionalLight(0x93c5fd, 1.2);
      fillLight.position.set(-4.2, -1.2, 3.0);
      scene.add(fillLight);

      const rimLight = new THREE.DirectionalLight(0xa5b4fc, 2.75);
      rimLight.position.set(0.5, 3.0, -5.0);
      scene.add(rimLight);

      const orbitLight = new THREE.PointLight(0xeaf4ff, 14.0, 12, 1.65);
      orbitLight.position.set(0, 0.6, 3.4);
      scene.add(orbitLight);

      const sweepLight = new THREE.PointLight(0x7dd3fc, 16.0, 11, 1.6);
      sweepLight.position.set(-3.2, 0.8, 2.7);
      scene.add(sweepLight);

      const sweepLightBack = new THREE.PointLight(0xa5b4fc, 13.0, 10, 1.65);
      sweepLightBack.position.set(3.2, -0.5, 2.2);
      scene.add(sweepLightBack);

      if (!isSoftwareGl) {
        RectAreaLightUniformsLib.init();
        const topSoftbox = new THREE.RectAreaLight(0xeef6ff, 3.1, 5.5, 1.4);
        topSoftbox.position.set(0, 3.4, 2.6);
        topSoftbox.lookAt(0, 0, 0);
        scene.add(topSoftbox);

        const leftStrip = new THREE.RectAreaLight(0x7dd3fc, 2.1, 1.2, 4.2);
        leftStrip.position.set(-4.2, 0.2, 2.2);
        leftStrip.lookAt(0, 0, 0);
        scene.add(leftStrip);
      }

      const emblemGroup = new THREE.Group();
      scene.add(emblemGroup);

      // Потрійна орбітальна система з сапфірово-платиновим блиском
      const ringGroup = new THREE.Group();
      ringGroup.position.set(0, 0, -0.45);
      emblemGroup.add(ringGroup);

      const outerRingGeo = new THREE.TorusGeometry(2.18, 0.011, 12, 108);
      const ringMat = new THREE.MeshStandardMaterial({
        color: 0xcfe8ff,
        metalness: 0.95,
        roughness: 0.18,
        transparent: true,
        opacity: 0.38,
      });
      const outerRing = new THREE.Mesh(outerRingGeo, ringMat);
      outerRing.scale.set(1.06, 0.72, 1);
      ringGroup.add(outerRing);

      const innerRingGeo = new THREE.TorusGeometry(1.84, 0.007, 10, 90);
      const innerRingMat = new THREE.MeshStandardMaterial({
        color: 0xa5b4fc,
        metalness: 0.9,
        roughness: 0.26,
        transparent: true,
        opacity: 0.28,
      });
      const innerRing = new THREE.Mesh(innerRingGeo, innerRingMat);
      innerRing.rotation.x = 0.35;
      ringGroup.add(innerRing);

      const microRingGeo = new THREE.TorusGeometry(2.38, 0.005, 8, 96);
      const microRingMat = new THREE.MeshStandardMaterial({
        color: 0x7dd3fc,
        metalness: 0.88,
        roughness: 0.2,
        transparent: true,
        opacity: 0.22,
      });
      const microRing = new THREE.Mesh(microRingGeo, microRingMat);
      microRing.rotation.x = -0.55;
      ringGroup.add(microRing);

      // Орбітальні мікро-кристали навколо емблеми
      const satGeo = new THREE.OctahedronGeometry(0.065);
      const satMat = new THREE.MeshPhysicalMaterial({
        color: 0xe0f2fe,
        metalness: 0.92,
        roughness: 0.12,
        clearcoat: 1,
      });
      const satGroup = new THREE.Group();
      for (let i = 0; i < 4; i += 1) {
        const angle = (i / 4) * Math.PI * 2;
        const sat = new THREE.Mesh(satGeo, satMat);
        sat.position.set(Math.cos(angle) * 2.28, Math.sin(angle) * 1.54, 0.1);
        satGroup.add(sat);
      }
      ringGroup.add(satGroup);

      disposables.push(
        outerRingGeo,
        ringMat,
        innerRingGeo,
        innerRingMat,
        microRingGeo,
        microRingMat,
        satGeo,
        satMat
      );

      const shadowTex = createRadialShadowTexture();
      const shadowGeo = new THREE.PlaneGeometry(4.6, 2.6);
      const shadowMat = new THREE.MeshBasicMaterial({
        map: shadowTex,
        transparent: true,
        opacity: 0.62,
        depthWrite: false,
      });
      const shadowPlane = new THREE.Mesh(shadowGeo, shadowMat);
      shadowPlane.position.set(0, -1.62, -0.35);
      shadowPlane.rotation.x = -Math.PI * 0.44;
      scene.add(shadowPlane);
      disposables.push(shadowTex, shadowGeo, shadowMat);

      const crestGroup = new THREE.Group();
      emblemGroup.add(crestGroup);

      const logoW = 3.85;
      const logoH = logoW / LOGO_ASPECT;
      const extrusionDepth = 0.24;
      const crestGeo = new THREE.PlaneGeometry(logoW, logoH);
      const roughTex = createSpecularMaskTexture();
      disposables.push(crestGeo, roughTex);

      let logoLoaded = false;
      const loader = new THREE.TextureLoader();
      loader.setCrossOrigin('anonymous');
      loader.load(
        STAR_LOGO_SRC,
        (logoTex) => {
          if (disposed) {
            logoTex.dispose();
            return;
          }
          logoTex.colorSpace = THREE.SRGBColorSpace;
          logoTex.anisotropy = Math.min(8, activeRenderer.capabilities.getMaxAnisotropy());
          logoTex.needsUpdate = true;
          disposables.push(logoTex);

          const frontMat = new THREE.MeshPhysicalMaterial({
            map: logoTex,
            color: 0xffffff,
            metalness: 0.88,
            roughness: 0.14,
            roughnessMap: roughTex,
            clearcoat: 1.0,
            clearcoatRoughness: 0.06,
            alphaTest: 0.22,
            transparent: false,
            side: THREE.FrontSide,
            envMapIntensity: 1.45,
          });

          const backMat = new THREE.MeshPhysicalMaterial({
            map: logoTex,
            color: 0x9eb3d6,
            metalness: 0.92,
            roughness: 0.26,
            clearcoat: 0.8,
            clearcoatRoughness: 0.16,
            alphaTest: 0.22,
            transparent: false,
            side: THREE.FrontSide,
            envMapIntensity: 1.15,
          });

          const bevelEdgeMat = new THREE.MeshStandardMaterial({
            map: logoTex,
            color: 0xdbeafe,
            metalness: 0.95,
            roughness: 0.18,
            alphaTest: 0.24,
            side: THREE.DoubleSide,
            envMapIntensity: 1.25,
          });

          const coreDarkMat = new THREE.MeshStandardMaterial({
            map: logoTex,
            color: 0x1e2942,
            metalness: 0.82,
            roughness: 0.42,
            alphaTest: 0.26,
            side: THREE.DoubleSide,
            envMapIntensity: 0.85,
          });

          disposables.push(frontMat, backMat, bevelEdgeMat, coreDarkMat);

          for (let i = 0; i < DEPTH_LAYERS; i++) {
            const t = i / (DEPTH_LAYERS - 1);
            const z = (t - 0.5) * extrusionDepth;
            const isOuterBevel =
              i === 1 || i === DEPTH_LAYERS - 2 || i === 2 || i === DEPTH_LAYERS - 3;
            const scaleOffset = isOuterBevel ? 0.996 : 0.992 + (1 - Math.abs(t - 0.5) * 2) * 0.008;
            const layerMesh = new THREE.Mesh(crestGeo, isOuterBevel ? bevelEdgeMat : coreDarkMat);
            layerMesh.position.z = z;
            layerMesh.scale.set(scaleOffset, scaleOffset, 1);
            crestGroup.add(layerMesh);
          }

          const frontMesh = new THREE.Mesh(crestGeo, frontMat);
          frontMesh.position.z = extrusionDepth / 2 + 0.006;
          crestGroup.add(frontMesh);

          const backMesh = new THREE.Mesh(crestGeo, backMat);
          backMesh.position.z = -extrusionDepth / 2 - 0.006;
          backMesh.rotation.y = Math.PI;
          crestGroup.add(backMesh);

          logoLoaded = true;
          if (!isSoftwareGl) {
            try {
              activeRenderer.compile(scene, camera);
            } catch {
              // Ігноруємо помилку попередньої компіляції
            }
          }
        },
        undefined,
        () => {
          if (!disposed) {
            setWebglUnavailable(true);
          }
        }
      );

      // Льодовий зоряний пил навколо логотипа
      const particleCount = isSoftwareGl ? 36 : 96;
      const positions = new Float32Array(particleCount * 3);
      for (let i = 0; i < particleCount; i++) {
        positions[i * 3] = (Math.random() - 0.5) * 8.5;
        positions[i * 3 + 1] = (Math.random() - 0.5) * 4.8;
        positions[i * 3 + 2] = -1.2 - Math.random() * 2.8;
      }
      const pGeo = new THREE.BufferGeometry();
      pGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
      const pMat = new THREE.PointsMaterial({
        color: 0xbfe6ff,
        size: 0.032,
        transparent: true,
        opacity: 0.5,
        depthWrite: false,
      });
      const particles = new THREE.Points(pGeo, pMat);
      scene.add(particles);
      disposables.push(pGeo, pMat);

      let scrollFactor = 0;
      let currentRotX = 0;
      let currentRotY = 0;
      let currentPosX = 0;
      let currentPosY = 0;
      let lastTime = performance.now();
      let elapsed = 0;

      const handleScroll = () => {
        const maxScroll = Math.max(1, window.innerHeight * 0.9);
        scrollFactor = THREE.MathUtils.clamp(window.scrollY / maxScroll, 0, 1);
      };

      const handleResize = () => {
        if (disposed) return;
        const w = Math.max(240, container.clientWidth);
        const h = Math.max(200, container.clientHeight);
        camera.aspect = w / h;
        const responsiveScale = w < 460 ? 0.78 : w < 640 ? 0.88 : 1.0;
        camera.position.z = responsiveScale < 0.85 ? 7.2 : responsiveScale < 0.95 ? 6.6 : 6.1;
        camera.updateProjectionMatrix();
        activeRenderer.setSize(w, h);
      };

      const handleContextLost = (e: Event) => {
        e.preventDefault();
        if (!disposed) setWebglUnavailable(true);
      };

      window.addEventListener('scroll', handleScroll, { passive: true });
      window.addEventListener('resize', handleResize);
      domCanvas.addEventListener('webglcontextlost', handleContextLost);

      handleScroll();
      handleResize();

      function afterDraw(cb: () => void) {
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
                frameId = window.setTimeout(poll, 8);
              } else {
                if (sync) gl.deleteSync(sync);
                frameId = window.setTimeout(cb, 30);
              }
            };
            frameId = window.setTimeout(poll, 8);
            return;
          }
        } catch {
          // Фолбек на таймер
        }
        frameId = window.setTimeout(cb, 36);
      }

      const tick = () => {
        if (disposed) return;
        const now = performance.now();
        const delta = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
        lastTime = now;
        elapsed += delta;

        // Автономний плавний танець у просторі (ЖОДНОЇ реакції на курсор)
        const floatY = Math.sin(elapsed * 1.1) * 0.14;
        const floatX = Math.sin(elapsed * 0.55) * 0.1;
        const breatheRotZ = Math.sin(elapsed * 0.58) * 0.03;
        const targetRotY = Math.sin(elapsed * 0.56) * 0.34 + scrollFactor * 0.42;
        const targetRotX = Math.cos(elapsed * 0.44) * 0.095 + scrollFactor * 0.16;
        const targetPosX = floatX;
        const targetPosY = floatY + scrollFactor * 0.16;

        currentRotY = THREE.MathUtils.damp(currentRotY, targetRotY, 4.2, delta);
        currentRotX = THREE.MathUtils.damp(currentRotX, targetRotX, 4.2, delta);
        currentPosX = THREE.MathUtils.damp(currentPosX, targetPosX, 3.8, delta);
        currentPosY = THREE.MathUtils.damp(currentPosY, targetPosY, 3.8, delta);

        emblemGroup.rotation.y = currentRotY;
        emblemGroup.rotation.x = currentRotX;
        emblemGroup.rotation.z = breatheRotZ;
        emblemGroup.position.x = currentPosX;
        emblemGroup.position.y = currentPosY;

        // Орбітальні світлові бліки ковзають по металу автоматично
        orbitLight.position.set(
          Math.sin(elapsed * 0.92) * 3.1,
          Math.sin(elapsed * 0.68) * 1.3 + 0.5,
          3.4
        );
        sweepLight.position.set(
          Math.sin(elapsed * 0.78) * 4.0,
          Math.cos(elapsed * 0.58) * 1.2 + 0.2,
          2.65
        );
        sweepLightBack.position.set(
          Math.cos(elapsed * 0.66) * 3.8,
          Math.sin(elapsed * 0.52) * 1.1 - 0.15,
          2.25
        );

        outerRing.rotation.z = elapsed * 0.24;
        outerRing.rotation.x = Math.sin(elapsed * 0.36) * 0.2;
        innerRing.rotation.z = -elapsed * 0.34;
        innerRing.rotation.y = Math.sin(elapsed * 0.44) * 0.3;
        microRing.rotation.z = elapsed * 0.18;
        microRing.rotation.y = Math.cos(elapsed * 0.28) * 0.25;
        satGroup.rotation.z = elapsed * 0.42;
        particles.rotation.y = elapsed * 0.05;
        particles.position.y = Math.sin(elapsed * 0.38) * 0.24;

        shadowPlane.scale.setScalar(1 - floatY * 0.35);
        shadowMat.opacity = 0.58 - floatY * 0.62;

        if (logoLoaded && crestGroup.scale.x < 1) {
          const nextScale = THREE.MathUtils.damp(crestGroup.scale.x, 1, 7.5, delta);
          crestGroup.scale.setScalar(nextScale > 0.998 ? 1 : nextScale);
        }

        try {
          activeRenderer.render(scene, camera);
        } catch {
          if (!disposed) setWebglUnavailable(true);
          return;
        }

        if (isSoftwareGl) {
          afterDraw(tick);
        } else {
          frameId = window.requestAnimationFrame(tick);
        }
      };

      crestGroup.scale.setScalar(0.92);
      tick();

      return () => {
        disposed = true;
        window.cancelAnimationFrame(frameId);
        window.clearTimeout(frameId);
        window.removeEventListener('scroll', handleScroll);
        window.removeEventListener('resize', handleResize);
        domCanvas.removeEventListener('webglcontextlost', handleContextLost);
        for (const item of disposables) {
          item.dispose();
        }
        activeRenderer.dispose();
        if (domCanvas.parentNode === container) {
          container.removeChild(domCanvas);
        }
      };
    } catch {
      disposed = true;
      window.cancelAnimationFrame(frameId);
      window.clearTimeout(frameId);
      for (const item of disposables) {
        item.dispose();
      }
      renderer?.dispose();
      setWebglUnavailable(true);
      return undefined;
    }
  }, [liteMode]);

  if (liteMode || webglUnavailable) {
    return <StarLogoLite className={className} />;
  }

  return (
    <div
      className={`relative w-full select-none ${className || ''}`}
      aria-label="Автономний 3D логотип STAR famQ"
      role="img"
    >
      <div ref={mountRef} className="w-full h-full pointer-events-none" />
    </div>
  );
}
