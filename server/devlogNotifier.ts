import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');
const DEVLOG_CONFIG_PATH = path.join(ROOT_DIR, 'devlog.config.json');
const DEVLOG_STATE_DIR = path.join(ROOT_DIR, '.data');
const DEVLOG_STATE_PATH = path.join(DEVLOG_STATE_DIR, 'devlog-state.json');
const FIREBASE_CONFIG_PATH = path.join(ROOT_DIR, 'firebase-applet-config.json');

export const DISCORD_WEBHOOK_REGEX =
  /^https:\/\/(?:(?:canary|ptb)\.)?discord(?:app)?\.com\/api\/webhooks\/\d{16,22}\/[A-Za-z0-9_-]{30,120}(?:\?.*)?$/;

export interface DevLogConfig {
  version: string;
  siteName: string;
  siteUrl: string;
  intro: string;
  closing: string;
  changes: string[];
}

export interface DevLogState {
  lastSentHash: string;
  lastSentVersion: string;
  lastSentAt: string;
  lastSource: string;
}

export interface DevLogSyncResult {
  configured: boolean;
  invalidFormat: boolean;
  sent: boolean;
  reason:
    | 'SENT'
    | 'TEST_SENT'
    | 'ALREADY_SENT'
    | 'WEBHOOK_NOT_CONFIGURED'
    | 'INVALID_CONFIG'
    | 'NETWORK_ERROR';
  version: string | null;
  hash: string | null;
  lastSentVersion: string | null;
  lastSentAt: string | null;
}

let inFlightSync: Promise<DevLogSyncResult> | null = null;

export function getValidatedDevLogWebhookUrl(): string | null {
  const raw = (process.env.DISCORD_DEVLOG_WEBHOOK_URL || '').trim();
  if (!raw) return null;
  if (!DISCORD_WEBHOOK_REGEX.test(raw)) return null;
  return raw;
}

const DEFAULT_PUBLIC_SITE_URL = 'https://star-famq.ai.studio/star-famq';

export function isDevWorkspaceEnvironment(): boolean {
  const appUrl = (process.env.APP_URL || '').trim().toLowerCase();
  const kService = (process.env.K_SERVICE || '').trim().toLowerCase();
  return appUrl.includes('ais-dev-') || kService.startsWith('ais-dev-');
}

function normalizeHttpUrl(rawUrl: string): string | null {
  const raw = rawUrl.trim();
  if (!raw || raw === 'MY_APP_URL') return null;
  try {
    const parsed = new URL(raw);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
      return null;
    }
    if (parsed.hostname.toLowerCase().includes('ais-dev-')) {
      return null;
    }
    return parsed.toString().replace(/\/+$/, '');
  } catch {
    return null;
  }
}

function resolvePublicSiteUrl(configSiteUrl?: string): string {
  return (
    normalizeHttpUrl(process.env.PUBLIC_SITE_URL || '') ||
    normalizeHttpUrl(configSiteUrl || '') ||
    DEFAULT_PUBLIC_SITE_URL
  );
}

export function loadDevLogConfig(): (DevLogConfig & { hash: string }) | null {
  try {
    if (!fs.existsSync(DEVLOG_CONFIG_PATH)) return null;
    const raw = fs.readFileSync(DEVLOG_CONFIG_PATH, 'utf8');
    const parsed = JSON.parse(raw) as Partial<DevLogConfig>;
    const version = typeof parsed.version === 'string' ? parsed.version.trim() : '';
    const siteName =
      typeof parsed.siteName === 'string' && parsed.siteName.trim()
        ? parsed.siteName.trim()
        : 'STAR FamQ';
    const siteUrl = resolvePublicSiteUrl(
      typeof parsed.siteUrl === 'string' ? parsed.siteUrl : ''
    );
    const intro =
      typeof parsed.intro === 'string' && parsed.intro.trim()
        ? parsed.intro.trim()
        : 'Вітаємо, друзі! На сайті STAR FamQ вийшло чергове оновлення.';
    const closing =
      typeof parsed.closing === 'string' && parsed.closing.trim()
        ? parsed.closing.trim()
        : 'Дякуємо, що ви з нами · Сім’я STAR FamQ ✨';
    const changes = Array.isArray(parsed.changes)
      ? parsed.changes
          .filter((item): item is string => typeof item === 'string')
          .map((item) => item.trim())
          .filter(Boolean)
      : [];

    if (!version || changes.length === 0) {
      return null;
    }

    const hash = crypto
      .createHash('sha256')
      .update(JSON.stringify({ version, siteName, siteUrl, intro, closing, changes }))
      .digest('hex')
      .slice(0, 16);

    return { version, siteName, siteUrl, intro, closing, changes, hash };
  } catch {
    return null;
  }
}

function readLocalDevLogState(): DevLogState | null {
  try {
    if (!fs.existsSync(DEVLOG_STATE_PATH)) return null;
    const raw = fs.readFileSync(DEVLOG_STATE_PATH, 'utf8');
    const parsed = JSON.parse(raw) as Partial<DevLogState>;
    if (!parsed.lastSentHash || !parsed.lastSentVersion || !parsed.lastSentAt) {
      return null;
    }
    return {
      lastSentHash: parsed.lastSentHash,
      lastSentVersion: parsed.lastSentVersion,
      lastSentAt: parsed.lastSentAt,
      lastSource: parsed.lastSource || 'local',
    };
  } catch {
    return null;
  }
}

function writeLocalDevLogState(state: DevLogState): void {
  try {
    if (!fs.existsSync(DEVLOG_STATE_DIR)) {
      fs.mkdirSync(DEVLOG_STATE_DIR, { recursive: true });
    }
    fs.writeFileSync(DEVLOG_STATE_PATH, JSON.stringify(state, null, 2), 'utf8');
  } catch {
    // Silent fallback: read-only or ephemeral filesystem must never crash build/server
  }
}

function loadFirebaseAppletInfo(): { projectId: string; firestoreDatabaseId: string } | null {
  try {
    if (!fs.existsSync(FIREBASE_CONFIG_PATH)) return null;
    const raw = fs.readFileSync(FIREBASE_CONFIG_PATH, 'utf8');
    const parsed = JSON.parse(raw) as { projectId?: string; firestoreDatabaseId?: string };
    if (!parsed.projectId || !parsed.firestoreDatabaseId) return null;
    return {
      projectId: parsed.projectId,
      firestoreDatabaseId: parsed.firestoreDatabaseId,
    };
  } catch {
    return null;
  }
}

async function fetchCloudRunAccessToken(): Promise<string | null> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 700);
  try {
    const resp = await fetch(
      'http://metadata.google.internal/computeMetadata/v1/instance/service-accounts/default/token',
      {
        headers: { 'Metadata-Flavor': 'Google' },
        signal: controller.signal,
      }
    );
    if (!resp.ok) return null;
    const data = (await resp.json()) as { access_token?: string };
    return typeof data.access_token === 'string' ? data.access_token : null;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

async function readRemoteFirestoreDevLogState(): Promise<DevLogState | null> {
  try {
    const fb = loadFirebaseAppletInfo();
    if (!fb) return null;
    const token = await fetchCloudRunAccessToken();
    if (!token) return null;

    const url = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(
      fb.projectId
    )}/databases/${encodeURIComponent(
      fb.firestoreDatabaseId
    )}/documents/settings/devlog_state`;

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 2000);
    try {
      const resp = await fetch(url, {
        headers: { Authorization: `Bearer ${token}` },
        signal: controller.signal,
      });
      if (!resp.ok) return null;
      const doc = (await resp.json()) as {
        fields?: {
          lastSentHash?: { stringValue?: string };
          lastSentVersion?: { stringValue?: string };
          lastSentAt?: { stringValue?: string };
          lastSource?: { stringValue?: string };
        };
      };
      const hash = doc.fields?.lastSentHash?.stringValue;
      const version = doc.fields?.lastSentVersion?.stringValue;
      const sentAt = doc.fields?.lastSentAt?.stringValue;
      if (!hash || !version || !sentAt) return null;
      return {
        lastSentHash: hash,
        lastSentVersion: version,
        lastSentAt: sentAt,
        lastSource: doc.fields?.lastSource?.stringValue || 'firestore',
      };
    } finally {
      clearTimeout(timer);
    }
  } catch {
    return null;
  }
}

async function writeRemoteFirestoreDevLogState(state: DevLogState): Promise<void> {
  try {
    const fb = loadFirebaseAppletInfo();
    if (!fb) return;
    const token = await fetchCloudRunAccessToken();
    if (!token) return;

    const url = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(
      fb.projectId
    )}/databases/${encodeURIComponent(
      fb.firestoreDatabaseId
    )}/documents/settings/devlog_state`;

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 2500);
    try {
      await fetch(url, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          fields: {
            lastSentHash: { stringValue: state.lastSentHash },
            lastSentVersion: { stringValue: state.lastSentVersion },
            lastSentAt: { stringValue: state.lastSentAt },
            lastSource: { stringValue: state.lastSource },
          },
        }),
        signal: controller.signal,
      });
    } finally {
      clearTimeout(timer);
    }
  } catch {
    // Silent fallback
  }
}

function formatKyivDateTime(date: Date): string {
  try {
    return (
      new Intl.DateTimeFormat('uk-UA', {
        timeZone: 'Europe/Kyiv',
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      }).format(date) + ' (Київ)'
    );
  } catch {
    return date.toISOString();
  }
}

function buildDevLogEmbedPayload(
  config: DevLogConfig & { hash: string },
  options: { isTest?: boolean; testerName?: string } = {}
): Record<string, unknown> {
  const now = new Date();
  const formattedTime = formatKyivDateTime(now);
  const siteUrl = config.siteUrl;

  const bulletLines = config.changes.map((line) => `• ${line}`).join('\n');
  const fullDescription = `${config.intro}\n\n**Що оновлено:**\n${bulletLines}`;
  const clampedDescription =
    fullDescription.length <= 3900
      ? fullDescription
      : `${fullDescription.slice(0, 3897)}...`;

  const fields: Array<{ name: string; value: string; inline?: boolean }> = [
    { name: 'Версія релізу', value: `\`v${config.version}\``, inline: true },
    { name: 'Дата та час', value: formattedTime, inline: true },
  ];

  if (siteUrl) {
    fields.push({
      name: 'Посилання на сайт',
      value: `[Відкрити сайт ${config.siteName}](${siteUrl})`,
      inline: false,
    });
  }

  const footerText = options.isTest
    ? `Тестовий Dev log (${options.testerName || 'Адміністратор'}) · Дякуємо, що ви з нами · ${config.siteName} ✨`
    : config.closing;

  const embed: Record<string, unknown> = {
    title: options.isTest
      ? 'Dev log website — STAR FamQ ✨ (Тест)'
      : 'Dev log website — STAR FamQ ✨',
    description: clampedDescription,
    color: 0xf5b971,
    fields,
    footer: { text: footerText },
    timestamp: now.toISOString(),
  };

  if (siteUrl) {
    embed.url = siteUrl;
  }

  return {
    username: 'STAR FamQ · Dev log',
    allowed_mentions: { parse: [] },
    embeds: [embed],
  };
}

async function postDevLogToDiscord(
  webhookUrl: string,
  payload: Record<string, unknown>
): Promise<boolean> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 7000);
  try {
    const resp = await fetch(webhookUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
      signal: controller.signal,
    });
    return resp.ok;
  } catch {
    return false;
  } finally {
    clearTimeout(timer);
  }
}

export function getDevLogStatusSnapshot(): {
  configured: boolean;
  invalidFormat: boolean;
  version: string | null;
  lastSentVersion: string | null;
  lastSentAt: string | null;
} {
  const raw = (process.env.DISCORD_DEVLOG_WEBHOOK_URL || '').trim();
  const configured = Boolean(getValidatedDevLogWebhookUrl());
  const config = loadDevLogConfig();
  const localState = readLocalDevLogState();

  return {
    configured,
    invalidFormat: Boolean(raw) && !configured,
    version: config?.version ?? null,
    lastSentVersion: localState?.lastSentVersion ?? null,
    lastSentAt: localState?.lastSentAt ?? null,
  };
}

async function runSyncDevLogNotification(options: {
  source: string;
  forceTest?: boolean;
  testerName?: string;
}): Promise<DevLogSyncResult> {
  const raw = (process.env.DISCORD_DEVLOG_WEBHOOK_URL || '').trim();
  const webhookUrl = getValidatedDevLogWebhookUrl();
  const config = loadDevLogConfig();
  const localState = readLocalDevLogState();

  if (!config) {
    return {
      configured: Boolean(webhookUrl),
      invalidFormat: Boolean(raw) && !webhookUrl,
      sent: false,
      reason: 'INVALID_CONFIG',
      version: null,
      hash: null,
      lastSentVersion: localState?.lastSentVersion ?? null,
      lastSentAt: localState?.lastSentAt ?? null,
    };
  }

  if (!webhookUrl) {
    return {
      configured: false,
      invalidFormat: Boolean(raw),
      sent: false,
      reason: 'WEBHOOK_NOT_CONFIGURED',
      version: config.version,
      hash: config.hash,
      lastSentVersion: localState?.lastSentVersion ?? null,
      lastSentAt: localState?.lastSentAt ?? null,
    };
  }

  if (options.forceTest) {
    const payload = buildDevLogEmbedPayload(config, {
      isTest: true,
      testerName: options.testerName,
    });
    const delivered = await postDevLogToDiscord(webhookUrl, payload);
    return {
      configured: true,
      invalidFormat: false,
      sent: delivered,
      reason: delivered ? 'TEST_SENT' : 'NETWORK_ERROR',
      version: config.version,
      hash: config.hash,
      lastSentVersion: localState?.lastSentVersion ?? null,
      lastSentAt: localState?.lastSentAt ?? null,
    };
  }

  if (localState?.lastSentHash === config.hash) {
    return {
      configured: true,
      invalidFormat: false,
      sent: false,
      reason: 'ALREADY_SENT',
      version: config.version,
      hash: config.hash,
      lastSentVersion: localState.lastSentVersion,
      lastSentAt: localState.lastSentAt,
    };
  }

  const remoteState = await readRemoteFirestoreDevLogState();
  if (remoteState?.lastSentHash === config.hash) {
    writeLocalDevLogState(remoteState);
    return {
      configured: true,
      invalidFormat: false,
      sent: false,
      reason: 'ALREADY_SENT',
      version: config.version,
      hash: config.hash,
      lastSentVersion: remoteState.lastSentVersion,
      lastSentAt: remoteState.lastSentAt,
    };
  }

  const payload = buildDevLogEmbedPayload(config);
  const delivered = await postDevLogToDiscord(webhookUrl, payload);
  if (!delivered) {
    return {
      configured: true,
      invalidFormat: false,
      sent: false,
      reason: 'NETWORK_ERROR',
      version: config.version,
      hash: config.hash,
      lastSentVersion: localState?.lastSentVersion ?? null,
      lastSentAt: localState?.lastSentAt ?? null,
    };
  }

  const nextState: DevLogState = {
    lastSentHash: config.hash,
    lastSentVersion: config.version,
    lastSentAt: new Date().toISOString(),
    lastSource: options.source,
  };
  writeLocalDevLogState(nextState);
  await writeRemoteFirestoreDevLogState(nextState);

  return {
    configured: true,
    invalidFormat: false,
    sent: true,
    reason: 'SENT',
    version: config.version,
    hash: config.hash,
    lastSentVersion: nextState.lastSentVersion,
    lastSentAt: nextState.lastSentAt,
  };
}

export async function syncDevLogNotification(options: {
  source?: string;
  forceTest?: boolean;
  testerName?: string;
} = {}): Promise<DevLogSyncResult> {
  if (options.forceTest) {
    return runSyncDevLogNotification({
      source: options.source || 'admin-test',
      forceTest: true,
      testerName: options.testerName,
    });
  }

  if (inFlightSync) {
    return inFlightSync;
  }

  inFlightSync = runSyncDevLogNotification({
    source: options.source || 'runtime',
  }).finally(() => {
    inFlightSync = null;
  });

  return inFlightSync;
}
