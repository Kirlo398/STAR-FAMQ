import fs from 'node:fs';
import path from 'node:path';

export type TrackedPlatform = 'Twitch' | 'YouTube' | 'Kick' | 'TikTok';
export type TrackedCheckStatus = 'live' | 'offline' | 'blocked' | 'error' | 'pending';

export interface TrackedStreamerDoc {
  id: string;
  platform: TrackedPlatform;
  handle: string;
  displayName: string;
  promoCode: string;
  active: boolean;
}

export interface TrackedStreamerRuntimeState {
  id: string;
  platform: TrackedPlatform;
  handle: string;
  status: TrackedCheckStatus;
  isLive: boolean;
  liveId: string;
  title: string;
  streamUrl: string;
  thumbnailUrl: string;
  viewerCount: number | null;
  lastCheckedAt: string | null;
  lastNotifiedAt: string | null;
  lastNotifiedLiveId: string;
  error: string;
}

interface PersistedStateFile {
  updatedAt: string;
  channels: Record<string, TrackedStreamerRuntimeState>;
}

interface PlatformCheckResult {
  status: TrackedCheckStatus;
  isLive: boolean;
  liveId: string;
  title: string;
  streamUrl: string;
  thumbnailUrl: string;
  viewerCount: number | null;
  error: string;
}

interface StreamMonitorConfig {
  projectId: string;
  firestoreDatabaseId: string;
  getMediaWebhookUrl: () => string | null;
  postToDiscord: (
    url: string,
    payload: Record<string, unknown>,
    options: { allowEveryone: boolean }
  ) => Promise<{ ok: boolean; status: number }>;
}

const VALID_PLATFORMS = new Set<TrackedPlatform>(['Twitch', 'YouTube', 'Kick', 'TikTok']);
const VALID_HANDLE_REGEX = /^[a-zA-Z0-9._-]{2,64}$/;
const POLL_INTERVAL_MS = 120_000;
const INITIAL_DELAY_MS = 10_000;
const REQUEST_TIMEOUT_MS = 7_000;
const GENERIC_LIVE_COOLDOWN_MS = 6 * 60 * 60 * 1000;
const STATE_FILE_PATH = path.resolve(process.cwd(), '.data', 'stream-monitor-state.json');

const PLATFORM_COLORS: Record<TrackedPlatform, number> = {
  Twitch: 0x9146ff,
  YouTube: 0xff0000,
  Kick: 0x53fc18,
  TikTok: 0xfe2c55,
};

const PLATFORM_EMOJI: Record<TrackedPlatform, string> = {
  Twitch: '🟣',
  YouTube: '🔴',
  Kick: '🟢',
  TikTok: '🎵',
};

const BROWSER_USER_AGENT =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';

let monitorConfig: StreamMonitorConfig | null = null;
let monitorTimer: ReturnType<typeof setInterval> | null = null;
let initialTimer: ReturnType<typeof setTimeout> | null = null;
let checkInFlight: Promise<{ checkedCount: number; notifiedCount: number; statuses: TrackedStreamerRuntimeState[] }> | null = null;
let lastPollAt: string | null = null;

// Persisted per-channel state keyed by Firestore doc id
let channelStates: Record<string, TrackedStreamerRuntimeState> = {};

// Cached optional Twitch Helix app access token
let twitchAccessToken = '';
let twitchTokenExpiresAt = 0;

function sanitizeDiscordText(input: string, maxLen: number): string {
  return input
    .replace(/@(everyone|here)/gi, '@\u200b$1')
    .replace(/[\u0000-\u001f\u007f]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, maxLen);
}

function decodeHtmlEntities(input: string): string {
  return input
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>');
}

function buildChannelUrl(platform: TrackedPlatform, handle: string): string {
  const safe = encodeURIComponent(handle);
  switch (platform) {
    case 'Twitch':
      return `https://www.twitch.tv/${safe}`;
    case 'YouTube':
      return handle.startsWith('UC') && handle.length === 24
        ? `https://www.youtube.com/channel/${safe}/live`
        : `https://www.youtube.com/@${safe}/live`;
    case 'Kick':
      return `https://kick.com/${safe}`;
    case 'TikTok':
      return `https://www.tiktok.com/@${safe}/live`;
  }
}

function loadStateFromDisk(): void {
  try {
    if (!fs.existsSync(STATE_FILE_PATH)) return;
    const raw = fs.readFileSync(STATE_FILE_PATH, 'utf8');
    const parsed = JSON.parse(raw) as Partial<PersistedStateFile>;
    if (parsed && typeof parsed.channels === 'object' && parsed.channels) {
      channelStates = parsed.channels;
    }
  } catch {
    channelStates = {};
  }
}

function saveStateToDisk(): void {
  try {
    const dir = path.dirname(STATE_FILE_PATH);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
    const payload: PersistedStateFile = {
      updatedAt: new Date().toISOString(),
      channels: channelStates,
    };
    fs.writeFileSync(STATE_FILE_PATH, JSON.stringify(payload, null, 2), 'utf8');
  } catch {
    // Non-fatal in ephemeral containers
  }
}

async function fetchWithTimeout(url: string, init: RequestInit = {}): Promise<globalThis.Response> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
  try {
    return await fetch(url, {
      ...init,
      signal: controller.signal,
    });
  } finally {
    clearTimeout(timeout);
  }
}

interface FirestoreListResponse {
  documents?: Array<{
    name?: string;
    fields?: {
      platform?: { stringValue?: string };
      handle?: { stringValue?: string };
      displayName?: { stringValue?: string };
      promoCode?: { stringValue?: string };
      active?: { booleanValue?: boolean };
    };
  }>;
}

async function fetchTrackedStreamersFromFirestore(
  config: StreamMonitorConfig
): Promise<TrackedStreamerDoc[]> {
  const url = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(
    config.projectId
  )}/databases/${encodeURIComponent(
    config.firestoreDatabaseId
  )}/documents/tracked_streamers?pageSize=100`;

  const resp = await fetchWithTimeout(url, {
    headers: { Accept: 'application/json' },
  });
  if (!resp.ok) {
    throw new Error(`Firestore read failed with status ${resp.status}`);
  }

  const data = (await resp.json()) as FirestoreListResponse;
  const docs = Array.isArray(data.documents) ? data.documents : [];
  const result: TrackedStreamerDoc[] = [];

  for (const doc of docs) {
    const id = doc.name ? doc.name.split('/').pop() || '' : '';
    const fields = doc.fields;
    if (!id || !fields) continue;
    const platform = (fields.platform?.stringValue || '') as TrackedPlatform;
    const handle = (fields.handle?.stringValue || '').trim();
    const displayName = (fields.displayName?.stringValue || handle).trim();
    const promoCode = (fields.promoCode?.stringValue || '').trim();
    const active = fields.active?.booleanValue === true;

    if (!VALID_PLATFORMS.has(platform) || !VALID_HANDLE_REGEX.test(handle)) {
      continue;
    }

    result.push({
      id,
      platform,
      handle,
      displayName: displayName || handle,
      promoCode,
      active,
    });
  }

  return result;
}

async function getTwitchAppToken(): Promise<string | null> {
  const clientId = (process.env.TWITCH_CLIENT_ID || '').trim();
  const clientSecret = (process.env.TWITCH_CLIENT_SECRET || '').trim();
  if (!clientId || !clientSecret) return null;

  if (twitchAccessToken && Date.now() < twitchTokenExpiresAt - 60_000) {
    return twitchAccessToken;
  }

  const tokenResp = await fetchWithTimeout('https://id.twitch.tv/oauth2/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      client_id: clientId,
      client_secret: clientSecret,
      grant_type: 'client_credentials',
    }).toString(),
  });
  if (!tokenResp.ok) {
    return null;
  }
  const tokenData = (await tokenResp.json()) as { access_token?: string; expires_in?: number };
  if (!tokenData.access_token) return null;
  twitchAccessToken = tokenData.access_token;
  twitchTokenExpiresAt = Date.now() + Math.max(60, tokenData.expires_in || 3600) * 1000;
  return twitchAccessToken;
}

async function checkTwitchChannel(handle: string): Promise<PlatformCheckResult> {
  const safeHandle = handle.toLowerCase();
  const channelUrl = buildChannelUrl('Twitch', safeHandle);

  // Path 1: Official Twitch Helix API (when optional credentials are configured)
  const clientId = (process.env.TWITCH_CLIENT_ID || '').trim();
  const token = await getTwitchAppToken().catch(() => null);
  if (clientId && token) {
    try {
      const apiResp = await fetchWithTimeout(
        `https://api.twitch.tv/helix/streams?user_login=${encodeURIComponent(safeHandle)}`,
        {
          headers: {
            'Client-ID': clientId,
            Authorization: `Bearer ${token}`,
            Accept: 'application/json',
          },
        }
      );
      if (apiResp.ok) {
        const json = (await apiResp.json()) as {
          data?: Array<{
            id?: string;
            title?: string;
            viewer_count?: number;
            thumbnail_url?: string;
            started_at?: string;
          }>;
        };
        const stream = json.data?.[0];
        if (!stream) {
          return {
            status: 'offline',
            isLive: false,
            liveId: '',
            title: '',
            streamUrl: channelUrl,
            thumbnailUrl: '',
            viewerCount: null,
            error: '',
          };
        }
        const thumb = stream.thumbnail_url
          ? stream.thumbnail_url.replace('{width}', '640').replace('{height}', '360')
          : '';
        return {
          status: 'live',
          isLive: true,
          liveId: `twitch:${stream.id || stream.started_at || 'live'}`,
          title: sanitizeDiscordText(stream.title || `Стрім ${safeHandle}`, 140),
          streamUrl: channelUrl,
          thumbnailUrl: thumb,
          viewerCount: typeof stream.viewer_count === 'number' ? stream.viewer_count : null,
          error: '',
        };
      }
    } catch {
      // Fall through to keyless check
    }
  }

  // Path 2: Keyless check via decapi.me
  try {
    const uptimeResp = await fetchWithTimeout(
      `https://decapi.me/twitch/uptime/${encodeURIComponent(safeHandle)}`,
      {
        headers: { 'User-Agent': 'STAR-FamQ-StreamMonitor/1.0' },
      }
    );
    if (!uptimeResp.ok) {
      return {
        status: uptimeResp.status === 429 || uptimeResp.status === 403 ? 'blocked' : 'error',
        isLive: false,
        liveId: '',
        title: '',
        streamUrl: channelUrl,
        thumbnailUrl: '',
        viewerCount: null,
        error: `Twitch HTTP ${uptimeResp.status}`,
      };
    }

    const uptimeText = (await uptimeResp.text()).trim();
    const lower = uptimeText.toLowerCase();
    if (!uptimeText || lower.includes('is offline')) {
      return {
        status: 'offline',
        isLive: false,
        liveId: '',
        title: '',
        streamUrl: channelUrl,
        thumbnailUrl: '',
        viewerCount: null,
        error: '',
      };
    }
    if (lower.includes('no user') || lower.includes('not found') || lower.includes('error')) {
      return {
        status: 'error',
        isLive: false,
        liveId: '',
        title: '',
        streamUrl: channelUrl,
        thumbnailUrl: '',
        viewerCount: null,
        error: 'Канал Twitch не знайдено',
      };
    }

    // Channel appears live — fetch current title (best effort)
    let title = `Прямий ефір на Twitch`;
    try {
      const titleResp = await fetchWithTimeout(
        `https://decapi.me/twitch/title/${encodeURIComponent(safeHandle)}`,
        {
          headers: { 'User-Agent': 'STAR-FamQ-StreamMonitor/1.0' },
        }
      );
      if (titleResp.ok) {
        const rawTitle = (await titleResp.text()).trim();
        if (rawTitle && !rawTitle.toLowerCase().includes('error')) {
          title = sanitizeDiscordText(rawTitle, 140);
        }
      }
    } catch {
      // Optional title fetch failed
    }

    return {
      status: 'live',
      isLive: true,
      liveId: `twitch:${safeHandle}:active`,
      title,
      streamUrl: channelUrl,
      thumbnailUrl: `https://static-cdn.jtvnw.net/previews-ttv/live_user_${encodeURIComponent(
        safeHandle
      )}-640x360.jpg`,
      viewerCount: null,
      error: '',
    };
  } catch {
    return {
      status: 'error',
      isLive: false,
      liveId: '',
      title: '',
      streamUrl: channelUrl,
      thumbnailUrl: '',
      viewerCount: null,
      error: 'Таймаут перевірки Twitch',
    };
  }
}

async function checkYouTubeChannel(handle: string): Promise<PlatformCheckResult> {
  const channelUrl = buildChannelUrl('YouTube', handle);
  try {
    const resp = await fetchWithTimeout(channelUrl, {
      headers: {
        'User-Agent': BROWSER_USER_AGENT,
        'Accept-Language': 'uk-UA,uk;q=0.9,en;q=0.8',
      },
      redirect: 'follow',
    });

    if (resp.status === 404) {
      return {
        status: 'error',
        isLive: false,
        liveId: '',
        title: '',
        streamUrl: channelUrl,
        thumbnailUrl: '',
        viewerCount: null,
        error: 'Канал YouTube не знайдено',
      };
    }

    if (resp.status === 403 || resp.status === 429) {
      return {
        status: 'blocked',
        isLive: false,
        liveId: '',
        title: '',
        streamUrl: channelUrl,
        thumbnailUrl: '',
        viewerCount: null,
        error: `YouTube тимчасово обмежив перевірку (${resp.status})`,
      };
    }

    if (!resp.ok) {
      return {
        status: 'error',
        isLive: false,
        liveId: '',
        title: '',
        streamUrl: channelUrl,
        thumbnailUrl: '',
        viewerCount: null,
        error: `YouTube HTTP ${resp.status}`,
      };
    }

    const html = await resp.text();
    const isLiveNow =
      html.includes('"isLiveNow":true') ||
      (html.includes('"isLive":true') && html.includes('"isLiveContent":true'));

    if (!isLiveNow) {
      return {
        status: 'offline',
        isLive: false,
        liveId: '',
        title: '',
        streamUrl: channelUrl,
        thumbnailUrl: '',
        viewerCount: null,
        error: '',
      };
    }

    const canonicalMatch = html.match(
      /<link[^>]+rel=["']canonical["'][^>]+href=["'](https:\/\/www\.youtube\.com\/watch\?v=([A-Za-z0-9_-]{11}))["']/i
    );
    const videoIdMatch = canonicalMatch
      ? [canonicalMatch[0], canonicalMatch[2]]
      : html.match(/"videoId":"([A-Za-z0-9_-]{11})"/);
    const videoId = videoIdMatch ? videoIdMatch[1] : '';

    const ogTitleMatch = html.match(/<meta[^>]+property=["']og:title["'][^>]+content=["']([^"']+)["']/i);
    const title = ogTitleMatch
      ? sanitizeDiscordText(decodeHtmlEntities(ogTitleMatch[1]), 140)
      : `Прямий ефір на YouTube`;

    const streamUrl = videoId ? `https://www.youtube.com/watch?v=${videoId}` : channelUrl;
    const thumbnailUrl = videoId
      ? `https://i.ytimg.com/vi/${videoId}/hqdefault_live.jpg`
      : '';

    return {
      status: 'live',
      isLive: true,
      liveId: videoId ? `youtube:${videoId}` : `youtube:${handle}:active`,
      title,
      streamUrl,
      thumbnailUrl,
      viewerCount: null,
      error: '',
    };
  } catch {
    return {
      status: 'error',
      isLive: false,
      liveId: '',
      title: '',
      streamUrl: channelUrl,
      thumbnailUrl: '',
      viewerCount: null,
      error: 'Таймаут перевірки YouTube',
    };
  }
}

async function checkKickChannel(handle: string): Promise<PlatformCheckResult> {
  const safeHandle = handle.toLowerCase();
  const channelUrl = buildChannelUrl('Kick', safeHandle);

  try {
    const resp = await fetchWithTimeout(
      `https://kick.com/api/v2/channels/${encodeURIComponent(safeHandle)}`,
      {
        headers: {
          'User-Agent': BROWSER_USER_AGENT,
          Accept: 'application/json',
        },
      }
    );

    if (resp.status === 404) {
      return {
        status: 'error',
        isLive: false,
        liveId: '',
        title: '',
        streamUrl: channelUrl,
        thumbnailUrl: '',
        viewerCount: null,
        error: 'Канал Kick не знайдено',
      };
    }

    if (resp.status === 403 || resp.status === 429 || resp.status === 503) {
      return {
        status: 'blocked',
        isLive: false,
        liveId: '',
        title: '',
        streamUrl: channelUrl,
        thumbnailUrl: '',
        viewerCount: null,
        error: 'Kick обмежив авто-перевірку з сервера',
      };
    }

    if (!resp.ok) {
      return {
        status: 'error',
        isLive: false,
        liveId: '',
        title: '',
        streamUrl: channelUrl,
        thumbnailUrl: '',
        viewerCount: null,
        error: `Kick HTTP ${resp.status}`,
      };
    }

    const contentType = resp.headers.get('content-type') || '';
    if (!contentType.includes('application/json')) {
      return {
        status: 'blocked',
        isLive: false,
        liveId: '',
        title: '',
        streamUrl: channelUrl,
        thumbnailUrl: '',
        viewerCount: null,
        error: 'Kick повернув захист замість JSON',
      };
    }

    const data = (await resp.json()) as {
      livestream?: {
        id?: number;
        session_title?: string;
        viewer_count?: number;
        thumbnail?: { url?: string };
      } | null;
    };

    const live = data.livestream;
    if (!live || !live.id) {
      return {
        status: 'offline',
        isLive: false,
        liveId: '',
        title: '',
        streamUrl: channelUrl,
        thumbnailUrl: '',
        viewerCount: null,
        error: '',
      };
    }

    return {
      status: 'live',
      isLive: true,
      liveId: `kick:${live.id}`,
      title: sanitizeDiscordText(live.session_title || `Прямий ефір на Kick`, 140),
      streamUrl: channelUrl,
      thumbnailUrl:
        typeof live.thumbnail?.url === 'string' && live.thumbnail.url.startsWith('https://')
          ? live.thumbnail.url
          : '',
      viewerCount: typeof live.viewer_count === 'number' ? live.viewer_count : null,
      error: '',
    };
  } catch {
    return {
      status: 'error',
      isLive: false,
      liveId: '',
      title: '',
      streamUrl: channelUrl,
      thumbnailUrl: '',
      viewerCount: null,
      error: 'Таймаут перевірки Kick',
    };
  }
}

async function checkTikTokChannel(handle: string): Promise<PlatformCheckResult> {
  const channelUrl = buildChannelUrl('TikTok', handle);
  try {
    const resp = await fetchWithTimeout(channelUrl, {
      headers: {
        'User-Agent': BROWSER_USER_AGENT,
        'Accept-Language': 'uk-UA,uk;q=0.9,en;q=0.8',
      },
      redirect: 'follow',
    });

    if (resp.status === 404) {
      return {
        status: 'error',
        isLive: false,
        liveId: '',
        title: '',
        streamUrl: channelUrl,
        thumbnailUrl: '',
        viewerCount: null,
        error: 'Канал TikTok не знайдено',
      };
    }

    if (resp.status === 403 || resp.status === 429 || resp.status === 503) {
      return {
        status: 'blocked',
        isLive: false,
        liveId: '',
        title: '',
        streamUrl: channelUrl,
        thumbnailUrl: '',
        viewerCount: null,
        error: 'TikTok обмежив авто-перевірку з сервера',
      };
    }

    if (!resp.ok) {
      return {
        status: 'error',
        isLive: false,
        liveId: '',
        title: '',
        streamUrl: channelUrl,
        thumbnailUrl: '',
        viewerCount: null,
        error: `TikTok HTTP ${resp.status}`,
      };
    }

    const html = await resp.text();
    if (html.includes('captcha') && html.length < 30_000) {
      return {
        status: 'blocked',
        isLive: false,
        liveId: '',
        title: '',
        streamUrl: channelUrl,
        thumbnailUrl: '',
        viewerCount: null,
        error: 'TikTok вимагає капчу при перевірці',
      };
    }

    const liveRoomMatch = html.match(/"liveRoom":\{[^}]*"status":(\d+)/);
    const roomIdMatch = html.match(/"roomId":"(\d{10,25})"/);
    const isLive = liveRoomMatch ? liveRoomMatch[1] === '2' : false;

    if (!isLive) {
      return {
        status: 'offline',
        isLive: false,
        liveId: '',
        title: '',
        streamUrl: channelUrl,
        thumbnailUrl: '',
        viewerCount: null,
        error: '',
      };
    }

    const roomId = roomIdMatch ? roomIdMatch[1] : 'active';
    const titleMatch = html.match(/"title":"([^"]{2,120})"/);
    const title = titleMatch
      ? sanitizeDiscordText(titleMatch[1], 140)
      : `Прямий ефір на TikTok`;

    return {
      status: 'live',
      isLive: true,
      liveId: `tiktok:${roomId}`,
      title,
      streamUrl: channelUrl,
      thumbnailUrl: '',
      viewerCount: null,
      error: '',
    };
  } catch {
    return {
      status: 'error',
      isLive: false,
      liveId: '',
      title: '',
      streamUrl: channelUrl,
      thumbnailUrl: '',
      viewerCount: null,
      error: 'Таймаут перевірки TikTok',
    };
  }
}

async function checkChannelByPlatform(
  platform: TrackedPlatform,
  handle: string
): Promise<PlatformCheckResult> {
  switch (platform) {
    case 'Twitch':
      return checkTwitchChannel(handle);
    case 'YouTube':
      return checkYouTubeChannel(handle);
    case 'Kick':
      return checkKickChannel(handle);
    case 'TikTok':
      return checkTikTokChannel(handle);
  }
}

function shouldSendDiscordNotification(
  previous: TrackedStreamerRuntimeState | undefined,
  nextCheck: PlatformCheckResult
): boolean {
  if (!nextCheck.isLive || nextCheck.status !== 'live') return false;
  if (!previous) return true;

  // If the channel has a unique live/video/room ID and it matches what we already announced, skip
  const isGenericId = nextCheck.liveId.endsWith(':active');
  if (!isGenericId && previous.lastNotifiedLiveId === nextCheck.liveId) {
    return false;
  }

  // If previously observed offline, notify again when starting a new live session
  if (!previous.isLive) {
    if (isGenericId && previous.lastNotifiedAt) {
      const elapsed = Date.now() - Date.parse(previous.lastNotifiedAt);
      if (Number.isFinite(elapsed) && elapsed < 10 * 60 * 1000) {
        return false;
      }
    }
    return true;
  }

  // Already marked live with generic ID: enforce cooldown to avoid duplicate spam
  if (isGenericId && previous.lastNotifiedAt) {
    const elapsed = Date.now() - Date.parse(previous.lastNotifiedAt);
    if (Number.isFinite(elapsed) && elapsed < GENERIC_LIVE_COOLDOWN_MS) {
      return false;
    }
    return true;
  }

  return previous.lastNotifiedLiveId !== nextCheck.liveId;
}

function buildStreamAnnouncementPayload(params: {
  platform: TrackedPlatform;
  handle: string;
  displayName: string;
  title: string;
  streamUrl: string;
  thumbnailUrl?: string;
  promoCode?: string;
  viewerCount?: number | null;
  isTest?: boolean;
  testerName?: string;
}): Record<string, unknown> {
  const safeName = sanitizeDiscordText(params.displayName || params.handle, 40) || params.handle;
  const safeTitle =
    sanitizeDiscordText(params.title || `Прямий ефір ${safeName}`, 140) ||
    `Прямий ефір ${safeName}`;
  const safePromo = sanitizeDiscordText(params.promoCode || '', 32);
  const safeTester = sanitizeDiscordText(params.testerName || 'Адміністратор', 40);
  const emoji = PLATFORM_EMOJI[params.platform];
  const bar = '━━━━━━━━━━━━━━━━━━━━━━━━━━';

  const descriptionLines = [
    bar,
    `🎙️ **${safeName}** запустив(ла) трансляцію на **${params.platform}**!`,
    '',
    `> 💬 ${safeTitle}`,
  ];
  if (safePromo) {
    descriptionLines.push('', `💎 **Промокод:** \`${safePromo}\` — активуй у грі`);
  }
  descriptionLines.push(bar);

  const fields: Array<{ name: string; value: string; inline: boolean }> = [
    { name: `${emoji} Платформа`, value: `**${params.platform}**`, inline: true },
    { name: '👤 Канал', value: `\`@${params.handle}\``, inline: true },
  ];
  if (typeof params.viewerCount === 'number' && params.viewerCount >= 0) {
    fields.push({ name: '👁️ Глядачів', value: `**${params.viewerCount}**`, inline: true });
  }
  fields.push({
    name: params.isTest ? '📺 Посилання на канал' : '▶️ Дивитися ефір',
    value: `[**Перейти на ${params.platform} →**](${params.streamUrl})`,
    inline: false,
  });

  const embed: Record<string, unknown> = {
    author: {
      name: params.isTest
        ? '🧪 STAR famQ  ·  ТЕСТ АНОНСУ'
        : '🔴 STAR famQ  ·  MEDIA LIVE',
    },
    title: params.isTest ? `▸ [ТЕСТ] ${safeTitle}` : `▸ ${safeTitle}`,
    url: params.streamUrl,
    description: descriptionLines.join('\n'),
    color: PLATFORM_COLORS[params.platform],
    fields,
    footer: {
      text: params.isTest
        ? `Тест запустив: ${safeTester} · STAR famQ · GTA 5 RP`
        : 'STAR famQ · GTA 5 RP · Автоматичний анонс стріму',
    },
    timestamp: new Date().toISOString(),
  };

  if (params.thumbnailUrl && params.thumbnailUrl.startsWith('https://')) {
    embed.image = { url: params.thumbnailUrl };
  }

  const content = params.isTest
    ? `@everyone\n🧪 **[ТЕСТ]** ${emoji} **${safeName}** вже в прямому ефірі на **${params.platform}** — залітай на стрім! 🔥`
    : `@everyone\n🔴 **${safeName}** вже в прямому ефірі на **${params.platform}** — залітай на стрім! 🔥`;

  return {
    username: 'STAR famQ · LIVE',
    content,
    embeds: [embed],
  };
}

async function sendLiveDiscordAnnouncement(
  config: StreamMonitorConfig,
  streamer: TrackedStreamerDoc,
  check: PlatformCheckResult
): Promise<boolean> {
  const webhookUrl = config.getMediaWebhookUrl();
  if (!webhookUrl) return false;

  const payload = buildStreamAnnouncementPayload({
    platform: streamer.platform,
    handle: streamer.handle,
    displayName: streamer.displayName,
    title: check.title,
    streamUrl: check.streamUrl,
    thumbnailUrl: check.thumbnailUrl,
    promoCode: streamer.promoCode,
    viewerCount: check.viewerCount,
    isTest: false,
  });

  try {
    const resp = await config.postToDiscord(webhookUrl, payload, { allowEveryone: true });
    return resp.ok;
  } catch {
    return false;
  }
}

export async function sendTestTrackedAnnouncement(params: {
  platform: TrackedPlatform;
  handle: string;
  displayName: string;
  promoCode?: string;
  testerName: string;
}): Promise<{ ok: boolean; error?: 'WEBHOOK_NOT_CONFIGURED' | 'INVALID_INPUT' | 'DISCORD_REJECTED' | 'DISCORD_UNREACHABLE' }> {
  if (!monitorConfig) {
    return { ok: false, error: 'WEBHOOK_NOT_CONFIGURED' };
  }
  const webhookUrl = monitorConfig.getMediaWebhookUrl();
  if (!webhookUrl) {
    return { ok: false, error: 'WEBHOOK_NOT_CONFIGURED' };
  }

  const handle = params.handle.trim();
  if (!VALID_PLATFORMS.has(params.platform) || !VALID_HANDLE_REGEX.test(handle)) {
    return { ok: false, error: 'INVALID_INPUT' };
  }

  const channelUrl = buildChannelUrl(params.platform, handle);
  const payload = buildStreamAnnouncementPayload({
    platform: params.platform,
    handle,
    displayName: params.displayName || handle,
    title: `Прямий ефір ${params.displayName || handle} · GTA 5 RP STAR famQ`,
    streamUrl: channelUrl,
    promoCode: params.promoCode,
    isTest: true,
    testerName: params.testerName,
  });

  try {
    const resp = await monitorConfig.postToDiscord(webhookUrl, payload, { allowEveryone: true });
    if (!resp.ok) {
      return { ok: false, error: 'DISCORD_REJECTED' };
    }
    return { ok: true };
  } catch {
    return { ok: false, error: 'DISCORD_UNREACHABLE' };
  }
}

export async function checkTrackedStreamersNow(): Promise<{
  checkedCount: number;
  notifiedCount: number;
  statuses: TrackedStreamerRuntimeState[];
}> {
  if (!monitorConfig) {
    return { checkedCount: 0, notifiedCount: 0, statuses: [] };
  }
  if (checkInFlight) {
    return checkInFlight;
  }

  const config = monitorConfig;
  checkInFlight = (async () => {
    let streamers: TrackedStreamerDoc[] = [];
    try {
      streamers = await fetchTrackedStreamersFromFirestore(config);
    } catch (err) {
      console.warn('Stream monitor could not read tracked_streamers:', (err as Error)?.message || err);
      return {
        checkedCount: 0,
        notifiedCount: 0,
        statuses: Object.values(channelStates),
      };
    }

    const activeStreamers = streamers.filter((s) => s.active);
    const activeIds = new Set(streamers.map((s) => s.id));
    for (const key of Object.keys(channelStates)) {
      if (!activeIds.has(key)) {
        delete channelStates[key];
      }
    }

    let notifiedCount = 0;
    const nowIso = new Date().toISOString();

    for (const streamer of activeStreamers) {
      const prev = channelStates[streamer.id];
      const check = await checkChannelByPlatform(streamer.platform, streamer.handle);
      let lastNotifiedAt = prev?.lastNotifiedAt || null;
      let lastNotifiedLiveId = prev?.lastNotifiedLiveId || '';

      if (shouldSendDiscordNotification(prev, check)) {
        const sent = await sendLiveDiscordAnnouncement(config, streamer, check);
        if (sent) {
          notifiedCount += 1;
          lastNotifiedAt = nowIso;
          lastNotifiedLiveId = check.liveId;
        }
      }

      // If Twitch/YouTube/etc. returned error/blocked while previously known live, keep lastNotifiedLiveId
      const effectiveIsLive = check.status === 'live';
      channelStates[streamer.id] = {
        id: streamer.id,
        platform: streamer.platform,
        handle: streamer.handle,
        status: check.status,
        isLive: effectiveIsLive,
        liveId: check.liveId,
        title: check.title,
        streamUrl: check.streamUrl,
        thumbnailUrl: check.thumbnailUrl,
        viewerCount: check.viewerCount,
        lastCheckedAt: nowIso,
        lastNotifiedAt,
        lastNotifiedLiveId,
        error: check.error,
      };
    }

    lastPollAt = nowIso;
    saveStateToDisk();

    return {
      checkedCount: activeStreamers.length,
      notifiedCount,
      statuses: Object.values(channelStates),
    };
  })();

  try {
    return await checkInFlight;
  } finally {
    checkInFlight = null;
  }
}

export function getTrackedStreamersStatusSnapshot(): {
  monitorActive: boolean;
  pollIntervalSec: number;
  lastPollAt: string | null;
  webhookConfigured: boolean;
  twitchApiConfigured: boolean;
  statuses: TrackedStreamerRuntimeState[];
} {
  return {
    monitorActive: Boolean(monitorTimer || monitorConfig),
    pollIntervalSec: Math.round(POLL_INTERVAL_MS / 1000),
    lastPollAt,
    webhookConfigured: Boolean(monitorConfig?.getMediaWebhookUrl()),
    twitchApiConfigured: Boolean(
      (process.env.TWITCH_CLIENT_ID || '').trim() &&
        (process.env.TWITCH_CLIENT_SECRET || '').trim()
    ),
    statuses: Object.values(channelStates),
  };
}

export function startStreamMonitor(config: StreamMonitorConfig): void {
  monitorConfig = config;
  loadStateFromDisk();

  if (initialTimer) clearTimeout(initialTimer);
  if (monitorTimer) clearInterval(monitorTimer);

  initialTimer = setTimeout(() => {
    void checkTrackedStreamersNow().catch(() => {
      // Never crash the server on polling errors
    });
  }, INITIAL_DELAY_MS);

  monitorTimer = setInterval(() => {
    void checkTrackedStreamersNow().catch(() => {
      // Never crash the server on polling errors
    });
  }, POLL_INTERVAL_MS);
}
