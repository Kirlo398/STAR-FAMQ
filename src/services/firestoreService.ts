import {
  collection,
  doc,
  getDoc,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  writeBatch,
  setDoc,
  deleteDoc,
  Unsubscribe,
} from 'firebase/firestore';
import { auth, db, handleFirestoreError, OperationType } from '../firebase';
import {
  AdminRole,
  AdminUserRecord,
  ApplicationRecord,
  ApplicationStatus,
  BOOTSTRAPPED_SUPER_ADMIN_EMAIL,
  FamilyDirection,
  MediaMemberRecord,
  MediaStreamRecord,
  PromoCodeRecord,
  PromoCodeSource,
  RecruitmentSettingsRecord,
  RoleDefinitionRecord,
  StatusHistoryRecord,
  StreamPlatform,
  TrackedPlatform,
  TrackedStreamerRecord,
  TrackedStreamerRuntimeStatus,
} from '../types';
import {
  BLUEPRINT_LIMITS,
  generateFirestoreId,
  normalizeDiscordToLockKey,
  VALID_EMAIL_REGEX,
} from '../utils/validation';

const LOCAL_LOCK_STORAGE_KEY = 'star_famq_submitted_locks_v1';

export const DEFAULT_RECRUITMENT_SETTINGS: RecruitmentSettingsRecord = {
  recruitmentOpen: true,
  minHoursRequired: 0,
  minAgeRequired: 0,
  discordInviteUrl: 'https://discord.gg/856dAdPJ',
  announcement:
    'Ми не шукаємо ідеальних гравців — ми шукаємо хороших людей, з якими буде приємно проводити час.',
  updatedByEmail: BOOTSTRAPPED_SUPER_ADMIN_EMAIL,
  updatedAt: null,
};

export function hasLocalSubmissionLock(discord: string): boolean {
  try {
    const raw = localStorage.getItem(LOCAL_LOCK_STORAGE_KEY);
    if (!raw) return false;
    const keys: string[] = JSON.parse(raw);
    const lockKey = normalizeDiscordToLockKey(discord);
    return Array.isArray(keys) && keys.includes(lockKey);
  } catch {
    return false;
  }
}

function saveLocalSubmissionLock(lockKey: string): void {
  try {
    const raw = localStorage.getItem(LOCAL_LOCK_STORAGE_KEY);
    const keys: string[] = raw ? JSON.parse(raw) : [];
    if (!keys.includes(lockKey)) {
      keys.push(lockKey);
      localStorage.setItem(LOCAL_LOCK_STORAGE_KEY, JSON.stringify(keys.slice(-20)));
    }
  } catch {
    // Ignore storage quota errors
  }
}

export async function fetchPublicRecruitmentSettings(): Promise<RecruitmentSettingsRecord> {
  try {
    const snap = await getDoc(doc(db, 'settings', 'recruitment'));
    if (!snap.exists()) {
      return DEFAULT_RECRUITMENT_SETTINGS;
    }
    return snap.data() as RecruitmentSettingsRecord;
  } catch (error) {
    console.warn('Fallback to default recruitment settings:', error);
    return DEFAULT_RECRUITMENT_SETTINGS;
  }
}

export async function submitApplication(payload: {
  nickname: string;
  realName: string;
  staticId: string;
  age: number;
  hoursInGame: number;
  discord: string;
  familyDirections: FamilyDirection[];
  rpExperience: string;
  whyUs: string;
}): Promise<{ applicationId: string }> {
  const cleanDiscord = payload.discord.trim().slice(0, BLUEPRINT_LIMITS.discord.max);
  const cleanNickname = payload.nickname.trim().slice(0, BLUEPRINT_LIMITS.nickname.max);
  const cleanRealName = payload.realName.trim().slice(0, BLUEPRINT_LIMITS.realName.max);
  const cleanStaticId = payload.staticId.trim().slice(0, BLUEPRINT_LIMITS.staticId.max);
  const lockKey = normalizeDiscordToLockKey(cleanDiscord);
  const cleanDirections: FamilyDirection[] = Array.from(
    new Set(payload.familyDirections.filter((d): d is FamilyDirection => d === 'crime' || d === 'farm'))
  );

  if (cleanDirections.length === 0) {
    throw new Error('INVALID_DIRECTIONS');
  }

  if (hasLocalSubmissionLock(cleanDiscord)) {
    throw new Error('DUPLICATE_SUBMISSION');
  }

  const applicationId = generateFirestoreId('app');
  const appRef = doc(db, 'applications', applicationId);
  const lockRef = doc(db, 'submission_locks', lockKey);

  const batch = writeBatch(db);
  batch.set(appRef, {
    nickname: cleanNickname,
    realName: cleanRealName,
    staticId: cleanStaticId,
    age: Math.trunc(payload.age),
    hoursInGame: Math.trunc(payload.hoursInGame),
    discord: cleanDiscord,
    familyDirections: cleanDirections,
    lockKey,
    whyUs: payload.whyUs.trim().slice(0, BLUEPRINT_LIMITS.whyUs.max),
    rpExperience: payload.rpExperience.trim().slice(0, BLUEPRINT_LIMITS.rpExperience.max),
    status: 'new',
    adminComment: '',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
    lastStatusChangeAt: serverTimestamp(),
    lastUpdatedByUid: '',
    lastUpdatedByEmail: '',
  });

  batch.set(lockRef, {
    applicationId,
    createdAt: serverTimestamp(),
  });

  try {
    await batch.commit();
    saveLocalSubmissionLock(lockKey);

    void fetch('/api/discord-notify', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      keepalive: true,
      body: JSON.stringify({
        applicationId,
        nickname: cleanNickname,
        realName: cleanRealName,
        staticId: cleanStaticId,
        age: Math.trunc(payload.age),
        hoursInGame: Math.trunc(payload.hoursInGame),
        discord: cleanDiscord,
        familyDirections: cleanDirections,
        rpExperience: payload.rpExperience.trim().slice(0, BLUEPRINT_LIMITS.rpExperience.max),
        whyUs: payload.whyUs.trim().slice(0, BLUEPRINT_LIMITS.whyUs.max),
      }),
    }).catch(() => {
      // Do not fail Firestore application submission if Discord relay is unreachable
    });

    return { applicationId };
  } catch (error) {
    const message = error instanceof Error ? error.message.toLowerCase() : String(error).toLowerCase();
    if (message.includes('permission') || message.includes('already exists')) {
      saveLocalSubmissionLock(lockKey);
      throw new Error('DUPLICATE_SUBMISSION');
    }
    handleFirestoreError(error, OperationType.CREATE, `applications/${applicationId}`);
  }
}

export async function resolveAdminRoleForEmail(
  email: string
): Promise<{ isAuthorized: boolean; role: AdminRole | null; adminDoc: AdminUserRecord | null }> {
  const normalized = email.trim().toLowerCase();
  if (!normalized || !VALID_EMAIL_REGEX.test(normalized)) {
    return { isAuthorized: false, role: null, adminDoc: null };
  }

  const path = `admins/${normalized}`;
  try {
    const snap = await getDoc(doc(db, 'admins', normalized));
    if (snap.exists()) {
      const data = snap.data() as AdminUserRecord;
      if (data.active) {
        return { isAuthorized: true, role: data.role, adminDoc: data };
      }
      if (normalized === BOOTSTRAPPED_SUPER_ADMIN_EMAIL) {
        return { isAuthorized: true, role: 'super_admin', adminDoc: data };
      }
      return { isAuthorized: false, role: null, adminDoc: data };
    }

    if (normalized === BOOTSTRAPPED_SUPER_ADMIN_EMAIL) {
      return {
        isAuthorized: true,
        role: 'super_admin',
        adminDoc: {
          email: normalized,
          displayName: 'Головний адміністратор',
          role: 'super_admin',
          active: true,
          addedByEmail: normalized,
          createdAt: null,
          updatedAt: null,
        },
      };
    }

    return { isAuthorized: false, role: null, adminDoc: null };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function ensureSuperAdminSeedData(email: string, displayName: string): Promise<void> {
  const normalized = email.trim().toLowerCase();
  if (normalized !== BOOTSTRAPPED_SUPER_ADMIN_EMAIL) return;

  try {
    const adminRef = doc(db, 'admins', normalized);
    const adminSnap = await getDoc(adminRef);
    if (!adminSnap.exists()) {
      await setDoc(adminRef, {
        email: normalized,
        displayName: (displayName || 'STAR Founder').slice(0, BLUEPRINT_LIMITS.displayName.max),
        role: 'super_admin',
        active: true,
        addedByEmail: normalized,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    const mediaRef = doc(db, 'media_members', normalized);
    const mediaSnap = await getDoc(mediaRef);
    if (!mediaSnap.exists()) {
      await setDoc(mediaRef, {
        email: normalized,
        displayName: (displayName || 'Kirlo_Star').slice(0, BLUEPRINT_LIMITS.displayName.max),
        active: true,
        addedByEmail: normalized,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    const superRoleRef = doc(db, 'roles', 'super_admin');
    const adminRoleRef = doc(db, 'roles', 'admin');
    const [superSnap, stdSnap] = await Promise.all([getDoc(superRoleRef), getDoc(adminRoleRef)]);

    const batch = writeBatch(db);
    let hasWrites = false;

    if (!superSnap.exists()) {
      batch.set(superRoleRef, {
        code: 'super_admin',
        title: 'SUPER ADMIN',
        description: 'Повний доступ до заявок, видалення спаму, налаштувань рекрутингу та керування ролями адміністрації.',
        canProcessApplications: true,
        canDeleteApplications: true,
        canManageAdmins: true,
        canManageSettings: true,
        updatedAt: serverTimestamp(),
      });
      hasWrites = true;
    }

    if (!stdSnap.exists()) {
      batch.set(adminRoleRef, {
        code: 'admin',
        title: 'Адміністратор',
        description: 'Перегляд заявок, зміна статусів (прийнято / відхилено / переглянуто), внутрішні коментарі та аудит історії.',
        canProcessApplications: true,
        canDeleteApplications: false,
        canManageAdmins: false,
        canManageSettings: false,
        updatedAt: serverTimestamp(),
      });
      hasWrites = true;
    }

    const settingsRef = doc(db, 'settings', 'recruitment');
    const settingsSnap = await getDoc(settingsRef);
    if (!settingsSnap.exists()) {
      batch.set(settingsRef, {
        ...DEFAULT_RECRUITMENT_SETTINGS,
        updatedByEmail: normalized,
        updatedAt: serverTimestamp(),
      });
      hasWrites = true;
    } else {
      const existingSettings = settingsSnap.data() as Partial<RecruitmentSettingsRecord>;
      const url = existingSettings.discordInviteUrl || '';
      if (!url || url.includes('blackfamq') || url.includes('nFWq7eJD8')) {
        batch.set(
          settingsRef,
          {
            ...DEFAULT_RECRUITMENT_SETTINGS,
            ...existingSettings,
            discordInviteUrl: DEFAULT_RECRUITMENT_SETTINGS.discordInviteUrl,
            updatedByEmail: normalized,
            updatedAt: serverTimestamp(),
          },
          { merge: true }
        );
        hasWrites = true;
      }
    }

    if (hasWrites) {
      await batch.commit();
    }
  } catch (error) {
    console.warn('Seed check skipped or failed:', error);
  }
}

export function subscribeApplications(
  onData: (items: ApplicationRecord[]) => void
): Unsubscribe {
  const q = query(collection(db, 'applications'), orderBy('createdAt', 'desc'));
  return onSnapshot(
    q,
    (snapshot) => {
      const records: ApplicationRecord[] = snapshot.docs.map((d) => ({
        id: d.id,
        ...(d.data() as Omit<ApplicationRecord, 'id'>),
      }));
      onData(records);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, 'applications');
    }
  );
}

export function subscribeStatusHistory(
  onData: (items: StatusHistoryRecord[]) => void
): Unsubscribe {
  const q = query(collection(db, 'status_history'), orderBy('changedAt', 'desc'));
  return onSnapshot(
    q,
    (snapshot) => {
      const records: StatusHistoryRecord[] = snapshot.docs.map((d) => ({
        id: d.id,
        ...(d.data() as Omit<StatusHistoryRecord, 'id'>),
      }));
      onData(records);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, 'status_history');
    }
  );
}

export function subscribeAdmins(onData: (items: AdminUserRecord[]) => void): Unsubscribe {
  const q = query(collection(db, 'admins'), orderBy('createdAt', 'asc'));
  return onSnapshot(
    q,
    (snapshot) => {
      onData(snapshot.docs.map((d) => d.data() as AdminUserRecord));
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, 'admins');
    }
  );
}

export function subscribeRoles(onData: (items: RoleDefinitionRecord[]) => void): Unsubscribe {
  return onSnapshot(
    collection(db, 'roles'),
    (snapshot) => {
      onData(snapshot.docs.map((d) => d.data() as RoleDefinitionRecord));
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, 'roles');
    }
  );
}

export function subscribeRecruitmentSettings(
  onData: (settings: RecruitmentSettingsRecord) => void
): Unsubscribe {
  return onSnapshot(
    doc(db, 'settings', 'recruitment'),
    (snap) => {
      if (snap.exists()) {
        onData(snap.data() as RecruitmentSettingsRecord);
      } else {
        onData(DEFAULT_RECRUITMENT_SETTINGS);
      }
    },
    (error) => {
      handleFirestoreError(error, OperationType.GET, 'settings/recruitment');
    }
  );
}

export async function updateApplicationStatus(params: {
  application: ApplicationRecord;
  newStatus: ApplicationStatus;
  adminComment?: string;
  actorUid: string;
  actorEmail: string;
}): Promise<void> {
  const { application, newStatus, adminComment, actorUid, actorEmail } = params;
  const appRef = doc(db, 'applications', application.id);
  const historyId = generateFirestoreId('hist');
  const historyRef = doc(db, 'status_history', historyId);

  const normalizedEmail = actorEmail.trim().toLowerCase();
  const batch = writeBatch(db);

  const updateFields: Record<string, unknown> = {
    status: newStatus,
    updatedAt: serverTimestamp(),
    lastStatusChangeAt: serverTimestamp(),
    lastUpdatedByUid: actorUid,
    lastUpdatedByEmail: normalizedEmail,
  };

  const nextComment =
    typeof adminComment === 'string'
      ? adminComment.trim().slice(0, BLUEPRINT_LIMITS.adminComment.max)
      : application.adminComment;

  if (typeof adminComment === 'string' && nextComment !== application.adminComment) {
    updateFields.adminComment = nextComment;
  }

  batch.update(appRef, updateFields);
  batch.set(historyRef, {
    applicationId: application.id,
    applicantNickname: application.nickname,
    applicantDiscord: application.discord,
    action: 'status_change',
    previousStatus: application.status,
    newStatus,
    commentSnapshot: nextComment,
    changedByUid: actorUid,
    changedByEmail: normalizedEmail,
    changedAt: serverTimestamp(),
  });

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `applications/${application.id}`);
  }
}

export async function saveApplicationComment(params: {
  application: ApplicationRecord;
  adminComment: string;
  actorUid: string;
  actorEmail: string;
}): Promise<void> {
  const { application, adminComment, actorUid, actorEmail } = params;
  const trimmed = adminComment.trim().slice(0, BLUEPRINT_LIMITS.adminComment.max);
  const normalizedEmail = actorEmail.trim().toLowerCase();

  const appRef = doc(db, 'applications', application.id);
  const historyId = generateFirestoreId('hist');
  const historyRef = doc(db, 'status_history', historyId);

  const batch = writeBatch(db);
  batch.update(appRef, {
    adminComment: trimmed,
    updatedAt: serverTimestamp(),
    lastUpdatedByUid: actorUid,
    lastUpdatedByEmail: normalizedEmail,
  });

  batch.set(historyRef, {
    applicationId: application.id,
    applicantNickname: application.nickname,
    applicantDiscord: application.discord,
    action: 'comment_update',
    previousStatus: application.status,
    newStatus: application.status,
    commentSnapshot: trimmed,
    changedByUid: actorUid,
    changedByEmail: normalizedEmail,
    changedAt: serverTimestamp(),
  });

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `applications/${application.id}`);
  }
}

export async function deleteSpamApplication(params: {
  application: ApplicationRecord;
  actorUid: string;
  actorEmail: string;
}): Promise<void> {
  const { application, actorUid, actorEmail } = params;
  const normalizedEmail = actorEmail.trim().toLowerCase();

  const appRef = doc(db, 'applications', application.id);
  const lockRef = doc(db, 'submission_locks', application.lockKey);
  const historyId = generateFirestoreId('hist');
  const historyRef = doc(db, 'status_history', historyId);

  const batch = writeBatch(db);
  batch.delete(appRef);
  batch.delete(lockRef);
  batch.set(historyRef, {
    applicationId: application.id,
    applicantNickname: application.nickname,
    applicantDiscord: application.discord,
    action: 'deleted',
    previousStatus: application.status,
    newStatus: 'deleted',
    commentSnapshot: application.adminComment,
    changedByUid: actorUid,
    changedByEmail: normalizedEmail,
    changedAt: serverTimestamp(),
  });

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `applications/${application.id}`);
  }
}

export async function upsertAdminUser(params: {
  email: string;
  displayName: string;
  role: AdminRole;
  active: boolean;
  actorEmail: string;
  isNew: boolean;
}): Promise<void> {
  const normalized = params.email.trim().toLowerCase();
  if (!VALID_EMAIL_REGEX.test(normalized)) {
    throw new Error('INVALID_EMAIL');
  }

  const ref = doc(db, 'admins', normalized);
  try {
    if (params.isNew) {
      await setDoc(ref, {
        email: normalized,
        displayName: params.displayName.trim().slice(0, BLUEPRINT_LIMITS.displayName.max),
        role: params.role,
        active: params.active,
        addedByEmail: params.actorEmail.trim().toLowerCase(),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      const batch = writeBatch(db);
      batch.update(ref, {
        displayName: params.displayName.trim().slice(0, BLUEPRINT_LIMITS.displayName.max),
        role: params.role,
        active: params.active,
        updatedAt: serverTimestamp(),
      });
      await batch.commit();
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `admins/${normalized}`);
  }
}

export async function updateAdminNickname(params: {
  email: string;
  displayName: string;
}): Promise<void> {
  const normalized = params.email.trim().toLowerCase();
  const cleanName = params.displayName.trim().slice(0, BLUEPRINT_LIMITS.displayName.max);
  if (!VALID_EMAIL_REGEX.test(normalized)) {
    throw new Error('INVALID_EMAIL');
  }
  if (cleanName.length < BLUEPRINT_LIMITS.displayName.min) {
    throw new Error('INVALID_DISPLAY_NAME');
  }

  const ref = doc(db, 'admins', normalized);
  try {
    const batch = writeBatch(db);
    batch.update(ref, {
      displayName: cleanName,
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `admins/${normalized}`);
  }
}

export async function removeAdminUser(email: string): Promise<void> {
  const normalized = email.trim().toLowerCase();
  if (normalized === BOOTSTRAPPED_SUPER_ADMIN_EMAIL) {
    throw new Error('CANNOT_REMOVE_FOUNDER');
  }
  try {
    await deleteDoc(doc(db, 'admins', normalized));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `admins/${normalized}`);
  }
}

export async function saveRecruitmentSettings(params: {
  recruitmentOpen: boolean;
  minHoursRequired: number;
  minAgeRequired: number;
  discordInviteUrl: string;
  announcement: string;
  actorEmail: string;
}): Promise<void> {
  const ref = doc(db, 'settings', 'recruitment');
  try {
    await setDoc(ref, {
      recruitmentOpen: params.recruitmentOpen,
      minHoursRequired: Math.max(0, Math.min(10000, Math.trunc(params.minHoursRequired))),
      minAgeRequired: Math.max(0, Math.min(99, Math.trunc(params.minAgeRequired))),
      discordInviteUrl: params.discordInviteUrl.trim().slice(0, BLUEPRINT_LIMITS.discordInviteUrl.max),
      announcement: params.announcement.trim().slice(0, BLUEPRINT_LIMITS.announcement.max),
      updatedByEmail: params.actorEmail.trim().toLowerCase(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'settings/recruitment');
  }
}

export async function fetchDiscordWebhookStatus(): Promise<{
  configured: boolean;
  invalidFormat: boolean;
  mediaConfigured: boolean;
  mediaInvalidFormat: boolean;
  devlogConfigured: boolean;
  devlogInvalidFormat: boolean;
  devlogVersion: string | null;
  devlogLastSentVersion: string | null;
  devlogLastSentAt: string | null;
}> {
  const token = await auth.currentUser?.getIdToken();
  if (!token) {
    throw new Error('UNAUTHENTICATED');
  }
  const resp = await fetch('/api/discord-status', {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!resp.ok) {
    throw new Error('STATUS_FAILED');
  }
  const data = (await resp.json()) as {
    configured?: boolean;
    invalidFormat?: boolean;
    mediaConfigured?: boolean;
    mediaInvalidFormat?: boolean;
    devlogConfigured?: boolean;
    devlogInvalidFormat?: boolean;
    devlogVersion?: string | null;
    devlogLastSentVersion?: string | null;
    devlogLastSentAt?: string | null;
  };
  return {
    configured: Boolean(data.configured),
    invalidFormat: Boolean(data.invalidFormat),
    mediaConfigured: Boolean(data.mediaConfigured),
    mediaInvalidFormat: Boolean(data.mediaInvalidFormat),
    devlogConfigured: Boolean(data.devlogConfigured),
    devlogInvalidFormat: Boolean(data.devlogInvalidFormat),
    devlogVersion: typeof data.devlogVersion === 'string' ? data.devlogVersion : null,
    devlogLastSentVersion:
      typeof data.devlogLastSentVersion === 'string' ? data.devlogLastSentVersion : null,
    devlogLastSentAt: typeof data.devlogLastSentAt === 'string' ? data.devlogLastSentAt : null,
  };
}

export async function sendDiscordTestNotification(): Promise<void> {
  const token = await auth.currentUser?.getIdToken();
  if (!token) {
    throw new Error('UNAUTHENTICATED');
  }
  const resp = await fetch('/api/discord-test', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({}),
  });
  if (!resp.ok) {
    const err = (await resp.json().catch(() => ({}))) as { error?: string };
    throw new Error(err.error || 'DISCORD_TEST_FAILED');
  }
}

export async function sendDiscordMediaTestNotification(): Promise<void> {
  const token = await auth.currentUser?.getIdToken();
  if (!token) {
    throw new Error('UNAUTHENTICATED');
  }
  const resp = await fetch('/api/discord-media-test', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({}),
  });
  if (!resp.ok) {
    const err = (await resp.json().catch(() => ({}))) as { error?: string };
    throw new Error(err.error || 'DISCORD_MEDIA_TEST_FAILED');
  }
}

export async function sendDiscordDevLogTestNotification(): Promise<void> {
  const token = await auth.currentUser?.getIdToken();
  if (!token) {
    throw new Error('UNAUTHENTICATED');
  }
  const resp = await fetch('/api/discord-devlog-test', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({}),
  });
  if (!resp.ok) {
    const err = (await resp.json().catch(() => ({}))) as { error?: string };
    throw new Error(err.error || 'DISCORD_DEVLOG_TEST_FAILED');
  }
}

export async function resolveMediaAccessForEmail(email: string): Promise<{
  canPost: boolean;
  isAdmin: boolean;
  mediaMember: MediaMemberRecord | null;
}> {
  const normalized = email.trim().toLowerCase();
  if (!normalized || !VALID_EMAIL_REGEX.test(normalized)) {
    return { canPost: false, isAdmin: false, mediaMember: null };
  }

  let isAdmin = normalized === BOOTSTRAPPED_SUPER_ADMIN_EMAIL;
  if (!isAdmin) {
    try {
      const adminCheck = await resolveAdminRoleForEmail(normalized);
      isAdmin = adminCheck.isAuthorized;
    } catch {
      isAdmin = false;
    }
  }

  const path = `media_members/${normalized}`;
  try {
    const snap = await getDoc(doc(db, 'media_members', normalized));
    const mediaMember = snap.exists() ? (snap.data() as MediaMemberRecord) : null;
    const isMediaActive = Boolean(mediaMember?.active) || normalized === BOOTSTRAPPED_SUPER_ADMIN_EMAIL;
    return {
      canPost: isAdmin || isMediaActive,
      isAdmin,
      mediaMember,
    };
  } catch (error) {
    if (isAdmin || normalized === BOOTSTRAPPED_SUPER_ADMIN_EMAIL) {
      return { canPost: true, isAdmin: true, mediaMember: null };
    }
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export function subscribeMediaMembers(onData: (items: MediaMemberRecord[]) => void): Unsubscribe {
  const q = query(collection(db, 'media_members'), orderBy('createdAt', 'desc'));
  return onSnapshot(
    q,
    (snapshot) => {
      onData(snapshot.docs.map((d) => d.data() as MediaMemberRecord));
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, 'media_members');
    }
  );
}

export async function upsertMediaMember(params: {
  email: string;
  displayName: string;
  active: boolean;
  actorEmail: string;
  isNew: boolean;
}): Promise<void> {
  const normalized = params.email.trim().toLowerCase();
  if (!VALID_EMAIL_REGEX.test(normalized)) {
    throw new Error('INVALID_EMAIL');
  }

  const ref = doc(db, 'media_members', normalized);
  try {
    if (params.isNew) {
      await setDoc(ref, {
        email: normalized,
        displayName: params.displayName.trim().slice(0, BLUEPRINT_LIMITS.displayName.max),
        active: params.active,
        addedByEmail: params.actorEmail.trim().toLowerCase(),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      const batch = writeBatch(db);
      batch.update(ref, {
        displayName: params.displayName.trim().slice(0, BLUEPRINT_LIMITS.displayName.max),
        active: params.active,
        updatedAt: serverTimestamp(),
      });
      await batch.commit();
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `media_members/${normalized}`);
  }
}

export async function removeMediaMember(email: string): Promise<void> {
  const normalized = email.trim().toLowerCase();
  try {
    await deleteDoc(doc(db, 'media_members', normalized));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `media_members/${normalized}`);
  }
}

export function subscribeMediaStreams(onData: (items: MediaStreamRecord[]) => void): Unsubscribe {
  const q = query(collection(db, 'media_streams'), orderBy('createdAt', 'desc'));
  return onSnapshot(
    q,
    (snapshot) => {
      const records: MediaStreamRecord[] = snapshot.docs.map((d) => ({
        id: d.id,
        ...(d.data() as Omit<MediaStreamRecord, 'id'>),
      }));
      onData(records);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, 'media_streams');
    }
  );
}

export async function createMediaStream(params: {
  authorUid: string;
  streamerName: string;
  platform: StreamPlatform;
  title: string;
  streamUrl: string;
  description: string;
  promoCode?: string;
  contentType?: 'stream' | 'video';
}): Promise<{ streamId: string; discordDelivered: boolean }> {
  const streamId = generateFirestoreId('strm');
  const ref = doc(db, 'media_streams', streamId);
  const cleanStreamer = params.streamerName.trim().slice(0, BLUEPRINT_LIMITS.streamerName.max);
  const cleanTitle = params.title.trim().slice(0, BLUEPRINT_LIMITS.streamTitle.max);
  const cleanUrl = params.streamUrl.trim().slice(0, BLUEPRINT_LIMITS.streamUrl.max);
  const cleanDesc = params.description.trim().slice(0, BLUEPRINT_LIMITS.streamDescription.max);
  const cleanPromo = (params.promoCode || '').trim().slice(0, BLUEPRINT_LIMITS.promoCode.max);

  try {
    await setDoc(ref, {
      authorUid: params.authorUid,
      streamerName: cleanStreamer,
      platform: params.platform,
      title: cleanTitle,
      streamUrl: cleanUrl,
      description: cleanDesc,
      promoCode: cleanPromo,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    let discordDelivered = false;
    try {
      const token = await auth.currentUser?.getIdToken();
      if (token) {
        const resp = await fetch('/api/discord-media-notify', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          keepalive: true,
          body: JSON.stringify({
            streamId,
            streamerName: cleanStreamer,
            platform: params.platform,
            title: cleanTitle,
            streamUrl: cleanUrl,
            description: cleanDesc,
            promoCode: cleanPromo,
            contentType: params.contentType,
          }),
        });
        if (resp.ok) {
          const data = (await resp.json().catch(() => ({}))) as { delivered?: boolean };
          discordDelivered = Boolean(data.delivered);
        }
      }
    } catch {
      // Do not fail Firestore stream creation if Discord webhook relay is unreachable
    }

    return { streamId, discordDelivered };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `media_streams/${streamId}`);
  }
}

export async function deleteMediaStream(streamId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'media_streams', streamId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `media_streams/${streamId}`);
  }
}

export function subscribePromoCodes(onData: (items: PromoCodeRecord[]) => void): Unsubscribe {
  const q = query(collection(db, 'promo_codes'), orderBy('createdAt', 'desc'));
  return onSnapshot(
    q,
    (snapshot) => {
      const records: PromoCodeRecord[] = snapshot.docs.map((d) => ({
        id: d.id,
        ...(d.data() as Omit<PromoCodeRecord, 'id'>),
      }));
      onData(records);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, 'promo_codes');
    }
  );
}

export async function createPromoCode(params: {
  authorUid: string;
  code: string;
  ownerName: string;
  bonusText: string;
  source: PromoCodeSource;
}): Promise<string> {
  const promoId = generateFirestoreId('promo');
  const ref = doc(db, 'promo_codes', promoId);
  const cleanCode = params.code.trim().slice(0, BLUEPRINT_LIMITS.promoCode.max);
  const cleanOwner = params.ownerName.trim().slice(0, BLUEPRINT_LIMITS.streamerName.max);
  const cleanBonus = params.bonusText.trim().slice(0, BLUEPRINT_LIMITS.promoBonusText.max);

  try {
    await setDoc(ref, {
      authorUid: params.authorUid,
      code: cleanCode,
      ownerName: cleanOwner,
      bonusText: cleanBonus,
      source: params.source,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return promoId;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `promo_codes/${promoId}`);
  }
}

export async function updatePromoCode(params: {
  promoId: string;
  code: string;
  ownerName: string;
  bonusText: string;
}): Promise<void> {
  const ref = doc(db, 'promo_codes', params.promoId);
  const cleanCode = params.code.trim().slice(0, BLUEPRINT_LIMITS.promoCode.max);
  const cleanOwner = params.ownerName.trim().slice(0, BLUEPRINT_LIMITS.streamerName.max);
  const cleanBonus = params.bonusText.trim().slice(0, BLUEPRINT_LIMITS.promoBonusText.max);

  try {
    const batch = writeBatch(db);
    batch.update(ref, {
      code: cleanCode,
      ownerName: cleanOwner,
      bonusText: cleanBonus,
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `promo_codes/${params.promoId}`);
  }
}

export async function deletePromoCode(promoId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'promo_codes', promoId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `promo_codes/${promoId}`);
  }
}

export function subscribeTrackedStreamers(
  onData: (items: TrackedStreamerRecord[]) => void
): Unsubscribe {
  const q = query(collection(db, 'tracked_streamers'), orderBy('createdAt', 'desc'));
  return onSnapshot(
    q,
    (snapshot) => {
      const records: TrackedStreamerRecord[] = snapshot.docs.map((d) => ({
        id: d.id,
        ...(d.data() as Omit<TrackedStreamerRecord, 'id'>),
      }));
      onData(records);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, 'tracked_streamers');
    }
  );
}

export async function createTrackedStreamer(params: {
  platform: TrackedPlatform;
  handle: string;
  displayName: string;
  promoCode?: string;
  addedByUid: string;
}): Promise<string> {
  const streamerId = generateFirestoreId('str');
  const ref = doc(db, 'tracked_streamers', streamerId);
  const cleanHandle = params.handle.trim().slice(0, BLUEPRINT_LIMITS.trackedStreamerHandle.max);
  const cleanDisplayName = params.displayName
    .trim()
    .slice(0, BLUEPRINT_LIMITS.trackedStreamerDisplayName.max);
  const cleanPromo = (params.promoCode || '').trim().slice(0, BLUEPRINT_LIMITS.promoCode.max);

  try {
    await setDoc(ref, {
      platform: params.platform,
      handle: cleanHandle,
      displayName: cleanDisplayName,
      promoCode: cleanPromo,
      active: true,
      addedByUid: params.addedByUid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return streamerId;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `tracked_streamers/${streamerId}`);
  }
}

export async function updateTrackedStreamer(params: {
  streamerId: string;
  platform: TrackedPlatform;
  handle: string;
  displayName: string;
  promoCode: string;
  active: boolean;
}): Promise<void> {
  const ref = doc(db, 'tracked_streamers', params.streamerId);
  try {
    const batch = writeBatch(db);
    batch.update(ref, {
      platform: params.platform,
      handle: params.handle.trim().slice(0, BLUEPRINT_LIMITS.trackedStreamerHandle.max),
      displayName: params.displayName
        .trim()
        .slice(0, BLUEPRINT_LIMITS.trackedStreamerDisplayName.max),
      promoCode: params.promoCode.trim().slice(0, BLUEPRINT_LIMITS.promoCode.max),
      active: params.active,
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `tracked_streamers/${params.streamerId}`);
  }
}

export async function deleteTrackedStreamer(streamerId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'tracked_streamers', streamerId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `tracked_streamers/${streamerId}`);
  }
}

export interface TrackedStreamersMonitorSnapshot {
  monitorActive: boolean;
  pollIntervalSec: number;
  lastPollAt: string | null;
  webhookConfigured: boolean;
  twitchApiConfigured: boolean;
  statuses: TrackedStreamerRuntimeStatus[];
  checkedCount?: number;
  notifiedCount?: number;
}

export async function fetchTrackedStreamersStatus(): Promise<TrackedStreamersMonitorSnapshot | null> {
  try {
    const resp = await fetch('/api/tracked-streamers/status');
    if (!resp.ok) return null;
    const data = (await resp.json()) as TrackedStreamersMonitorSnapshot & { ok?: boolean };
    if (!data.ok) return null;
    return {
      monitorActive: Boolean(data.monitorActive),
      pollIntervalSec: Number(data.pollIntervalSec) || 120,
      lastPollAt: data.lastPollAt || null,
      webhookConfigured: Boolean(data.webhookConfigured),
      twitchApiConfigured: Boolean(data.twitchApiConfigured),
      statuses: Array.isArray(data.statuses) ? data.statuses : [],
    };
  } catch {
    return null;
  }
}

export async function triggerTrackedStreamersCheckNow(): Promise<TrackedStreamersMonitorSnapshot> {
  const token = await auth.currentUser?.getIdToken();
  if (!token) {
    throw new Error('UNAUTHORIZED');
  }
  const resp = await fetch('/api/tracked-streamers/check-now', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
    },
  });
  if (!resp.ok) {
    throw new Error(`CHECK_FAILED_${resp.status}`);
  }
  const data = (await resp.json()) as TrackedStreamersMonitorSnapshot & { ok?: boolean };
  return {
    monitorActive: Boolean(data.monitorActive),
    pollIntervalSec: Number(data.pollIntervalSec) || 120,
    lastPollAt: data.lastPollAt || null,
    webhookConfigured: Boolean(data.webhookConfigured),
    twitchApiConfigured: Boolean(data.twitchApiConfigured),
    statuses: Array.isArray(data.statuses) ? data.statuses : [],
    checkedCount: typeof data.checkedCount === 'number' ? data.checkedCount : 0,
    notifiedCount: typeof data.notifiedCount === 'number' ? data.notifiedCount : 0,
  };
}

export async function sendTrackedStreamerTestAnnouncement(params: {
  platform: TrackedPlatform;
  handle: string;
  displayName: string;
  promoCode?: string;
}): Promise<void> {
  const token = await auth.currentUser?.getIdToken();
  if (!token) {
    throw new Error('UNAUTHORIZED');
  }
  const resp = await fetch('/api/tracked-streamers/test-announce', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(params),
  });
  if (!resp.ok) {
    const errBody = (await resp.json().catch(() => ({}))) as { error?: string };
    throw new Error(errBody.error || `TEST_FAILED_${resp.status}`);
  }
}
