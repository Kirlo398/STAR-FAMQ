import 'dotenv/config';
import crypto from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import type { NextFunction, Request, Response } from 'express';
import {
  getDevLogStatusSnapshot,
  isDevWorkspaceEnvironment,
  syncDevLogNotification,
} from './server/devlogNotifier.ts';
import {
  checkTrackedStreamersNow,
  getTrackedStreamersStatusSnapshot,
  sendTestTrackedAnnouncement,
  startStreamMonitor,
  type TrackedPlatform,
} from './server/streamMonitor.ts';

type FamilyDirection = 'crime' | 'farm';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

function resolveServerPort(): number {
  for (let i = 2; i < process.argv.length; i += 1) {
    const arg = process.argv[i];
    if (arg.startsWith('--port=')) {
      const parsed = Number(arg.slice(7));
      if (Number.isInteger(parsed) && parsed > 0) return parsed;
    } else if (arg === '--port' && i + 1 < process.argv.length) {
      const parsed = Number(process.argv[i + 1]);
      if (Number.isInteger(parsed) && parsed > 0) return parsed;
    }
  }
  const envPort = Number(process.env.PORT);
  if (Number.isInteger(envPort) && envPort > 0) {
    return envPort;
  }
  return 3000;
}

const PORT = resolveServerPort();
const BOOTSTRAPPED_SUPER_ADMIN_EMAIL = 'beseveckirill@gmail.com';
const GOOGLE_CERTS_URL =
  'https://www.googleapis.com/robot/v1/metadata/x509/securetoken@system.gserviceaccount.com';

interface FirebaseConfig {
  projectId: string;
  firestoreDatabaseId: string;
}

function loadFirebaseConfig(): FirebaseConfig {
  const configPath = path.resolve(__dirname, 'firebase-applet-config.json');
  const raw = fs.readFileSync(configPath, 'utf8');
  const parsed = JSON.parse(raw) as Partial<FirebaseConfig>;
  if (!parsed.projectId || !parsed.firestoreDatabaseId) {
    throw new Error('Invalid firebase-applet-config.json');
  }
  return {
    projectId: parsed.projectId,
    firestoreDatabaseId: parsed.firestoreDatabaseId,
  };
}

const FIREBASE_CONFIG = loadFirebaseConfig();

const DISCORD_WEBHOOK_REGEX =
  /^https:\/\/(?:(?:canary|ptb)\.)?discord(?:app)?\.com\/api\/webhooks\/\d{16,22}\/[A-Za-z0-9_-]{30,120}(?:\?.*)?$/;

function getValidatedDiscordWebhookUrl(): string | null {
  const raw = (process.env.DISCORD_WEBHOOK_URL || '').trim();
  if (!raw || !DISCORD_WEBHOOK_REGEX.test(raw)) {
    return null;
  }
  return raw;
}

function getValidatedDiscordMediaWebhookUrl(): string | null {
  const raw = (process.env.DISCORD_MEDIA_WEBHOOK_URL || '').trim();
  if (!raw) return null;
  if (!DISCORD_WEBHOOK_REGEX.test(raw)) {
    return null;
  }
  return raw;
}

// Cached Google public certificates for Firebase ID token verification
let cachedCerts: Record<string, string> = {};
let certsExpiresAt = 0;

async function getGooglePublicCerts(): Promise<Record<string, string>> {
  const now = Date.now();
  if (now < certsExpiresAt && Object.keys(cachedCerts).length > 0) {
    return cachedCerts;
  }
  const resp = await fetch(GOOGLE_CERTS_URL);
  if (!resp.ok) {
    throw new Error('Failed to fetch Firebase public certificates');
  }
  const cacheControl = resp.headers.get('cache-control') || '';
  const maxAgeMatch = cacheControl.match(/max-age=(\d+)/i);
  const maxAgeSec = maxAgeMatch ? Number(maxAgeMatch[1]) : 3600;
  cachedCerts = (await resp.json()) as Record<string, string>;
  certsExpiresAt = now + maxAgeSec * 1000;
  return cachedCerts;
}

interface VerifiedUser {
  uid: string;
  email: string;
  displayName: string;
  idToken: string;
  isAdmin: boolean;
  isMedia: boolean;
}

interface FirestoreStatusDoc {
  fields?: {
    active?: { booleanValue?: boolean };
    role?: { stringValue?: string };
    displayName?: { stringValue?: string };
  };
}

async function verifyFirebaseTokenPayload(
  req: Request
): Promise<{ uid: string; email: string; idToken: string } | null> {
  const authHeader = req.headers.authorization || '';
  if (!authHeader.startsWith('Bearer ')) return null;
  const idToken = authHeader.slice(7).trim();
  const parts = idToken.split('.');
  if (parts.length !== 3) return null;

  try {
    const headerJson = Buffer.from(parts[0], 'base64url').toString('utf8');
    const payloadJson = Buffer.from(parts[1], 'base64url').toString('utf8');
    const header = JSON.parse(headerJson) as { alg?: string; kid?: string };
    const payload = JSON.parse(payloadJson) as {
      aud?: string;
      iss?: string;
      sub?: string;
      exp?: number;
      email?: string;
      email_verified?: boolean;
    };

    if (header.alg !== 'RS256' || !header.kid) return null;
    const certs = await getGooglePublicCerts();
    const certPem = certs[header.kid];
    if (!certPem) return null;

    const verifier = crypto.createVerify('RSA-SHA256');
    verifier.update(`${parts[0]}.${parts[1]}`);
    verifier.end();
    const sigBuffer = Buffer.from(parts[2], 'base64url');
    if (!verifier.verify(certPem, sigBuffer)) return null;

    const nowSec = Math.floor(Date.now() / 1000);
    const expectedIssuer = `https://securetoken.google.com/${FIREBASE_CONFIG.projectId}`;
    if (
      payload.aud !== FIREBASE_CONFIG.projectId ||
      payload.iss !== expectedIssuer ||
      !payload.sub ||
      !payload.exp ||
      payload.exp <= nowSec ||
      !payload.email ||
      payload.email_verified !== true
    ) {
      return null;
    }

    return {
      uid: payload.sub,
      email: payload.email.trim().toLowerCase(),
      idToken,
    };
  } catch {
    return null;
  }
}

async function fetchFirestoreUserDoc(
  collectionName: 'admins' | 'media_members',
  email: string,
  idToken: string
): Promise<FirestoreStatusDoc | null> {
  const docUrl = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(
    FIREBASE_CONFIG.projectId
  )}/databases/${encodeURIComponent(
    FIREBASE_CONFIG.firestoreDatabaseId
  )}/documents/${collectionName}/${encodeURIComponent(email)}`;

  const resp = await fetch(docUrl, {
    headers: { Authorization: `Bearer ${idToken}` },
  });
  if (!resp.ok) return null;
  return (await resp.json()) as FirestoreStatusDoc;
}

async function verifyFirebaseAdminRequest(req: Request): Promise<VerifiedUser | null> {
  const verified = await verifyFirebaseTokenPayload(req);
  if (!verified) return null;

  const { uid, email, idToken } = verified;
  let displayName =
    email === BOOTSTRAPPED_SUPER_ADMIN_EMAIL ? 'Kirlo_Star' : 'Адміністратор STAR famQ';

  try {
    const adminDoc = await fetchFirestoreUserDoc('admins', email, idToken);
    if (adminDoc) {
      const isActive = adminDoc.fields?.active?.booleanValue === true;
      const role = adminDoc.fields?.role?.stringValue || '';
      const storedName = adminDoc.fields?.displayName?.stringValue?.trim();
      if (storedName) {
        displayName = storedName;
      }
      if (
        email === BOOTSTRAPPED_SUPER_ADMIN_EMAIL ||
        (isActive && (role === 'admin' || role === 'super_admin'))
      ) {
        return { uid, email, displayName, idToken, isAdmin: true, isMedia: true };
      }
      return null;
    }

    if (email === BOOTSTRAPPED_SUPER_ADMIN_EMAIL) {
      return { uid, email, displayName, idToken, isAdmin: true, isMedia: true };
    }
    return null;
  } catch {
    return null;
  }
}

async function verifyFirebaseMediaOrAdminRequest(req: Request): Promise<VerifiedUser | null> {
  const verified = await verifyFirebaseTokenPayload(req);
  if (!verified) return null;

  const { uid, email, idToken } = verified;
  if (email === BOOTSTRAPPED_SUPER_ADMIN_EMAIL) {
    return { uid, email, displayName: 'Kirlo_Star', idToken, isAdmin: true, isMedia: true };
  }

  try {
    const [adminDoc, mediaDoc] = await Promise.all([
      fetchFirestoreUserDoc('admins', email, idToken),
      fetchFirestoreUserDoc('media_members', email, idToken),
    ]);

    const adminActive =
      adminDoc?.fields?.active?.booleanValue === true &&
      (adminDoc.fields?.role?.stringValue === 'admin' ||
        adminDoc.fields?.role?.stringValue === 'super_admin');

    const mediaActive = mediaDoc?.fields?.active?.booleanValue === true;

    if (!adminActive && !mediaActive) {
      return null;
    }

    const displayName =
      mediaDoc?.fields?.displayName?.stringValue?.trim() ||
      adminDoc?.fields?.displayName?.stringValue?.trim() ||
      'Учасник Медіа STAR famQ';

    return {
      uid,
      email,
      displayName,
      idToken,
      isAdmin: adminActive,
      isMedia: mediaActive,
    };
  } catch {
    return null;
  }
}

// Per-IP rate limiting & deduplication for public application Discord relay
const ipWindowMap = new Map<string, { count: number; resetAt: number }>();
const recentApplicationIds = new Set<string>();
const recentMediaStreamIds = new Set<string>();

function isRateLimited(ip: string): boolean {
  const now = Date.now();
  const windowMs = 10 * 60 * 1000;
  const maxRequests = 5;

  const entry = ipWindowMap.get(ip);
  if (!entry || now > entry.resetAt) {
    ipWindowMap.set(ip, { count: 1, resetAt: now + windowMs });
    if (ipWindowMap.size > 1000) {
      const oldestKey = ipWindowMap.keys().next().value;
      if (oldestKey) ipWindowMap.delete(oldestKey);
    }
    return false;
  }
  if (entry.count >= maxRequests) {
    return true;
  }
  entry.count += 1;
  return false;
}

function isSameOriginIfPresent(req: Request): boolean {
  const origin = req.headers.origin;
  const host = (req.headers['x-forwarded-host'] || req.headers.host || '').toString().split(',')[0].trim();
  if (!origin || !host) return true;
  try {
    const parsedOrigin = new URL(origin);
    return parsedOrigin.host === host;
  } catch {
    return false;
  }
}

function truncateText(text: string, maxLen: number): string {
  const clean = text.trim();
  if (clean.length <= maxLen) return clean;
  return `${clean.slice(0, maxLen - 3)}...`;
}

function detectIsVideoUrl(rawUrl: string): boolean {
  const lower = rawUrl.toLowerCase();
  return (
    lower.includes('/watch') ||
    lower.includes('youtu.be/') ||
    lower.includes('/shorts/') ||
    lower.includes('/video/') ||
    lower.includes('/videos/') ||
    lower.includes('/clip') ||
    lower.includes('tiktok.com')
  );
}

async function postToDiscordWebhook(
  webhookUrl: string,
  payload: Record<string, unknown>,
  options: { allowEveryone?: boolean } = {}
): Promise<{ ok: boolean; status: number }> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 7000);
  try {
    const resp = await fetch(webhookUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        ...payload,
        allowed_mentions: options.allowEveryone ? { parse: ['everyone'] } : { parse: [] },
      }),
      signal: controller.signal,
    });
    return { ok: resp.ok, status: resp.status };
  } finally {
    clearTimeout(timeout);
  }
}

async function startServer() {
  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '32kb' }));

  app.get(['/api/health', '/healthz'], (_req: Request, res: Response) => {
    res.status(200).json({ ok: true });
  });

  app.post('/api/discord-notify', async (req: Request, res: Response) => {
    if (!isSameOriginIfPresent(req)) {
      res.status(403).json({ ok: false, error: 'Forbidden origin' });
      return;
    }

    const clientIp = (req.ip || req.socket.remoteAddress || 'unknown').toString();
    if (isRateLimited(clientIp)) {
      res.status(429).json({ ok: false, error: 'Too many requests' });
      return;
    }

    const body = req.body as Record<string, unknown>;
    const applicationId = typeof body.applicationId === 'string' ? body.applicationId.trim() : '';
    const nickname = typeof body.nickname === 'string' ? body.nickname.trim() : '';
    const realName = typeof body.realName === 'string' ? body.realName.trim() : '';
    const staticId = typeof body.staticId === 'string' ? body.staticId.trim() : '';
    const age = typeof body.age === 'number' ? Math.trunc(body.age) : NaN;
    const hoursInGame = typeof body.hoursInGame === 'number' ? Math.trunc(body.hoursInGame) : NaN;
    const discord = typeof body.discord === 'string' ? body.discord.trim() : '';
    const rpExperience = typeof body.rpExperience === 'string' ? body.rpExperience.trim() : '';
    const whyUs = typeof body.whyUs === 'string' ? body.whyUs.trim() : '';

    let cleanDirections: FamilyDirection[] = [];
    if (Array.isArray(body.familyDirections)) {
      cleanDirections = Array.from(
        new Set(
          body.familyDirections
            .filter((d): d is string => typeof d === 'string')
            .map((d) => d.trim())
            .filter((d): d is FamilyDirection => d === 'crime' || d === 'farm')
        )
      );
    } else if (typeof body.familyDirection === 'string') {
      const legacyDir = body.familyDirection.trim();
      if (legacyDir === 'both') {
        cleanDirections = ['crime', 'farm'];
      } else if (legacyDir === 'crime' || legacyDir === 'farm') {
        cleanDirections = [legacyDir];
      }
    }

    if (
      !/^app_[a-zA-Z0-9_-]{4,64}$/.test(applicationId) ||
      nickname.length < 2 ||
      nickname.length > 40 ||
      realName.length < 2 ||
      realName.length > 40 ||
      staticId.length < 1 ||
      staticId.length > 30 ||
      !Number.isInteger(age) ||
      age < 1 ||
      age > 99 ||
      !Number.isInteger(hoursInGame) ||
      hoursInGame < 0 ||
      hoursInGame > 50000 ||
      discord.length < 2 ||
      discord.length > 64 ||
      cleanDirections.length === 0 ||
      rpExperience.length > 1000 ||
      whyUs.length < 10 ||
      whyUs.length > 1500
    ) {
      res.status(400).json({ ok: false, error: 'Invalid application payload' });
      return;
    }

    if (recentApplicationIds.has(applicationId)) {
      res.status(200).json({ ok: true, delivered: false, reason: 'ALREADY_SENT' });
      return;
    }

    const webhookUrl = getValidatedDiscordWebhookUrl();
    if (!webhookUrl) {
      res.status(200).json({ ok: true, delivered: false, reason: 'WEBHOOK_NOT_CONFIGURED' });
      return;
    }

    recentApplicationIds.add(applicationId);
    if (recentApplicationIds.size > 500) {
      const firstId = recentApplicationIds.values().next().value;
      if (firstId) recentApplicationIds.delete(firstId);
    }

    const directionLabel =
      cleanDirections.includes('crime') && cleanDirections.includes('farm')
        ? 'Крайм (Crime) + Квести (Farm)'
        : cleanDirections.includes('crime')
          ? 'Крайм (Crime)'
          : 'Квести (Farm)';

    try {
      const fields = [
        { name: 'Ігровий нікнейм', value: nickname, inline: true },
        { name: 'Реальне ім’я', value: realName, inline: true },
        { name: 'Статичний ID', value: staticId, inline: true },
        { name: 'Discord', value: discord, inline: true },
        { name: 'Вік', value: `${age} р.`, inline: true },
        { name: 'Годин у грі', value: `${hoursInGame} год`, inline: true },
        { name: 'Напрямок у сім’ї', value: directionLabel, inline: false },
        {
          name: 'Досвід у RP',
          value: rpExperience ? truncateText(rpExperience, 1000) : 'Не вказано',
          inline: false,
        },
        {
          name: 'Про себе та чому саме ми?',
          value: truncateText(whyUs, 1020),
          inline: false,
        },
      ];

      const embedPayload = {
        username: 'STAR famQ · Заявки',
        embeds: [
          {
            title: '📩 Нова заявка в сім’ю STAR famQ',
            description: 'Анкета очікує перевірки в адмін-панелі сайту.',
            color: 0xffffff,
            fields,
            footer: { text: `ID заявки: ${applicationId} · STAR famQ` },
            timestamp: new Date().toISOString(),
          },
        ],
      };

      const result = await postToDiscordWebhook(webhookUrl, embedPayload, { allowEveryone: false });
      if (!result.ok) {
        recentApplicationIds.delete(applicationId);
        res.status(502).json({ ok: false, error: 'Discord webhook rejected payload' });
        return;
      }

      res.status(200).json({ ok: true, delivered: true });
    } catch {
      recentApplicationIds.delete(applicationId);
      res.status(502).json({ ok: false, error: 'Failed to reach Discord' });
    }
  });

  app.post('/api/discord-media-notify', async (req: Request, res: Response) => {
    const mediaUser = await verifyFirebaseMediaOrAdminRequest(req);
    if (!mediaUser) {
      res.status(401).json({ ok: false, error: 'Unauthorized' });
      return;
    }

    const body = req.body as Record<string, unknown>;
    const streamId = typeof body.streamId === 'string' ? body.streamId.trim() : '';
    const streamerName = typeof body.streamerName === 'string' ? body.streamerName.trim() : '';
    const platform = typeof body.platform === 'string' ? body.platform.trim() : '';
    const title = typeof body.title === 'string' ? body.title.trim() : '';
    const streamUrl = typeof body.streamUrl === 'string' ? body.streamUrl.trim() : '';
    const description = typeof body.description === 'string' ? body.description.trim() : '';
    const contentTypeRaw = typeof body.contentType === 'string' ? body.contentType.trim() : '';
    const promoCode = typeof body.promoCode === 'string' ? body.promoCode.trim() : '';

    const allowedPlatforms = new Set(['Twitch', 'YouTube', 'Kick', 'TikTok', 'Інше']);

    let parsedUrlValid = false;
    try {
      const parsed = new URL(streamUrl);
      parsedUrlValid = parsed.protocol === 'https:' && parsed.hostname.includes('.');
    } catch {
      parsedUrlValid = false;
    }

    if (
      !/^strm_[a-zA-Z0-9_-]{4,64}$/.test(streamId) ||
      streamerName.length < 2 ||
      streamerName.length > 40 ||
      !allowedPlatforms.has(platform) ||
      title.length < 2 ||
      title.length > 80 ||
      streamUrl.length < 10 ||
      streamUrl.length > 300 ||
      !parsedUrlValid ||
      description.length > 280 ||
      promoCode.length > 32
    ) {
      res.status(400).json({ ok: false, error: 'Invalid media payload' });
      return;
    }

    if (recentMediaStreamIds.has(streamId)) {
      res.status(200).json({ ok: true, delivered: false, reason: 'ALREADY_SENT' });
      return;
    }

    const webhookUrl = getValidatedDiscordMediaWebhookUrl();
    if (!webhookUrl) {
      res.status(200).json({ ok: true, delivered: false, reason: 'WEBHOOK_NOT_CONFIGURED' });
      return;
    }

    recentMediaStreamIds.add(streamId);
    if (recentMediaStreamIds.size > 500) {
      const firstId = recentMediaStreamIds.values().next().value;
      if (firstId) recentMediaStreamIds.delete(firstId);
    }

    const isVideo =
      contentTypeRaw === 'video' || (contentTypeRaw !== 'stream' && detectIsVideoUrl(streamUrl));

    const safeStreamer = streamerName.replace(/@(everyone|here)/gi, '@\u200b$1');
    const safeTitle = title.replace(/@(everyone|here)/gi, '@\u200b$1');
    const safeDescription = description.replace(/@(everyone|here)/gi, '@\u200b$1');
    const safePromoCode = promoCode.replace(/@(everyone|here)/gi, '@\u200b$1');

    const pingContent = isVideo
      ? `@everyone ✦ **${safeStreamer}** щойно опублікував нове відео на **${platform}**! Залітайте підтримати своїх лайком і коментарем 🔥`
      : `@everyone ✦ **${safeStreamer}** запустив прямий ефір на **${platform}**! Підтримуємо своїх у чаті та залітаємо на стрім 🎬`;

    const extraPromoBlock =
      '━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n' +
      '✦ **Медіа STAR famQ** · Підтримай нашого контент-мейкера!\n' +
      (safePromoCode
        ? `💎 Промокод стрімера: **\`${safePromoCode}\`** · Приведи друга — отримуй **\`$2 500\`** у грі`
        : '💎 Промокод стрімера: шукай у вкладці **«Промокоди»** на сайті · Приведи друга — отримуй **`$2 500`** у грі');

    const embedDescription = safeDescription
      ? `${truncateText(safeDescription, 280)}\n\n${extraPromoBlock}`
      : extraPromoBlock;

    try {
      const result = await postToDiscordWebhook(
        webhookUrl,
        {
          username: 'STAR famQ · Медіа',
          content: pingContent,
          embeds: [
            {
              author: {
                name: isVideo
                  ? '🎬 STAR famQ · НОВЕ ВІДЕО В МЕДІА'
                  : '🔴 STAR famQ · ПРЯМИЙ ЕФІР',
              },
              title: `✦ ${safeTitle}`,
              url: streamUrl,
              description: embedDescription,
              color: 0xe4e4e7,
              fields: [
                { name: '🎙️ Медіа-учасник', value: `**${safeStreamer}**`, inline: true },
                { name: '📡 Платформа', value: platform, inline: true },
                {
                  name: isVideo ? '▶️ Дивитися відео' : '📺 Дивитися стрім',
                  value: `[Перейти на ${platform}](${streamUrl})`,
                  inline: true,
                },
              ],
              footer: { text: 'STAR famQ · Медіа спільнота GTA 5 RP' },
              timestamp: new Date().toISOString(),
            },
          ],
        },
        { allowEveryone: true }
      );

      if (!result.ok) {
        recentMediaStreamIds.delete(streamId);
        res.status(502).json({ ok: false, error: 'Discord media webhook rejected payload' });
        return;
      }

      res.status(200).json({ ok: true, delivered: true });
    } catch {
      recentMediaStreamIds.delete(streamId);
      res.status(502).json({ ok: false, error: 'Failed to reach Discord' });
    }
  });

  app.get('/api/discord-status', async (req: Request, res: Response) => {
    const adminUser = await verifyFirebaseAdminRequest(req);
    if (!adminUser) {
      res.status(401).json({ ok: false, error: 'Unauthorized' });
      return;
    }
    const configured = Boolean(getValidatedDiscordWebhookUrl());
    const hasRawValue = Boolean((process.env.DISCORD_WEBHOOK_URL || '').trim());
    const mediaConfigured = Boolean(getValidatedDiscordMediaWebhookUrl());
    const hasRawMediaValue = Boolean((process.env.DISCORD_MEDIA_WEBHOOK_URL || '').trim());
    const devlogStatus = getDevLogStatusSnapshot();

    res.status(200).json({
      ok: true,
      configured,
      invalidFormat: hasRawValue && !configured,
      mediaConfigured,
      mediaInvalidFormat: hasRawMediaValue && !mediaConfigured,
      devlogConfigured: devlogStatus.configured,
      devlogInvalidFormat: devlogStatus.invalidFormat,
      devlogVersion: devlogStatus.version,
      devlogLastSentVersion: devlogStatus.lastSentVersion,
      devlogLastSentAt: devlogStatus.lastSentAt,
    });
  });

  app.post('/api/discord-test', async (req: Request, res: Response) => {
    const adminUser = await verifyFirebaseAdminRequest(req);
    if (!adminUser) {
      res.status(401).json({ ok: false, error: 'Unauthorized' });
      return;
    }

    const webhookUrl = getValidatedDiscordWebhookUrl();
    if (!webhookUrl) {
      res.status(400).json({ ok: false, error: 'WEBHOOK_NOT_CONFIGURED' });
      return;
    }

    try {
      const result = await postToDiscordWebhook(
        webhookUrl,
        {
          username: 'STAR famQ · Заявки',
          embeds: [
            {
              title: 'Тестове сповіщення анкет STAR famQ',
              description:
                'Вебхук підключено коректно. Усі нові заявки, заповнені на сайті, автоматично надходитимуть у цей Discord канал.',
              color: 0xffffff,
              footer: { text: `Перевірку запустив: ${adminUser.displayName} · STAR famQ` },
              timestamp: new Date().toISOString(),
            },
          ],
        },
        { allowEveryone: false }
      );

      if (!result.ok) {
        res.status(502).json({ ok: false, error: 'DISCORD_REJECTED' });
        return;
      }

      res.status(200).json({ ok: true, delivered: true });
    } catch {
      res.status(502).json({ ok: false, error: 'DISCORD_UNREACHABLE' });
    }
  });

  app.post('/api/discord-media-test', async (req: Request, res: Response) => {
    const adminUser = await verifyFirebaseAdminRequest(req);
    if (!adminUser) {
      res.status(401).json({ ok: false, error: 'Unauthorized' });
      return;
    }

    const webhookUrl = getValidatedDiscordMediaWebhookUrl();
    if (!webhookUrl) {
      res.status(400).json({ ok: false, error: 'MEDIA_WEBHOOK_NOT_CONFIGURED' });
      return;
    }

    try {
      const result = await postToDiscordWebhook(
        webhookUrl,
        {
          username: 'STAR famQ · LIVE',
          content: `@everyone\n🔴 **STAR famQ** — тестовий анонс прямого ефіру! Вебхук підключено та працює 🔥`,
          embeds: [
            {
              author: { name: '🧪 STAR famQ  ·  ТЕСТ АНОНСУ' },
              title: '▸ Автоматичні анонси стрімів активовано',
              description: [
                '━━━━━━━━━━━━━━━━━━━━━━━━━━',
                '🎙️ Коли будь-хто зі списку стрімерів запускає ефір, у цей канал автоматично прилітає красивий анонс з тегом **@everyone** та прямим посиланням.',
                '',
                '💎 **Промокод сім’ї:** `STAR` — активуй у грі',
                '━━━━━━━━━━━━━━━━━━━━━━━━━━',
              ].join('\n'),
              color: 0xffffff,
              fields: [
                { name: '📡 Платформи', value: '**Twitch · YouTube · Kick · TikTok**', inline: true },
                { name: '⏱️ Авто-перевірка', value: '**Кожні 2 хвилини**', inline: true },
              ],
              footer: { text: `Тест запустив: ${adminUser.displayName} · STAR famQ · GTA 5 RP` },
              timestamp: new Date().toISOString(),
            },
          ],
        },
        { allowEveryone: true }
      );

      if (!result.ok) {
        res.status(502).json({ ok: false, error: 'DISCORD_REJECTED' });
        return;
      }

      res.status(200).json({ ok: true, delivered: true });
    } catch {
      res.status(502).json({ ok: false, error: 'DISCORD_UNREACHABLE' });
    }
  });

  app.post('/api/discord-devlog-test', async (req: Request, res: Response) => {
    const adminUser = await verifyFirebaseAdminRequest(req);
    if (!adminUser) {
      res.status(401).json({ ok: false, error: 'Unauthorized' });
      return;
    }

    const result = await syncDevLogNotification({
      source: 'admin-test',
      forceTest: true,
      testerName: adminUser.displayName,
    });

    if (result.reason === 'WEBHOOK_NOT_CONFIGURED') {
      res.status(400).json({ ok: false, error: 'DEVLOG_WEBHOOK_NOT_CONFIGURED' });
      return;
    }
    if (result.reason === 'INVALID_CONFIG') {
      res.status(400).json({ ok: false, error: 'DEVLOG_INVALID_CONFIG' });
      return;
    }
    if (!result.sent) {
      res.status(502).json({ ok: false, error: 'DISCORD_UNREACHABLE' });
      return;
    }

    res.status(200).json({
      ok: true,
      delivered: true,
      version: result.version,
    });
  });

  // Public non-PII live statuses of tracked family streamers
  app.get('/api/tracked-streamers/status', (_req: Request, res: Response) => {
    const snapshot = getTrackedStreamersStatusSnapshot();
    res.status(200).json({ ok: true, ...snapshot });
  });

  // Admin-only manual trigger to re-check all active tracked channels immediately
  app.post('/api/tracked-streamers/check-now', async (req: Request, res: Response) => {
    const adminUser = await verifyFirebaseAdminRequest(req);
    if (!adminUser) {
      res.status(401).json({ ok: false, error: 'Unauthorized' });
      return;
    }

    try {
      const result = await checkTrackedStreamersNow();
      const snapshot = getTrackedStreamersStatusSnapshot();
      res.status(200).json({
        ok: true,
        checkedCount: result.checkedCount,
        notifiedCount: result.notifiedCount,
        ...snapshot,
      });
    } catch {
      res.status(502).json({ ok: false, error: 'STREAM_CHECK_FAILED' });
    }
  });

  // Admin-only per-streamer test Discord announcement preview (uses DISCORD_MEDIA_WEBHOOK_URL only)
  app.post('/api/tracked-streamers/test-announce', async (req: Request, res: Response) => {
    const adminUser = await verifyFirebaseAdminRequest(req);
    if (!adminUser) {
      res.status(401).json({ ok: false, error: 'Unauthorized' });
      return;
    }

    const body = (req.body || {}) as {
      platform?: unknown;
      handle?: unknown;
      displayName?: unknown;
      promoCode?: unknown;
    };
    const platform = typeof body.platform === 'string' ? body.platform.trim() : '';
    const handle = typeof body.handle === 'string' ? body.handle.trim() : '';
    const displayName = typeof body.displayName === 'string' ? body.displayName.trim() : handle;
    const promoCode = typeof body.promoCode === 'string' ? body.promoCode.trim() : '';

    if (
      !['Twitch', 'YouTube', 'Kick', 'TikTok'].includes(platform) ||
      !/^[a-zA-Z0-9._-]{2,64}$/.test(handle)
    ) {
      res.status(400).json({ ok: false, error: 'INVALID_INPUT' });
      return;
    }

    const result = await sendTestTrackedAnnouncement({
      platform: platform as TrackedPlatform,
      handle,
      displayName,
      promoCode,
      testerName: adminUser.displayName,
    });

    if (!result.ok) {
      const status = result.error === 'WEBHOOK_NOT_CONFIGURED' || result.error === 'INVALID_INPUT' ? 400 : 502;
      res.status(status).json({ ok: false, error: result.error || 'DISCORD_UNREACHABLE' });
      return;
    }

    res.status(200).json({ ok: true, delivered: true });
  });

  const httpServer = http.createServer(app);
  const distDir = path.resolve(__dirname, 'dist');
  const hasDistBuild = fs.existsSync(path.join(distDir, 'index.html'));
  const isDevRuntime =
    process.env.npm_lifecycle_event === 'dev' ||
    process.execArgv.some((arg) => arg.includes('tsx'));
  const useProdStatic =
    process.env.NODE_ENV === 'production' || (hasDistBuild && !isDevRuntime);

  if (!useProdStatic) {
    const vitePromise = import('vite').then(({ createServer: createViteServer }) =>
      createViteServer({
        server: {
          middlewareMode: true,
          hmr: process.env.DISABLE_HMR === 'true' ? false : { server: httpServer },
        },
        appType: 'spa',
      })
    );

    vitePromise.catch((err) => {
      console.error('Vite middleware initialization failed:', err);
    });

    app.use(async (req: Request, res: Response, next: NextFunction) => {
      try {
        const vite = await vitePromise;
        vite.middlewares(req, res, next);
      } catch (err) {
        next(err);
      }
    });
  } else {
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`STAR famQ server listening on http://0.0.0.0:${PORT}`);
    startStreamMonitor({
      projectId: FIREBASE_CONFIG.projectId,
      firestoreDatabaseId: FIREBASE_CONFIG.firestoreDatabaseId,
      getMediaWebhookUrl: getValidatedDiscordMediaWebhookUrl,
      postToDiscord: postToDiscordWebhook,
    });
    // Send automatic Dev log only when the published/production site starts or restarts with a new release
    const isProductionDeploy = useProdStatic && !isDevWorkspaceEnvironment();
    if (isProductionDeploy) {
      void syncDevLogNotification({ source: 'production-boot' }).catch(() => {
        // Never affect server operation if Discord webhook is unavailable
      });
    }
  });
}

startServer().catch((err) => {
  console.error('Server startup failed:', err);
  process.exit(1);
});
