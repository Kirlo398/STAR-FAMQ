import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';

export type SceneVariant = 'public' | 'media' | 'promo';

interface Scene3DProps {
  variant: SceneVariant;
  liteMode: boolean;
}

/** Гостра чотирипроменева зірка, як на логотипі STAR */
function createStarGeometry(long: number, short: number, depth: number) {
  const shape = new THREE.Shape();
  const points: [number, number][] = [
    [0, long], [0.16, 0.34], [short, 0], [0.16, -0.34],
    [0, -long], [-0.16, -0.34], [-short, 0], [-0.16, 0.34],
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

export function Scene3D({ variant, liteMode }: Scene3DProps) {
  const hostRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ alpha: true, antialias: !liteMode });
    } catch {
      return; // WebGL недоступний: сайт працює без 3D
    }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, liteMode ? 1 : 1.75));
    host.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(45, 1, 0.1, 60);
    camera.position.z = 10;

    const pmrem = new THREE.PMREMGenerator(renderer);
    const room = new RoomEnvironment();
    const envTarget = pmrem.fromScene(room, 0.04);
    scene.environment = envTarget.texture;

    const chrome = new THREE.MeshStandardMaterial({
      color: 0xdfe6f5,
      metalness: 1,
      roughness: 0.14,
    });
    const flash = new THREE.PointLight(0xaebcff, 0, 30);
    flash.position.set(0, 3, 4);
    scene.add(flash);

    const geometries: THREE.BufferGeometry[] = [];
    const track = <T extends THREE.BufferGeometry>(g: T) => {
      geometries.push(g);
      return g;
    };

    // Головна фігура кожної сторінки
    const hero = new THREE.Group();
    scene.add(hero);
    const spinners: THREE.Object3D[] = [];
    const addHero = (mesh: THREE.Mesh) => {
      hero.add(mesh);
      spinners.push(mesh);
    };

    if (variant === 'public') {
      // Хромова зірка з орбітою
      hero.add(new THREE.Mesh(track(createStarGeometry(2.2, 1.3, 0.3)), chrome));
      addHero(new THREE.Mesh(track(new THREE.TorusGeometry(1.9, 0.025, 8, 100)), chrome));
    } else if (variant === 'media') {
      // Кільця-гіроскоп, як сигнал трансляції
      [0.8, 1.3, 1.8].forEach((radius, i) => {
        const ring = new THREE.Mesh(track(new THREE.TorusGeometry(radius, 0.07, 12, 90)), chrome);
        ring.rotation.set(i * 0.9, i * 0.6, 0);
        addHero(ring);
      });
    } else {
      // Кристал і монети для промокодів
      addHero(new THREE.Mesh(track(new THREE.OctahedronGeometry(1.2)), chrome));
      const coin = track(new THREE.CylinderGeometry(0.38, 0.38, 0.09, 32));
      for (let i = 0; i < 5; i += 1) {
        const mesh = new THREE.Mesh(coin, chrome);
        const angle = (i / 5) * Math.PI * 2;
        mesh.position.set(Math.cos(angle) * 2.1, Math.sin(angle) * 2.1, 0);
        addHero(mesh);
      }
    }

    // Уламки та ланки ланцюга на фоні
    const shardGeometry = track(createStarGeometry(0.4, 0.16, 0.05));
    const linkGeometry = track(new THREE.TorusGeometry(0.22, 0.06, 8, 24));
    const count = liteMode ? 10 : 28;
    const debris = Array.from({ length: count }, (_, i) => {
      const mesh = new THREE.Mesh(i % 3 === 0 ? linkGeometry : shardGeometry, chrome);
      const side = i % 2 === 0 ? 1 : -1;
      const spread = 0.45 + Math.random() * 0.6; // ближче до країв, щоб не закривати текст
      const y = (Math.random() - 0.5) * 12;
      mesh.position.z = -1 - Math.random() * 6;
      mesh.rotation.set(Math.random() * 3, Math.random() * 3, Math.random() * 3);
      mesh.scale.setScalar(0.5 + Math.random() * 0.8);
      scene.add(mesh);
      return { mesh, side, spread, y, speed: 0.15 + Math.random() * 0.35 };
    });

    const resize = () => {
      const width = window.innerWidth;
      const height = window.innerHeight;
      renderer.setSize(width, height);
      camera.aspect = width / height;
      camera.updateProjectionMatrix();
      const halfWidth = Math.tan((camera.fov * Math.PI) / 360) * camera.position.z * camera.aspect;
      const narrow = width < 768;
      hero.position.set(narrow ? halfWidth * 0.65 : halfWidth * 0.72, narrow ? 2.4 : 1, -1);
      hero.scale.setScalar(narrow ? 0.45 : 0.85);
      debris.forEach((d) => {
        d.mesh.position.x = d.side * d.spread * (halfWidth + 1);
      });
    };
    resize();
    window.addEventListener('resize', resize);

    const pointer = { x: 0, y: 0 };
    const onPointer = (event: PointerEvent) => {
      pointer.x = event.clientX / window.innerWidth - 0.5;
      pointer.y = event.clientY / window.innerHeight - 0.5;
    };
    window.addEventListener('pointermove', onPointer, { passive: true });

    let frame = 0;
    let last = performance.now();
    let time = 0;
    const render = (now: number) => {
      frame = requestAnimationFrame(render);
      const delta = now - last;
      if (liteMode && delta < 32) return; // ~30 кадрів/с
      last = now;
      time += Math.min(delta, 100) / 1000;

      hero.rotation.y = Math.sin(time * 0.5) * 0.7 + pointer.x * 0.6;
      hero.rotation.x = Math.sin(time * 0.35) * 0.15 + pointer.y * 0.4;
      spinners.forEach((object, i) => {
        object.rotation.x += 0.004 + i * 0.001;
        object.rotation.y += 0.006;
      });
      debris.forEach((d) => {
        d.mesh.rotation.x += d.speed * 0.01;
        d.mesh.rotation.y += d.speed * 0.014;
        d.mesh.position.y = d.y + Math.sin(time * d.speed + d.y) * 0.6 + window.scrollY * 0.0004;
      });
      // Короткий спалах блискавки приблизно раз на 7 секунд
      const phase = time % 7;
      flash.intensity = phase < 0.12 || (phase > 0.22 && phase < 0.3) ? 60 : 0;

      renderer.render(scene, camera);
    };
    frame = requestAnimationFrame(render);

    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('resize', resize);
      window.removeEventListener('pointermove', onPointer);
      geometries.forEach((g) => g.dispose());
      chrome.dispose();
      room.dispose();
      envTarget.dispose();
      pmrem.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
      renderer.domElement.remove();
    };
  }, [variant, liteMode]);

  return <div ref={hostRef} aria-hidden="true" className="scene-3d" />;
}
