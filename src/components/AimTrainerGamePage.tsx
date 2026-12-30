import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  Crosshair,
  Flame,
  Pause,
  Play,
  RotateCcw,
  ShieldAlert,
  Target,
  Timer,
  Trophy,
  Volume2,
  VolumeX,
  Zap,
} from 'lucide-react';
import { AimAudioEngine, AimWeaponType } from '../utils/aimAudio';
import { AnimatedChainsBackdrop } from './AnimatedChainsBackdrop';
import { ChromeCornerSigils } from './ChromeOrnaments';
import { GameHubNav } from './GameHubNav';
import { PublicHeader } from './PublicHeader';
import {
  dedupeTopAimRecords,
  fetchAimRecords,
  loadSharedPlayerNickname,
  MIN_AIM_RECORD_SCORE,
  sanitizeGamePlayerName,
  saveSharedPlayerNickname,
  submitAimRecord,
} from '../services/gameRecordsService';
import { AimGameRecord } from '../types';

interface AimTrainerGamePageProps {
  animationsDisabled?: boolean;
  onToggleAnimations?: () => void;
  snowEnabled: boolean;
  onToggleSnow: () => void;
  onNavigatePublic: (hash?: string) => void;
  onNavigateMedia: () => void;
  onNavigatePromo: () => void;
  onNavigateDrift: () => void;
  onOpenAdmin: () => void;
}

type AimModeId = 'flick' | 'tracking' | 'classic30';
type AimPhase = 'TITLE' | 'PLAYING' | 'PAUSED' | 'RESULTS';

interface WeaponSpec {
  id: AimWeaponType;
  name: string;
  shortName: string;
  tagline: string;
  magSize: number;
  fireIntervalMs: number;
  autoFire: boolean;
  reloadDurationMs: number;
  recoilKickY: number;
  recoilDriftX: number;
  maxRecoilY: number;
  baseSpreadPx: number;
  spreadPerShotPx: number;
  maxSpreadPx: number;
  bodyScore: number;
  headScore: number;
  bodyDamage: number;
  headDamage: number;
  accentHex: string;
}

interface ModeSpec {
  id: AimModeId;
  name: string;
  recommendedWeapon: AimWeaponType;
  description: string;
  durationSec: number;
}

interface TargetEntity {
  id: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  speedPhase: number;
  speedChangeAt: number;
  scale: number;
  radiusHead: number;
  bodyWidth: number;
  bodyHeight: number;
  hp: number;
  maxHp: number;
  spawnTime: number;
  maxLifeSec: number | null;
  hitFlash: number;
  headFlash: number;
  distanceLabel: string;
}

interface FloatingText {
  x: number;
  y: number;
  vy: number;
  text: string;
  color: string;
  life: number;
  maxLife: number;
  isCrit: boolean;
}

interface ImpactParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  life: number;
  maxLife: number;
}

interface ShellCasing {
  x: number;
  y: number;
  vx: number;
  vy: number;
  rot: number;
  vRot: number;
  life: number;
  maxLife: number;
  isMagnum: boolean;
}

interface BulletTracer {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  life: number;
  maxLife: number;
  isCrit: boolean;
}

interface TapRipple {
  x: number;
  y: number;
  life: number;
  maxLife: number;
  hit: boolean;
  crit: boolean;
}

interface AimBestScores {
  revolver: number;
  carbine: number;
}

interface RoundSummary {
  score: number;
  accuracy: number;
  headshots: number;
  hits: number;
  shots: number;
  kills: number;
  bestBefore: number;
  isNewRecord: boolean;
  hasNickAtFinish: boolean;
  weapon: AimWeaponType;
  mode: AimModeId;
}

const DISCORD_URL = 'https://discord.gg/856dAdPJ';
const AIM_RECORDS_STORAGE_KEY = 'star_famq_aim_records_v1';
const AIM_SOUND_STORAGE_KEY = 'star_famq_aim_sound_v1';

const WEAPONS: Record<AimWeaponType, WeaponSpec> = {
  revolver: {
    id: 'revolver',
    name: 'Heavy Revolver Mk II',
    shortName: 'Револьвер',
    tagline: 'Одиночні влучні постріли · Високий бонус за хедшот',
    magSize: 6,
    fireIntervalMs: 420,
    autoFire: false,
    reloadDurationMs: 1180,
    recoilKickY: 24,
    recoilDriftX: 3.5,
    maxRecoilY: 42,
    baseSpreadPx: 1.2,
    spreadPerShotPx: 3,
    maxSpreadPx: 6,
    bodyScore: 110,
    headScore: 280,
    bodyDamage: 145,
    headDamage: 300,
    accentHex: '#38bdf8',
  },
  carbine: {
    id: 'carbine',
    name: 'Carbine Rifle Mk II',
    shortName: 'Карабін',
    tagline: 'Автоматичний вогонь · Контроль віддачі та спрею',
    magSize: 30,
    fireIntervalMs: 102,
    autoFire: true,
    reloadDurationMs: 1580,
    recoilKickY: 6.8,
    recoilDriftX: 3.2,
    maxRecoilY: 56,
    baseSpreadPx: 2.2,
    spreadPerShotPx: 2.0,
    maxSpreadPx: 17,
    bodyScore: 45,
    headScore: 115,
    bodyDamage: 48,
    headDamage: 105,
    accentHex: '#a855f7',
  },
};

const MODES: ModeSpec[] = [
  {
    id: 'flick',
    name: 'Flick / Реакція',
    recommendedWeapon: 'revolver',
    description: 'Швидка поява мішеней у випадкових точках на обмежений час. Ідеально для револьвера.',
    durationSec: 30,
  },
  {
    id: 'tracking',
    name: 'Tracking / Рухомі цілі',
    recommendedWeapon: 'carbine',
    description: 'Броньовані мішені рухаються та змінюють швидкість. Тримай спрей карабіном по цілі.',
    durationSec: 30,
  },
  {
    id: 'classic30',
    name: 'Класика 30 секунд',
    recommendedWeapon: 'revolver',
    description: 'Три активні тактичні цілі на різній дистанції. Максимум влучань за 30 секунд.',
    durationSec: 30,
  },
];

function loadAimRecords(): AimBestScores {
  try {
    const raw = localStorage.getItem(AIM_RECORDS_STORAGE_KEY);
    if (!raw) return { revolver: 0, carbine: 0 };
    const parsed = JSON.parse(raw) as Partial<AimBestScores>;
    return {
      revolver: typeof parsed.revolver === 'number' && parsed.revolver > 0 ? parsed.revolver : 0,
      carbine: typeof parsed.carbine === 'number' && parsed.carbine > 0 ? parsed.carbine : 0,
    };
  } catch {
    return { revolver: 0, carbine: 0 };
  }
}

function saveAimRecords(records: AimBestScores): void {
  try {
    localStorage.setItem(AIM_RECORDS_STORAGE_KEY, JSON.stringify(records));
  } catch {
    // Ignore storage error
  }
}

function loadSoundPreference(): boolean {
  try {
    const raw = localStorage.getItem(AIM_SOUND_STORAGE_KEY);
    return raw === null ? true : raw === 'true';
  } catch {
    return true;
  }
}

export function AimTrainerGamePage({
  animationsDisabled = false,
  onToggleAnimations,
  snowEnabled,
  onToggleSnow,
  onNavigatePublic,
  onNavigateMedia,
  onNavigatePromo,
  onNavigateDrift,
  onOpenAdmin,
}: AimTrainerGamePageProps) {
  const [weapon, setWeapon] = useState<AimWeaponType>('revolver');
  const [aimMode, setAimMode] = useState<AimModeId>('flick');
  const [phase, setPhase] = useState<AimPhase>('TITLE');
  const [soundEnabled, setSoundEnabled] = useState<boolean>(loadSoundPreference);
  const [records, setRecords] = useState<AimBestScores>(loadAimRecords);
  const [playerName, setPlayerName] = useState<string>(() => loadSharedPlayerNickname());
  const [aimGlobalRaw, setAimGlobalRaw] = useState<AimGameRecord[]>([]);
  const [aimGlobalLoaded, setAimGlobalLoaded] = useState(false);
  const [leaderboardFilter, setLeaderboardFilter] = useState<AimWeaponType | 'all'>('all');
  const [savingInlineRecord, setSavingInlineRecord] = useState(false);
  const [inlineRecordSaved, setInlineRecordSaved] = useState(false);

  // Live HUD reactive state
  const [hudScore, setHudScore] = useState(0);
  const [hudShots, setHudShots] = useState(0);
  const [hudHits, setHudHits] = useState(0);
  const [hudHeadshots, setHudHeadshots] = useState(0);
  const [hudTimeLeft, setHudTimeLeft] = useState(30);
  const [hudAmmo, setHudAmmo] = useState(WEAPONS.revolver.magSize);
  const [hudReloadProgress, setHudReloadProgress] = useState<number | null>(null);
  const [hudStreak, setHudStreak] = useState(0);
  const [summary, setSummary] = useState<RoundSummary | null>(null);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const audioRef = useRef<AimAudioEngine | null>(null);
  const playerNameRef = useRef<string>(playerName);

  useEffect(() => {
    playerNameRef.current = playerName;
    saveSharedPlayerNickname(playerName);
  }, [playerName]);

  const refreshGlobalAimRecords = useCallback(async () => {
    try {
      const rows = await fetchAimRecords(80);
      setAimGlobalRaw(rows);
      setAimGlobalLoaded(true);
    } catch {
      setAimGlobalLoaded(true);
    }
  }, []);

  useEffect(() => {
    void refreshGlobalAimRecords();
  }, [refreshGlobalAimRecords]);

  // Mutable simulation ref for smooth 60-144fps canvas loop
  const simRef = useRef({
    phase: 'TITLE' as AimPhase,
    weapon: 'revolver' as AimWeaponType,
    mode: 'flick' as AimModeId,
    width: 960,
    height: 520,
    mouseX: 480,
    mouseY: 260,
    mouseInside: false,
    lastPointerType: 'mouse' as 'mouse' | 'touch' | 'pen',
    pointerDown: false,
    pointerTriggerPending: false,
    lastShotAt: 0,
    recoilOffsetX: 0,
    recoilOffsetY: 0,
    spreadBloom: 0,
    muzzleFlash: 0,
    hitmarkerLife: 0,
    hitmarkerCrit: false,
    screenKickY: 0,
    ammo: WEAPONS.revolver.magSize,
    reloading: false,
    reloadStartAt: 0,
    score: 0,
    shots: 0,
    hits: 0,
    headshots: 0,
    kills: 0,
    streak: 0,
    timeLeft: 30,
    nextTargetId: 1,
    targets: [] as TargetEntity[],
    floatingTexts: [] as FloatingText[],
    particles: [] as ImpactParticle[],
    shells: [] as ShellCasing[],
    tracers: [] as BulletTracer[],
    tapRipples: [] as TapRipple[],
    flickNextSpawnAt: 0,
    lastHudSyncAt: 0,
  });

  // Init & dispose Web Audio engine
  useEffect(() => {
    const engine = new AimAudioEngine();
    engine.setEnabled(soundEnabled);
    audioRef.current = engine;
    return () => {
      engine.dispose();
      audioRef.current = null;
    };
  }, []);

  useEffect(() => {
    audioRef.current?.setEnabled(soundEnabled);
    try {
      localStorage.setItem(AIM_SOUND_STORAGE_KEY, String(soundEnabled));
    } catch {
      // Ignore
    }
  }, [soundEnabled]);

  // Keep ammo synced if player changes weapon while in TITLE/RESULTS
  useEffect(() => {
    if (phase === 'TITLE' || phase === 'RESULTS') {
      const spec = WEAPONS[weapon];
      simRef.current.weapon = weapon;
      simRef.current.ammo = spec.magSize;
      simRef.current.reloading = false;
      setHudAmmo(spec.magSize);
      setHudReloadProgress(null);
    }
  }, [weapon, phase]);

  useEffect(() => {
    if (phase === 'TITLE' || phase === 'RESULTS') {
      const m = MODES.find((item) => item.id === aimMode) ?? MODES[0];
      simRef.current.mode = aimMode;
      simRef.current.timeLeft = m.durationSec;
      setHudTimeLeft(m.durationSec);
    }
  }, [aimMode, phase]);

  const syncHudFromSim = useCallback((force = false) => {
    const s = simRef.current;
    const now = performance.now();
    if (!force && now - s.lastHudSyncAt < 65) return;
    s.lastHudSyncAt = now;

    setHudScore(s.score);
    setHudShots(s.shots);
    setHudHits(s.hits);
    setHudHeadshots(s.headshots);
    setHudTimeLeft(Math.max(0, Math.ceil(s.timeLeft * 10) / 10));
    setHudAmmo(s.ammo);
    setHudStreak(s.streak);
    if (s.reloading) {
      const dur = WEAPONS[s.weapon].reloadDurationMs;
      setHudReloadProgress(Math.min(1, Math.max(0, (now - s.reloadStartAt) / dur)));
    } else {
      setHudReloadProgress(null);
    }
  }, []);

  const spawnTarget = useCallback((mode: AimModeId): TargetEntity => {
    const s = simRef.current;
    const w = Math.max(320, s.width);
    const h = Math.max(280, s.height);
    const isNarrowMobile = w < 560;

    // Margin inside arena so head & torso never clip out
    const marginX = isNarrowMobile ? Math.min(64, w * 0.14) : Math.min(115, w * 0.14);
    const marginTop = isNarrowMobile ? 64 : 76;
    const marginBottom = isNarrowMobile ? 58 : 72;

    let scale = 1;
    let distanceLabel = '15M';
    if (mode === 'classic30') {
      const roll = Math.random();
      if (roll < 0.3) {
        scale = 0.82;
        distanceLabel = '25M';
      } else if (roll < 0.72) {
        scale = 1.0;
        distanceLabel = '15M';
      } else {
        scale = 1.16;
        distanceLabel = '10M';
      }
    } else if (mode === 'tracking') {
      scale = 1.04;
      distanceLabel = '18M';
    } else {
      scale = 0.94 + Math.random() * 0.2;
      distanceLabel = scale < 1 ? '20M' : '12M';
    }

    const touchBoost = isNarrowMobile ? 1.18 : 1;
    const effectiveScale = scale * touchBoost;
    const radiusHead = 15.5 * effectiveScale;
    const bodyWidth = 48 * effectiveScale;
    const bodyHeight = 62 * effectiveScale;

    // Pick position avoiding direct overlap with existing targets
    let spawnX = marginX + Math.random() * Math.max(40, w - marginX * 2);
    let spawnY = marginTop + Math.random() * Math.max(40, h - marginTop - marginBottom);

    for (let attempt = 0; attempt < 10; attempt++) {
      const candX = marginX + Math.random() * Math.max(40, w - marginX * 2);
      const candY = marginTop + Math.random() * Math.max(40, h - marginTop - marginBottom);
      const tooClose = s.targets.some((t) => Math.hypot(t.x - candX, t.y - candY) < 92);
      if (!tooClose) {
        spawnX = candX;
        spawnY = candY;
        break;
      }
    }

    const dir = Math.random() < 0.5 ? -1 : 1;
    let vx = 0;
    let vy = 0;
    let maxHp = 100;
    let maxLifeSec: number | null = null;

    if (mode === 'flick') {
      maxLifeSec = 1.55 + Math.random() * 0.35;
      maxHp = 100;
    } else if (mode === 'tracking') {
      vx = dir * (135 + Math.random() * 95);
      vy = (Math.random() - 0.5) * 48;
      maxHp = 280;
    } else {
      // Classic 30s: light lateral strafe on some targets for dynamic GTA feel
      if (Math.random() < 0.42) {
        vx = dir * (50 + Math.random() * 50);
      }
      maxHp = 100;
    }

    const nowSec = performance.now() / 1000;
    return {
      id: s.nextTargetId++,
      x: spawnX,
      y: spawnY,
      vx,
      vy,
      speedPhase: Math.random() * Math.PI * 2,
      speedChangeAt: nowSec + 1.1 + Math.random() * 1.1,
      scale,
      radiusHead,
      bodyWidth,
      bodyHeight,
      hp: maxHp,
      maxHp,
      spawnTime: nowSec,
      maxLifeSec,
      hitFlash: 0,
      headFlash: 0,
      distanceLabel,
    };
  }, []);

  const populateInitialTargets = useCallback(
    (mode: AimModeId) => {
      const s = simRef.current;
      s.targets = [];
      const count = mode === 'flick' ? 1 : mode === 'tracking' ? 2 : 3;
      for (let i = 0; i < count; i++) {
        s.targets.push(spawnTarget(mode));
      }
    },
    [spawnTarget]
  );

  const finishRound = useCallback(() => {
    const s = simRef.current;
    if (s.phase !== 'PLAYING') return;
    s.phase = 'RESULTS';
    s.pointerDown = false;
    s.reloading = false;
    setPhase('RESULTS');
    audioRef.current?.playRoundEnd();

    const accuracy = s.shots > 0 ? Math.round((s.hits / s.shots) * 100) : 0;
    const prevRecords = loadAimRecords();
    const bestBefore = prevRecords[s.weapon];
    const isNewRecord = s.score > bestBefore;
    if (isNewRecord) {
      const nextRecords = {
        ...prevRecords,
        [s.weapon]: s.score,
      };
      saveAimRecords(nextRecords);
      setRecords(nextRecords);
    }

    const cleanNick = sanitizeGamePlayerName(playerNameRef.current);
    const hasNickAtFinish = cleanNick.length >= 2;
    if (s.score >= MIN_AIM_RECORD_SCORE && hasNickAtFinish) {
      void submitAimRecord({
        playerName: cleanNick,
        weapon: s.weapon,
        mode: s.mode,
        score: s.score,
        accuracy,
        headshots: s.headshots,
      })
        .then((submitted) => {
          if (submitted) {
            setInlineRecordSaved(true);
            void refreshGlobalAimRecords();
          }
        })
        .catch(() => {
          // Non-blocking fallback
        });
    }

    setSummary({
      score: s.score,
      accuracy,
      headshots: s.headshots,
      hits: s.hits,
      shots: s.shots,
      kills: s.kills,
      bestBefore,
      isNewRecord,
      hasNickAtFinish,
      weapon: s.weapon,
      mode: s.mode,
    });
    syncHudFromSim(true);
  }, [refreshGlobalAimRecords, syncHudFromSim]);

  const handleSaveInlineAimRecord = useCallback(async () => {
    if (!summary || summary.score < MIN_AIM_RECORD_SCORE) return;
    const clean = sanitizeGamePlayerName(playerName);
    if (clean.length < 2 || savingInlineRecord) return;
    setSavingInlineRecord(true);
    try {
      await submitAimRecord({
        playerName: clean,
        weapon: summary.weapon,
        mode: summary.mode,
        score: summary.score,
        accuracy: summary.accuracy,
        headshots: summary.headshots,
      });
      setInlineRecordSaved(true);
      await refreshGlobalAimRecords();
    } catch {
      // Ignore transient error
    } finally {
      setSavingInlineRecord(false);
    }
  }, [playerName, refreshGlobalAimRecords, savingInlineRecord, summary]);

  const startRound = useCallback(
    (overrideWeapon?: AimWeaponType, overrideMode?: AimModeId) => {
      const chosenWeapon = overrideWeapon ?? weapon;
      const chosenMode = overrideMode ?? aimMode;
      const spec = WEAPONS[chosenWeapon];
      const modeSpec = MODES.find((m) => m.id === chosenMode) ?? MODES[0];

      const s = simRef.current;
      s.phase = 'PLAYING';
      s.weapon = chosenWeapon;
      s.mode = chosenMode;
      s.pointerDown = false;
      s.pointerTriggerPending = false;
      s.lastShotAt = 0;
      s.recoilOffsetX = 0;
      s.recoilOffsetY = 0;
      s.spreadBloom = 0;
      s.muzzleFlash = 0;
      s.hitmarkerLife = 0;
      s.hitmarkerCrit = false;
      s.screenKickY = 0;
      s.ammo = spec.magSize;
      s.reloading = false;
      s.reloadStartAt = 0;
      s.score = 0;
      s.shots = 0;
      s.hits = 0;
      s.headshots = 0;
      s.kills = 0;
      s.streak = 0;
      s.timeLeft = modeSpec.durationSec;
      s.floatingTexts = [];
      s.particles = [];
      s.shells = [];
      s.tracers = [];
      s.tapRipples = [];
      s.flickNextSpawnAt = 0;

      populateInitialTargets(chosenMode);
      setSummary(null);
      setInlineRecordSaved(false);
      setPhase('PLAYING');
      syncHudFromSim(true);
    },
    [weapon, aimMode, populateInitialTargets, syncHudFromSim]
  );

  const triggerReload = useCallback(() => {
    const s = simRef.current;
    if (s.phase !== 'PLAYING' || s.reloading) return;
    const spec = WEAPONS[s.weapon];
    if (s.ammo >= spec.magSize) return;

    s.reloading = true;
    s.reloadStartAt = performance.now();
    audioRef.current?.playReload(s.weapon);
    syncHudFromSim(true);
  }, [syncHudFromSim]);

  const togglePause = useCallback(() => {
    const s = simRef.current;
    if (s.phase === 'PLAYING') {
      s.phase = 'PAUSED';
      s.pointerDown = false;
      setPhase('PAUSED');
    } else if (s.phase === 'PAUSED') {
      s.phase = 'PLAYING';
      setPhase('PLAYING');
    }
  }, []);

  // Keyboard shortcuts: R to reload, Escape to pause/resume
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'KeyR') {
        if (simRef.current.phase === 'PLAYING') {
          e.preventDefault();
          triggerReload();
        }
      } else if (e.code === 'Escape') {
        if (simRef.current.phase === 'PLAYING' || simRef.current.phase === 'PAUSED') {
          e.preventDefault();
          togglePause();
        }
      }
    };

    const handleBlur = () => {
      simRef.current.pointerDown = false;
      simRef.current.pointerTriggerPending = false;
    };

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('blur', handleBlur);
    window.addEventListener('pointerup', handleBlur);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('blur', handleBlur);
      window.removeEventListener('pointerup', handleBlur);
    };
  }, [triggerReload, togglePause]);

  // Firing logic executed inside animation frame / pointer click
  const fireShot = useCallback(() => {
    const s = simRef.current;
    const now = performance.now();
    const spec = WEAPONS[s.weapon];

    if (s.phase !== 'PLAYING' || s.reloading) return;
    if (now - s.lastShotAt < spec.fireIntervalMs) return;

    if (s.ammo <= 0) {
      audioRef.current?.playEmptyClick();
      triggerReload();
      return;
    }

    s.lastShotAt = now;
    s.ammo -= 1;
    s.shots += 1;
    s.muzzleFlash = 1;
    s.screenKickY = spec.id === 'revolver' ? 6.5 : 2.3;

    if (spec.id === 'revolver') {
      audioRef.current?.playRevolverShot();
    } else {
      audioRef.current?.playCarbineShot();
    }

    // Eject spinning brass casing
    const barrelX = s.width * 0.62;
    const barrelY = s.height - 16;
    s.shells.push({
      x: barrelX,
      y: barrelY,
      vx: 110 + Math.random() * 90,
      vy: -(160 + Math.random() * 95),
      rot: Math.random() * Math.PI,
      vRot: (Math.random() > 0.5 ? 1 : -1) * (10 + Math.random() * 8),
      life: 0.72,
      maxLife: 0.72,
      isMagnum: spec.id === 'revolver',
    });

    // Calculate true impact coordinate: mouse cursor + active recoil + dynamic spread cone
    const totalSpread = spec.baseSpreadPx + s.spreadBloom;
    const angle = Math.random() * Math.PI * 2;
    const radius = Math.random() * totalSpread;
    const shotX = Math.max(0, Math.min(s.width, s.mouseX + s.recoilOffsetX + Math.cos(angle) * radius));
    const shotY = Math.max(0, Math.min(s.height, s.mouseY + s.recoilOffsetY + Math.sin(angle) * radius));

    // Apply recoil & spread bloom AFTER sampling current shot (first bullet crisp)
    const driftDir = Math.random() < 0.5 ? -1 : 1;
    s.recoilOffsetY = Math.max(-spec.maxRecoilY, s.recoilOffsetY - spec.recoilKickY);
    s.recoilOffsetX = Math.max(
      -18,
      Math.min(18, s.recoilOffsetX + driftDir * (Math.random() * spec.recoilDriftX))
    );
    s.spreadBloom = Math.min(spec.maxSpreadPx, s.spreadBloom + spec.spreadPerShotPx);

    // Hit detection against active targets (front-most / last drawn wins)
    const isTouchInput = s.lastPointerType === 'touch' || s.lastPointerType === 'pen';
    const headPadding = isTouchInput ? 5.5 : 2.5;
    const bodyPadding = isTouchInput ? 4 : 0;

    let hitTarget: TargetEntity | null = null;
    let isHeadshot = false;

    for (let i = s.targets.length - 1; i >= 0; i--) {
      const t = s.targets[i];
      const headCenterY = t.y - t.bodyHeight * 0.5 - t.radiusHead * 0.72;
      const distHead = Math.hypot(shotX - t.x, shotY - headCenterY);

      if (distHead <= t.radiusHead + headPadding) {
        hitTarget = t;
        isHeadshot = true;
        break;
      }

      // Rounded chest/torso hit zone
      const halfW = t.bodyWidth * 0.5 + bodyPadding;
      const topY = t.y - t.bodyHeight * 0.52 - bodyPadding * 0.5;
      const botY = t.y + t.bodyHeight * 0.5 + bodyPadding;
      if (shotX >= t.x - halfW && shotX <= t.x + halfW && shotY >= topY && shotY <= botY) {
        hitTarget = t;
        isHeadshot = false;
        break;
      }
    }

    s.tracers.push({
      x1: s.width * 0.58,
      y1: s.height - 6,
      x2: shotX,
      y2: shotY,
      life: 0.085,
      maxLife: 0.085,
      isCrit: isHeadshot,
    });

    if (isTouchInput) {
      s.tapRipples.push({
        x: shotX,
        y: shotY,
        life: 0.24,
        maxLife: 0.24,
        hit: Boolean(hitTarget),
        crit: isHeadshot,
      });
    }

    if (hitTarget) {
      s.hits += 1;
      s.streak += 1;
      s.hitmarkerLife = isHeadshot ? 0.24 : 0.16;
      s.hitmarkerCrit = isHeadshot;

      if (isHeadshot) {
        s.headshots += 1;
        hitTarget.headFlash = 1;
        audioRef.current?.playHeadshot();
      } else {
        hitTarget.hitFlash = 1;
        audioRef.current?.playBodyHit();
      }

      const dmg = isHeadshot ? spec.headDamage : spec.bodyDamage;
      const streakBonus = Math.min(80, Math.floor(s.streak / 3) * 15);
      let gained = (isHeadshot ? spec.headScore : spec.bodyScore) + streakBonus;

      // Apply damage (Flick & Classic30 eliminate in 1 hit; Tracking uses armor HP bar)
      if (s.mode === 'tracking') {
        hitTarget.hp -= dmg;
      } else {
        hitTarget.hp = 0;
      }

      const killed = hitTarget.hp <= 0;
      if (killed) {
        s.kills += 1;
        if (s.mode === 'tracking') {
          gained += 150;
          audioRef.current?.playKillConfirm();
        }
      }

      s.score += gained;

      // Spawn impact sparks
      const sparkCount = isHeadshot ? 16 : 9;
      for (let p = 0; p < sparkCount; p++) {
        const ang = Math.random() * Math.PI * 2;
        const spd = 75 + Math.random() * (isHeadshot ? 210 : 140);
        s.particles.push({
          x: shotX,
          y: shotY,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd - 35,
          size: isHeadshot ? 2.4 + Math.random() * 2.2 : 1.8 + Math.random() * 1.8,
          color: isHeadshot
            ? Math.random() < 0.55
              ? '#fbbf24'
              : '#f43f5e'
            : Math.random() < 0.5
              ? '#38bdf8'
              : '#e4e4e7',
          life: 0.34 + Math.random() * 0.16,
          maxLife: 0.5,
        });
      }

      // Floating damage/score popup
      const label = isHeadshot
        ? `+${gained} HEADSHOT`
        : killed && s.mode === 'tracking'
          ? `+${gained} ЗНИЩЕНО`
          : `+${gained}`;

      s.floatingTexts.push({
        x: shotX,
        y: shotY - 14,
        vy: -54,
        text: label,
        color: isHeadshot ? '#fbbf24' : '#e0f2fe',
        life: 0.68,
        maxLife: 0.68,
        isCrit: isHeadshot,
      });

      if (killed) {
        s.targets = s.targets.filter((t) => t.id !== hitTarget.id);
        if (s.mode === 'flick') {
          // Small crisp delay or immediate next flick target
          s.flickNextSpawnAt = performance.now() + 90;
        } else {
          s.targets.push(spawnTarget(s.mode));
        }
      }
    } else {
      // Missed shot resets streak and spawns subtle backdrop wall spark
      s.streak = 0;
      for (let p = 0; p < 5; p++) {
        const ang = Math.random() * Math.PI * 2;
        const spd = 40 + Math.random() * 65;
        s.particles.push({
          x: shotX,
          y: shotY,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd,
          size: 1.5,
          color: '#71717a',
          life: 0.22,
          maxLife: 0.22,
        });
      }
    }

    // Auto-reload immediately when magazine/cylinder reaches 0
    if (s.ammo <= 0) {
      triggerReload();
    }

    syncHudFromSim(true);
  }, [spawnTarget, triggerReload, syncHudFromSim]);

  // Main Canvas Animation & Simulation Loop
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    let lastTime = performance.now();

    const resizeCanvas = () => {
      const parent = canvas.parentElement;
      if (!parent) return;
      const rect = parent.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = Math.max(320, Math.round(rect.width));
      const h = Math.max(320, Math.round(rect.height));

      if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
        canvas.width = Math.round(w * dpr);
        canvas.height = Math.round(h * dpr);
      }

      simRef.current.width = w;
      simRef.current.height = h;
      if (!simRef.current.mouseInside) {
        simRef.current.mouseX = w * 0.5;
        simRef.current.mouseY = h * 0.5;
      }
    };

    resizeCanvas();
    window.addEventListener('resize', resizeCanvas);

    const drawArenaBackground = (w: number, h: number, kickY: number) => {
      ctx.save();
      ctx.translate(0, kickY * 0.35);

      // Deep night tactical range gradient
      const bgGrad = ctx.createLinearGradient(0, 0, 0, h);
      bgGrad.addColorStop(0, '#04050a');
      bgGrad.addColorStop(0.55, '#070a14');
      bgGrad.addColorStop(1, '#090d1a');
      ctx.fillStyle = bgGrad;
      ctx.fillRect(0, -16, w, h + 32);

      // Overhead neon range spotlights
      const glowLeft = ctx.createRadialGradient(w * 0.25, 18, 10, w * 0.25, 18, w * 0.42);
      glowLeft.addColorStop(0, 'rgba(56,189,248,0.12)');
      glowLeft.addColorStop(1, 'rgba(56,189,248,0)');
      ctx.fillStyle = glowLeft;
      ctx.fillRect(0, 0, w, h * 0.6);

      const glowRight = ctx.createRadialGradient(w * 0.75, 18, 10, w * 0.75, 18, w * 0.42);
      glowRight.addColorStop(0, 'rgba(168,85,247,0.11)');
      glowRight.addColorStop(1, 'rgba(168,85,247,0)');
      ctx.fillStyle = glowRight;
      ctx.fillRect(0, 0, w, h * 0.6);

      // Tactical perspective floor grid
      const horizonY = h * 0.74;
      ctx.strokeStyle = 'rgba(56,189,248,0.09)';
      ctx.lineWidth = 1;

      for (let i = 0; i <= 12; i++) {
        const xBottom = (w / 12) * i;
        const xTop = w * 0.5 + (xBottom - w * 0.5) * 0.42;
        ctx.beginPath();
        ctx.moveTo(xTop, horizonY);
        ctx.lineTo(xBottom, h);
        ctx.stroke();
      }

      for (let r = 0; r < 5; r++) {
        const ratio = r / 4;
        const y = horizonY + ratio * ratio * (h - horizonY);
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(w, y);
        ctx.stroke();
      }

      // Horizon tactical line + subtle range markers
      ctx.strokeStyle = 'rgba(255,255,255,0.1)';
      ctx.beginPath();
      ctx.moveTo(0, horizonY);
      ctx.lineTo(w, horizonY);
      ctx.stroke();

      // Wall vertical range dividers
      ctx.strokeStyle = 'rgba(255,255,255,0.035)';
      for (let col = 1; col < 5; col++) {
        const x = (w / 5) * col;
        ctx.beginPath();
        ctx.moveTo(x, 24);
        ctx.lineTo(x, horizonY);
        ctx.stroke();
      }

      // Subtle range watermark
      ctx.fillStyle = 'rgba(255,255,255,0.045)';
      ctx.font = '700 11px "JetBrains Mono", monospace';
      ctx.textAlign = 'left';
      ctx.fillText('STAR FAMQ // AMMU-NATION RANGE', 18, 26);
      ctx.textAlign = 'right';
      ctx.fillText('LOS SANTOS · MK II', w - 18, 26);

      ctx.restore();
    };

    const drawTarget = (t: TargetEntity, nowSec: number, mode: AimModeId) => {
      const headCenterY = t.y - t.bodyHeight * 0.5 - t.radiusHead * 0.72;
      const halfW = t.bodyWidth * 0.5;
      const bodyTop = t.y - t.bodyHeight * 0.52;
      const bodyBottom = t.y + t.bodyHeight * 0.5;

      ctx.save();

      // Drop shadow / glow under target
      ctx.fillStyle = t.headFlash > 0 ? 'rgba(244,63,94,0.32)' : 'rgba(56,189,248,0.16)';
      ctx.beginPath();
      ctx.ellipse(t.x, bodyBottom + 10, halfW * 0.9, 6, 0, 0, Math.PI * 2);
      ctx.fill();

      // Flick mode shrinking ring timer around target
      if (mode === 'flick' && t.maxLifeSec) {
        const elapsed = nowSec - t.spawnTime;
        const remainRatio = Math.max(0, 1 - elapsed / t.maxLifeSec);
        ctx.strokeStyle = remainRatio < 0.3 ? 'rgba(244,63,94,0.85)' : 'rgba(56,189,248,0.65)';
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.arc(
          t.x,
          t.y - 8,
          Math.max(t.bodyWidth, t.bodyHeight) * 0.78,
          -Math.PI / 2,
          -Math.PI / 2 + Math.PI * 2 * remainRatio
        );
        ctx.stroke();
      }

      // Torso tactical armor silhouette
      const torsoFill =
        t.hitFlash > 0
          ? `rgba(255,255,255,${0.4 + t.hitFlash * 0.5})`
          : mode === 'tracking'
            ? '#13182a'
            : '#101420';
      ctx.fillStyle = torsoFill;
      ctx.strokeStyle =
        t.hitFlash > 0 ? '#ffffff' : mode === 'tracking' ? '#a855f7' : '#38bdf8';
      ctx.lineWidth = 2;

      ctx.beginPath();
      ctx.roundRect(t.x - halfW, bodyTop, t.bodyWidth, t.bodyHeight, 10 * t.scale);
      ctx.fill();
      ctx.stroke();

      // Torso inner bullseye / armor chest plate
      ctx.strokeStyle = 'rgba(255,255,255,0.22)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.arc(t.x, t.y + 2, 13 * t.scale, 0, Math.PI * 2);
      ctx.stroke();

      ctx.fillStyle = 'rgba(56,189,248,0.35)';
      ctx.beginPath();
      ctx.arc(t.x, t.y + 2, 4.5 * t.scale, 0, Math.PI * 2);
      ctx.fill();

      // Headshot critical zone (distinct crimson/amber glowing crown)
      ctx.fillStyle =
        t.headFlash > 0 ? '#fbbf24' : '#181426';
      ctx.strokeStyle = t.headFlash > 0 ? '#ffffff' : '#f43f5e';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.arc(t.x, headCenterY, t.radiusHead, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Head inner bullseye dot
      ctx.fillStyle = '#f43f5e';
      ctx.beginPath();
      ctx.arc(t.x, headCenterY, t.radiusHead * 0.38, 0, Math.PI * 2);
      ctx.fill();

      // Tracking mode HP bar above target
      if (mode === 'tracking') {
        const barW = 54 * t.scale;
        const barH = 5;
        const barX = t.x - barW * 0.5;
        const barY = headCenterY - t.radiusHead - 14;
        const hpRatio = Math.max(0, Math.min(1, t.hp / t.maxHp));

        ctx.fillStyle = 'rgba(0,0,0,0.75)';
        ctx.fillRect(barX, barY, barW, barH);
        ctx.fillStyle = hpRatio > 0.45 ? '#a855f7' : '#f43f5e';
        ctx.fillRect(barX, barY, barW * hpRatio, barH);
        ctx.strokeStyle = 'rgba(255,255,255,0.25)';
        ctx.lineWidth = 1;
        ctx.strokeRect(barX, barY, barW, barH);
      }

      // Distance tag
      ctx.fillStyle = 'rgba(161,161,170,0.7)';
      ctx.font = '600 9px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      ctx.fillText(t.distanceLabel, t.x, bodyBottom + 13);

      ctx.restore();
    };

    const drawWeaponCornerSilhouette = (w: number, h: number) => {
      const s = simRef.current;
      const spec = WEAPONS[s.weapon];
      const kick = s.screenKickY * 2.1;
      const flash = s.muzzleFlash;

      ctx.save();
      const baseX = w * 0.59 + s.recoilOffsetX * 0.35;
      const baseY = h + kick * 0.8;

      // Muzzle flash cone when firing
      if (flash > 0.04) {
        const fx = baseX - 10;
        const fy = baseY - (spec.id === 'revolver' ? 38 : 42);
        const radius = spec.id === 'revolver' ? 46 * flash : 34 * flash;
        const grad = ctx.createRadialGradient(fx, fy, 2, fx, fy, radius);
        grad.addColorStop(0, `rgba(255,250,220,${0.95 * flash})`);
        grad.addColorStop(0.45, `rgba(251,191,36,${0.6 * flash})`);
        grad.addColorStop(1, 'rgba(249,115,22,0)');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(fx, fy, radius, 0, Math.PI * 2);
        ctx.fill();
      }

      // Minimalist tactical barrel outline in lower foreground
      ctx.translate(baseX, baseY);
      ctx.fillStyle = '#0c0f18';
      ctx.strokeStyle = spec.id === 'revolver' ? 'rgba(56,189,248,0.45)' : 'rgba(168,85,247,0.45)';
      ctx.lineWidth = 1.5;

      if (spec.id === 'revolver') {
        ctx.beginPath();
        ctx.moveTo(-14, 0);
        ctx.lineTo(-10, -40);
        ctx.lineTo(4, -40);
        ctx.lineTo(14, 0);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      } else {
        ctx.beginPath();
        ctx.moveTo(-18, 0);
        ctx.lineTo(-11, -46);
        ctx.lineTo(6, -46);
        ctx.lineTo(22, 0);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }

      ctx.restore();
    };

    const drawGtaCrosshair = () => {
      const s = simRef.current;
      if (s.phase !== 'PLAYING' && s.phase !== 'PAUSED') return;

      const spec = WEAPONS[s.weapon];
      const cx = s.mouseX + s.recoilOffsetX;
      const cy = s.mouseY + s.recoilOffsetY;
      const dynamicGap = 5 + s.spreadBloom * 0.9 + Math.min(8, Math.abs(s.recoilOffsetY) * 0.22);
      const tickLen = spec.id === 'revolver' ? 8 : 7;

      ctx.save();

      // Reload circular ring around crosshair
      if (s.reloading) {
        const progress = Math.min(
          1,
          Math.max(0, (performance.now() - s.reloadStartAt) / spec.reloadDurationMs)
        );
        ctx.strokeStyle = 'rgba(255,255,255,0.18)';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(cx, cy, 18, 0, Math.PI * 2);
        ctx.stroke();

        ctx.strokeStyle = spec.accentHex;
        ctx.lineWidth = 2.8;
        ctx.beginPath();
        ctx.arc(cx, cy, 18, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * progress);
        ctx.stroke();
      }

      // Hitmarker X flash centered around crosshair
      if (s.hitmarkerLife > 0) {
        const alpha = Math.min(1, s.hitmarkerLife / 0.16);
        const hmInner = s.hitmarkerCrit ? 6 : 5;
        const hmOuter = s.hitmarkerCrit ? 17 : 12;
        ctx.strokeStyle = s.hitmarkerCrit
          ? `rgba(251,191,36,${alpha})`
          : `rgba(255,255,255,${alpha})`;
        ctx.lineWidth = s.hitmarkerCrit ? 2.8 : 2.1;

        const corners = [
          [-1, -1],
          [1, -1],
          [-1, 1],
          [1, 1],
        ];
        corners.forEach(([dx, dy]) => {
          ctx.beginPath();
          ctx.moveTo(cx + dx * hmInner, cy + dy * hmInner);
          ctx.lineTo(cx + dx * hmOuter, cy + dy * hmOuter);
          ctx.stroke();
        });
      }

      // Crisp GTA 5 dot + 4 dynamic lines
      ctx.strokeStyle = 'rgba(0,0,0,0.85)';
      ctx.lineWidth = 3.2;
      const drawTicks = () => {
        // Left
        ctx.beginPath();
        ctx.moveTo(cx - dynamicGap - tickLen, cy);
        ctx.lineTo(cx - dynamicGap, cy);
        ctx.stroke();
        // Right
        ctx.beginPath();
        ctx.moveTo(cx + dynamicGap, cy);
        ctx.lineTo(cx + dynamicGap + tickLen, cy);
        ctx.stroke();
        // Top
        ctx.beginPath();
        ctx.moveTo(cx, cy - dynamicGap - tickLen);
        ctx.lineTo(cx, cy - dynamicGap);
        ctx.stroke();
        // Bottom
        ctx.beginPath();
        ctx.moveTo(cx, cy + dynamicGap);
        ctx.lineTo(cx, cy + dynamicGap + tickLen);
        ctx.stroke();
      };
      drawTicks();

      ctx.strokeStyle = s.hitmarkerLife > 0 && s.hitmarkerCrit ? '#fbbf24' : '#ffffff';
      ctx.lineWidth = 1.6;
      drawTicks();

      // Center precision dot
      ctx.fillStyle = spec.id === 'revolver' ? '#38bdf8' : '#e4e4e7';
      ctx.beginPath();
      ctx.arc(cx, cy, 2.2, 0, Math.PI * 2);
      ctx.fill();

      ctx.restore();
    };

    const tick = (now: number) => {
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;

      const s = simRef.current;
      const spec = WEAPONS[s.weapon];
      const nowSec = now / 1000;

      if (s.phase === 'PLAYING') {
        // Countdown timer
        s.timeLeft -= dt;
        if (s.timeLeft <= 0) {
          s.timeLeft = 0;
          finishRound();
        }

        // Handle reload completion
        if (s.reloading && now - s.reloadStartAt >= spec.reloadDurationMs) {
          s.reloading = false;
          s.ammo = spec.magSize;
          syncHudFromSim(true);
        }

        // Fire handling: single tap or full-auto spray
        if (!s.reloading && s.phase === 'PLAYING') {
          if (spec.autoFire && s.pointerDown) {
            fireShot();
          } else if (s.pointerTriggerPending) {
            s.pointerTriggerPending = false;
            fireShot();
          }
        } else {
          s.pointerTriggerPending = false;
        }

        // Recover recoil & spread smoothly when not firing
        const firingJustNow = now - s.lastShotAt < spec.fireIntervalMs * 1.15;
        const recoilRecoverRate = firingJustNow ? 2.2 : 9.5;
        const spreadRecoverRate = firingJustNow ? 3.0 : 12.0;

        s.recoilOffsetY += (0 - s.recoilOffsetY) * Math.min(1, dt * recoilRecoverRate);
        s.recoilOffsetX += (0 - s.recoilOffsetX) * Math.min(1, dt * recoilRecoverRate);
        s.spreadBloom = Math.max(0, s.spreadBloom - spec.spreadPerShotPx * dt * spreadRecoverRate);
        s.muzzleFlash = Math.max(0, s.muzzleFlash - dt * 15);
        s.screenKickY = Math.max(0, s.screenKickY - dt * 42);
        s.hitmarkerLife = Math.max(0, s.hitmarkerLife - dt);

        // Update targets
        const marginX = Math.min(95, s.width * 0.12);
        const minY = 74;
        const maxY = Math.max(minY + 40, s.height - 70);

        for (let i = s.targets.length - 1; i >= 0; i--) {
          const t = s.targets[i];
          t.hitFlash = Math.max(0, t.hitFlash - dt * 7);
          t.headFlash = Math.max(0, t.headFlash - dt * 6);

          // Flick expiration
          if (s.mode === 'flick' && t.maxLifeSec !== null && nowSec - t.spawnTime >= t.maxLifeSec) {
            s.targets.splice(i, 1);
            s.streak = 0;
            s.targets.push(spawnTarget('flick'));
            continue;
          }

          // Smooth speed variation in tracking mode
          if (s.mode === 'tracking' && nowSec >= t.speedChangeAt) {
            t.speedChangeAt = nowSec + 1.1 + Math.random() * 1.3;
            const speedMag = 125 + Math.random() * 125;
            const flip = Math.random() < 0.35 ? -1 : 1;
            t.vx = (t.vx >= 0 ? 1 : -1) * flip * speedMag;
            t.vy = (Math.random() - 0.5) * 68;
          }

          t.x += t.vx * dt;
          t.y += t.vy * dt;

          if (s.mode === 'tracking') {
            t.y += Math.sin(nowSec * 2.6 + t.speedPhase) * 28 * dt;
          }

          if (t.x < marginX) {
            t.x = marginX;
            t.vx = Math.abs(t.vx);
          } else if (t.x > s.width - marginX) {
            t.x = s.width - marginX;
            t.vx = -Math.abs(t.vx);
          }

          if (t.y < minY) {
            t.y = minY;
            t.vy = Math.abs(t.vy);
          } else if (t.y > maxY) {
            t.y = maxY;
            t.vy = -Math.abs(t.vy);
          }
        }

        // Respawn Flick target cleanly if cleared
        if (s.mode === 'flick' && s.targets.length === 0 && now >= s.flickNextSpawnAt) {
          s.targets.push(spawnTarget('flick'));
        }

        // Update particles, shells, floating texts, tracers
        for (let i = s.particles.length - 1; i >= 0; i--) {
          const p = s.particles[i];
          p.life -= dt;
          if (p.life <= 0) {
            s.particles.splice(i, 1);
            continue;
          }
          p.x += p.vx * dt;
          p.y += p.vy * dt;
          p.vy += 320 * dt;
        }

        for (let i = s.shells.length - 1; i >= 0; i--) {
          const sh = s.shells[i];
          sh.life -= dt;
          if (sh.life <= 0) {
            s.shells.splice(i, 1);
            continue;
          }
          sh.x += sh.vx * dt;
          sh.y += sh.vy * dt;
          sh.vy += 580 * dt;
          sh.rot += sh.vRot * dt;
        }

        for (let i = s.floatingTexts.length - 1; i >= 0; i--) {
          const ft = s.floatingTexts[i];
          ft.life -= dt;
          if (ft.life <= 0) {
            s.floatingTexts.splice(i, 1);
            continue;
          }
          ft.y += ft.vy * dt;
        }

        for (let i = s.tracers.length - 1; i >= 0; i--) {
          s.tracers[i].life -= dt;
          if (s.tracers[i].life <= 0) {
            s.tracers.splice(i, 1);
          }
        }

        for (let i = s.tapRipples.length - 1; i >= 0; i--) {
          s.tapRipples[i].life -= dt;
          if (s.tapRipples[i].life <= 0) {
            s.tapRipples.splice(i, 1);
          }
        }

        syncHudFromSim(false);
      }

      // Render Frame
      const dpr = canvas.width / Math.max(1, s.width);
      ctx.save();
      ctx.scale(dpr, dpr);

      drawArenaBackground(s.width, s.height, s.screenKickY);

      // Draw active targets
      s.targets.forEach((t) => drawTarget(t, nowSec, s.mode));

      // Draw touch tap confirmation ripples
      s.tapRipples.forEach((rp) => {
        const progress = 1 - Math.max(0, rp.life / rp.maxLife);
        const radius = 12 + progress * 24;
        const alpha = (1 - progress) * 0.85;
        ctx.save();
        ctx.strokeStyle = rp.crit
          ? `rgba(251,191,36,${alpha})`
          : rp.hit
            ? `rgba(56,189,248,${alpha})`
            : `rgba(255,255,255,${alpha * 0.45})`;
        ctx.lineWidth = rp.crit ? 2.5 : 1.8;
        ctx.beginPath();
        ctx.arc(rp.x, rp.y, radius, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      });

      // Draw tracers
      s.tracers.forEach((tr) => {
        const alpha = Math.max(0, tr.life / tr.maxLife);
        ctx.strokeStyle = tr.isCrit
          ? `rgba(251,191,36,${alpha * 0.75})`
          : `rgba(186,230,253,${alpha * 0.55})`;
        ctx.lineWidth = tr.isCrit ? 2.2 : 1.4;
        ctx.beginPath();
        ctx.moveTo(tr.x1, tr.y1);
        ctx.lineTo(tr.x2, tr.y2);
        ctx.stroke();
      });

      // Draw impact sparks
      s.particles.forEach((p) => {
        ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        ctx.fill();
      });
      ctx.globalAlpha = 1;

      // Draw brass shell casings
      s.shells.forEach((sh) => {
        ctx.save();
        ctx.globalAlpha = Math.max(0, Math.min(1, sh.life / 0.25));
        ctx.translate(sh.x, sh.y);
        ctx.rotate(sh.rot);
        ctx.fillStyle = '#eab308';
        ctx.fillRect(sh.isMagnum ? -4.5 : -3.5, -1.6, sh.isMagnum ? 9 : 7, 3.2);
        ctx.restore();
      });

      // Draw floating damage / score numbers
      s.floatingTexts.forEach((ft) => {
        const alpha = Math.max(0, ft.life / ft.maxLife);
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.font = ft.isCrit
          ? '800 14px "JetBrains Mono", monospace'
          : '700 12px "JetBrains Mono", monospace';
        ctx.textAlign = 'center';
        ctx.fillStyle = '#000000';
        ctx.fillText(ft.text, ft.x + 1, ft.y + 1);
        ctx.fillStyle = ft.color;
        ctx.fillText(ft.text, ft.x, ft.y);
        ctx.restore();
      });

      drawWeaponCornerSilhouette(s.width, s.height);
      drawGtaCrosshair();

      ctx.restore();
      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resizeCanvas);
    };
  }, [fireShot, finishRound, spawnTarget, syncHudFromSim]);

  const updatePointerCoords = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    simRef.current.mouseX = Math.max(0, Math.min(rect.width, e.clientX - rect.left));
    simRef.current.mouseY = Math.max(0, Math.min(rect.height, e.clientY - rect.top));
    simRef.current.mouseInside = true;
    if (e.pointerType === 'touch' || e.pointerType === 'pen' || e.pointerType === 'mouse') {
      simRef.current.lastPointerType = e.pointerType;
    }
  };

  const handleCanvasPointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    updatePointerCoords(e);
    if (simRef.current.phase !== 'PLAYING') return;

    if (e.pointerType === 'touch' || e.pointerType === 'pen') {
      try {
        e.currentTarget.setPointerCapture(e.pointerId);
      } catch {
        // Ignore if capture is unsupported
      }
    }

    simRef.current.pointerDown = true;
    simRef.current.pointerTriggerPending = true;
    // Also fire immediately on click/tap for ultra-snappy response
    fireShot();
    simRef.current.pointerTriggerPending = false;
  };

  const handleCanvasPointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    updatePointerCoords(e);
  };

  const handleCanvasPointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    simRef.current.pointerDown = false;
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      try {
        e.currentTarget.releasePointerCapture(e.pointerId);
      } catch {
        // Ignore
      }
    }
  };

  const activeWeaponSpec = WEAPONS[weapon];
  const activeModeSpec = MODES.find((m) => m.id === aimMode) ?? MODES[0];
  const liveAccuracy = hudShots > 0 ? Math.round((hudHits / hudShots) * 100) : 100;

  return (
    <div className="relative min-h-[100dvh] text-zinc-100 flex flex-col bg-transparent">
      {/* Atmospheric cold neon ambient glow */}
      <div
        className="pointer-events-none fixed inset-0 z-[1] overflow-hidden select-none"
        aria-hidden="true"
      >
        <div
          className="absolute -top-28 left-1/2 -translate-x-1/2 w-[min(95vw,820px)] h-[320px] rounded-full blur-3xl opacity-35"
          style={{
            background:
              'radial-gradient(ellipse at center, rgba(168,85,247,0.3) 0%, rgba(56,189,248,0.22) 52%, transparent 78%)',
          }}
        />
      </div>

      <AnimatedChainsBackdrop animationsDisabled={animationsDisabled} />

      <div className="relative z-10 flex flex-col flex-1">
        <PublicHeader
          activePage="aim"
          discordUrl={DISCORD_URL}
          snowEnabled={snowEnabled}
          onToggleSnow={onToggleSnow}
          animationsEnabled={!animationsDisabled}
          onToggleAnimations={onToggleAnimations}
          onNavigatePublic={onNavigatePublic}
          onNavigateMedia={onNavigateMedia}
          onNavigatePromo={onNavigatePromo}
          onNavigateDrift={onNavigateDrift}
          onNavigateAim={() =>
            window.scrollTo({ top: 0, behavior: animationsDisabled ? 'auto' : 'smooth' })
          }
          onOpenAdmin={onOpenAdmin}
        />

        <main className="relative flex-1 mx-auto w-full max-w-[1380px] px-2.5 sm:px-6 lg:px-8 py-3 sm:py-6 space-y-3 sm:space-y-5">
          {/* Shared Game Hub Switcher right next to Winter Drift 3D */}
          <GameHubNav
            activeGame="aim"
            onSelectDrift={onNavigateDrift}
            onSelectAim={() => {}}
          />

          {/* Top Action & Title Bar */}
          <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-2.5 sm:gap-3">
            <div className="space-y-0.5 sm:space-y-1">
              <div className="flex flex-wrap items-center gap-1.5 text-[10px] sm:text-xs font-mono-tabular uppercase tracking-[0.18em] text-purple-300/90">
                <Crosshair className="w-3.5 h-3.5 text-purple-300" />
                <span>STAR FAMQ // AMMU-NATION RANGE</span>
              </div>
              <h1
                className="font-gothic font-bold tracking-[0.06em] chrome-text [text-wrap:balance]"
                style={{ fontSize: 'clamp(1.45rem, 4.4vw, 2.75rem)', lineHeight: 1.05 }}
              >
                STAR FAMQ: GTA 5 AIM TRAINER
              </h1>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => onNavigatePublic('#top')}
                className="chrome-outline-button inline-flex items-center gap-1.5 px-3.5 py-2 text-xs sm:text-sm font-semibold min-h-[44px] border-white/20 hover:border-white/45 cursor-pointer"
              >
                <ArrowLeft className="w-4 h-4 text-sky-200" />
                НА ГОЛОВНУ
              </button>

              <button
                type="button"
                onClick={() => setSoundEnabled((prev) => !prev)}
                className={`chrome-outline-button inline-flex items-center gap-1.5 px-3.5 py-2 text-xs sm:text-sm font-semibold min-h-[44px] cursor-pointer ${
                  soundEnabled
                    ? 'border-purple-400/45 bg-purple-500/12 text-purple-100'
                    : 'border-white/15 text-zinc-400'
                }`}
              >
                {soundEnabled ? (
                  <Volume2 className="w-4 h-4 text-purple-300" />
                ) : (
                  <VolumeX className="w-4 h-4 text-zinc-500" />
                )}
                <span>ЗВУК: {soundEnabled ? 'УВІМК' : 'ВИМК'}</span>
              </button>

              {phase === 'PLAYING' && (
                <button
                  type="button"
                  onClick={togglePause}
                  className="hidden sm:inline-flex chrome-outline-button items-center gap-1.5 px-3.5 py-2 text-xs sm:text-sm font-semibold min-h-[44px] cursor-pointer"
                >
                  <Pause className="w-4 h-4" />
                  <span>Пауза</span>
                </button>
              )}
            </div>
          </div>

          {/* Weapon & Mode Loadout Selector Strip (Compact on Mobile so Arena fits immediately) */}
          <div className="grid grid-cols-1 xl:grid-cols-12 gap-2.5 sm:gap-3">
            {/* Weapon Switcher (2 GTA 5 Weapons) */}
            <div className="xl:col-span-5 chrome-surface p-2.5 sm:p-4 space-y-2">
              <div className="flex items-center justify-between text-[10px] sm:text-[11px] font-mono-tabular uppercase tracking-[0.16em] text-zinc-400">
                <span>Вибір зброї</span>
                <span className="hidden sm:inline text-zinc-500">Клавіша R — перезарядка</span>
                <span className="sm:hidden text-zinc-400">Тап або спрей</span>
              </div>
              <div className="grid grid-cols-2 gap-2 sm:gap-2.5">
                {(['revolver', 'carbine'] as AimWeaponType[]).map((wId) => {
                  const spec = WEAPONS[wId];
                  const active = weapon === wId;
                  const best = records[wId];
                  return (
                    <button
                      key={wId}
                      type="button"
                      disabled={phase === 'PLAYING'}
                      onClick={() => setWeapon(wId)}
                      className={`text-left rounded-xl border p-2.5 sm:p-3 min-h-[54px] transition-all cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed ${
                        active
                          ? wId === 'revolver'
                            ? 'border-sky-300/65 bg-sky-400/12 shadow-[0_0_20px_rgba(56,189,248,0.18)]'
                            : 'border-purple-400/70 bg-purple-500/14 shadow-[0_0_20px_rgba(168,85,247,0.2)]'
                          : 'border-white/10 bg-black/40 hover:border-white/25 hover:bg-white/[0.04]'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-1.5">
                        <span className="sm:hidden text-xs font-bold text-white truncate">
                          {spec.shortName}
                        </span>
                        <span className="hidden sm:inline text-sm font-bold text-white truncate">
                          {spec.name}
                        </span>
                        <span className="font-mono-tabular text-[10px] sm:text-[11px] px-1.5 py-0.5 rounded border border-white/15 bg-black/55 text-zinc-200 shrink-0">
                          {spec.magSize}
                          <span className="hidden sm:inline"> патр.</span>
                        </span>
                      </div>
                      <p className="hidden sm:block mt-1 text-[11px] text-zinc-400 leading-snug">
                        {spec.tagline}
                      </p>
                      <div className="mt-1.5 sm:mt-2 pt-1.5 sm:pt-2 border-t border-white/10 flex items-center justify-between text-[10px] sm:text-[11px] font-mono-tabular">
                        <span className="text-zinc-400">Рекорд:</span>
                        <span className="font-bold text-zinc-100">
                          {best.toLocaleString('uk-UA')}
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Training Mode Switcher (3 Modes) */}
            <div className="xl:col-span-7 chrome-surface p-2.5 sm:p-4 space-y-2">
              <div className="flex items-center justify-between text-[10px] sm:text-[11px] font-mono-tabular uppercase tracking-[0.16em] text-zinc-400">
                <span>Режим тренування</span>
                <span className="text-zinc-500">30 с · Голова x2.5</span>
              </div>
              <div className="grid grid-cols-3 sm:grid-cols-3 gap-1.5 sm:gap-2.5">
                {MODES.map((m) => {
                  const active = aimMode === m.id;
                  const shortTitle =
                    m.id === 'flick'
                      ? 'Flick'
                      : m.id === 'tracking'
                        ? 'Tracking'
                        : 'Класика 30с';
                  return (
                    <button
                      key={m.id}
                      type="button"
                      disabled={phase === 'PLAYING'}
                      onClick={() => setAimMode(m.id)}
                      className={`text-left rounded-xl border p-2 sm:p-3 min-h-[48px] transition-all cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed flex flex-col justify-between ${
                        active
                          ? 'border-white/45 bg-white/[0.09] shadow-[0_0_20px_rgba(255,255,255,0.1)]'
                          : 'border-white/10 bg-black/40 hover:border-white/25 hover:bg-white/[0.04]'
                      }`}
                    >
                      <div>
                        <div className="flex items-center justify-between gap-1">
                          <span className="sm:hidden text-[11px] font-bold text-white truncate">
                            {shortTitle}
                          </span>
                          <span className="hidden sm:inline text-xs sm:text-sm font-bold text-white">
                            {m.name}
                          </span>
                          <Target
                            className={`w-3 h-3 sm:w-3.5 sm:h-3.5 shrink-0 ${
                              active ? 'text-sky-300' : 'text-zinc-500'
                            }`}
                          />
                        </div>
                        <p className="hidden sm:block mt-1.5 text-[11px] text-zinc-400 leading-snug">
                          {m.description}
                        </p>
                      </div>
                      <p className="mt-1 sm:mt-2 pt-1 sm:pt-2 border-t border-white/10 text-[9px] sm:text-[10px] font-mono-tabular uppercase tracking-wider text-zinc-400 truncate">
                        <span className="hidden sm:inline">Топ вибір: </span>
                        <span className="text-zinc-200">
                          {WEAPONS[m.recommendedWeapon].shortName}
                        </span>
                      </p>
                    </button>
                  );
                })}
              </div>
              <p className="sm:hidden text-[11px] text-zinc-400 leading-snug px-0.5">
                {activeModeSpec.description}
              </p>
            </div>
          </div>

          {/* Live Telemetry HUD */}
          <div className="rounded-2xl border border-white/15 bg-[#08090f]/95 p-2 sm:px-3.5 sm:py-2.5 shadow-[0_0_28px_-10px_rgba(168,85,247,0.28)] grid grid-cols-3 sm:grid-cols-5 gap-1.5 sm:gap-2 text-center items-center">
            <div className="rounded-xl bg-white/[0.03] border border-white/10 px-2 py-1 sm:px-2.5 sm:py-1.5">
              <p className="text-[9px] sm:text-[10px] font-mono-tabular uppercase tracking-[0.14em] text-zinc-400">
                РАХУНОК
              </p>
              <p className="font-mono-tabular text-sm sm:text-xl font-bold text-white">
                {hudScore.toLocaleString('uk-UA')}
              </p>
            </div>

            <div className="rounded-xl bg-white/[0.03] border border-sky-300/20 px-2 py-1 sm:px-2.5 sm:py-1.5">
              <p className="text-[9px] sm:text-[10px] font-mono-tabular uppercase tracking-[0.14em] text-sky-300">
                ТОЧНІСТЬ
              </p>
              <p className="font-mono-tabular text-sm sm:text-xl font-bold text-sky-200">
                {liveAccuracy}%
              </p>
            </div>

            <div className="rounded-xl bg-white/[0.03] border border-rose-400/25 px-2 py-1 sm:px-2.5 sm:py-1.5">
              <p className="text-[9px] sm:text-[10px] font-mono-tabular uppercase tracking-[0.14em] text-rose-300">
                ХЕДШОТИ
              </p>
              <p className="font-mono-tabular text-sm sm:text-xl font-bold text-rose-200">
                {hudHeadshots}
              </p>
            </div>

            <div className="rounded-xl bg-white/[0.03] border border-purple-400/25 px-2 py-1 sm:px-2.5 sm:py-1.5">
              <p className="text-[9px] sm:text-[10px] font-mono-tabular uppercase tracking-[0.14em] text-purple-300 inline-flex items-center gap-1 justify-center">
                <Timer className="w-3 h-3" />
                ТАЙМЕР
              </p>
              <p
                className={`font-mono-tabular text-sm sm:text-xl font-bold ${
                  hudTimeLeft <= 5 && phase === 'PLAYING' ? 'text-rose-400' : 'text-white'
                }`}
              >
                {hudTimeLeft.toFixed(1)}с
              </p>
            </div>

            <div className="col-span-2 sm:col-span-1 rounded-xl bg-white/[0.03] border border-white/15 px-2 py-1 sm:px-2.5 sm:py-1.5">
              <p className="text-[9px] sm:text-[10px] font-mono-tabular uppercase tracking-[0.14em] text-zinc-400">
                ПАТРОНИ
              </p>
              <p className="font-mono-tabular text-sm sm:text-xl font-bold text-white">
                {hudReloadProgress !== null ? (
                  <span className="text-sky-300 text-xs sm:text-sm">ПЕРЕЗАРЯДКА...</span>
                ) : (
                  <>
                    {hudAmmo}{' '}
                    <span className="text-[11px] sm:text-xs text-zinc-400">
                      / {activeWeaponSpec.magSize}
                    </span>
                  </>
                )}
              </p>
            </div>
          </div>

          {/* Interactive Canvas Shooting Range */}
          <section className="space-y-2.5 sm:space-y-3">
            <div
              className={`relative w-full h-[52dvh] min-h-[340px] sm:h-[500px] lg:h-[540px] max-h-[600px] rounded-2xl sm:rounded-3xl border bg-[#05060b] overflow-hidden select-none touch-none ${
                phase === 'PLAYING'
                  ? weapon === 'revolver'
                    ? 'border-sky-300/50 shadow-[0_24px_75px_-20px_rgba(56,189,248,0.28)]'
                    : 'border-purple-400/55 shadow-[0_24px_75px_-20px_rgba(168,85,247,0.3)]'
                  : 'border-white/20 shadow-[0_20px_60px_-20px_rgba(0,0,0,0.9)]'
              }`}
            >
              <canvas
                ref={canvasRef}
                onPointerDown={handleCanvasPointerDown}
                onPointerMove={handleCanvasPointerMove}
                onPointerUp={handleCanvasPointerUp}
                onPointerCancel={handleCanvasPointerUp}
                onPointerLeave={() => {
                  simRef.current.mouseInside = false;
                  simRef.current.pointerDown = false;
                }}
                onContextMenu={(e) => e.preventDefault()}
                className={`block w-full h-full touch-none ${
                  phase === 'PLAYING' ? 'cursor-none' : 'cursor-crosshair'
                }`}
              />

              {/* Floating Mobile Pause Button inside Canvas */}
              {phase === 'PLAYING' && (
                <button
                  type="button"
                  onPointerDown={(e) => e.stopPropagation()}
                  onClick={togglePause}
                  aria-label="Пауза"
                  className="sm:hidden absolute top-2.5 left-2.5 z-10 inline-flex items-center gap-1.5 rounded-xl border border-white/20 bg-[#08090f]/90 px-3 py-2 min-h-[40px] text-xs font-semibold text-zinc-100 active:scale-95 cursor-pointer"
                >
                  <Pause className="w-3.5 h-3.5" />
                  <span>Пауза</span>
                </button>
              )}

              {/* Subtle Top-Right Streak Indicator during Active Round */}
              {phase === 'PLAYING' && hudStreak >= 3 && (
                <div className="pointer-events-none absolute top-2.5 right-2.5 sm:top-3 sm:right-3 z-10 rounded-xl border border-amber-400/50 bg-[#0d0a12]/90 px-2.5 py-1 sm:px-3 sm:py-1.5 flex items-center gap-1.5">
                  <Flame className="w-3.5 h-3.5 text-amber-400" />
                  <span className="font-mono-tabular text-[11px] sm:text-xs font-bold text-amber-200">
                    СЕРІЯ x{hudStreak}
                  </span>
                </div>
              )}

              {/* TITLE MENU OVERLAY */}
              {phase === 'TITLE' && (
                <div className="absolute inset-0 bg-[#05060b]/88 flex flex-col items-center justify-center p-4 sm:p-8 text-center space-y-3 sm:space-y-5 z-20 overflow-y-auto">
                  <ChromeCornerSigils />

                  <div className="space-y-1.5 sm:space-y-2 max-w-xl">
                    <p className="text-[10px] sm:text-[11px] font-mono-tabular uppercase tracking-[0.18em] text-purple-300">
                      {activeWeaponSpec.name} · {activeModeSpec.name}
                    </p>
                    <h2 className="font-gothic text-2xl sm:text-5xl font-bold chrome-text leading-tight">
                      ТРЕНАЖЕР СТРІЛЬБИ GTA 5
                    </h2>
                    <p className="text-[11px] sm:text-sm text-zinc-300 leading-relaxed">
                      Цілься точно в{' '}
                      <span className="text-rose-300 font-semibold">голову (центр мішені)</span>{' '}
                      для максимальної нагороди.{' '}
                      <span className="hidden sm:inline">
                        Контролюй віддачу та не забувай про перезарядку на{' '}
                        <kbd className="px-1.5 py-0.5 rounded bg-white/10 border border-white/20 font-mono-tabular text-[11px] text-white">
                          R
                        </kbd>
                        .
                      </span>
                      <span className="sm:hidden">
                        Тапай по мішенях або затискай палець для спрею.
                      </span>
                    </p>
                  </div>

                  <div className="grid grid-cols-3 gap-2 w-full max-w-lg text-left">
                    <div className="rounded-xl border border-white/10 bg-black/55 px-2.5 py-2 sm:px-3">
                      <p className="text-[9px] sm:text-[10px] font-mono-tabular uppercase text-zinc-400 truncate">
                        Револьвер
                      </p>
                      <p className="font-mono-tabular text-sm sm:text-base font-bold text-sky-200">
                        {records.revolver.toLocaleString('uk-UA')}
                      </p>
                    </div>
                    <div className="rounded-xl border border-white/10 bg-black/55 px-2.5 py-2 sm:px-3">
                      <p className="text-[9px] sm:text-[10px] font-mono-tabular uppercase text-zinc-400 truncate">
                        Карабін
                      </p>
                      <p className="font-mono-tabular text-sm sm:text-base font-bold text-purple-200">
                        {records.carbine.toLocaleString('uk-UA')}
                      </p>
                    </div>
                    <div className="rounded-xl border border-white/10 bg-black/55 px-2.5 py-2 sm:px-3">
                      <p className="text-[9px] sm:text-[10px] font-mono-tabular uppercase text-zinc-400 truncate">
                        Хедшот
                      </p>
                      <p className="font-mono-tabular text-sm sm:text-base font-bold text-rose-300">
                        +{activeWeaponSpec.headScore}
                      </p>
                    </div>
                  </div>

                  <div className="w-full max-w-sm space-y-1 text-left">
                    <label
                      htmlFor="aimPlayerName"
                      className="block text-[10px] sm:text-[11px] font-mono-tabular uppercase tracking-wider text-zinc-400"
                    >
                      Твій позивний у таблиці
                    </label>
                    <input
                      id="aimPlayerName"
                      type="text"
                      maxLength={24}
                      value={playerName}
                      onChange={(e) => setPlayerName(e.target.value)}
                      placeholder="Наприклад: Kirlo_Star"
                      className="w-full rounded-xl bg-black/80 border border-white/25 focus:border-purple-400 focus:outline-none px-3.5 py-2 min-h-[44px] text-base sm:text-sm text-white placeholder:text-zinc-500"
                    />
                  </div>

                  <button
                    type="button"
                    onClick={() => startRound()}
                    className="glow-button w-full max-w-xs sm:w-auto inline-flex items-center justify-center gap-2.5 px-7 py-3 min-h-[48px] text-sm sm:text-base font-bold cursor-pointer active:scale-[0.98] transition-transform"
                  >
                    <Play className="w-4 h-4 fill-current" />
                    <span>Почати тренування</span>
                  </button>
                </div>
              )}

              {/* PAUSE OVERLAY */}
              {phase === 'PAUSED' && (
                <div className="absolute inset-0 bg-[#05060b]/85 flex flex-col items-center justify-center p-5 text-center space-y-3.5 sm:space-y-4 z-20">
                  <ShieldAlert className="w-8 h-8 sm:w-9 sm:h-9 text-sky-300" />
                  <h2 className="font-gothic text-3xl sm:text-4xl font-bold chrome-text">ПАУЗА</h2>
                  <p className="text-xs sm:text-sm text-zinc-300">
                    Залишилось {hudTimeLeft.toFixed(1)} с · Поточний рахунок:{' '}
                    <span className="font-mono-tabular font-bold text-white">
                      {hudScore.toLocaleString('uk-UA')}
                    </span>
                  </p>
                  <div className="w-full max-w-xs sm:max-w-none flex flex-col sm:flex-row items-center justify-center gap-2.5 sm:gap-3">
                    <button
                      type="button"
                      onClick={togglePause}
                      className="glow-button w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-3 min-h-[46px] text-sm font-bold cursor-pointer"
                    >
                      <Play className="w-4 h-4 fill-current" />
                      <span>Продовжити</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => startRound()}
                      className="chrome-outline-button w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 py-3 min-h-[46px] text-sm font-semibold cursor-pointer"
                    >
                      <RotateCcw className="w-4 h-4" />
                      <span>Грати спочатку</span>
                    </button>
                  </div>
                </div>
              )}

              {/* RESULTS OVERLAY */}
              {phase === 'RESULTS' && summary && (
                <div className="absolute inset-0 bg-[#05060b]/92 flex flex-col items-center justify-center p-4 sm:p-8 text-center space-y-3 sm:space-y-5 z-20 overflow-y-auto">
                  <ChromeCornerSigils />

                  <div className="space-y-1">
                    {summary.isNewRecord ? (
                      <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full border border-amber-400/55 bg-amber-500/15 text-amber-200 text-[11px] font-mono-tabular uppercase tracking-wider">
                        <Trophy className="w-3.5 h-3.5" />
                        <span>Новий рекорд · {WEAPONS[summary.weapon].shortName}</span>
                      </div>
                    ) : (
                      <p className="text-[10px] sm:text-[11px] font-mono-tabular uppercase tracking-[0.2em] text-zinc-400">
                        Раунд завершено · {WEAPONS[summary.weapon].shortName}
                      </p>
                    )}

                    <h2 className="font-gothic text-2xl sm:text-5xl font-bold chrome-text">
                      {summary.score.toLocaleString('uk-UA')} ОЧОК
                    </h2>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 w-full max-w-2xl">
                    <div className="rounded-xl border border-sky-300/25 bg-black/60 p-2 sm:p-3">
                      <p className="text-[9px] sm:text-[10px] font-mono-tabular uppercase text-sky-300">
                        Точність
                      </p>
                      <p className="font-mono-tabular text-lg sm:text-xl font-bold text-white mt-0.5">
                        {summary.accuracy}%
                      </p>
                    </div>
                    <div className="rounded-xl border border-rose-400/25 bg-black/60 p-2 sm:p-3">
                      <p className="text-[9px] sm:text-[10px] font-mono-tabular uppercase text-rose-300">
                        Хедшоти
                      </p>
                      <p className="font-mono-tabular text-lg sm:text-xl font-bold text-white mt-0.5">
                        {summary.headshots}
                      </p>
                    </div>
                    <div className="rounded-xl border border-white/15 bg-black/60 p-2 sm:p-3">
                      <p className="text-[9px] sm:text-[10px] font-mono-tabular uppercase text-zinc-400">
                        Влучання
                      </p>
                      <p className="font-mono-tabular text-lg sm:text-xl font-bold text-white mt-0.5">
                        {summary.hits} / {summary.shots}
                      </p>
                    </div>
                    <div className="rounded-xl border border-purple-400/25 bg-black/60 p-2 sm:p-3">
                      <p className="text-[9px] sm:text-[10px] font-mono-tabular uppercase text-purple-300">
                        Рекорд
                      </p>
                      <p className="font-mono-tabular text-lg sm:text-xl font-bold text-white mt-0.5">
                        {records[summary.weapon].toLocaleString('uk-UA')}
                      </p>
                    </div>
                  </div>

                  {summary.score >= MIN_AIM_RECORD_SCORE &&
                    !summary.hasNickAtFinish &&
                    !inlineRecordSaved && (
                      <div className="w-full max-w-sm flex items-center gap-2">
                        <input
                          type="text"
                          maxLength={24}
                          value={playerName}
                          onChange={(e) => setPlayerName(e.target.value)}
                          placeholder="Позивний для рейтингу..."
                          className="flex-1 rounded-xl bg-black/80 border border-white/25 focus:border-purple-400 focus:outline-none px-3 py-2 min-h-[42px] text-sm text-white placeholder:text-zinc-500"
                        />
                        <button
                          type="button"
                          disabled={sanitizeGamePlayerName(playerName).length < 2 || savingInlineRecord}
                          onClick={() => {
                            void handleSaveInlineAimRecord();
                          }}
                          className="chrome-outline-button px-3.5 py-2 min-h-[42px] text-xs font-semibold border-purple-400/45 text-purple-100 disabled:opacity-45 cursor-pointer shrink-0"
                        >
                          {savingInlineRecord ? '...' : 'У рейтинг'}
                        </button>
                      </div>
                    )}

                  <div className="w-full max-w-md sm:max-w-none flex flex-col sm:flex-row items-center justify-center gap-2 sm:gap-3">
                    <button
                      type="button"
                      onClick={() => startRound()}
                      className="glow-button w-full sm:w-auto inline-flex items-center justify-center gap-2 px-7 py-3 min-h-[46px] text-sm sm:text-base font-bold cursor-pointer active:scale-[0.98]"
                    >
                      <RotateCcw className="w-4 h-4" />
                      <span>Грати ще раз</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        simRef.current.phase = 'TITLE';
                        setPhase('TITLE');
                      }}
                      className="chrome-outline-button w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 py-3 min-h-[44px] text-xs sm:text-sm font-semibold cursor-pointer"
                    >
                      <span>Змінити зброю / режим</span>
                    </button>
                  </div>
                </div>
              )}
            </div>

            {/* Bottom Weapon Magazine & Ergonomic Touch Reload Bar */}
            <div className="rounded-2xl border border-white/15 bg-[#08090f]/95 px-3 py-2.5 sm:px-4 sm:py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 sm:gap-3">
              <div className="flex items-center justify-between sm:justify-start gap-2.5 sm:gap-3 flex-wrap">
                <div className="flex items-center gap-2">
                  <Zap
                    className={`w-4 h-4 ${
                      weapon === 'revolver' ? 'text-sky-300' : 'text-purple-300'
                    }`}
                  />
                  <span className="text-xs font-bold text-white">{activeWeaponSpec.name}</span>
                </div>

                {/* Visual cartridge / magazine ticks */}
                <div
                  className="hidden min-[440px]:flex items-center gap-1 flex-wrap"
                  aria-label={`Патрони: ${hudAmmo} з ${activeWeaponSpec.magSize}`}
                >
                  {Array.from({ length: activeWeaponSpec.magSize }, (_, idx) => {
                    const filled = idx < hudAmmo;
                    return (
                      <span
                        key={idx}
                        className={`rounded-sm transition-colors ${
                          weapon === 'revolver' ? 'w-3 h-5' : 'w-1.5 h-4'
                        } ${
                          filled
                            ? weapon === 'revolver'
                              ? 'bg-sky-300 shadow-[0_0_8px_rgba(56,189,248,0.5)]'
                              : 'bg-purple-300 shadow-[0_0_6px_rgba(168,85,247,0.45)]'
                            : 'bg-white/10'
                        }`}
                      />
                    );
                  })}
                </div>
                <span className="min-[440px]:hidden font-mono-tabular text-xs font-bold text-zinc-200">
                  {hudAmmo} / {activeWeaponSpec.magSize}
                </span>
              </div>

              <div className="flex items-center gap-3 w-full sm:w-auto">
                {hudReloadProgress !== null && (
                  <div className="flex-1 sm:flex-none sm:w-28 h-2 rounded-full bg-white/10 overflow-hidden">
                    <div
                      className="h-full bg-gradient-to-r from-sky-400 to-purple-400 transition-all duration-75"
                      style={{ width: `${Math.round(hudReloadProgress * 100)}%` }}
                    />
                  </div>
                )}

                <button
                  type="button"
                  disabled={phase !== 'PLAYING' || hudReloadProgress !== null || hudAmmo >= activeWeaponSpec.magSize}
                  onClick={triggerReload}
                  className="chrome-outline-button w-full sm:w-auto inline-flex items-center justify-center gap-2 px-4 py-2.5 min-h-[46px] text-xs sm:text-sm font-semibold cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
                >
                  <RotateCcw className="w-4 h-4" />
                  <span className="sm:hidden">Перезарядити</span>
                  <span className="hidden sm:inline">Перезарядити (R)</span>
                </button>
              </div>
            </div>
          </section>

          {/* Clean Compact Top-5 Aim Leaderboard */}
          <section
            aria-label="Топ стрільців Aim Trainer"
            className="relative overflow-hidden soft-glass border border-white/14 frost-card-edge rounded-2xl sm:rounded-3xl p-4 sm:p-5 space-y-3"
          >
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 border-b border-white/10 pb-3">
              <div className="flex items-center gap-2">
                <Trophy className="w-4 h-4 text-purple-300 shrink-0" />
                <h2 className="font-gothic text-lg sm:text-xl font-bold chrome-text">
                  ТОП-5 СТРІЛЬЦІВ STAR FAMQ
                </h2>
                <span className="text-[10px] font-mono-tabular text-zinc-400">
                  {aimGlobalLoaded ? '· Загальний' : '· Оновлення...'}
                </span>
              </div>

              <div className="grid grid-cols-3 gap-1 rounded-xl bg-black/50 border border-white/10 p-1 sm:w-auto">
                {(
                  [
                    { id: 'all', label: 'Всі' },
                    { id: 'revolver', label: 'Револьвер' },
                    { id: 'carbine', label: 'Карабін' },
                  ] as const
                ).map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setLeaderboardFilter(item.id)}
                    className={`px-2.5 py-1.5 rounded-lg text-[11px] font-medium transition-colors cursor-pointer ${
                      leaderboardFilter === item.id
                        ? 'bg-purple-500/25 text-purple-100 border border-purple-400/40'
                        : 'text-zinc-400 hover:text-zinc-200 border border-transparent'
                    }`}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
            </div>

            {(() => {
              const topAim = dedupeTopAimRecords(aimGlobalRaw, leaderboardFilter, 5);
              if (topAim.length === 0) {
                return (
                  <p className="text-xs sm:text-sm text-zinc-400 py-2">
                    Поки що рекордів немає — вкажи свій позивний перед грою та постав перший результат!
                  </p>
                );
              }
              return (
                <div className="divide-y divide-white/[0.07]">
                  {topAim.map((entry, idx) => {
                    const isMe =
                      playerName.trim() !== '' &&
                      entry.playerName.trim().toLowerCase() === playerName.trim().toLowerCase();
                    return (
                      <div
                        key={entry.id}
                        className={`py-2 px-1.5 rounded-lg flex items-center justify-between gap-3 text-xs sm:text-sm ${
                          isMe ? 'bg-purple-500/10' : ''
                        }`}
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <span
                            className={`font-mono-tabular w-6 text-center font-bold shrink-0 ${
                              idx === 0
                                ? 'text-amber-300'
                                : idx === 1
                                  ? 'text-zinc-200'
                                  : idx === 2
                                    ? 'text-purple-300'
                                    : 'text-zinc-500'
                            }`}
                          >
                            #{idx + 1}
                          </span>
                          <span className="font-medium text-white truncate">{entry.playerName}</span>
                          <span className="text-[11px] font-mono-tabular text-zinc-400 shrink-0">
                            {entry.weapon === 'revolver' ? 'Rev' : 'Carb'} · {entry.accuracy}% · {entry.headshots} HS
                          </span>
                        </div>
                        <span className="font-mono-tabular font-bold text-purple-200 shrink-0">
                          {entry.score.toLocaleString('uk-UA')}
                        </span>
                      </div>
                    );
                  })}
                </div>
              );
            })()}
          </section>
        </main>
      </div>
    </div>
  );
}
