import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
import {
  AimGameRecord,
  AimModeType,
  AimWeaponId,
  DriftGameRecord,
} from '../types';
import { BLUEPRINT_LIMITS, generateFirestoreId } from '../utils/validation';

export const SHARED_PLAYER_NICK_KEY = 'star_famq_player_nick_v1';
const LEGACY_DRIFT_DRIVER_KEY = 'star_famq_winter_drift_driver_v1';
const SUBMITTED_BEST_KEY = 'star_famq_submitted_game_bests_v1';

export const MIN_DRIFT_RECORD_SCORE = 100;
export const MIN_AIM_RECORD_SCORE = 50;

export function sanitizeGamePlayerName(raw: string): string {
  return raw
    .trim()
    .replace(/\s+/g, ' ')
    .slice(0, BLUEPRINT_LIMITS.gamePlayerName.max);
}

export function loadSharedPlayerNickname(): string {
  try {
    const shared = localStorage.getItem(SHARED_PLAYER_NICK_KEY);
    if (shared && shared.trim().length > 0) {
      return shared.slice(0, BLUEPRINT_LIMITS.gamePlayerName.max);
    }
    const legacy = localStorage.getItem(LEGACY_DRIFT_DRIVER_KEY);
    if (legacy && legacy.trim().length > 0) {
      return legacy.slice(0, BLUEPRINT_LIMITS.gamePlayerName.max);
    }
    return '';
  } catch {
    return '';
  }
}

export function saveSharedPlayerNickname(raw: string): void {
  const clean = raw.slice(0, BLUEPRINT_LIMITS.gamePlayerName.max);
  try {
    if (clean.trim().length > 0) {
      localStorage.setItem(SHARED_PLAYER_NICK_KEY, clean);
      localStorage.setItem(LEGACY_DRIFT_DRIVER_KEY, clean);
    } else {
      localStorage.removeItem(SHARED_PLAYER_NICK_KEY);
      localStorage.removeItem(LEGACY_DRIFT_DRIVER_KEY);
    }
  } catch {
    // Ignore storage quota errors
  }
}

function getLocalSubmittedBestMap(): Record<string, number> {
  try {
    const raw = localStorage.getItem(SUBMITTED_BEST_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return typeof parsed === 'object' && parsed !== null ? (parsed as Record<string, number>) : {};
  } catch {
    return {};
  }
}

function updateLocalSubmittedBest(bucketKey: string, score: number): void {
  try {
    const map = getLocalSubmittedBestMap();
    if ((map[bucketKey] ?? 0) < score) {
      map[bucketKey] = score;
      localStorage.setItem(SUBMITTED_BEST_KEY, JSON.stringify(map));
    }
  } catch {
    // Ignore storage quota errors
  }
}

export function getLocalSubmittedBest(bucketKey: string): number {
  return getLocalSubmittedBestMap()[bucketKey] ?? 0;
}

export function dedupeTopDriftRecords(
  records: DriftGameRecord[],
  maxItems = 5
): DriftGameRecord[] {
  const sorted = [...records].sort((a, b) => b.score - a.score);
  const seen = new Set<string>();
  const top: DriftGameRecord[] = [];
  for (const item of sorted) {
    const key = item.playerName.trim().toLowerCase();
    if (!key || seen.has(key)) continue;
    seen.add(key);
    top.push(item);
    if (top.length >= maxItems) break;
  }
  return top;
}

export function dedupeTopAimRecords(
  records: AimGameRecord[],
  weaponFilter: AimWeaponId | 'all' = 'all',
  maxItems = 5
): AimGameRecord[] {
  const filtered =
    weaponFilter === 'all'
      ? records
      : records.filter((item) => item.weapon === weaponFilter);
  const sorted = [...filtered].sort((a, b) => b.score - a.score);
  const seen = new Set<string>();
  const top: AimGameRecord[] = [];
  for (const item of sorted) {
    const key = item.playerName.trim().toLowerCase();
    if (!key || seen.has(key)) continue;
    seen.add(key);
    top.push(item);
    if (top.length >= maxItems) break;
  }
  return top;
}

export async function fetchDriftRecords(limitCount = 60): Promise<DriftGameRecord[]> {
  try {
    const q = query(
      collection(db, 'drift_records'),
      orderBy('score', 'desc'),
      limit(limitCount)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({
      id: d.id,
      ...(d.data() as Omit<DriftGameRecord, 'id'>),
    }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'drift_records');
  }
}

export async function submitDriftRecord(params: {
  playerName: string;
  score: number;
  maxCombo: number;
}): Promise<DriftGameRecord | null> {
  const cleanName = sanitizeGamePlayerName(params.playerName);
  const cleanScore = Math.min(9999999, Math.floor(params.score));
  const cleanCombo = Math.min(99, Math.max(1, Math.floor(params.maxCombo)));

  if (
    cleanName.length < BLUEPRINT_LIMITS.gamePlayerName.min ||
    cleanScore < MIN_DRIFT_RECORD_SCORE
  ) {
    return null;
  }

  const bucketKey = `drift:${cleanName.toLowerCase()}`;
  if (cleanScore <= getLocalSubmittedBest(bucketKey)) {
    return null;
  }

  const recordId = generateFirestoreId('drf');
  try {
    await setDoc(doc(db, 'drift_records', recordId), {
      playerName: cleanName,
      score: cleanScore,
      maxCombo: cleanCombo,
      createdAt: serverTimestamp(),
    });
    updateLocalSubmittedBest(bucketKey, cleanScore);
    return {
      id: recordId,
      playerName: cleanName,
      score: cleanScore,
      maxCombo: cleanCombo,
      createdAt: null,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `drift_records/${recordId}`);
  }
}

export async function deleteDriftRecord(recordId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'drift_records', recordId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `drift_records/${recordId}`);
  }
}

export async function fetchAimRecords(limitCount = 80): Promise<AimGameRecord[]> {
  try {
    const q = query(
      collection(db, 'aim_records'),
      orderBy('score', 'desc'),
      limit(limitCount)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({
      id: d.id,
      ...(d.data() as Omit<AimGameRecord, 'id'>),
    }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'aim_records');
  }
}

export async function submitAimRecord(params: {
  playerName: string;
  weapon: AimWeaponId;
  mode: AimModeType;
  score: number;
  accuracy: number;
  headshots: number;
}): Promise<AimGameRecord | null> {
  const cleanName = sanitizeGamePlayerName(params.playerName);
  const cleanScore = Math.min(999999, Math.floor(params.score));
  const cleanAccuracy = Math.min(100, Math.max(0, Math.round(params.accuracy)));
  const cleanHeadshots = Math.min(500, Math.max(0, Math.floor(params.headshots)));

  if (
    cleanName.length < BLUEPRINT_LIMITS.gamePlayerName.min ||
    cleanScore < MIN_AIM_RECORD_SCORE
  ) {
    return null;
  }

  const bucketKey = `aim:${params.weapon}:${cleanName.toLowerCase()}`;
  if (cleanScore <= getLocalSubmittedBest(bucketKey)) {
    return null;
  }

  const recordId = generateFirestoreId('aim');
  try {
    await setDoc(doc(db, 'aim_records', recordId), {
      playerName: cleanName,
      weapon: params.weapon,
      mode: params.mode,
      score: cleanScore,
      accuracy: cleanAccuracy,
      headshots: cleanHeadshots,
      createdAt: serverTimestamp(),
    });
    updateLocalSubmittedBest(bucketKey, cleanScore);
    return {
      id: recordId,
      playerName: cleanName,
      weapon: params.weapon,
      mode: params.mode,
      score: cleanScore,
      accuracy: cleanAccuracy,
      headshots: cleanHeadshots,
      createdAt: null,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `aim_records/${recordId}`);
  }
}

export async function deleteAimRecord(recordId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'aim_records', recordId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `aim_records/${recordId}`);
  }
}
