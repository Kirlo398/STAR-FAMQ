/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { Suspense, lazy, useCallback, useEffect, useState } from 'react';
import { onAuthStateChanged } from 'firebase/auth';
import { AnimatePresence, MotionConfig, motion } from 'motion/react';
import { Music } from 'lucide-react';
import { auth } from './firebase';
import { ErrorBoundary } from './components/ErrorBoundary';
import { PublicLanding } from './components/PublicLanding';
import { SplashLoader } from './components/SplashLoader';
import { WinterSnowfallOverlay } from './components/WinterDecor';
import { useBackgroundMusic } from './hooks/useBackgroundMusic';

const NO_ANIMATIONS_EMAIL = 'helgaaa.ka@gmail.com';

const MediaStarPage = lazy(() =>
  import('./components/MediaStarPage').then((m) => ({ default: m.MediaStarPage }))
);
const PromoStarPage = lazy(() =>
  import('./components/PromoStarPage').then((m) => ({ default: m.PromoStarPage }))
);
const WinterDriftGamePage = lazy(() =>
  import('./components/WinterDriftGamePage').then((m) => ({ default: m.WinterDriftGamePage }))
);
const AimTrainerGamePage = lazy(() =>
  import('./components/AimTrainerGamePage').then((m) => ({ default: m.AimTrainerGamePage }))
);
const Scene3D = lazy(() =>
  import('./components/Scene3D').then((m) => ({ default: m.Scene3D }))
);
const AdminPanel = lazy(() =>
  import('./components/admin/AdminPanel').then((m) => ({ default: m.AdminPanel }))
);

type AppMode = 'public' | 'media' | 'promo' | 'drift' | 'aim' | 'admin';

const BASE_PATH = '/star-famq';
const SNOW_STORAGE_KEY = 'star_famq_snow_enabled_v1';
const ANIMATIONS_STORAGE_KEY = 'star_famq_animations_enabled_v1';
const LITE_MODE_STORAGE_KEY = 'star_famq_lite_mode_v1';

function resolveModeFromLocation(): AppMode {
  if (typeof window === 'undefined') return 'public';
  const path = window.location.pathname.toLowerCase().replace(/\/+$/, '') || '/';
  const hash = window.location.hash.toLowerCase();

  if (hash === '#admin' || path === '/admin' || path === '/star-famq/admin') {
    return 'admin';
  }
  if (hash === '#media' || path === '/media' || path === '/star-famq/media') {
    return 'media';
  }
  if (
    hash === '#aim' ||
    hash === '#aim-trainer' ||
    path === '/aim' ||
    path === '/aim-trainer' ||
    path === '/star-famq/aim' ||
    path === '/star-famq/aim-trainer'
  ) {
    return 'aim';
  }
  if (
    hash === '#drift' ||
    hash === '#game' ||
    path === '/drift' ||
    path === '/game' ||
    path === '/star-famq/drift' ||
    path === '/star-famq/game'
  ) {
    return 'drift';
  }
  if (
    hash === '#promo' ||
    hash === '#promocodes' ||
    path === '/promo' ||
    path === '/promocodes' ||
    path === '/star-famq/promo' ||
    path === '/star-famq/promocode' ||
    path === '/star-famq/promocodes'
  ) {
    return 'promo';
  }
  return 'public';
}

function loadSnowPreference(): boolean {
  try {
    const raw = localStorage.getItem(SNOW_STORAGE_KEY);
    return raw === null ? true : raw === 'true';
  } catch {
    return true;
  }
}

function loadAnimationsPreference(): boolean {
  try {
    const raw = localStorage.getItem(ANIMATIONS_STORAGE_KEY);
    return raw === null ? true : raw === 'true';
  } catch {
    return true;
  }
}

function loadLiteModePreference(): boolean {
  try {
    const raw = localStorage.getItem(LITE_MODE_STORAGE_KEY);
    if (raw === 'true') return true;
    if (raw === 'false') return false;
  } catch {
    // Ignore storage error
  }
  if (typeof window !== 'undefined' && window.matchMedia) {
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  }
  return false;
}

export default function App() {
  const [mode, setMode] = useState<AppMode>(resolveModeFromLocation);
  const [snowEnabled, setSnowEnabled] = useState<boolean>(() => loadSnowPreference());
  const [animationsEnabled, setAnimationsEnabled] = useState<boolean>(() =>
    loadAnimationsPreference()
  );
  const [liteMode, setLiteMode] = useState<boolean>(() => loadLiteModePreference());
  const [authEmail, setAuthEmail] = useState<string | null>(() => auth.currentUser?.email ?? null);

  const isNoAnimationsAccount = (authEmail || '').trim().toLowerCase() === NO_ANIMATIONS_EMAIL;
  const animationsDisabled = isNoAnimationsAccount || !animationsEnabled;

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (nextUser) => {
      setAuthEmail(nextUser?.email ?? null);
    });
    return () => unsub();
  }, []);

  useEffect(() => {
    if (typeof document === 'undefined') return;
    document.documentElement.classList.toggle('no-animations', animationsDisabled);
    document.body.classList.toggle('no-animations', animationsDisabled);
    return () => {
      document.documentElement.classList.remove('no-animations');
      document.body.classList.remove('no-animations');
    };
  }, [animationsDisabled]);

  const {
    musicEnabled,
    isPlaying: musicPlaying,
    autoplayBlocked,
    volume: musicVolume,
    tracks: musicTracks,
    currentTrackIndex,
    startMusicNow,
    toggleMusic,
    setMusicVolume,
    selectTrack,
    nextTrack,
    prevTrack,
  } = useBackgroundMusic({ suspended: mode === 'drift' });

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const currentPath = window.location.pathname.toLowerCase();
    const currentMode = resolveModeFromLocation();
    const search = window.location.search;
    const hash = window.location.hash;

    if (currentMode === 'admin' && currentPath !== `${BASE_PATH}/admin`) {
      window.history.replaceState(null, '', `${BASE_PATH}/admin${search}`);
    } else if (currentMode === 'media' && currentPath !== `${BASE_PATH}/media`) {
      window.history.replaceState(null, '', `${BASE_PATH}/media${search}`);
    } else if (currentMode === 'promo' && currentPath !== `${BASE_PATH}/promo`) {
      window.history.replaceState(null, '', `${BASE_PATH}/promo${search}`);
    } else if (currentMode === 'drift' && currentPath !== `${BASE_PATH}/drift`) {
      window.history.replaceState(null, '', `${BASE_PATH}/drift${search}`);
    } else if (currentMode === 'aim' && currentPath !== `${BASE_PATH}/aim`) {
      window.history.replaceState(null, '', `${BASE_PATH}/aim${search}`);
    } else if (currentMode === 'public' && currentPath !== BASE_PATH) {
      window.history.replaceState(null, '', `${BASE_PATH}${search}${hash}`);
    }
  }, []);

  useEffect(() => {
    if (mode === 'admin') {
      document.title = 'Адмін-панель — STAR famQ';
    } else if (mode === 'media') {
      document.title = 'Медіа STAR famQ — Офіційні стріми';
    } else if (mode === 'promo') {
      document.title = 'Промокоди · +2500$ за друга — STAR famQ';
    } else if (mode === 'drift') {
      document.title = 'Зимовий Дрифт — STAR famQ';
    } else if (mode === 'aim') {
      document.title = 'GTA 5 Aim Trainer — STAR famQ';
    } else {
      document.title = "STAR famQ — Дружня сім'я GTA 5 RolePlay";
    }
  }, [mode]);

  useEffect(() => {
    const syncRoute = () => {
      setMode(resolveModeFromLocation());
    };
    window.addEventListener('popstate', syncRoute);
    window.addEventListener('hashchange', syncRoute);
    return () => {
      window.removeEventListener('popstate', syncRoute);
      window.removeEventListener('hashchange', syncRoute);
    };
  }, []);

  const handleToggleSnow = useCallback(() => {
    setSnowEnabled((prev) => {
      const next = !prev;
      try {
        localStorage.setItem(SNOW_STORAGE_KEY, String(next));
      } catch {
        // Ignore storage error
      }
      return next;
    });
  }, []);

  const handleToggleAnimations = useCallback(() => {
    if (isNoAnimationsAccount) return;
    setAnimationsEnabled((prev) => {
      const next = !prev;
      try {
        localStorage.setItem(ANIMATIONS_STORAGE_KEY, String(next));
      } catch {
        // Ignore storage error
      }
      return next;
    });
  }, [isNoAnimationsAccount]);

  const handleToggleLiteMode = useCallback(() => {
    setLiteMode((prev) => {
      const next = !prev;
      try {
        localStorage.setItem(LITE_MODE_STORAGE_KEY, String(next));
      } catch {
        // Ignore storage error
      }
      return next;
    });
  }, []);

  const openAdmin = useCallback(() => {
    window.history.pushState(null, '', `${BASE_PATH}/admin${window.location.search}`);
    setMode('admin');
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, []);

  const openMedia = useCallback(() => {
    window.history.pushState(null, '', `${BASE_PATH}/media${window.location.search}`);
    setMode('media');
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, []);

  const openPromo = useCallback(() => {
    window.history.pushState(null, '', `${BASE_PATH}/promo${window.location.search}`);
    setMode('promo');
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, []);

  const openDrift = useCallback(() => {
    window.history.pushState(null, '', `${BASE_PATH}/drift${window.location.search}`);
    setMode('drift');
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, []);

  const openAim = useCallback(() => {
    window.history.pushState(null, '', `${BASE_PATH}/aim${window.location.search}`);
    setMode('aim');
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, []);

  const openPublic = useCallback(
    (targetHash?: string) => {
      const cleanHash = targetHash && targetHash !== '#top' ? targetHash : '';
      window.history.pushState(null, '', `${BASE_PATH}${window.location.search}${cleanHash}`);
      setMode('public');

      const scrollBehavior: ScrollBehavior = animationsDisabled ? 'auto' : 'smooth';
      window.setTimeout(() => {
        if (cleanHash) {
          const el = document.querySelector(cleanHash);
          if (el) {
            el.scrollIntoView({ behavior: scrollBehavior });
            return;
          }
        }
        window.scrollTo({ top: 0, behavior: scrollBehavior });
      }, 60);
    },
    [animationsDisabled]
  );

  return (
    <ErrorBoundary>
      <MotionConfig
        reducedMotion={animationsDisabled ? 'always' : 'user'}
        transition={animationsDisabled ? { duration: 0 } : undefined}
      >
        {mode !== 'admin' && !animationsDisabled && (
          <SplashLoader liteMode={liteMode} />
        )}
        {mode !== 'admin' && <WinterSnowfallOverlay enabled={snowEnabled && !animationsDisabled} />}
        {(mode === 'public' || mode === 'media' || mode === 'promo') && !animationsDisabled && (
          <Suspense fallback={null}>
            <Scene3D variant={mode} liteMode={liteMode} />
          </Suspense>
        )}
        <Suspense
          fallback={
            <div className="min-h-screen bg-[#050505] text-[#A0A0A0] flex items-center justify-center text-xs uppercase tracking-[0.22em]">
              STAR famQ...
            </div>
          }
        >
          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={mode}
              style={{ transformPerspective: 1200 }}
              transformTemplate={(_, generated) =>
                // без transform у спокої, щоб не ламати fixed-елементи сторінок
                generated === 'perspective(1200px)' ? 'none' : generated
              }
              initial={animationsDisabled ? false : { opacity: 0, y: 24, rotateX: 8 }}
              animate={{ opacity: 1, y: 0, rotateX: 0 }}
              exit={animationsDisabled ? undefined : { opacity: 0, y: -16, rotateX: -6 }}
              transition={animationsDisabled ? { duration: 0 } : { duration: 0.42, ease: [0.16, 1, 0.3, 1] }}
            >
              {mode === 'admin' ? (
                <AdminPanel onBackToSite={() => openPublic('#top')} onOpenMedia={openMedia} />
              ) : mode === 'media' ? (
                <MediaStarPage
                  animationsDisabled={animationsDisabled}
                  onToggleAnimations={handleToggleAnimations}
                  musicEnabled={musicEnabled}
                  musicPlaying={musicPlaying}
                  musicVolume={musicVolume}
                  musicTracks={musicTracks}
                  currentTrackIndex={currentTrackIndex}
                  onToggleMusic={toggleMusic}
                  onChangeMusicVolume={setMusicVolume}
                  onSelectTrack={selectTrack}
                  onPrevTrack={prevTrack}
                  onNextTrack={nextTrack}
                  snowEnabled={snowEnabled}
                  onToggleSnow={handleToggleSnow}
                  onNavigatePublic={openPublic}
                  onNavigatePromo={openPromo}
                  onNavigateDrift={openDrift}
                  onNavigateAim={openAim}
                  onOpenAdmin={openAdmin}
                />
              ) : mode === 'promo' ? (
                <PromoStarPage
                  animationsDisabled={animationsDisabled}
                  onToggleAnimations={handleToggleAnimations}
                  musicEnabled={musicEnabled}
                  musicPlaying={musicPlaying}
                  musicVolume={musicVolume}
                  musicTracks={musicTracks}
                  currentTrackIndex={currentTrackIndex}
                  onToggleMusic={toggleMusic}
                  onChangeMusicVolume={setMusicVolume}
                  onSelectTrack={selectTrack}
                  onPrevTrack={prevTrack}
                  onNextTrack={nextTrack}
                  snowEnabled={snowEnabled}
                  onToggleSnow={handleToggleSnow}
                  onNavigatePublic={openPublic}
                  onNavigateMedia={openMedia}
                  onNavigateDrift={openDrift}
                  onNavigateAim={openAim}
                  onOpenAdmin={openAdmin}
                />
              ) : mode === 'drift' ? (
                <WinterDriftGamePage
                  animationsDisabled={animationsDisabled}
                  onToggleAnimations={handleToggleAnimations}
                  musicEnabled={musicEnabled}
                  musicPlaying={musicPlaying}
                  musicVolume={musicVolume}
                  musicTracks={musicTracks}
                  currentTrackIndex={currentTrackIndex}
                  onToggleMusic={toggleMusic}
                  onChangeMusicVolume={setMusicVolume}
                  onSelectTrack={selectTrack}
                  onPrevTrack={prevTrack}
                  onNextTrack={nextTrack}
                  snowEnabled={snowEnabled}
                  onToggleSnow={handleToggleSnow}
                  onNavigatePublic={openPublic}
                  onNavigateMedia={openMedia}
                  onNavigatePromo={openPromo}
                  onNavigateAim={openAim}
                  onOpenAdmin={openAdmin}
                />
              ) : mode === 'aim' ? (
                <AimTrainerGamePage
                  animationsDisabled={animationsDisabled}
                  onToggleAnimations={handleToggleAnimations}
                  musicEnabled={musicEnabled}
                  musicPlaying={musicPlaying}
                  musicVolume={musicVolume}
                  musicTracks={musicTracks}
                  currentTrackIndex={currentTrackIndex}
                  onToggleMusic={toggleMusic}
                  onChangeMusicVolume={setMusicVolume}
                  onSelectTrack={selectTrack}
                  onPrevTrack={prevTrack}
                  onNextTrack={nextTrack}
                  snowEnabled={snowEnabled}
                  onToggleSnow={handleToggleSnow}
                  onNavigatePublic={openPublic}
                  onNavigateMedia={openMedia}
                  onNavigatePromo={openPromo}
                  onNavigateDrift={openDrift}
                  onOpenAdmin={openAdmin}
                />
              ) : (
                <PublicLanding
                  animationsDisabled={animationsDisabled}
                  onToggleAnimations={handleToggleAnimations}
                  liteMode={liteMode}
                  onToggleLiteMode={handleToggleLiteMode}
                  musicEnabled={musicEnabled}
                  musicPlaying={musicPlaying}
                  musicVolume={musicVolume}
                  musicTracks={musicTracks}
                  currentTrackIndex={currentTrackIndex}
                  onToggleMusic={toggleMusic}
                  onChangeMusicVolume={setMusicVolume}
                  onSelectTrack={selectTrack}
                  onPrevTrack={prevTrack}
                  onNextTrack={nextTrack}
                  snowEnabled={snowEnabled}
                  onToggleSnow={handleToggleSnow}
                  onNavigatePublic={openPublic}
                  onOpenMedia={openMedia}
                  onOpenPromo={openPromo}
                  onOpenDrift={openDrift}
                  onOpenAim={openAim}
                  onOpenAdmin={openAdmin}
                />
              )}
            </motion.div>
          </AnimatePresence>
        </Suspense>

        {mode !== 'admin' && mode !== 'drift' && musicEnabled && !musicPlaying && autoplayBlocked && (
          <button
            type="button"
            data-music-play-toggle="true"
            onClick={startMusicNow}
            className="fixed bottom-[max(1rem,env(safe-area-inset-bottom))] right-4 z-50 mono-outline-btn bg-[#09090b]/92 backdrop-blur-xl border-white/25 px-4 py-2.5 min-h-[44px] rounded-xl inline-flex items-center gap-2 text-xs font-semibold text-white shadow-[0_12px_36px_rgba(0,0,0,0.75)] cursor-pointer"
          >
            <Music className="w-3.5 h-3.5 text-white" />
            <span>Увімкнути музику</span>
          </button>
        )}
      </MotionConfig>
    </ErrorBoundary>
  );
}
