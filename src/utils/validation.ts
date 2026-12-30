import { Timestamp } from 'firebase/firestore';

import {
  AdminUserRecord,
  BOOTSTRAPPED_SUPER_ADMIN_EMAIL,
  FamilyDirection,
  StreamPlatform,
  TrackedPlatform,
} from '../types';

export const BLUEPRINT_LIMITS = {
  nickname: { min: 2, max: 40 },
  realName: { min: 2, max: 40 },
  staticId: { min: 1, max: 30 },
  age: { min: 1, max: 99 },
  hoursInGame: { min: 0, max: 50000 },
  discord: { min: 2, max: 64 },
  whyUs: { min: 10, max: 1500 },
  rpExperience: { min: 0, max: 1000 },
  adminComment: { min: 0, max: 1000 },
  displayName: { min: 2, max: 64 },
  email: { min: 5, max: 128 },
  announcement: { min: 0, max: 400 },
  discordInviteUrl: { min: 0, max: 200 },
  streamerName: { min: 2, max: 40 },
  streamTitle: { min: 2, max: 80 },
  streamUrl: { min: 10, max: 300 },
  streamDescription: { min: 0, max: 280 },
  promoCode: { min: 2, max: 32 },
  promoBonusText: { min: 0, max: 160 },
  familyMemberNickname: { min: 2, max: 40 },
  familyMemberNote: { min: 0, max: 80 },
  gamePlayerName: { min: 2, max: 24 },
  trackedStreamerHandle: { min: 2, max: 64 },
  trackedStreamerDisplayName: { min: 2, max: 40 },
} as const;

export const VALID_TRACKED_HANDLE_REGEX = /^[a-zA-Z0-9._-]+$/;

export const VALID_ID_REGEX = /^[a-zA-Z0-9_-]+$/;
export const VALID_EMAIL_REGEX = /^[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}$/;

export function normalizeDiscordToLockKey(discord: string): string {
  const normalized = discord.trim().toLowerCase();
  let h1 = 0x811c9dc5;
  let h2 = 0x9e3779b9;
  for (let i = 0; i < normalized.length; i++) {
    const code = normalized.charCodeAt(i);
    h1 ^= code;
    h1 = Math.imul(h1, 0x01000193);
    h2 ^= code + i;
    h2 = Math.imul(h2, 0x85ebca6b);
  }
  const hex = `${(h1 >>> 0).toString(16).padStart(8, '0')}${(h2 >>> 0).toString(16).padStart(8, '0')}`;
  const slug = normalized.replace(/[^a-z0-9]/g, '').slice(0, 20) || 'user';
  return `dc_${slug}_${hex}`;
}

export function generateFirestoreId(prefix: string): string {
  const cleanPrefix = prefix.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 12) || 'doc';
  const rand =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID().replace(/-/g, '').slice(0, 16)
      : `${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
  return `${cleanPrefix}_${Date.now().toString(36)}_${rand}`;
}

export function formatUkDateTime(ts: Timestamp | Date | null | undefined): string {
  if (!ts) return 'Щойно';
  const date = ts instanceof Timestamp ? ts.toDate() : ts;
  return new Intl.DateTimeFormat('uk-UA', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date);
}

export interface ApplicationFormInput {
  nickname: string;
  realName: string;
  staticId: string;
  age: string;
  hoursInGame: string;
  discord: string;
  familyDirections: FamilyDirection[];
  rpExperience: string;
  whyUs: string;
}

export function validateApplicationInput(
  input: ApplicationFormInput,
  _minAge = 0,
  minHours = 0
): { valid: boolean; errors: Partial<Record<keyof ApplicationFormInput, string>> } {
  const errors: Partial<Record<keyof ApplicationFormInput, string>> = {};
  const nickname = input.nickname.trim();
  const realName = input.realName.trim();
  const staticId = input.staticId.trim();
  const discord = input.discord.trim();
  const whyUs = input.whyUs.trim();
  const rpExperience = input.rpExperience.trim();
  const ageNum = Number(input.age);
  const hoursNum = Number(input.hoursInGame);

  if (nickname.length < BLUEPRINT_LIMITS.nickname.min || nickname.length > BLUEPRINT_LIMITS.nickname.max) {
    errors.nickname = `Вкажіть ігровий нікнейм від ${BLUEPRINT_LIMITS.nickname.min} до ${BLUEPRINT_LIMITS.nickname.max} символів.`;
  }

  if (realName.length < BLUEPRINT_LIMITS.realName.min || realName.length > BLUEPRINT_LIMITS.realName.max) {
    errors.realName = `Вкажіть ваше реальне ім’я від ${BLUEPRINT_LIMITS.realName.min} до ${BLUEPRINT_LIMITS.realName.max} символів.`;
  }

  if (staticId.length < BLUEPRINT_LIMITS.staticId.min || staticId.length > BLUEPRINT_LIMITS.staticId.max) {
    errors.staticId = `Вкажіть коректний статичний ID (1–${BLUEPRINT_LIMITS.staticId.max} символів).`;
  }

  if (
    input.age.trim() === '' ||
    !Number.isInteger(ageNum) ||
    ageNum < BLUEPRINT_LIMITS.age.min ||
    ageNum > BLUEPRINT_LIMITS.age.max
  ) {
    errors.age = `Вкажіть коректний вік (ціле число від ${BLUEPRINT_LIMITS.age.min} до ${BLUEPRINT_LIMITS.age.max}).`;
  }

  if (
    input.hoursInGame.trim() === '' ||
    !Number.isInteger(hoursNum) ||
    hoursNum < Math.max(BLUEPRINT_LIMITS.hoursInGame.min, minHours) ||
    hoursNum > BLUEPRINT_LIMITS.hoursInGame.max
  ) {
    errors.hoursInGame =
      minHours > 0
        ? `Необхідно щонайменше ${minHours} годин у грі (до ${BLUEPRINT_LIMITS.hoursInGame.max}).`
        : `Вкажіть ціле число годин (0–${BLUEPRINT_LIMITS.hoursInGame.max}).`;
  }

  if (discord.length < BLUEPRINT_LIMITS.discord.min || discord.length > BLUEPRINT_LIMITS.discord.max) {
    errors.discord = `Вкажіть коректний Discord (2–${BLUEPRINT_LIMITS.discord.max} символів).`;
  }

  const validDirs = Array.isArray(input.familyDirections)
    ? input.familyDirections.filter((d) => d === 'crime' || d === 'farm')
    : [];
  if (validDirs.length === 0) {
    errors.familyDirections = 'Оберіть хоча б один напрямок роботи у сім’ї (Крайм або Квести).';
  }

  if (rpExperience.length > BLUEPRINT_LIMITS.rpExperience.max) {
    errors.rpExperience = `Максимум ${BLUEPRINT_LIMITS.rpExperience.max} символів.`;
  }

  if (whyUs.length < BLUEPRINT_LIMITS.whyUs.min || whyUs.length > BLUEPRINT_LIMITS.whyUs.max) {
    errors.whyUs = `Розкажіть детальніше про мотивацію (мінімум ${BLUEPRINT_LIMITS.whyUs.min} символів).`;
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
  };
}

export function isValidHttpsStreamUrl(rawUrl: string): boolean {
  const trimmed = rawUrl.trim();
  if (
    trimmed.length < BLUEPRINT_LIMITS.streamUrl.min ||
    trimmed.length > BLUEPRINT_LIMITS.streamUrl.max ||
    !trimmed.startsWith('https://')
  ) {
    return false;
  }
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' && parsed.hostname.includes('.');
  } catch {
    return false;
  }
}

export function detectStreamPlatform(rawUrl: string): StreamPlatform {
  const lower = rawUrl.trim().toLowerCase();
  if (lower.includes('twitch.tv')) return 'Twitch';
  if (lower.includes('youtube.com') || lower.includes('youtu.be')) return 'YouTube';
  if (lower.includes('kick.com')) return 'Kick';
  if (lower.includes('tiktok.com')) return 'TikTok';
  return 'Інше';
}

export function getTrackedChannelUrl(platform: TrackedPlatform, handle: string): string {
  const safeHandle = handle.trim().replace(/^@+/, '');
  switch (platform) {
    case 'Twitch':
      return `https://www.twitch.tv/${encodeURIComponent(safeHandle)}`;
    case 'YouTube':
      return safeHandle.startsWith('UC') && safeHandle.length === 24
        ? `https://www.youtube.com/channel/${encodeURIComponent(safeHandle)}/live`
        : `https://www.youtube.com/@${encodeURIComponent(safeHandle)}/live`;
    case 'Kick':
      return `https://kick.com/${encodeURIComponent(safeHandle)}`;
    case 'TikTok':
      return `https://www.tiktok.com/@${encodeURIComponent(safeHandle)}/live`;
  }
}

export function parsePlatformHandleInput(
  selectedPlatform: TrackedPlatform,
  rawInput: string
): { platform: TrackedPlatform; handle: string } | { error: string } {
  const trimmed = rawInput.trim();
  if (!trimmed) {
    return { error: 'Введіть нікнейм або посилання на канал.' };
  }

  let platform: TrackedPlatform = selectedPlatform;
  let candidate = trimmed;

  if (/^https?:\/\//i.test(trimmed)) {
    let parsed: URL;
    try {
      parsed = new URL(trimmed);
    } catch {
      return { error: 'Некоректне посилання на канал.' };
    }
    const host = parsed.hostname.toLowerCase().replace(/^www\./, '').replace(/^m\./, '');
    const parts = parsed.pathname.split('/').filter(Boolean);

    if (host === 'twitch.tv') {
      platform = 'Twitch';
      candidate = parts[0] || '';
    } else if (host === 'kick.com') {
      platform = 'Kick';
      candidate = parts[0] || '';
    } else if (host === 'tiktok.com') {
      platform = 'TikTok';
      candidate = (parts[0] || '').replace(/^@+/, '');
    } else if (host === 'youtube.com') {
      platform = 'YouTube';
      if (parts[0]?.startsWith('@')) {
        candidate = parts[0].slice(1);
      } else if (parts[0] === 'channel' && parts[1]) {
        candidate = parts[1];
      } else if ((parts[0] === 'c' || parts[0] === 'user') && parts[1]) {
        candidate = parts[1];
      } else {
        candidate = parts[0] || '';
      }
    } else {
      return { error: 'Підтримуються лише Twitch, YouTube, Kick та TikTok.' };
    }
  }

  candidate = candidate.replace(/^@+/, '').trim();
  if (platform === 'Twitch' || platform === 'Kick') {
    candidate = candidate.toLowerCase();
  }

  if (
    candidate.length < BLUEPRINT_LIMITS.trackedStreamerHandle.min ||
    candidate.length > BLUEPRINT_LIMITS.trackedStreamerHandle.max ||
    !VALID_TRACKED_HANDLE_REGEX.test(candidate)
  ) {
    return {
      error: 'Нікнейм має містити 2–64 символи (латинські літери, цифри, крапка, "_" або "-").',
    };
  }

  return { platform, handle: candidate };
}

export function resolveAdminDisplayName(
  email: string | null | undefined,
  admins: AdminUserRecord[],
  fallback = 'Адміністратор STAR famQ'
): string {
  const normalized = (email || '').trim().toLowerCase();
  if (!normalized) return fallback;
  const match = admins.find((a) => a.email.trim().toLowerCase() === normalized);
  if (match?.displayName?.trim()) {
    return match.displayName.trim();
  }
  if (normalized === BOOTSTRAPPED_SUPER_ADMIN_EMAIL) {
    return 'Kirlo_Star';
  }
  return fallback;
}
