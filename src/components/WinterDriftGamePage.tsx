import React, { useCallback, useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import {
  ArrowLeft,
  Crown,
  Gauge,
  Pause,
  Play,
  RotateCcw,
  Shield,
  Snowflake,
  Sparkles,
  Trophy,
  Volume2,
  VolumeX,
  Zap,
} from 'lucide-react';
import {
  buildCollectibleMesh,
  buildGangMuscleCar,
  buildIceBarrierMesh,
  buildPlayerDriftCar,
  buildPoliceCruiser,
  buildSpikeStripMesh,
  PoliceRig,
} from '../game/carBuilder';
import {
  buildLosSantosNightWorld,
  createStudioEnvironment,
  LANE_COUNT,
  laneToWorldX,
  probeSoftwareWebGL,
  ROAD_WIDTH,
} from '../game/worldBuilder';
import { DriftAudioEngine } from '../utils/driftAudio';
import { AnimatedChainsBackdrop } from './AnimatedChainsBackdrop';
import { ChromeCornerSigils } from './ChromeOrnaments';
import { GameHubNav } from './GameHubNav';
import {
  CountdownParts,
  getNewYearCountdown,
  NewYearCountdownBanner,
} from './NewYearCountdownBanner';
import { PublicHeader } from './PublicHeader';
import {
  dedupeTopDriftRecords,
  fetchDriftRecords,
  loadSharedPlayerNickname,
  MIN_DRIFT_RECORD_SCORE,
  sanitizeGamePlayerName,
  saveSharedPlayerNickname,
  submitDriftRecord,
} from '../services/gameRecordsService';
import { DriftGameRecord } from '../types';

interface WinterDriftGamePageProps {
  animationsDisabled?: boolean;
  onToggleAnimations?: () => void;
  snowEnabled: boolean;
  onToggleSnow: () => void;
  onNavigatePublic: (hash?: string) => void;
  onNavigateMedia: () => void;
  onNavigatePromo: () => void;
  onNavigateAim?: () => void;
  onOpenAdmin: () => void;
}

type GamePhase = 'TITLE' | 'PLAYING' | 'PAUSED' | 'GAME_OVER';
type ObstacleKind = 'ice_barrier' | 'police' | 'spikes' | 'gang_car';
type CollectibleKind = 'star' | 'case' | 'snowflake';

interface LeaderboardEntry {
  id: string;
  driver: string;
  score: number;
  maxCombo: number;
  dateLabel: string;
}

interface ObstacleEntity3D {
  id: number;
  kind: ObstacleKind;
  x: number;
  z: number;
  halfW: number;
  halfL: number;
  speedMul: number;
  vx: number;
  mesh: THREE.Group;
  policeRig?: PoliceRig;
  wheels?: THREE.Object3D[];
}

interface CollectibleEntity3D {
  id: number;
  kind: CollectibleKind;
  x: number;
  z: number;
  radius: number;
  phase: number;
  mesh: THREE.Group;
}

interface DriftSkidMesh {
  mesh: THREE.Mesh;
  mat: THREE.MeshBasicMaterial;
  life: number;
}

interface Particle3D {
  mesh: THREE.Mesh;
  mat: THREE.MeshBasicMaterial;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  maxLife: number;
}

interface CalloutItem {
  id: number;
  text: string;
  color: string;
  life: number;
}

const DISCORD_URL = 'https://discord.gg/856dAdPJ';
const LEADERBOARD_KEY = 'star_famq_winter_drift_leaderboard_v1';
const GAME_SOUND_KEY = 'star_famq_winter_drift_sound_v1';

const PLAYER_HALF_W = 0.88;
const PLAYER_HALF_L = 1.95;
const PLAYER_Z = 2.6;
const SPAWN_Z = -108;
const DESPAWN_Z = 16;

const NITRO_TARGET_STARS = 5;
const NITRO_DURATION_SEC = 5.5;
const COMBO_DECAY_SEC = 6.5;

const NEON_PRESETS = [
  { id: 'violet', label: 'Фіолет', hex: 0xa855f7, css: '#a855f7' },
  { id: 'cyan', label: 'Крига', hex: 0x38bdf8, css: '#38bdf8' },
  { id: 'pink', label: 'Малина', hex: 0xec4899, css: '#ec4899' },
  { id: 'emerald', label: 'Лайм', hex: 0x22c55e, css: '#22c55e' },
  { id: 'gold', label: 'M-Голд', hex: 0xf59e0b, css: '#f59e0b' },
] as const;

type NeonPresetId = (typeof NEON_PRESETS)[number]['id'];
const NEON_PREF_KEY = 'star_famq_m5_neon_v1';

function loadNeonPref(): NeonPresetId {
  try {
    const saved = localStorage.getItem(NEON_PREF_KEY);
    if (NEON_PRESETS.some((p) => p.id === saved)) {
      return saved as NeonPresetId;
    }
  } catch {
    // Ignore
  }
  return 'violet';
}

function loadLeaderboard(): LeaderboardEntry[] {
  try {
    const raw = localStorage.getItem(LEADERBOARD_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter(
        (item): item is LeaderboardEntry =>
          typeof item === 'object' &&
          item !== null &&
          typeof item.driver === 'string' &&
          typeof item.score === 'number'
      )
      .slice(0, 7);
  } catch {
    return [];
  }
}

function saveLeaderboard(entries: LeaderboardEntry[]): void {
  try {
    localStorage.setItem(LEADERBOARD_KEY, JSON.stringify(entries.slice(0, 7)));
  } catch {
    // Ignore storage quota errors
  }
}

function loadGameSoundPref(): boolean {
  try {
    const raw = localStorage.getItem(GAME_SOUND_KEY);
    return raw === null ? true : raw === 'true';
  } catch {
    return true;
  }
}

function disposeObjectTree(obj: THREE.Object3D): void {
  obj.traverse((child) => {
    if (child instanceof THREE.Mesh) {
      child.geometry?.dispose();
      if (Array.isArray(child.material)) {
        child.material.forEach((m) => m.dispose());
      } else {
        child.material?.dispose();
      }
    }
  });
}

export function WinterDriftGamePage({
  animationsDisabled = false,
  onToggleAnimations,
  snowEnabled,
  onToggleSnow,
  onNavigatePublic,
  onNavigateMedia,
  onNavigatePromo,
  onNavigateAim,
  onOpenAdmin,
}: WinterDriftGamePageProps) {
  const [phase, setPhase] = useState<GamePhase>('TITLE');
  const [driverName, setDriverName] = useState<string>(() => loadSharedPlayerNickname());
  const [gameSoundEnabled, setGameSoundEnabled] = useState<boolean>(() => loadGameSoundPref());
  const [leaderboard, setLeaderboard] = useState<LeaderboardEntry[]>(() => loadLeaderboard());
  const [globalLeaderboard, setGlobalLeaderboard] = useState<DriftGameRecord[]>([]);
  const [globalLoaded, setGlobalLoaded] = useState(false);
  const [savingInlineRecord, setSavingInlineRecord] = useState(false);
  const [inlineRecordSaved, setInlineRecordSaved] = useState(false);

  const [hudScore, setHudScore] = useState(0);
  const [hudCombo, setHudCombo] = useState(1);
  const [hudSpeedKmh, setHudSpeedKmh] = useState(118);
  const [hudBest, setHudBest] = useState(() => loadLeaderboard()[0]?.score ?? 0);
  const [hudNitroStars, setHudNitroStars] = useState(0);
  const [hudNitroRemaining, setHudNitroRemaining] = useState(0);
  const [callouts, setCallouts] = useState<CalloutItem[]>([]);
  const [contextLost, setContextLost] = useState(false);
  const [neonPreset, setNeonPreset] = useState<NeonPresetId>(() => loadNeonPref());
  const [countdown, setCountdown] = useState<CountdownParts>(() => getNewYearCountdown());
  const [lastRunStats, setLastRunStats] = useState<{
    score: number;
    maxCombo: number;
    isNewRecord: boolean;
    hasNickAtFinish: boolean;
  } | null>(null);


  const mountRef = useRef<HTMLDivElement | null>(null);
  const audioRef = useRef<DriftAudioEngine | null>(null);
  const phaseRef = useRef<GamePhase>('TITLE');
  const gameSoundRef = useRef<boolean>(gameSoundEnabled);
  const driverNameRef = useRef<string>(driverName);
  const hudBestRef = useRef<number>(hudBest);
  const animationsDisabledRef = useRef<boolean>(animationsDisabled);
  const neonHexRef = useRef<number>(
    NEON_PRESETS.find((p) => p.id === loadNeonPref())?.hex ?? 0xa855f7
  );

  // Callbacks to reset/clear 3D entities inside Three.js scene
  const clearWorldEntitiesRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    animationsDisabledRef.current = animationsDisabled;
  }, [animationsDisabled]);

  useEffect(() => {
    const found = NEON_PRESETS.find((p) => p.id === neonPreset) ?? NEON_PRESETS[0];
    neonHexRef.current = found.hex;
    try {
      localStorage.setItem(NEON_PREF_KEY, neonPreset);
    } catch {
      // Ignore
    }
  }, [neonPreset]);

  useEffect(() => {
    const timer = window.setInterval(() => {
      setCountdown(getNewYearCountdown());
    }, 1000);
    return () => window.clearInterval(timer);
  }, []);

  const keysRef = useRef<{ left: boolean; right: boolean }>({ left: false, right: false });
  const touchSteerRef = useRef<number>(0);
  const swipePointerRef = useRef<{ id: number; startX: number; lastX: number } | null>(null);

  // Mutable simulation state inside 3D coordinates (X: road width, Z: forward -Z)
  const simRef = useRef({
    playerX: 0,
    playerVx: 0,
    driftAngle: 0,
    steerInput: 0,
    wheelSpin: 0,
    score: 0,
    scoreFloat: 0,
    combo: 1,
    maxCombo: 1,
    comboTimer: 0,
    nitroStars: 0,
    nitroTimer: 0,
    nitroFlashTimer: 0,
    baseSpeed: 28, // world units/sec (~115 km/h)
    obstacleCooldown: 0.75,
    collectibleCooldown: 0.45,
    skidCooldown: 0,
    nextEntityId: 1,
    obstacles: [] as ObstacleEntity3D[],
    collectibles: [] as CollectibleEntity3D[],
    skidMarks: [] as DriftSkidMesh[],
    particles: [] as Particle3D[],
    callouts: [] as CalloutItem[],
    shakeTime: 0,
  });

  useEffect(() => {
    phaseRef.current = phase;
  }, [phase]);

  useEffect(() => {
    gameSoundRef.current = gameSoundEnabled;
    audioRef.current?.setEnabled(gameSoundEnabled);
    try {
      localStorage.setItem(GAME_SOUND_KEY, String(gameSoundEnabled));
    } catch {
      // Ignore storage error
    }
  }, [gameSoundEnabled]);

  useEffect(() => {
    driverNameRef.current = driverName;
    saveSharedPlayerNickname(driverName);
  }, [driverName]);

  const refreshGlobalDriftRecords = useCallback(async () => {
    try {
      const rows = await fetchDriftRecords(60);
      setGlobalLeaderboard(dedupeTopDriftRecords(rows, 5));
      setGlobalLoaded(true);
    } catch {
      setGlobalLoaded(true);
    }
  }, []);

  useEffect(() => {
    void refreshGlobalDriftRecords();
  }, [refreshGlobalDriftRecords]);

  useEffect(() => {
    hudBestRef.current = hudBest;
  }, [hudBest]);

  const getAudioEngine = useCallback((): DriftAudioEngine => {
    if (!audioRef.current) {
      audioRef.current = new DriftAudioEngine();
      audioRef.current.setEnabled(gameSoundRef.current);
    }
    return audioRef.current;
  }, []);

  const resetSimulation = useCallback(() => {
    clearWorldEntitiesRef.current?.();
    const s = simRef.current;
    s.playerX = 0;
    s.playerVx = 0;
    s.driftAngle = 0;
    s.steerInput = 0;
    s.wheelSpin = 0;
    s.score = 0;
    s.scoreFloat = 0;
    s.combo = 1;
    s.maxCombo = 1;
    s.comboTimer = 0;
    s.nitroStars = 0;
    s.nitroTimer = 0;
    s.nitroFlashTimer = 0;
    s.baseSpeed = 28;
    s.obstacleCooldown = 0.7;
    s.collectibleCooldown = 0.35;
    s.skidCooldown = 0;
    s.callouts = [];
    s.shakeTime = 0;
    keysRef.current = { left: false, right: false };
    touchSteerRef.current = 0;

    setHudScore(0);
    setHudCombo(1);
    setHudSpeedKmh(118);
    setHudNitroStars(0);
    setHudNitroRemaining(0);
    setCallouts([]);
    setLastRunStats(null);
    setInlineRecordSaved(false);
  }, []);

  const startGame = useCallback(() => {
    resetSimulation();
    const audio = getAudioEngine();
    audio.setEnabled(gameSoundRef.current);
    audio.startAmbience();
    phaseRef.current = 'PLAYING';
    setPhase('PLAYING');
  }, [getAudioEngine, resetSimulation]);

  const pauseGame = useCallback(() => {
    if (phaseRef.current !== 'PLAYING') return;
    audioRef.current?.stopAmbience();
    phaseRef.current = 'PAUSED';
    setPhase('PAUSED');
  }, []);

  const resumeGame = useCallback(() => {
    if (phaseRef.current !== 'PAUSED') return;
    const audio = getAudioEngine();
    audio.setEnabled(gameSoundRef.current);
    audio.startAmbience();
    phaseRef.current = 'PLAYING';
    setPhase('PLAYING');
  }, [getAudioEngine]);

  const finishRun = useCallback(() => {
    const s = simRef.current;
    audioRef.current?.stopAmbience();
    audioRef.current?.playCrash();

    const finalScore = Math.max(0, Math.floor(s.score));
    const finalMaxCombo = s.maxCombo;
    const prevBest = hudBestRef.current;
    const isNewRecord = finalScore > 0 && finalScore > prevBest;
    const cleanInputNick = sanitizeGamePlayerName(driverNameRef.current);

    if (finalScore > 0) {
      const cleanDriver = cleanInputNick || 'Водій STAR';
      const now = new Date();
      const dateLabel = `${String(now.getDate()).padStart(2, '0')}.${String(now.getMonth() + 1).padStart(2, '0')}`;
      const nextEntries = [
        ...loadLeaderboard(),
        {
          id: `run_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
          driver: cleanDriver.slice(0, 24),
          score: finalScore,
          maxCombo: finalMaxCombo,
          dateLabel,
        },
      ]
        .sort((a, b) => b.score - a.score)
        .slice(0, 7);

      saveLeaderboard(nextEntries);
      setLeaderboard(nextEntries);
      const topScore = nextEntries[0]?.score ?? finalScore;
      setHudBest(topScore);
      hudBestRef.current = topScore;
    }

    if (finalScore >= MIN_DRIFT_RECORD_SCORE && cleanInputNick.length >= 2) {
      void submitDriftRecord({
        playerName: cleanInputNick,
        score: finalScore,
        maxCombo: finalMaxCombo,
      })
        .then((submitted) => {
          if (submitted) {
            setInlineRecordSaved(true);
            void refreshGlobalDriftRecords();
          }
        })
        .catch(() => {
          // Non-blocking fallback
        });
    }

    setLastRunStats({
      score: finalScore,
      maxCombo: finalMaxCombo,
      isNewRecord,
      hasNickAtFinish: cleanInputNick.length >= 2,
    });
    phaseRef.current = 'GAME_OVER';
    setPhase('GAME_OVER');
  }, [refreshGlobalDriftRecords]);

  const handleSaveInlineDriftRecord = useCallback(async () => {
    if (!lastRunStats || lastRunStats.score < MIN_DRIFT_RECORD_SCORE) return;
    const clean = sanitizeGamePlayerName(driverName);
    if (clean.length < 2 || savingInlineRecord) return;
    setSavingInlineRecord(true);
    try {
      await submitDriftRecord({
        playerName: clean,
        score: lastRunStats.score,
        maxCombo: lastRunStats.maxCombo,
      });
      setInlineRecordSaved(true);
      await refreshGlobalDriftRecords();
    } catch {
      // Ignore transient error
    } finally {
      setSavingInlineRecord(false);
    }
  }, [driverName, lastRunStats, refreshGlobalDriftRecords, savingInlineRecord]);

  // Cleanly stop game ambience on unmount or tab switch
  useEffect(() => {
    const handleVisibility = () => {
      if (document.hidden && phaseRef.current === 'PLAYING') {
        pauseGame();
      }
    };
    document.addEventListener('visibilitychange', handleVisibility);
    return () => {
      document.removeEventListener('visibilitychange', handleVisibility);
      audioRef.current?.dispose();
      audioRef.current = null;
    };
  }, [pauseGame]);

  // Keyboard bindings
  useEffect(() => {
    const isTypingTarget = (target: EventTarget | null) => {
      if (!(target instanceof HTMLElement)) return false;
      const tag = target.tagName;
      return tag === 'INPUT' || tag === 'TEXTAREA' || target.isContentEditable;
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (isTypingTarget(e.target)) return;

      if (e.code === 'ArrowLeft' || e.code === 'KeyA') {
        keysRef.current.left = true;
        if (phaseRef.current === 'PLAYING') e.preventDefault();
      } else if (e.code === 'ArrowRight' || e.code === 'KeyD') {
        keysRef.current.right = true;
        if (phaseRef.current === 'PLAYING') e.preventDefault();
      } else if (e.code === 'Space' || e.code === 'Enter') {
        if (phaseRef.current === 'TITLE' || phaseRef.current === 'GAME_OVER') {
          e.preventDefault();
          startGame();
        } else if (phaseRef.current === 'PAUSED') {
          e.preventDefault();
          resumeGame();
        }
      } else if (e.code === 'Escape' || e.code === 'KeyP') {
        if (phaseRef.current === 'PLAYING') {
          pauseGame();
        } else if (phaseRef.current === 'PAUSED') {
          resumeGame();
        }
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      if (e.code === 'ArrowLeft' || e.code === 'KeyA') {
        keysRef.current.left = false;
      } else if (e.code === 'ArrowRight' || e.code === 'KeyD') {
        keysRef.current.right = false;
      }
    };

    const onWindowBlur = () => {
      keysRef.current.left = false;
      keysRef.current.right = false;
      touchSteerRef.current = 0;
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onWindowBlur);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onWindowBlur);
    };
  }, [pauseGame, resumeGame, startGame]);

  // 3D Three.js Scene + Simulation Loop
  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const isSoftwareGl = probeSoftwareWebGL();
    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      powerPreference: 'high-performance',
    });
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    const initialW = Math.max(320, container.clientWidth);
    const initialH = Math.max(260, container.clientHeight);
    renderer.setSize(initialW, initialH, false);
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    renderer.domElement.style.display = 'block';
    container.appendChild(renderer.domElement);

    const maxAniso = renderer.capabilities.getMaxAnisotropy();
    const scene = new THREE.Scene();
    const envTex = createStudioEnvironment(renderer);
    scene.environment = envTex;

    // Chase camera right behind the STAR FAMQ tuner car
    const camera = new THREE.PerspectiveCamera(58, initialW / initialH, 0.25, 220);
    camera.position.set(0, 3.85, PLAYER_Z + 7.2);
    camera.lookAt(0, 0.9, PLAYER_Z - 14);

    const world = buildLosSantosNightWorld(scene, maxAniso);
    const playerCar = buildPlayerDriftCar(maxAniso);
    playerCar.group.position.set(0, 0, PLAYER_Z);
    scene.add(playerCar.group);

    // Pre-allocated shared geometries for dynamic particles & drift skid marks
    const skidGeo = new THREE.PlaneGeometry(0.28, 1.35);
    const sparkGeo = new THREE.BoxGeometry(0.16, 0.16, 0.16);
    const lookTarget = new THREE.Vector3();

    const clearDynamicEntities = () => {
      const s = simRef.current;
      for (const obs of s.obstacles) {
        scene.remove(obs.mesh);
        disposeObjectTree(obs.mesh);
      }
      for (const item of s.collectibles) {
        scene.remove(item.mesh);
        disposeObjectTree(item.mesh);
      }
      for (const skid of s.skidMarks) {
        scene.remove(skid.mesh);
        skid.mat.dispose();
      }
      for (const p of s.particles) {
        scene.remove(p.mesh);
        p.mat.dispose();
      }
      s.obstacles = [];
      s.collectibles = [];
      s.skidMarks = [];
      s.particles = [];
    };

    clearWorldEntitiesRef.current = clearDynamicEntities;

    const spawnParticles3D = (
      x: number,
      y: number,
      z: number,
      colorHex: number,
      count: number,
      spread = 7
    ) => {
      const s = simRef.current;
      for (let i = 0; i < count; i++) {
        const mat = new THREE.MeshBasicMaterial({
          color: colorHex,
          transparent: true,
          opacity: 0.95,
        });
        const mesh = new THREE.Mesh(sparkGeo, mat);
        mesh.position.set(x, y, z);
        scene.add(mesh);
        s.particles.push({
          mesh,
          mat,
          vx: (Math.random() - 0.5) * spread * 1.4,
          vy: 1.8 + Math.random() * spread * 0.75,
          vz: (Math.random() - 0.5) * spread,
          life: 0.4 + Math.random() * 0.35,
          maxLife: 0.75,
        });
      }
    };

    const spawnObstacleWave3D = () => {
      const s = simRef.current;
      const difficulty = Math.min(1, s.score / 8500);
      const laneA = Math.floor(Math.random() * LANE_COUNT);
      const lanesToSpawn = Math.random() < 0.28 + difficulty * 0.32 ? 2 : 1;
      const pickedLanes = [laneA];

      if (lanesToSpawn === 2) {
        const candidates = [0, 1, 2, 3].filter((l) => l !== laneA);
        pickedLanes.push(candidates[Math.floor(Math.random() * candidates.length)]);
      }

      pickedLanes.forEach((lane, idx) => {
        const roll = Math.random();
        let kind: ObstacleKind = 'ice_barrier';
        let halfW = 1.15;
        let halfL = 0.48;
        let speedMul = 1;
        let vx = 0;
        let mesh: THREE.Group;
        let policeRig: PoliceRig | undefined;
        let wheels: THREE.Object3D[] | undefined;

        if (roll < 0.27) {
          kind = 'police';
          halfW = 0.88;
          halfL = 1.95;
          speedMul = 0.88;
          policeRig = buildPoliceCruiser(maxAniso);
          mesh = policeRig.group;
          wheels = policeRig.wheels;
        } else if (roll < 0.54) {
          kind = 'gang_car';
          halfW = 0.86;
          halfL = 1.9;
          speedMul = 1.14 + difficulty * 0.18;
          if (difficulty > 0.25 && Math.random() < 0.36) {
            vx = (Math.random() < 0.5 ? -1 : 1) * (1.8 + difficulty * 2.1);
          }
          const gang = buildGangMuscleCar();
          mesh = gang.group;
          wheels = gang.wheels;
        } else if (roll < 0.78) {
          kind = 'spikes';
          halfW = 1.25;
          halfL = 0.32;
          speedMul = 1;
          mesh = buildSpikeStripMesh();
        } else {
          kind = 'ice_barrier';
          halfW = 1.22;
          halfL = 0.48;
          speedMul = 1;
          mesh = buildIceBarrierMesh();
        }

        const x = laneToWorldX(lane);
        const z = SPAWN_Z - idx * 14;
        mesh.position.set(x, 0, z);
        scene.add(mesh);

        s.obstacles.push({
          id: s.nextEntityId++,
          kind,
          x,
          z,
          halfW,
          halfL,
          speedMul,
          vx,
          mesh,
          policeRig,
          wheels,
        });
      });
    };

    const spawnCollectible3D = () => {
      const s = simRef.current;
      const lane = Math.floor(Math.random() * LANE_COUNT);
      const x = laneToWorldX(lane);

      const blocked = s.obstacles.some(
        (obs) => obs.z < SPAWN_Z + 18 && Math.abs(obs.x - x) < 2.2
      );
      if (blocked) return;

      const roll = Math.random();
      let kind: CollectibleKind = 'star';
      if (roll < 0.45) kind = 'star';
      else if (roll < 0.76) kind = 'case';
      else kind = 'snowflake';

      const mesh = buildCollectibleMesh(kind, maxAniso);
      mesh.position.set(x, 0, SPAWN_Z);
      scene.add(mesh);

      s.collectibles.push({
        id: s.nextEntityId++,
        kind,
        x,
        z: SPAWN_Z,
        radius: 1.05,
        phase: Math.random() * Math.PI * 2,
        mesh,
      });
    };

    const pushCallout = (text: string, color: string) => {
      const s = simRef.current;
      s.callouts.push({
        id: s.nextEntityId++,
        text,
        color,
        life: 1.15,
      });
      if (s.callouts.length > 4) {
        s.callouts.shift();
      }
      setCallouts([...s.callouts]);
    };

    const updateSimulation3D = (dt: number, nowMs: number) => {
      const s = simRef.current;
      const isNitro = s.nitroTimer > 0;

      // Progressive speed ramp + Nitro boost
      const scoreSpeed = Math.min(28, s.score * 0.0028);
      const targetSpeed = 28 + scoreSpeed + (isNitro ? 16 : 0);
      s.baseSpeed += (targetSpeed - s.baseSpeed) * Math.min(1, dt * 4);

      const distDelta = s.baseSpeed * dt;
      world.updateScroll(distDelta, dt, s.steerInput, isNitro);

      // Score accumulation
      s.scoreFloat += distDelta * 1.45 * s.combo * (isNitro ? 1.5 : 1);
      s.score = Math.floor(s.scoreFloat);

      if (s.nitroTimer > 0) s.nitroTimer = Math.max(0, s.nitroTimer - dt);
      if (s.nitroFlashTimer > 0) s.nitroFlashTimer = Math.max(0, s.nitroFlashTimer - dt);
      if (s.shakeTime > 0) s.shakeTime = Math.max(0, s.shakeTime - dt);

      if (s.combo > 1) {
        s.comboTimer -= dt;
        if (s.comboTimer <= 0) {
          s.combo = Math.max(1, s.combo - 1);
          s.comboTimer = s.combo > 1 ? COMBO_DECAY_SEC * 0.7 : 0;
        }
      }

      // Fade HUD callouts
      let calloutChanged = false;
      for (let i = s.callouts.length - 1; i >= 0; i--) {
        s.callouts[i].life -= dt;
        if (s.callouts[i].life <= 0) {
          s.callouts.splice(i, 1);
          calloutChanged = true;
        }
      }
      if (calloutChanged) {
        setCallouts([...s.callouts]);
      }

      // Responsive GTA Drift Steering
      const kbSteer = (keysRef.current.right ? 1 : 0) - (keysRef.current.left ? 1 : 0);
      const desiredSteer =
        kbSteer !== 0 ? kbSteer : Math.max(-1, Math.min(1, touchSteerRef.current));
      s.steerInput += (desiredSteer - s.steerInput) * Math.min(1, dt * 13);

      const maxLatSpeed = isNitro ? 15.6 : 13.0;
      const targetVx = s.steerInput * maxLatSpeed;
      s.playerVx += (targetVx - s.playerVx) * Math.min(1, dt * 9.5);
      s.playerX += s.playerVx * dt;

      const maxRoadX = ROAD_WIDTH / 2 - PLAYER_HALF_W - 0.35;
      if (s.playerX < -maxRoadX) {
        s.playerX = -maxRoadX;
        s.playerVx *= 0.18;
      } else if (s.playerX > maxRoadX) {
        s.playerX = maxRoadX;
        s.playerVx *= 0.18;
      }

      // Dramatic drift yaw & chassis suspension roll
      const targetYaw = -(s.playerVx / maxLatSpeed) * 0.34;
      s.driftAngle += (targetYaw - s.driftAngle) * Math.min(1, dt * 11);

      playerCar.group.position.x = s.playerX;
      playerCar.group.rotation.y = s.driftAngle;
      playerCar.bodyTiltGroup.rotation.z = -(s.playerVx / maxLatSpeed) * 0.085;
      playerCar.bodyTiltGroup.rotation.x = isNitro ? -0.025 : 0;

      // Turn front wheels & spin all 4 wheels
      const wheelSteer = -s.steerInput * 0.42;
      playerCar.frontLeftPivot.rotation.y = wheelSteer;
      playerCar.frontRightPivot.rotation.y = wheelSteer;
      s.wheelSpin -= distDelta * 1.9;
      for (const w of playerCar.wheelMeshes) {
        w.rotation.x = s.wheelSpin;
      }

      // Multi-zone BMW M5 F90 Neon & Nitro visuals (underglow + light bars + kidney grille + calipers)
      const activeNeonHex = isNitro ? 0x38bdf8 : neonHexRef.current;
      playerCar.underglowMat.color.setHex(activeNeonHex);
      playerCar.underglowMat.opacity = isNitro ? 0.98 : 0.86;
      playerCar.underglowLight.color.setHex(activeNeonHex);
      playerCar.underglowLight.intensity = isNitro ? 12.5 : 7.8;
      playerCar.neonTubeMat.color.setHex(activeNeonHex);
      playerCar.neonAccentMat.color.setHex(activeNeonHex);
      playerCar.neonAccentMat.emissive.setHex(activeNeonHex);
      playerCar.neonAccentMat.emissiveIntensity = isNitro ? 3.2 : 2.3;
      playerCar.trimMat.emissiveIntensity = isNitro ? 0.9 : 0.22;
      for (const flame of playerCar.nitroFlames) {
        flame.visible = isNitro;
        if (isNitro) {
          const pulse = 0.8 + Math.random() * 0.55;
          flame.scale.set(1, pulse, 1);
        }
      }

      // Drift tire marks & snow spray
      const lateralIntensity = Math.min(1, Math.abs(s.playerVx) / 9.5);
      audioRef.current?.setDriftIntensity(lateralIntensity, isNitro);

      s.skidCooldown -= dt;
      if ((lateralIntensity > 0.24 || isNitro) && s.skidCooldown <= 0) {
        s.skidCooldown = 0.026;
        const sin = Math.sin(s.driftAngle);
        const cos = Math.cos(s.driftAngle);
        const rearZ = 1.24;
        const halfTrack = 0.92;

        [-halfTrack, halfTrack].forEach((lx) => {
          const wx = s.playerX + lx * cos + rearZ * sin;
          const wz = PLAYER_Z - lx * sin + rearZ * cos;
          const skidMat = new THREE.MeshBasicMaterial({
            color: isNitro ? 0x7dd3fc : 0xe2e8f0,
            transparent: true,
            opacity: isNitro ? 0.72 : 0.42,
            depthWrite: false,
          });
          const skidMesh = new THREE.Mesh(skidGeo, skidMat);
          skidMesh.rotation.x = -Math.PI / 2;
          skidMesh.rotation.z = s.driftAngle;
          skidMesh.position.set(wx, 0.018, wz);
          scene.add(skidMesh);
          s.skidMarks.push({ mesh: skidMesh, mat: skidMat, life: 0.65 });
        });

        if (Math.random() < (isNitro ? 0.92 : lateralIntensity * 0.72)) {
          spawnParticles3D(
            s.playerX + (Math.random() < 0.5 ? -0.9 : 0.9),
            0.22,
            PLAYER_Z + 1.35,
            isNitro ? 0x7dd3fc : 0xe2e8f0,
            1,
            3.6
          );
        }
      }

      for (let i = s.skidMarks.length - 1; i >= 0; i--) {
        const sk = s.skidMarks[i];
        sk.mesh.position.z += distDelta;
        sk.life -= dt * 1.15;
        sk.mat.opacity = Math.max(0, sk.life * 0.75);
        if (sk.life <= 0 || sk.mesh.position.z > DESPAWN_Z) {
          scene.remove(sk.mesh);
          sk.mat.dispose();
          s.skidMarks.splice(i, 1);
        }
      }

      // Spawning obstacles & collectibles
      s.obstacleCooldown -= dt;
      if (s.obstacleCooldown <= 0) {
        spawnObstacleWave3D();
        const minGap = isNitro ? 0.55 : Math.max(0.58, 1.15 - s.score * 0.000072);
        s.obstacleCooldown = minGap + Math.random() * 0.36;
      }

      s.collectibleCooldown -= dt;
      if (s.collectibleCooldown <= 0) {
        spawnCollectible3D();
        s.collectibleCooldown = 0.65 + Math.random() * 0.48;
      }

      // Update obstacles + LSPD sirens + collisions
      const sirenPhase = Math.floor(nowMs / 150) % 2 === 0;
      for (let i = s.obstacles.length - 1; i >= 0; i--) {
        const obs = s.obstacles[i];
        obs.z += distDelta * obs.speedMul;
        obs.x += obs.vx * dt;

        if (obs.vx !== 0) {
          const bound = ROAD_WIDTH / 2 - obs.halfW - 0.35;
          if (obs.x < -bound) {
            obs.x = -bound;
            obs.vx = Math.abs(obs.vx);
          } else if (obs.x > bound) {
            obs.x = bound;
            obs.vx = -Math.abs(obs.vx);
          }
        }

        obs.mesh.position.set(obs.x, 0, obs.z);

        if (obs.wheels) {
          for (const w of obs.wheels) {
            w.rotation.x += distDelta * 1.1;
          }
        }
        if (obs.policeRig) {
          obs.policeRig.redMat.emissiveIntensity = sirenPhase ? 3.4 : 0.25;
          obs.policeRig.blueMat.emissiveIntensity = sirenPhase ? 0.25 : 3.4;
        }

        if (obs.z > DESPAWN_Z) {
          scene.remove(obs.mesh);
          disposeObjectTree(obs.mesh);
          s.obstacles.splice(i, 1);
          continue;
        }

        const hitX = Math.abs(obs.x - s.playerX) < obs.halfW + PLAYER_HALF_W * 0.85;
        const hitZ = Math.abs(obs.z - PLAYER_Z) < obs.halfL + PLAYER_HALF_L * 0.82;

        if (hitX && hitZ) {
          if (isNitro) {
            const bonus = 150 * s.combo;
            s.scoreFloat += bonus;
            s.score = Math.floor(s.scoreFloat);
            s.shakeTime = 0.16;
            spawnParticles3D(obs.x, 0.8, obs.z, 0x7dd3fc, 16, 11);
            pushCallout(`+${bonus} НІТРО!`, '#7dd3fc');
            scene.remove(obs.mesh);
            disposeObjectTree(obs.mesh);
            s.obstacles.splice(i, 1);
          } else {
            s.shakeTime = 0.42;
            spawnParticles3D(s.playerX, 0.7, PLAYER_Z, 0xf8fafc, 22, 12);
            spawnParticles3D(s.playerX, 0.7, PLAYER_Z, 0xa855f7, 12, 10);
            finishRun();
            return;
          }
        }
      }

      // Update collectibles
      for (let i = s.collectibles.length - 1; i >= 0; i--) {
        const item = s.collectibles[i];
        item.z += distDelta * 0.96;
        item.phase += dt * 3.8;
        item.mesh.position.set(item.x, Math.sin(item.phase) * 0.16, item.z);
        item.mesh.rotation.y += dt * 2.6;

        if (item.z > DESPAWN_Z) {
          scene.remove(item.mesh);
          disposeObjectTree(item.mesh);
          s.collectibles.splice(i, 1);
          continue;
        }

        const dx = item.x - s.playerX;
        const dz = item.z - PLAYER_Z;
        if (dx * dx + dz * dz < (item.radius + 1.1) * (item.radius + 1.1)) {
          if (item.kind === 'star') {
            const pts = 100 * s.combo;
            s.scoreFloat += pts;
            s.score = Math.floor(s.scoreFloat);
            audioRef.current?.playPickupStar();
            spawnParticles3D(item.x, 0.9, item.z, 0xffffff, 12, 7.5);

            if (s.nitroTimer <= 0) {
              s.nitroStars += 1;
              if (s.nitroStars >= NITRO_TARGET_STARS) {
                s.nitroStars = 0;
                s.nitroTimer = NITRO_DURATION_SEC;
                s.nitroFlashTimer = 1.9;
                audioRef.current?.playNitroActivate();
                spawnParticles3D(s.playerX, 0.8, PLAYER_Z, 0x38bdf8, 18, 10);
                pushCallout('НІТРО АКТИВОВАНО!', '#7dd3fc');
              } else {
                pushCallout(`+${pts} ★`, '#f8fafc');
              }
            } else {
              pushCallout(`+${pts} ★`, '#7dd3fc');
            }
          } else if (item.kind === 'case') {
            const pts = 250 * s.combo;
            s.scoreFloat += pts;
            s.score = Math.floor(s.scoreFloat);
            audioRef.current?.playPickupCase();
            spawnParticles3D(item.x, 0.9, item.z, 0x34d399, 12, 7.5);
            pushCallout(`+$${pts}`, '#6ee7b7');
          } else {
            s.combo = Math.min(10, s.combo + 1);
            s.maxCombo = Math.max(s.maxCombo, s.combo);
            s.comboTimer = COMBO_DECAY_SEC;
            const pts = 60 * s.combo;
            s.scoreFloat += pts;
            s.score = Math.floor(s.scoreFloat);
            audioRef.current?.playPickupSnowflake();
            spawnParticles3D(item.x, 0.9, item.z, 0x7dd3fc, 12, 7.5);
            pushCallout(`КОМБО x${s.combo}!`, '#bae6fd');
          }

          scene.remove(item.mesh);
          disposeObjectTree(item.mesh);
          s.collectibles.splice(i, 1);
        }
      }

      // Particles physics
      for (let i = s.particles.length - 1; i >= 0; i--) {
        const p = s.particles[i];
        p.mesh.position.x += p.vx * dt;
        p.mesh.position.y += p.vy * dt;
        p.mesh.position.z += (p.vz + distDelta * 0.45) * dt;
        p.vy -= 14 * dt;
        p.life -= dt;
        p.mat.opacity = Math.max(0, p.life / p.maxLife);
        if (p.life <= 0) {
          scene.remove(p.mesh);
          p.mat.dispose();
          s.particles.splice(i, 1);
        }
      }

      // Dynamic GTA Chase Camera (follows player lateral drift + speed FOV kick + portrait FOV framing)
      const isPortraitView = camera.aspect < 0.95;
      const portraitFovBoost = isPortraitView
        ? Math.min(13, (0.95 - camera.aspect) * 26)
        : 0;
      const targetCamX = THREE.MathUtils.clamp(s.playerX * 0.62, -4.6, 4.6);
      camera.position.x = THREE.MathUtils.damp(camera.position.x, targetCamX, 6.5, dt);
      const targetCamY = (isNitro ? 3.55 : 3.88) + (isPortraitView ? 0.45 : 0);
      camera.position.y = THREE.MathUtils.damp(camera.position.y, targetCamY, 5, dt);
      const targetCamZ = PLAYER_Z + (isNitro ? 6.55 : 7.25) + (isPortraitView ? 1.05 : 0);
      camera.position.z = THREE.MathUtils.damp(camera.position.z, targetCamZ, 5, dt);

      if (s.shakeTime > 0) {
        camera.position.x += (Math.random() - 0.5) * s.shakeTime * 1.1;
        camera.position.y += (Math.random() - 0.5) * s.shakeTime * 0.7;
      }

      const targetFov =
        (isNitro ? 71 : 58 + Math.min(8, (s.baseSpeed - 28) * 0.25)) + portraitFovBoost;
      if (Math.abs(camera.fov - targetFov) > 0.05) {
        camera.fov = THREE.MathUtils.damp(camera.fov, targetFov, 4.5, dt);
        camera.updateProjectionMatrix();
      }

      lookTarget.set(s.playerX * 0.82, 0.95, PLAYER_Z - 14);
      camera.lookAt(lookTarget);
    };

    let rafId = 0;
    let timeoutId = 0;
    let lastTime = performance.now();
    let hudSyncAcc = 0;
    let disposed = false;

    const afterDraw = (cb: () => void) => {
      if (!isSoftwareGl) {
        rafId = window.requestAnimationFrame(cb);
        return;
      }
      const gl = renderer.getContext() as WebGL2RenderingContext | WebGLRenderingContext;
      if (typeof WebGL2RenderingContext !== 'undefined' && gl instanceof WebGL2RenderingContext) {
        const fence = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
        if (fence) {
          const poll = () => {
            if (disposed) {
              gl.deleteSync(fence);
              return;
            }
            const status = gl.clientWaitSync(fence, 0, 0);
            if (status === gl.WAIT_FAILED || status === gl.CONDITION_SATISFIED || status === gl.ALREADY_SIGNALED) {
              gl.deleteSync(fence);
              timeoutId = window.setTimeout(cb, 80);
            } else {
              timeoutId = window.setTimeout(poll, 16);
            }
          };
          poll();
          return;
        }
      }
      timeoutId = window.setTimeout(cb, 80);
    };

    const tick = () => {
      if (disposed) return;
      const now = performance.now();
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;

      const s = simRef.current;

      if (phaseRef.current === 'PLAYING') {
        updateSimulation3D(dt, now);
      } else if (phaseRef.current === 'TITLE') {
        const previewNeon = neonHexRef.current;
        playerCar.underglowMat.color.setHex(previewNeon);
        playerCar.underglowLight.color.setHex(previewNeon);
        playerCar.neonTubeMat.color.setHex(previewNeon);
        playerCar.neonAccentMat.color.setHex(previewNeon);
        playerCar.neonAccentMat.emissive.setHex(previewNeon);
        if (!animationsDisabledRef.current) {
          // Cinematic night Los Santos cruise preview behind Title card
          world.updateScroll(9.5 * dt, dt, 0, false);
          for (const w of playerCar.wheelMeshes) {
            w.rotation.x -= 16 * dt;
          }
          camera.position.x = Math.sin(now * 0.00055) * 1.4;
          camera.position.y = 3.65;
          camera.position.z = PLAYER_Z + 7.1;
          lookTarget.set(0, 0.95, PLAYER_Z - 12);
          camera.lookAt(lookTarget);
        }
      } else if (phaseRef.current === 'GAME_OVER') {
        // Keep impact particles settling cleanly
        for (let i = s.particles.length - 1; i >= 0; i--) {
          const p = s.particles[i];
          p.mesh.position.x += p.vx * dt;
          p.mesh.position.y = Math.max(0.05, p.mesh.position.y + p.vy * dt);
          p.mesh.position.z += p.vz * dt;
          p.vy -= 14 * dt;
          p.life -= dt;
          p.mat.opacity = Math.max(0, p.life / p.maxLife);
          if (p.life <= 0) {
            scene.remove(p.mesh);
            p.mat.dispose();
            s.particles.splice(i, 1);
          }
        }
      }

      // Sync HUD & 3D Highway New Year Gantry Portal at ~15 Hz (gantry redraws only once/sec)
      hudSyncAcc += dt;
      if (hudSyncAcc >= 0.065) {
        hudSyncAcc = 0;
        const ny = getNewYearCountdown();
        world.updateNewYearCountdown(ny.days, ny.hours, ny.minutes, ny.seconds, ny.targetYear);
        if (phaseRef.current === 'PLAYING') {
          setHudScore(s.score);
          setHudCombo(s.combo);
          setHudSpeedKmh(Math.round(s.baseSpeed * 4.25));
          setHudNitroStars(s.nitroStars);
          setHudNitroRemaining(Number(s.nitroTimer.toFixed(1)));
          if (s.score > hudBestRef.current) {
            setHudBest(s.score);
            hudBestRef.current = s.score;
          }
        }
      }

      renderer.render(scene, camera);
      afterDraw(tick);
    };

    const resizeObserver = new ResizeObserver((entries) => {
      const entry = entries[0];
      if (!entry) return;
      const w = Math.max(280, Math.floor(entry.contentRect.width));
      const h = Math.max(240, Math.floor(entry.contentRect.height));
      camera.aspect = w / h;
      if (phaseRef.current !== 'PLAYING') {
        const boost = camera.aspect < 0.95 ? Math.min(13, (0.95 - camera.aspect) * 26) : 0;
        camera.fov = 58 + boost;
      }
      camera.updateProjectionMatrix();
      renderer.setSize(w, h, false);
    });
    resizeObserver.observe(container);

    const onContextLost = (e: Event) => {
      e.preventDefault();
      setContextLost(true);
    };
    const onContextRestored = () => {
      setContextLost(false);
    };
    renderer.domElement.addEventListener('webglcontextlost', onContextLost);
    renderer.domElement.addEventListener('webglcontextrestored', onContextRestored);

    rafId = window.requestAnimationFrame(tick);

    return () => {
      disposed = true;
      clearWorldEntitiesRef.current = null;
      window.cancelAnimationFrame(rafId);
      window.clearTimeout(timeoutId);
      resizeObserver.disconnect();
      renderer.domElement.removeEventListener('webglcontextlost', onContextLost);
      renderer.domElement.removeEventListener('webglcontextrestored', onContextRestored);
      clearDynamicEntities();
      skidGeo.dispose();
      sparkGeo.dispose();
      world.dispose();
      disposeObjectTree(scene);
      envTex.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, [finishRun]);

  // Pointer/swipe controls on 3D viewport
  const handleStagePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (phaseRef.current !== 'PLAYING') return;
    e.currentTarget.setPointerCapture(e.pointerId);
    const rect = e.currentTarget.getBoundingClientRect();
    const relX = e.clientX - rect.left;
    swipePointerRef.current = {
      id: e.pointerId,
      startX: e.clientX,
      lastX: e.clientX,
    };
    touchSteerRef.current = relX < rect.width / 2 ? -0.92 : 0.92;
  };

  const handleStagePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (phaseRef.current !== 'PLAYING') return;
    const active = swipePointerRef.current;
    if (!active || active.id !== e.pointerId) return;

    const dx = e.clientX - active.lastX;
    if (Math.abs(dx) > 2) {
      touchSteerRef.current = Math.max(-1, Math.min(1, dx * 0.14));
      active.lastX = e.clientX;
    } else {
      const rect = e.currentTarget.getBoundingClientRect();
      const relX = e.clientX - rect.left;
      touchSteerRef.current = relX < rect.width / 2 ? -0.92 : 0.92;
    }
  };

  const handleStagePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (swipePointerRef.current?.id === e.pointerId) {
      swipePointerRef.current = null;
      touchSteerRef.current = 0;
    }
  };

  return (
    <div className="relative min-h-[100dvh] bg-transparent text-zinc-100 flex flex-col">
      {/* Subtle Neo-Grunge Y2K Grain Texture */}
      <div
        className="pointer-events-none fixed inset-0 z-[2] opacity-[0.04] mix-blend-screen"
        style={{
          backgroundImage:
            "url(\"data:image/svg+xml,%3Csvg viewBox='0 0 180 180' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.85' numOctaves='2' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)'/%3E%3C/svg%3E\")",
        }}
        aria-hidden="true"
      />

      {/* Cold Ice-Blue & Acid-Violet Winter 2026 Ambient Glow */}
      <div
        className="pointer-events-none fixed inset-0 z-[1] overflow-hidden select-none"
        aria-hidden="true"
      >
        <div
          className="absolute -top-28 left-1/2 -translate-x-1/2 w-[min(95vw,820px)] h-[320px] rounded-full blur-3xl opacity-35"
          style={{
            background:
              'radial-gradient(ellipse at center, rgba(56,189,248,0.34) 0%, rgba(168,85,247,0.18) 52%, transparent 78%)',
          }}
        />
      </div>

      <AnimatedChainsBackdrop animationsDisabled={animationsDisabled} />

      <div className="relative z-10 flex flex-col flex-1">
        <PublicHeader
          activePage="drift"
          discordUrl={DISCORD_URL}
          snowEnabled={snowEnabled}
          onToggleSnow={onToggleSnow}
          animationsEnabled={!animationsDisabled}
          onToggleAnimations={onToggleAnimations}
          onNavigatePublic={onNavigatePublic}
          onNavigateMedia={onNavigateMedia}
          onNavigatePromo={onNavigatePromo}
          onNavigateDrift={() =>
            window.scrollTo({ top: 0, behavior: animationsDisabled ? 'auto' : 'smooth' })
          }
          onNavigateAim={
            onNavigateAim
              ? () => {
                  audioRef.current?.stopAmbience();
                  onNavigateAim();
                }
              : undefined
          }
          onOpenAdmin={onOpenAdmin}
        />

        <main className="relative flex-1 mx-auto w-full max-w-[1380px] px-2.5 sm:px-6 lg:px-8 py-3 sm:py-6 space-y-3 sm:space-y-5">
          {onNavigateAim && (
            <GameHubNav
              activeGame="drift"
              onSelectDrift={() => {}}
              onSelectAim={() => {
                audioRef.current?.stopAmbience();
                onNavigateAim();
              }}
            />
          )}

          {/* Y2K / Streetwear Watermark Accent */}
          <div
            className="pointer-events-none hidden lg:flex items-center justify-between text-[11px] font-mono-tabular uppercase tracking-[0.28em] text-zinc-500/75 select-none"
            aria-hidden="true"
          >
            <span>STAR FAMQ // ЗИМА 2026</span>
            <span>3D GTA НІЧНИЙ ДРИФТ · ЛОС-САНТОС</span>
          </div>

          {/* Top Action & Title Bar */}
          <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-2.5 sm:gap-3">
            <div className="space-y-0.5 sm:space-y-1">
              <div className="flex flex-wrap items-center gap-1.5 text-[10px] sm:text-xs font-mono-tabular uppercase tracking-[0.18em] text-sky-300/90">
                <Snowflake className="w-3.5 h-3.5 text-sky-300" />
                <span>STAR FAMQ // 3D GTA EDITION</span>
              </div>
              <h1
                className="font-gothic font-bold tracking-[0.06em] chrome-text [text-wrap:balance]"
                style={{ fontSize: 'clamp(1.45rem, 4.4vw, 2.75rem)', lineHeight: 1.05 }}
              >
                STAR FAMQ: ЗИМОВИЙ ДРИФТ 3D
              </h1>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  audioRef.current?.stopAmbience();
                  onNavigatePublic('#top');
                }}
                className="chrome-outline-button inline-flex items-center gap-1.5 px-3.5 py-2 text-xs sm:text-sm font-semibold min-h-[44px] border-sky-300/25 hover:border-sky-300/55 cursor-pointer"
              >
                <ArrowLeft className="w-4 h-4 text-sky-200" />
                НА ГОЛОВНУ
              </button>

              <button
                type="button"
                onClick={() => {
                  setGameSoundEnabled((prev) => !prev);
                }}
                className={`chrome-outline-button inline-flex items-center gap-1.5 px-3.5 py-2 text-xs sm:text-sm font-semibold min-h-[44px] cursor-pointer ${
                  gameSoundEnabled
                    ? 'border-sky-300/40 bg-sky-500/10 text-sky-100'
                    : 'border-white/15 text-zinc-400'
                }`}
              >
                {gameSoundEnabled ? (
                  <Volume2 className="w-4 h-4 text-sky-300" />
                ) : (
                  <VolumeX className="w-4 h-4 text-zinc-500" />
                )}
                <span>ЗВУК: {gameSoundEnabled ? 'УВІМК' : 'ВИМК'}</span>
              </button>

              {/* BMW M5 F90 Neon Underglow Color Switcher */}
              <div className="flex items-center gap-2 sm:gap-1.5 rounded-xl border border-sky-300/25 bg-[#08090f]/95 px-2.5 py-1.5 min-h-[44px]">
                <span className="text-[10px] sm:text-[11px] font-mono-tabular uppercase tracking-wider text-zinc-400 mr-0.5">
                  Неон
                </span>
                {NEON_PRESETS.map((preset) => {
                  const active = neonPreset === preset.id;
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => {
                        setNeonPreset(preset.id);
                      }}
                      title={`Неон M5 F90: ${preset.label}`}
                      aria-label={`Неон M5 F90: ${preset.label}`}
                      className={`w-7 h-7 sm:w-5 sm:h-5 rounded-full border transition-transform cursor-pointer ${
                        active
                          ? 'scale-110 border-white ring-2 ring-white/40'
                          : 'border-white/25 opacity-75 hover:opacity-100'
                      }`}
                      style={{
                        backgroundColor: preset.css,
                        boxShadow: active ? `0 0 12px ${preset.css}` : undefined,
                      }}
                    />
                  );
                })}
              </div>


              {phase === 'PLAYING' && (
                <button
                  type="button"
                  onClick={() => {
                    pauseGame();
                  }}
                  className="hidden lg:inline-flex chrome-outline-button items-center gap-1.5 px-3.5 py-2 text-xs sm:text-sm font-semibold min-h-[44px] cursor-pointer"
                >
                  <Pause className="w-4 h-4" />
                  <span>Пауза</span>
                </button>
              )}
            </div>
          </div>

          {/* Animated New Year Countdown Banner (outside WebGL stage) */}
          <NewYearCountdownBanner animationsDisabled={animationsDisabled} />

          {/* Large Widescreen 3D GTA Stage */}
          <section className="space-y-2.5 sm:space-y-3">
            {/* Live HUD Bar */}
            <div className="rounded-2xl border border-sky-300/25 bg-[#08090e]/95 p-2 sm:px-3.5 sm:py-2.5 shadow-[0_0_28px_-10px_rgba(56,189,248,0.3)] grid grid-cols-3 sm:grid-cols-5 gap-1.5 sm:gap-2 text-center items-center">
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
                  КОМБО
                </p>
                <p className="font-mono-tabular text-sm sm:text-xl font-bold text-sky-200">
                  x{hudCombo}
                </p>
              </div>

              <div className="rounded-xl bg-white/[0.03] border border-purple-400/20 px-2 py-1 sm:px-2.5 sm:py-1.5">
                <p className="text-[9px] sm:text-[10px] font-mono-tabular uppercase tracking-[0.14em] text-purple-300">
                  РЕКОРД
                </p>
                <p className="font-mono-tabular text-sm sm:text-xl font-bold text-zinc-100">
                  {hudBest.toLocaleString('uk-UA')}
                </p>
              </div>

              <div className="rounded-xl bg-white/[0.03] border border-white/10 px-2 py-1 sm:px-2.5 sm:py-1.5">
                <p className="text-[9px] sm:text-[10px] font-mono-tabular uppercase tracking-[0.14em] text-zinc-400 inline-flex items-center gap-1 justify-center">
                  <Gauge className="w-3 h-3 text-sky-300" />
                  ШВИДКІСТЬ
                </p>
                <p className="font-mono-tabular text-sm sm:text-xl font-bold text-white">
                  {hudSpeedKmh} <span className="text-[10px] sm:text-xs text-zinc-400">км/г</span>
                </p>
              </div>

              {/* Nitro Meter */}
              <div className="col-span-2 sm:col-span-1 rounded-xl bg-white/[0.03] border border-sky-300/20 px-2.5 py-1.5 flex flex-col justify-center gap-1">
                <div className="flex items-center justify-between text-[9px] sm:text-[10px] font-mono-tabular uppercase tracking-wider">
                  <span className="inline-flex items-center gap-1 text-sky-300 font-semibold">
                    <Zap className="w-3 h-3" />
                    НІТРО
                  </span>
                  <span className="text-zinc-300">
                    {hudNitroRemaining > 0
                      ? `${hudNitroRemaining.toFixed(1)}с`
                      : `${hudNitroStars}/${NITRO_TARGET_STARS}`}
                  </span>
                </div>
                {hudNitroRemaining > 0 ? (
                  <div className="h-2 w-full rounded-full bg-white/10 overflow-hidden">
                    <div
                      className="h-full bg-gradient-to-r from-sky-300 via-white to-purple-400 transition-all duration-75"
                      style={{
                        width: `${Math.min(100, (hudNitroRemaining / NITRO_DURATION_SEC) * 100)}%`,
                      }}
                    />
                  </div>
                ) : (
                  <div className="flex items-center justify-center gap-1">
                    {Array.from({ length: NITRO_TARGET_STARS }, (_, idx) => (
                      <span
                        key={idx}
                        className={`w-4 h-4 rounded text-[10px] border flex items-center justify-center ${
                          idx < hudNitroStars
                            ? 'border-sky-300/80 bg-sky-400/30 text-white'
                            : 'border-white/15 bg-black/50 text-zinc-600'
                        }`}
                      >
                        ✦
                      </span>
                    ))}
                  </div>
                )}
              </div>
            </div>

            {/* 3D WebGL Viewport Stage (No backdrop-filter directly over WebGL canvas) */}
            <div
              onPointerDown={handleStagePointerDown}
              onPointerMove={handleStagePointerMove}
              onPointerUp={handleStagePointerUp}
              onPointerCancel={handleStagePointerUp}
              onContextMenu={(e) => e.preventDefault()}
              className={`relative w-full h-[50dvh] min-h-[340px] sm:h-[64dvh] lg:h-[72dvh] max-h-[760px] rounded-2xl sm:rounded-3xl border bg-[#05060c] overflow-hidden select-none touch-none ${
                hudNitroRemaining > 0
                  ? 'border-sky-300/80 shadow-[0_0_55px_-8px_rgba(56,189,248,0.55)]'
                  : 'border-sky-300/30 shadow-[0_24px_80px_-20px_rgba(56,189,248,0.28)]'
              }`}
            >
              {/* Isolated WebGL Mount Point */}
              <div ref={mountRef} className="w-full h-full cursor-crosshair" />

              {/* Floating Mobile Pause Button inside 3D Stage */}
              {phase === 'PLAYING' && (
                <button
                  type="button"
                  onPointerDown={(e) => e.stopPropagation()}
                  onClick={pauseGame}
                  aria-label="Пауза"
                  className="lg:hidden absolute top-2.5 left-2.5 z-10 inline-flex items-center gap-1.5 rounded-xl border border-white/20 bg-[#08090f]/90 px-3 py-2 min-h-[40px] text-xs font-semibold text-zinc-100 active:scale-95 cursor-pointer"
                >
                  <Pause className="w-3.5 h-3.5" />
                  <span>Пауза</span>
                </button>
              )}

              {/* In-Game New Year Countdown HUD inside the 3D Stage (opaque bg, no backdrop-blur) */}
              {(phase === 'PLAYING' || phase === 'PAUSED') && (
                <div className="pointer-events-none absolute top-2.5 right-2.5 sm:top-3 sm:right-3 z-10 rounded-xl border border-sky-300/45 bg-[#060914]/90 px-2.5 py-1 sm:px-3 sm:py-1.5 shadow-[0_0_24px_-6px_rgba(56,189,248,0.45)] flex items-center gap-2">
                  <Snowflake
                    className={`w-3.5 h-3.5 sm:w-4 sm:h-4 text-sky-300 shrink-0 ${
                      animationsDisabled ? '' : 'winter-twinkle'
                    }`}
                  />
                  <div className="leading-tight text-right">
                    <p className="text-[8px] sm:text-[9px] font-mono-tabular uppercase tracking-[0.14em] text-sky-300">
                      {countdown.isNewYearDay
                        ? 'З НОВИМ РОКОМ!'
                        : `ДО ${countdown.targetYear}`}
                    </p>
                    <p className="font-mono-tabular text-[11px] sm:text-sm font-extrabold text-white tracking-wider">
                      {String(countdown.days).padStart(2, '0')}д :{' '}
                      {String(countdown.hours).padStart(2, '0')}г :{' '}
                      {String(countdown.minutes).padStart(2, '0')}хв :{' '}
                      {String(countdown.seconds).padStart(2, '0')}с
                    </p>
                  </div>
                </div>
              )}

              {/* Floating Live Score/Nitro Callouts during Gameplay */}
              {phase === 'PLAYING' && (
                <div className="pointer-events-none absolute inset-x-0 top-14 sm:top-4 flex flex-col items-center gap-1.5 z-10 px-4">
                  {hudNitroRemaining > 0 && (
                    <div className="px-4 py-1.5 rounded-xl border border-sky-300/85 bg-[#061829]/90 text-xs sm:text-sm font-mono-tabular font-bold tracking-[0.18em] text-sky-200 shadow-[0_0_24px_rgba(56,189,248,0.45)]">
                      НІТРО АКТИВОВАНО! · НЕВРАЗЛИВІСТЬ
                    </div>
                  )}
                  {callouts.map((c) => (
                    <div
                      key={c.id}
                      className="font-mono-tabular text-sm sm:text-base font-bold drop-shadow-[0_2px_6px_rgba(0,0,0,0.95)]"
                      style={{
                        color: c.color,
                        opacity: Math.max(0, Math.min(1, c.life * 1.3)),
                      }}
                    >
                      {c.text}
                    </div>
                  ))}
                </div>
              )}

              {contextLost && (
                <div className="absolute inset-0 bg-[#05060c]/95 flex flex-col items-center justify-center p-6 text-center z-30">
                  <p className="font-gothic text-2xl font-bold chrome-text">
                    Відновлення 3D-графіки...
                  </p>
                </div>
              )}

              {/* Title Menu Overlay (Opaque surface — no backdrop-blur over WebGL) */}
              {phase === 'TITLE' && (
                <div className="absolute inset-0 bg-[#05060b]/86 flex flex-col items-center justify-center p-3.5 sm:p-8 text-center space-y-2.5 sm:space-y-3.5 z-20 overflow-y-auto">
                  <ChromeCornerSigils />

                  <div className="space-y-1 sm:space-y-1.5">
                    <p className="text-[9px] sm:text-[11px] font-mono-tabular uppercase tracking-[0.18em] text-sky-300">
                      BMW M5 F90 WIDEBODY // НЕОН
                    </p>
                    <h2 className="font-gothic text-2xl sm:text-5xl font-bold chrome-text leading-tight [text-wrap:balance]">
                      STAR FAMQ: ЗИМОВИЙ ДРИФТ
                    </h2>
                    <p className="hidden sm:block text-sm sm:text-base text-zinc-300 max-w-lg mx-auto leading-relaxed">
                      Тюнінгована BMW M5 F90 у карбонових обвісах і неоні! Встигни до Нового року{' '}
                      {countdown.targetYear} набити рекорд нічним Лос-Сантосом.
                    </p>
                  </div>

                  {/* In-Game New Year Countdown inside Title Screen */}
                  <div className="hidden sm:inline-flex flex-wrap items-center justify-center gap-2 rounded-2xl border border-sky-300/35 bg-[#080d1b] px-3.5 py-2 shadow-[0_0_24px_-8px_rgba(56,189,248,0.4)]">
                    <span className="text-[10px] font-mono-tabular uppercase tracking-[0.18em] text-sky-300">
                      До Нового року {countdown.targetYear}:
                    </span>
                    <span className="font-mono-tabular text-sm sm:text-base font-extrabold text-white tracking-wider">
                      {String(countdown.days).padStart(2, '0')}д :{' '}
                      {String(countdown.hours).padStart(2, '0')}г :{' '}
                      {String(countdown.minutes).padStart(2, '0')}хв :{' '}
                      {String(countdown.seconds).padStart(2, '0')}с
                    </span>
                  </div>

                  <div className="w-full max-w-sm space-y-1 text-left">
                    <label
                      htmlFor="driftDriverName"
                      className="block text-[10px] sm:text-[11px] font-mono-tabular uppercase tracking-wider text-zinc-400"
                    >
                      Твій позивний у таблиці
                    </label>
                    <input
                      id="driftDriverName"
                      type="text"
                      maxLength={24}
                      value={driverName}
                      onChange={(e) => setDriverName(e.target.value)}
                      placeholder="Наприклад: Kirlo_Star"
                      className="w-full rounded-xl bg-black/80 border border-white/25 focus:border-sky-300 focus:outline-none px-3.5 py-2 sm:px-4 sm:py-2.5 min-h-[44px] text-base sm:text-sm text-white placeholder:text-zinc-500"
                    />
                  </div>

                  <div className="w-full max-w-md grid grid-cols-3 gap-1.5 sm:gap-2.5 text-[10px] sm:text-xs text-zinc-300">
                    <div className="rounded-xl border border-white/15 bg-[#0b0d14] p-1.5 sm:p-2.5">
                      <div className="text-white font-bold">✦ Зірка</div>
                      <div className="text-zinc-400">5 = Нітро</div>
                    </div>
                    <div className="rounded-xl border border-emerald-400/25 bg-[#081713] p-1.5 sm:p-2.5">
                      <div className="text-emerald-300 font-bold">$ Кейс</div>
                      <div className="text-zinc-400">+250 × х</div>
                    </div>
                    <div className="rounded-xl border border-sky-300/25 bg-[#08131d] p-1.5 sm:p-2.5">
                      <div className="text-sky-200 font-bold">❄ Сніг</div>
                      <div className="text-zinc-400">Комбо x10</div>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={startGame}
                    className="glow-button w-full max-w-sm inline-flex items-center justify-center gap-2 px-6 py-3 min-h-[48px] rounded-xl text-sm sm:text-base font-bold transition-all active:scale-[0.98] cursor-pointer"
                  >
                    <Play className="w-4 h-4 fill-current" />
                    ПОЧАТИ ГРУ
                  </button>

                  <p className="text-[10px] sm:text-xs text-zinc-400">
                    <span className="lg:hidden">Телефон: свайп або кнопки ВЛІВО / ВПРАВО нижче</span>
                    <span className="hidden lg:inline">ПК: A / D або ◀ ▶ · Телефон: свайпи або кнопки нижче</span>
                  </p>
                </div>
              )}

              {/* Pause Overlay */}
              {phase === 'PAUSED' && (
                <div className="absolute inset-0 bg-[#05060b]/88 flex flex-col items-center justify-center p-5 text-center space-y-3.5 sm:space-y-4 z-20">
                  <h2 className="font-gothic text-3xl sm:text-4xl font-bold chrome-text">ПАУЗА</h2>
                  <p className="text-xs sm:text-sm text-zinc-300">
                    Поточний рахунок:{' '}
                    <span className="font-mono-tabular font-bold text-white">
                      {hudScore.toLocaleString('uk-UA')}
                    </span>
                  </p>
                  <div className="w-full max-w-xs flex flex-col gap-2.5">
                    <button
                      type="button"
                      onClick={() => {
                        resumeGame();
                      }}
                      className="glow-button w-full inline-flex items-center justify-center gap-2 px-6 py-3 min-h-[48px] rounded-xl text-sm font-bold cursor-pointer"
                    >
                      <Play className="w-4 h-4 fill-current" />
                      ПРОДОВЖИТИ
                    </button>
                    <button
                      type="button"
                      onClick={startGame}
                      className="chrome-outline-button w-full inline-flex items-center justify-center gap-2 px-6 py-3 min-h-[46px] text-sm font-medium cursor-pointer"
                    >
                      <RotateCcw className="w-4 h-4" />
                      ПОЧАТИ ЗАНОВО
                    </button>
                  </div>
                </div>
              )}

              {/* Game Over Overlay */}
              {phase === 'GAME_OVER' && (
                <div className="absolute inset-0 bg-[#05060b]/90 flex flex-col items-center justify-center p-3.5 sm:p-7 text-center space-y-2.5 sm:space-y-4 z-20 overflow-y-auto">
                  <ChromeCornerSigils />

                  <div className="space-y-0.5 sm:space-y-1">
                    {lastRunStats?.isNewRecord && (
                      <span className="inline-flex items-center gap-1.5 text-[10px] sm:text-[11px] font-mono-tabular uppercase tracking-[0.2em] text-sky-300">
                        <Crown className="w-3.5 h-3.5" />
                        НОВИЙ РЕКОРД STAR FAMQ!
                      </span>
                    )}
                    <h2 className="font-gothic text-2xl sm:text-5xl font-bold chrome-text">
                      ГРУ ЗАКІНЧЕНО
                    </h2>
                  </div>

                  <div className="w-full max-w-sm grid grid-cols-2 gap-2 sm:gap-3">
                    <div className="rounded-xl border border-white/15 bg-[#0b0d14] p-2 sm:p-3">
                      <p className="text-[9px] sm:text-[10px] font-mono-tabular uppercase tracking-wider text-zinc-400">
                        РАХУНОК
                      </p>
                      <p className="font-mono-tabular text-xl sm:text-2xl font-bold text-white mt-0.5">
                        {(lastRunStats?.score ?? hudScore).toLocaleString('uk-UA')}
                      </p>
                    </div>
                    <div className="rounded-xl border border-sky-300/25 bg-[#08131d] p-2 sm:p-3">
                      <p className="text-[9px] sm:text-[10px] font-mono-tabular uppercase tracking-wider text-sky-300">
                        МАКС. КОМБО
                      </p>
                      <p className="font-mono-tabular text-xl sm:text-2xl font-bold text-sky-200 mt-0.5">
                        x{lastRunStats?.maxCombo ?? 1}
                      </p>
                    </div>
                  </div>

                  {lastRunStats &&
                    lastRunStats.score >= MIN_DRIFT_RECORD_SCORE &&
                    !lastRunStats.hasNickAtFinish &&
                    !inlineRecordSaved && (
                      <div className="w-full max-w-sm flex items-center gap-2">
                        <input
                          type="text"
                          maxLength={24}
                          value={driverName}
                          onChange={(e) => setDriverName(e.target.value)}
                          placeholder="Позивний для рейтингу..."
                          className="flex-1 rounded-xl bg-black/80 border border-white/25 focus:border-sky-300 focus:outline-none px-3 py-2 min-h-[42px] text-sm text-white placeholder:text-zinc-500"
                        />
                        <button
                          type="button"
                          disabled={sanitizeGamePlayerName(driverName).length < 2 || savingInlineRecord}
                          onClick={() => {
                            void handleSaveInlineDriftRecord();
                          }}
                          className="chrome-outline-button px-3.5 py-2 min-h-[42px] text-xs font-semibold border-sky-300/40 text-sky-100 disabled:opacity-45 cursor-pointer shrink-0"
                        >
                          {savingInlineRecord ? '...' : 'У рейтинг'}
                        </button>
                      </div>
                    )}

                  <div className="w-full max-w-sm rounded-2xl border border-white/14 bg-[#0b0d14] p-2.5 sm:p-3.5 text-left space-y-1.5 sm:space-y-2">
                    <div className="flex items-center justify-between text-[10px] sm:text-[11px] font-mono-tabular uppercase tracking-wider text-zinc-300">
                      <span className="inline-flex items-center gap-1.5">
                        <Trophy className="w-3.5 h-3.5 text-sky-300" />
                        ТОП-5 ВОДІЇВ STAR FAMQ
                      </span>
                      <span className="text-[10px] text-sky-300/80">Загальний</span>
                    </div>
                    {globalLeaderboard.length === 0 && leaderboard.length === 0 ? (
                      <p className="text-xs text-zinc-500">Заїздів ще немає.</p>
                    ) : (
                      <div className="space-y-1 max-h-24 sm:max-h-36 overflow-y-auto pr-1">
                        {(globalLeaderboard.length > 0
                          ? globalLeaderboard.map((g) => ({
                              id: g.id,
                              driver: g.playerName,
                              score: g.score,
                            }))
                          : leaderboard.slice(0, 5)
                        ).map((entry, idx) => (
                          <div
                            key={entry.id}
                            className="flex items-center justify-between text-xs py-0.5 sm:py-1 border-b border-white/[0.06] last:border-b-0"
                          >
                            <span className="truncate text-zinc-200">
                              <span className="font-mono-tabular text-sky-300 mr-1.5">
                                #{idx + 1}
                              </span>
                              {entry.driver}
                            </span>
                            <span className="font-mono-tabular font-semibold text-white shrink-0 ml-2">
                              {entry.score.toLocaleString('uk-UA')}
                            </span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={startGame}
                    className="glow-button w-full max-w-sm inline-flex items-center justify-center gap-2 px-6 py-3 min-h-[48px] rounded-xl text-sm sm:text-base font-bold transition-all active:scale-[0.98] cursor-pointer"
                  >
                    <RotateCcw className="w-4 h-4" />
                    ГРАТИ ЗНОВУ
                  </button>
                </div>
              )}
            </div>

            {/* Dedicated Mobile & Tablet Touch Steer Paddles */}
            <div className="lg:hidden w-full grid grid-cols-2 gap-3 select-none">
              <button
                type="button"
                onContextMenu={(e) => e.preventDefault()}
                onPointerDown={(e) => {
                  try {
                    e.currentTarget.setPointerCapture(e.pointerId);
                  } catch {
                    // Ignore
                  }
                  touchSteerRef.current = -1;
                }}
                onPointerUp={(e) => {
                  touchSteerRef.current = 0;
                  if (e.currentTarget.hasPointerCapture(e.pointerId)) {
                    try {
                      e.currentTarget.releasePointerCapture(e.pointerId);
                    } catch {
                      // Ignore
                    }
                  }
                }}
                onPointerCancel={() => {
                  touchSteerRef.current = 0;
                }}
                className="chrome-outline-button rounded-2xl border-sky-300/35 bg-sky-500/[0.07] active:border-sky-300/80 active:bg-sky-400/25 py-4 min-h-[58px] text-base font-bold tracking-wider touch-none select-none"
              >
                ◀ ВЛІВО
              </button>
              <button
                type="button"
                onContextMenu={(e) => e.preventDefault()}
                onPointerDown={(e) => {
                  try {
                    e.currentTarget.setPointerCapture(e.pointerId);
                  } catch {
                    // Ignore
                  }
                  touchSteerRef.current = 1;
                }}
                onPointerUp={(e) => {
                  touchSteerRef.current = 0;
                  if (e.currentTarget.hasPointerCapture(e.pointerId)) {
                    try {
                      e.currentTarget.releasePointerCapture(e.pointerId);
                    } catch {
                      // Ignore
                    }
                  }
                }}
                onPointerCancel={() => {
                  touchSteerRef.current = 0;
                }}
                className="chrome-outline-button rounded-2xl border-sky-300/35 bg-sky-500/[0.07] active:border-sky-300/80 active:bg-sky-400/25 py-4 min-h-[58px] text-base font-bold tracking-wider touch-none select-none"
              >
                ВПРАВО ▶
              </button>
            </div>
          </section>

          {/* Bottom 2-Column Info Strip: Rules + Persistent Leaderboard */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
            {/* Guide & Rules */}
            <div className="lg:col-span-6 relative overflow-hidden chrome-surface border border-sky-300/20 frost-card-edge p-5 sm:p-6 space-y-4">
              <ChromeCornerSigils />

              <div className="flex items-center justify-between gap-3 border-b border-white/10 pb-3">
                <div>
                  <p className="text-[11px] font-mono-tabular uppercase tracking-[0.2em] text-sky-300">
                    ГІД ПО ТРАСІ
                  </p>
                  <h2 className="font-gothic text-2xl font-bold chrome-text">
                    STAR FAMQ // ЗИМА 2026
                  </h2>
                </div>

                <svg
                  width="74"
                  height="28"
                  viewBox="0 0 74 28"
                  fill="none"
                  className="opacity-70 shrink-0"
                  aria-hidden="true"
                >
                  <rect x="2" y="2" width="2" height="24" fill="#e4e4e7" />
                  <rect x="6" y="2" width="4" height="24" fill="#e4e4e7" />
                  <rect x="13" y="2" width="1.5" height="24" fill="#7dd3fc" />
                  <rect x="17" y="2" width="3" height="24" fill="#e4e4e7" />
                  <rect x="23" y="2" width="1.5" height="24" fill="#e4e4e7" />
                  <rect x="27" y="2" width="5" height="24" fill="#c084fc" />
                  <rect x="35" y="2" width="2" height="24" fill="#e4e4e7" />
                  <rect x="40" y="2" width="3.5" height="24" fill="#e4e4e7" />
                  <rect x="46" y="2" width="1.5" height="24" fill="#7dd3fc" />
                  <rect x="50" y="2" width="4" height="24" fill="#e4e4e7" />
                  <rect x="57" y="2" width="2" height="24" fill="#e4e4e7" />
                  <rect x="62" y="2" width="4.5" height="24" fill="#e4e4e7" />
                  <rect x="69" y="2" width="2" height="24" fill="#7dd3fc" />
                </svg>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs text-zinc-300">
                <div className="flex items-start gap-2.5 rounded-xl border border-white/10 bg-black/45 p-3">
                  <Sparkles className="w-4 h-4 text-white shrink-0 mt-0.5" />
                  <div>
                    <p className="font-semibold text-white">Зірки (5 = НІТРО)</p>
                    <p className="text-zinc-400 mt-0.5">
                      Вмикають крижане нітро і таран перешкод.
                    </p>
                  </div>
                </div>

                <div className="flex items-start gap-2.5 rounded-xl border border-emerald-400/20 bg-black/45 p-3">
                  <Crown className="w-4 h-4 text-emerald-300 shrink-0 mt-0.5" />
                  <div>
                    <p className="font-semibold text-emerald-200">Кейси та Сніжинки</p>
                    <p className="text-zinc-400 mt-0.5">
                      Кейси +250 очок, сніжинки дають комбо до x10.
                    </p>
                  </div>
                </div>

                <div className="flex items-start gap-2.5 rounded-xl border border-purple-400/20 bg-black/45 p-3">
                  <Shield className="w-4 h-4 text-purple-300 shrink-0 mt-0.5" />
                  <div>
                    <p className="font-semibold text-purple-200">LSPD і Банди</p>
                    <p className="text-zinc-400 mt-0.5">
                      Ухиляйся від копів, банд, крижаних блоків та шипів!
                    </p>
                  </div>
                </div>
              </div>
            </div>

            {/* Persistent Top Drivers Table */}
            <div className="lg:col-span-6 relative overflow-hidden soft-glass border border-white/14 frost-card-edge rounded-3xl p-5 sm:p-6 space-y-4">
              <ChromeCornerSigils />

              <div className="flex items-center justify-between gap-2 border-b border-white/10 pb-3">
                <div className="flex items-center gap-2">
                  <Trophy className="w-4 h-4 text-sky-300" />
                  <h2 className="font-gothic text-xl sm:text-2xl font-bold chrome-text">
                    ТОП ВОДІЇВ STAR FAMQ
                  </h2>
                </div>
                <span className="text-[11px] font-mono-tabular text-sky-300/85">
                  {globalLoaded ? 'Загальний · Топ-5' : 'Оновлення...'}
                </span>
              </div>

              {globalLeaderboard.length === 0 && leaderboard.length === 0 ? (
                <p className="text-xs sm:text-sm text-zinc-400 py-3">
                  Поки що таблиця порожня — стань першим, хто поставить рекорд на 3D трасі
                  Лос-Сантоса!
                </p>
              ) : (
                <div className="divide-y divide-white/[0.07]">
                  {(globalLeaderboard.length > 0
                    ? globalLeaderboard.map((g) => ({
                        id: g.id,
                        driver: g.playerName,
                        score: g.score,
                        maxCombo: g.maxCombo,
                      }))
                    : leaderboard.slice(0, 5)
                  ).map((entry, idx) => {
                    const isMe =
                      driverName.trim() !== '' &&
                      entry.driver.trim().toLowerCase() === driverName.trim().toLowerCase();
                    return (
                      <div
                        key={entry.id}
                        className={`py-2.5 px-1.5 rounded-lg flex items-center justify-between gap-3 text-xs sm:text-sm ${
                          isMe ? 'bg-sky-400/10' : ''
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
                                    ? 'text-sky-300'
                                    : 'text-zinc-500'
                            }`}
                          >
                            #{idx + 1}
                          </span>
                          <span className="font-medium text-white truncate">{entry.driver}</span>
                          <span className="text-[11px] font-mono-tabular text-zinc-400 shrink-0">
                            x{entry.maxCombo}
                          </span>
                        </div>
                        <span className="font-mono-tabular font-bold text-sky-200 shrink-0">
                          {entry.score.toLocaleString('uk-UA')}
                        </span>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </main>
      </div>
    </div>
  );
}
