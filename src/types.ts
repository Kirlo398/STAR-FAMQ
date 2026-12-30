import { Timestamp } from 'firebase/firestore';

export type ApplicationStatus = 'new' | 'reviewed' | 'accepted' | 'rejected';

export type FamilyDirection = 'crime' | 'farm';

export type AdminRole = 'admin' | 'super_admin';

export interface ApplicationRecord {
  id: string;
  nickname: string;
  realName?: string;
  staticId: string;
  age: number;
  hoursInGame: number;
  discord: string;
  familyDirection?: FamilyDirection | 'both';
  familyDirections?: FamilyDirection[];
  lockKey: string;
  whyUs: string;
  rpExperience: string;
  status: ApplicationStatus;
  adminComment: string;
  createdAt: Timestamp | null;
  updatedAt: Timestamp | null;
  lastStatusChangeAt: Timestamp | null;
  lastUpdatedByUid: string;
  lastUpdatedByEmail: string;
}

export interface AdminUserRecord {
  email: string;
  displayName: string;
  role: AdminRole;
  active: boolean;
  addedByEmail: string;
  createdAt: Timestamp | null;
  updatedAt: Timestamp | null;
}

export interface RoleDefinitionRecord {
  code: AdminRole;
  title: string;
  description: string;
  canProcessApplications: boolean;
  canDeleteApplications: boolean;
  canManageAdmins: boolean;
  canManageSettings: boolean;
  updatedAt: Timestamp | null;
}

export interface StatusHistoryRecord {
  id: string;
  applicationId: string;
  applicantNickname: string;
  applicantDiscord: string;
  action: 'status_change' | 'comment_update' | 'deleted';
  previousStatus: ApplicationStatus;
  newStatus: ApplicationStatus | 'deleted';
  commentSnapshot: string;
  changedByUid: string;
  changedByEmail: string;
  changedAt: Timestamp | null;
}

export interface RecruitmentSettingsRecord {
  recruitmentOpen: boolean;
  minHoursRequired: number;
  minAgeRequired: number;
  discordInviteUrl: string;
  announcement: string;
  updatedByEmail: string;
  updatedAt: Timestamp | null;
}

export type StreamPlatform = 'Twitch' | 'YouTube' | 'Kick' | 'TikTok' | 'Інше';

export const STREAM_PLATFORMS: StreamPlatform[] = [
  'Twitch',
  'YouTube',
  'Kick',
  'TikTok',
  'Інше',
];

export interface MediaMemberRecord {
  email: string;
  displayName: string;
  active: boolean;
  addedByEmail: string;
  createdAt: Timestamp | null;
  updatedAt: Timestamp | null;
}

export interface MediaStreamRecord {
  id: string;
  authorUid: string;
  streamerName: string;
  platform: StreamPlatform;
  title: string;
  streamUrl: string;
  description: string;
  promoCode?: string;
  createdAt: Timestamp | null;
  updatedAt: Timestamp | null;
}

export type PromoCodeSource = 'admin' | 'media';

export interface PromoCodeRecord {
  id: string;
  authorUid: string;
  code: string;
  ownerName: string;
  bonusText: string;
  source: PromoCodeSource;
  createdAt: Timestamp | null;
  updatedAt: Timestamp | null;
}

export type AimWeaponId = 'revolver' | 'carbine';
export type AimModeType = 'flick' | 'tracking' | 'classic30';

export interface DriftGameRecord {
  id: string;
  playerName: string;
  score: number;
  maxCombo: number;
  createdAt: Timestamp | null;
}

export interface AimGameRecord {
  id: string;
  playerName: string;
  weapon: AimWeaponId;
  mode: AimModeType;
  score: number;
  accuracy: number;
  headshots: number;
  createdAt: Timestamp | null;
}

export type TrackedPlatform = 'Twitch' | 'YouTube' | 'Kick' | 'TikTok';

export const TRACKED_PLATFORMS: readonly TrackedPlatform[] = [
  'Twitch',
  'YouTube',
  'Kick',
  'TikTok',
];

export interface TrackedStreamerRecord {
  id: string;
  platform: TrackedPlatform;
  handle: string;
  displayName: string;
  promoCode: string;
  active: boolean;
  addedByUid: string;
  createdAt: Timestamp | null;
  updatedAt: Timestamp | null;
}

export type TrackedCheckStatus = 'live' | 'offline' | 'blocked' | 'error' | 'pending';

export interface TrackedStreamerRuntimeStatus {
  id: string;
  platform: TrackedPlatform;
  handle: string;
  status: TrackedCheckStatus;
  isLive: boolean;
  title: string;
  streamUrl: string;
  thumbnailUrl: string;
  viewerCount: number | null;
  lastCheckedAt: string | null;
  lastNotifiedAt: string | null;
  error: string;
}

export const BOOTSTRAPPED_SUPER_ADMIN_EMAIL = 'beseveckirill@gmail.com';

export const STATUS_LABELS_UK: Record<ApplicationStatus, string> = {
  new: 'Нова',
  reviewed: 'На розгляді',
  accepted: 'Прийнято',
  rejected: 'Відхилено',
};

export const FAMILY_DIRECTION_SHORT_UK: Record<FamilyDirection, string> = {
  crime: 'Крайм (Crime)',
  farm: 'Квести (Farm)',
};

export const FAMILY_DIRECTION_LABELS_UK: Record<FamilyDirection, string> = {
  crime: 'Крайм (Crime) — стрілятися, ВСки',
  farm: 'Квести (Farm) — виконання квестів за гроші',
};

export function normalizeApplicationDirections(app: {
  familyDirections?: unknown;
  familyDirection?: unknown;
}): FamilyDirection[] {
  const result: FamilyDirection[] = [];
  if (Array.isArray(app.familyDirections)) {
    for (const item of app.familyDirections) {
      if ((item === 'crime' || item === 'farm') && !result.includes(item)) {
        result.push(item);
      }
    }
  }
  if (result.length === 0) {
    if (app.familyDirection === 'both') {
      return ['crime', 'farm'];
    }
    if (app.familyDirection === 'crime' || app.familyDirection === 'farm') {
      return [app.familyDirection];
    }
  }
  return result;
}

export function formatApplicationDirectionsUk(
  directions: FamilyDirection[],
  mode: 'short' | 'full' = 'short'
): string {
  if (directions.length === 0) return 'Не вказано';
  const map = mode === 'full' ? FAMILY_DIRECTION_LABELS_UK : FAMILY_DIRECTION_SHORT_UK;
  return directions.map((d) => map[d]).join(' + ');
}
