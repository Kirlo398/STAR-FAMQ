import { useEffect, useRef, useState } from 'react';

interface SplashLoaderProps {
  /** Легкий режим: вимикає зайві обертання та відблиск */
  liteMode?: boolean;
  /** Колбек після завершення завантаження */
  onComplete?: () => void;
}

const LOADER_LOGO_SRC = '/assets/star_loader_logo.webp';
const LAYER_INDICES = Array.from({ length: 12 }, (_, idx) => 11 - idx);
const DUST_COUNT = 170;
const ORBITS: ReadonlyArray<readonly [number, number]> = [
  [0.45, 1],
  [-0.45, -1],
];

interface DustStar {
  x: number;
  y: number;
  z: number;
}

export function SplashLoader({ liteMode = false, onComplete }: SplashLoaderProps) {
  const [mounted, setMounted] = useState(true);
  const [done, setDone] = useState(false);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const logoRef = useRef<HTMLDivElement | null>(null);
  const fillRef = useRef<HTMLElement | null>(null);
  const pctRef = useRef<HTMLDivElement | null>(null);
  const onCompleteRef = useRef(onComplete);
  onCompleteRef.current = onComplete;

  useEffect(() => {
    const canvas = canvasRef.current;
    const logo = logoRef.current;
    const fill = fillRef.current;
    const pct = pctRef.current;

    let rafId = 0;
    let finished = false;
    let unmountTimerId = 0;
    let hardTimeoutId = 0;
    let loaded = document.readyState === 'complete';

    const finish = () => {
      if (finished) return;
      finished = true;
      window.cancelAnimationFrame(rafId);
      window.clearTimeout(hardTimeoutId);
      if (fill) fill.style.transform = 'scaleX(1)';
      if (pct) pct.textContent = '100%';
      setDone(true);
      unmountTimerId = window.setTimeout(() => {
        setMounted(false);
        onCompleteRef.current?.();
      }, 880);
    };

    // Гарантований зовнішній тайм-аут, щоб заставка ніколи не зависала
    hardTimeoutId = window.setTimeout(finish, 4200);

    if (!canvas || !logo || !fill || !pct) {
      return () => {
        window.clearTimeout(hardTimeoutId);
        window.clearTimeout(unmountTimerId);
      };
    }

    const ctx = canvas.getContext('2d');
    const calm =
      liteMode ||
      (typeof window !== 'undefined' &&
        window.matchMedia?.('(prefers-reduced-motion: reduce)').matches);

    const dust: DustStar[] = Array.from({ length: DUST_COUNT }, () => ({
      x: Math.random() * 2 - 1,
      y: Math.random() * 2 - 1,
      z: Math.random(),
    }));

    const drawSpace = (t: number) => {
      if (!ctx) return;
      try {
        const W = window.innerWidth;
        const H = window.innerHeight;
        if (canvas.width !== W || canvas.height !== H) {
          canvas.width = W;
          canvas.height = H;
        }
        ctx.clearRect(0, 0, W, H);

        // Зоряний пил з льодово-сапфіровим та платиновим відтінком
        for (let i = 0; i < dust.length; i++) {
          const s = dust[i];
          const z = 1 - ((s.z + (calm ? 0 : t * 0.00016)) % 1);
          const k = 0.25 / (z + 0.06);
          const px = W / 2 + s.x * W * k * 0.5;
          const py = H / 2 + s.y * H * k * 0.5;
          const alpha = (1 - z) * 0.88;
          ctx.fillStyle =
            i % 4 === 0
              ? `rgba(125,211,252,${alpha})`
              : i % 5 === 0
                ? `rgba(165,180,252,${alpha * 0.9})`
                : `rgba(240,246,255,${alpha})`;
          ctx.beginPath();
          ctx.arc(px, py, (1 - z) * 2.2, 0, Math.PI * 2);
          ctx.fill();
        }

        // Дві перехресні орбіти з плавними світловими слідами
        const R = Math.min(W * 0.46, 380);
        for (let o = 0; o < ORBITS.length; o++) {
          const [tilt, dir] = ORBITS[o];
          ctx.save();
          ctx.translate(W / 2, H * 0.45);
          ctx.rotate(tilt);
          ctx.strokeStyle =
            o === 0 ? 'rgba(125,211,252,0.16)' : 'rgba(165,180,252,0.13)';
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.ellipse(0, 0, R, R * 0.32, 0, 0, Math.PI * 2);
          ctx.stroke();

          const a = calm ? 1 : t * 0.0022 * dir;
          for (let i = 0; i < 22; i++) {
            const b = a - i * 0.05 * dir;
            const trailAlpha = 1 - i / 22;
            ctx.fillStyle =
              o === 0
                ? `rgba(186,230,253,${trailAlpha})`
                : `rgba(199,210,254,${trailAlpha})`;
            ctx.beginPath();
            ctx.arc(
              Math.cos(b) * R,
              Math.sin(b) * R * 0.32,
              3 * (1 - i / 28),
              0,
              Math.PI * 2
            );
            ctx.fill();
          }
          ctx.restore();
        }
      } catch {
        // Ігноруємо поодинокі помилки canvas у фонових вкладках
      }
    };

    let start: number | undefined;

    const onLoad = () => {
      loaded = true;
    };
    window.addEventListener('load', onLoad);

    const frame = (now: number) => {
      if (finished) return;
      if (start === undefined) start = now;
      const t = now - start;
      const cap = loaded || t > 3400 ? 1 : 0.9;
      const p = Math.min(t / 2900, cap);

      fill.style.transform = `scaleX(${p})`;
      pct.textContent = `${Math.round(p * 100)}%`;

      if (!calm) {
        const e = 1 - Math.pow(1 - Math.min(t / 1450, 1), 3);
        logo.style.transform = `translateZ(${(1 - e) * -1400}px) rotateY(${
          (1 - e) * -360 + Math.sin(t / 700) * 28 * e
        }deg) rotateX(${Math.sin(t / 1000) * 9}deg)`;
        logo.style.opacity = '1';
      }

      drawSpace(now);

      if (p >= 1) {
        finish();
        return;
      }

      rafId = window.requestAnimationFrame(frame);
    };

    rafId = window.requestAnimationFrame(frame);

    return () => {
      finished = true;
      window.removeEventListener('load', onLoad);
      window.cancelAnimationFrame(rafId);
      window.clearTimeout(hardTimeoutId);
      window.clearTimeout(unmountTimerId);
    };
  }, [liteMode]);

  if (!mounted) return null;

  return (
    <div
      id="sf"
      className={`sf-loader${done ? ' sf-done' : ''}${liteMode ? ' sf-calm' : ''}`}
      role="status"
      aria-label="Завантаження сайту"
    >
      <canvas ref={canvasRef} aria-hidden="true" />
      <div className="sf-stage">
        <div ref={logoRef} className="sf-logo">
          {LAYER_INDICES.map((i) => (
            <img
              key={i}
              src={LOADER_LOGO_SRC}
              alt={i === 0 ? 'STAR famQ' : ''}
              draggable={false}
              style={{
                transform: `translateZ(${-i * 3}px)`,
                filter: i > 0 ? `brightness(${0.5 - i * 0.035})` : undefined,
              }}
            />
          ))}
          <div className="sf-shine" aria-hidden="true" />
        </div>
      </div>
      <div className="sf-bar">
        <i ref={fillRef} />
      </div>
      <div ref={pctRef} className="sf-pct">
        0%
      </div>
    </div>
  );
}
