import React, { useEffect, useState } from 'react';
import { Check, Lock, MessageSquare, Pencil, Plus, RefreshCw, Send, Shield, Trash2, UserCheck, UserX, X } from 'lucide-react';
import {
  AdminRole,
  AdminUserRecord,
  BOOTSTRAPPED_SUPER_ADMIN_EMAIL,
  RecruitmentSettingsRecord,
  RoleDefinitionRecord,
} from '../../types';
import {
  fetchDiscordWebhookStatus,
  removeAdminUser,
  saveRecruitmentSettings,
  sendDiscordDevLogTestNotification,
  sendDiscordMediaTestNotification,
  sendDiscordTestNotification,
  updateAdminNickname,
  upsertAdminUser,
} from '../../services/firestoreService';
import { BLUEPRINT_LIMITS, VALID_EMAIL_REGEX } from '../../utils/validation';

interface AdminSettingsViewProps {
  role: AdminRole;
  currentUserEmail: string;
  settings: RecruitmentSettingsRecord;
  admins: AdminUserRecord[];
  roles: RoleDefinitionRecord[];
}

export function AdminSettingsView({
  role,
  currentUserEmail,
  settings,
  admins,
  roles,
}: AdminSettingsViewProps) {
  const isSuper = role === 'super_admin';

  // Recruitment settings form state
  const [recruitmentOpen, setRecruitmentOpen] = useState(settings.recruitmentOpen);
  const [minHours, setMinHours] = useState(String(settings.minHoursRequired));
  const [minAge, setMinAge] = useState(String(settings.minAgeRequired));
  const [discordUrl, setDiscordUrl] = useState(settings.discordInviteUrl);
  const [announcement, setAnnouncement] = useState(settings.announcement);
  const [savingSettings, setSavingSettings] = useState(false);
  const [settingsSavedMsg, setSettingsSavedMsg] = useState<string | null>(null);

  // New admin form state
  const [newEmail, setNewEmail] = useState('');
  const [newName, setNewName] = useState('');
  const [newRole, setNewRole] = useState<AdminRole>('admin');
  const [adminError, setAdminError] = useState<string | null>(null);
  const [savingAdmin, setSavingAdmin] = useState(false);
  const [confirmRemoveEmail, setConfirmRemoveEmail] = useState<string | null>(null);
  const [editingEmail, setEditingEmail] = useState<string | null>(null);
  const [editingNickname, setEditingNickname] = useState('');
  const [nicknameError, setNicknameError] = useState<string | null>(null);

  // Discord webhook diagnostics state
  const [discordStatusLoading, setDiscordStatusLoading] = useState(true);
  const [discordConfigured, setDiscordConfigured] = useState(false);
  const [discordInvalidFormat, setDiscordInvalidFormat] = useState(false);
  const [discordMediaConfigured, setDiscordMediaConfigured] = useState(false);
  const [discordMediaInvalidFormat, setDiscordMediaInvalidFormat] = useState(false);
  const [devlogConfigured, setDevlogConfigured] = useState(false);
  const [devlogInvalidFormat, setDevlogInvalidFormat] = useState(false);
  const [devlogVersion, setDevlogVersion] = useState<string | null>(null);
  const [devlogLastSentVersion, setDevlogLastSentVersion] = useState<string | null>(null);
  const [devlogLastSentAt, setDevlogLastSentAt] = useState<string | null>(null);
  const [testingDiscord, setTestingDiscord] = useState(false);
  const [discordTestResult, setDiscordTestResult] = useState<string | null>(null);
  const [testingMediaDiscord, setTestingMediaDiscord] = useState(false);
  const [discordMediaTestResult, setDiscordMediaTestResult] = useState<string | null>(null);
  const [testingDevLog, setTestingDevLog] = useState(false);
  const [devlogTestResult, setDevlogTestResult] = useState<string | null>(null);

  const loadDiscordStatus = async () => {
    setDiscordStatusLoading(true);
    try {
      const res = await fetchDiscordWebhookStatus();
      setDiscordConfigured(res.configured);
      setDiscordInvalidFormat(res.invalidFormat);
      setDiscordMediaConfigured(res.mediaConfigured);
      setDiscordMediaInvalidFormat(res.mediaInvalidFormat);
      setDevlogConfigured(res.devlogConfigured);
      setDevlogInvalidFormat(res.devlogInvalidFormat);
      setDevlogVersion(res.devlogVersion);
      setDevlogLastSentVersion(res.devlogLastSentVersion);
      setDevlogLastSentAt(res.devlogLastSentAt);
    } catch {
      setDiscordConfigured(false);
      setDiscordMediaConfigured(false);
      setDevlogConfigured(false);
    } finally {
      setDiscordStatusLoading(false);
    }
  };

  useEffect(() => {
    void loadDiscordStatus();
  }, []);

  useEffect(() => {
    setRecruitmentOpen(settings.recruitmentOpen);
    setMinHours(String(settings.minHoursRequired));
    setMinAge(String(settings.minAgeRequired));
    setDiscordUrl(settings.discordInviteUrl);
    setAnnouncement(settings.announcement);
  }, [settings]);

  const handleTestDiscord = async () => {
    setTestingDiscord(true);
    setDiscordTestResult(null);
    try {
      await sendDiscordTestNotification();
      setDiscordTestResult('Тестове повідомлення успішно надіслано у ваш Discord канал.');
    } catch (err) {
      const msg = err instanceof Error ? err.message : '';
      if (msg === 'WEBHOOK_NOT_CONFIGURED') {
        setDiscordTestResult('Спершу додайте DISCORD_WEBHOOK_URL у Secrets проєкту.');
      } else {
        setDiscordTestResult('Не вдалося надіслати повідомлення у Discord. Перевірте URL вебхука.');
      }
    } finally {
      setTestingDiscord(false);
    }
  };

  const handleTestMediaDiscord = async () => {
    setTestingMediaDiscord(true);
    setDiscordMediaTestResult(null);
    try {
      await sendDiscordMediaTestNotification();
      setDiscordMediaTestResult(
        'Тестовий анонс стріму з тегом @everyone успішно надіслано у ваш Discord канал.'
      );
    } catch (err) {
      const msg = err instanceof Error ? err.message : '';
      if (msg === 'MEDIA_WEBHOOK_NOT_CONFIGURED') {
        setDiscordMediaTestResult('Спершу додайте DISCORD_MEDIA_WEBHOOK_URL у Secrets проєкту.');
      } else {
        setDiscordMediaTestResult(
          'Не вдалося надіслати медіа-сповіщення у Discord. Перевірте URL вебхука.'
        );
      }
    } finally {
      setTestingMediaDiscord(false);
    }
  };

  const handleTestDevLogDiscord = async () => {
    setTestingDevLog(true);
    setDevlogTestResult(null);
    try {
      await sendDiscordDevLogTestNotification();
      setDevlogTestResult(
        'Тестовий «Dev log website — STAR FamQ ✨» успішно надіслано у ваш Discord канал.'
      );
    } catch (err) {
      const msg = err instanceof Error ? err.message : '';
      if (msg === 'DEVLOG_WEBHOOK_NOT_CONFIGURED') {
        setDevlogTestResult('Спершу додайте DISCORD_DEVLOG_WEBHOOK_URL у Secrets проєкту.');
      } else {
        setDevlogTestResult(
          'Не вдалося надіслати Dev log у Discord. Перевірте URL вебхука.'
        );
      }
    } finally {
      setTestingDevLog(false);
    }
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isSuper) return;
    setSavingSettings(true);
    setSettingsSavedMsg(null);
    try {
      await saveRecruitmentSettings({
        recruitmentOpen,
        minHoursRequired: Number(minHours) || 0,
        minAgeRequired: Number(minAge) || 16,
        discordInviteUrl: discordUrl,
        announcement,
        actorEmail: currentUserEmail,
      });
      setSettingsSavedMsg('Налаштування рекрутингу збережено у Firestore.');
    } finally {
      setSavingSettings(false);
    }
  };

  const handleAddAdmin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isSuper) return;
    setAdminError(null);
    const cleanEmail = newEmail.trim().toLowerCase();
    const cleanName = newName.trim();

    if (!VALID_EMAIL_REGEX.test(cleanEmail)) {
      setAdminError('Вкажіть коректний Google Email адміністратора.');
      return;
    }
    if (cleanName.length < BLUEPRINT_LIMITS.displayName.min) {
      setAdminError('Ім’я або нікнейм адміністратора має містити мінімум 2 символи.');
      return;
    }

    const exists = admins.some((a) => a.email === cleanEmail);
    setSavingAdmin(true);
    try {
      await upsertAdminUser({
        email: cleanEmail,
        displayName: cleanName,
        role: newRole,
        active: true,
        actorEmail: currentUserEmail,
        isNew: !exists,
      });
      setNewEmail('');
      setNewName('');
      setNewRole('admin');
    } catch {
      setAdminError('Не вдалося додати адміністратора.');
    } finally {
      setSavingAdmin(false);
    }
  };

  const handleToggleActive = async (admin: AdminUserRecord) => {
    if (!isSuper || admin.email === BOOTSTRAPPED_SUPER_ADMIN_EMAIL) return;
    setSavingAdmin(true);
    try {
      await upsertAdminUser({
        email: admin.email,
        displayName: admin.displayName,
        role: admin.role,
        active: !admin.active,
        actorEmail: currentUserEmail,
        isNew: false,
      });
    } finally {
      setSavingAdmin(false);
    }
  };

  const handleToggleRole = async (admin: AdminUserRecord) => {
    if (!isSuper || admin.email === BOOTSTRAPPED_SUPER_ADMIN_EMAIL) return;
    setSavingAdmin(true);
    try {
      await upsertAdminUser({
        email: admin.email,
        displayName: admin.displayName,
        role: admin.role === 'super_admin' ? 'admin' : 'super_admin',
        active: admin.active,
        actorEmail: currentUserEmail,
        isNew: false,
      });
    } finally {
      setSavingAdmin(false);
    }
  };

  const handleRemoveAdmin = async (email: string) => {
    if (!isSuper) return;
    setSavingAdmin(true);
    try {
      await removeAdminUser(email);
      setConfirmRemoveEmail(null);
    } finally {
      setSavingAdmin(false);
    }
  };

  const startEditNickname = (admin: AdminUserRecord) => {
    setNicknameError(null);
    setEditingEmail(admin.email);
    setEditingNickname(admin.displayName);
  };

  const handleSaveNickname = async (admin: AdminUserRecord) => {
    const cleanName = editingNickname.trim();
    if (cleanName.length < BLUEPRINT_LIMITS.displayName.min) {
      setNicknameError('Нікнейм має містити мінімум 2 символи.');
      return;
    }

    setNicknameError(null);
    setSavingAdmin(true);
    try {
      await updateAdminNickname({
        email: admin.email,
        displayName: cleanName,
      });
      setEditingEmail(null);
      setEditingNickname('');
    } catch {
      setNicknameError('Не вдалося змінити нікнейм адміністратора.');
    } finally {
      setSavingAdmin(false);
    }
  };

  return (
    <div className="space-y-8">
      <div>
        <p className="text-xs font-medium tracking-[0.18em] uppercase text-zinc-400">
          Конфігурація та доступ
        </p>
        <h1 className="mt-1 font-gothic text-3xl sm:text-4xl font-bold chrome-text">
          Налаштування системи
        </h1>
      </div>

      {!isSuper && (
        <div className="chrome-surface border border-zinc-700/70 p-4 flex items-center gap-3 text-sm text-zinc-300">
          <Lock className="w-4 h-4 text-zinc-400 shrink-0" />
          <span>
            У вас роль Адміністратора. Редагування налаштувань рекрутингу та списку адміністрації
            доступне лише для SUPER ADMIN.
          </span>
        </div>
      )}

      {/* Recruitment Settings */}
      <section className="chrome-surface border border-zinc-800 p-5 sm:p-7 space-y-5">
        <div className="flex items-center justify-between gap-4 border-b border-zinc-800 pb-4">
          <h2 className="font-gothic text-2xl font-bold chrome-text">Параметри набору</h2>
          <span className="text-xs font-mono-tabular text-zinc-400">
            {recruitmentOpen ? 'Статус: Відкрито' : 'Статус: Зачинено'}
          </span>
        </div>

        <form onSubmit={handleSaveSettings} className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-4 bg-[#070709] border border-zinc-800 p-4">
            <div>
              <p className="text-sm font-medium text-zinc-100">Прийом нових заявок на сайті</p>
              <p className="text-xs text-zinc-400 mt-0.5">
                Визначає, чи доступна форма подання анкети для відвідувачів.
              </p>
            </div>
            <button
              type="button"
              disabled={!isSuper}
              onClick={() => setRecruitmentOpen((prev) => !prev)}
              className={`px-4 py-2 text-xs font-bold transition-colors min-h-[40px] whitespace-nowrap disabled:opacity-50 ${
                recruitmentOpen
                  ? 'chrome-button'
                  : 'border border-zinc-700 bg-zinc-900 text-zinc-300'
              }`}
            >
              {recruitmentOpen ? 'Набір відкрито' : 'Набір зачинено'}
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-medium text-zinc-300 mb-1.5">
                Мінімум годин у грі
              </label>
              <input
                type="number"
                inputMode="numeric"
                min={0}
                max={10000}
                disabled={!isSuper}
                value={minHours}
                onChange={(e) => setMinHours(e.target.value)}
                className="w-full rounded-xl bg-[#060608] border border-zinc-800 focus:border-zinc-300 focus:outline-none px-3.5 py-2.5 min-h-[44px] text-base sm:text-sm font-mono-tabular text-zinc-100 disabled:opacity-60"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-zinc-300 mb-1.5">
                Мінімальний вік
              </label>
              <input
                type="number"
                inputMode="numeric"
                min={14}
                max={30}
                disabled={!isSuper}
                value={minAge}
                onChange={(e) => setMinAge(e.target.value)}
                className="w-full rounded-xl bg-[#060608] border border-zinc-800 focus:border-zinc-300 focus:outline-none px-3.5 py-2.5 min-h-[44px] text-base sm:text-sm font-mono-tabular text-zinc-100 disabled:opacity-60"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-zinc-300 mb-1.5">
                Посилання на Discord
              </label>
              <input
                type="url"
                disabled={!isSuper}
                maxLength={BLUEPRINT_LIMITS.discordInviteUrl.max}
                value={discordUrl}
                onChange={(e) => setDiscordUrl(e.target.value)}
                className="w-full rounded-xl bg-[#060608] border border-zinc-800 focus:border-zinc-300 focus:outline-none px-3.5 py-2.5 min-h-[44px] text-base sm:text-sm text-zinc-100 disabled:opacity-60"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-zinc-300 mb-1.5">
              Оголошення на сторінці вимог
            </label>
            <textarea
              rows={2}
              disabled={!isSuper}
              maxLength={BLUEPRINT_LIMITS.announcement.max}
              value={announcement}
              onChange={(e) => setAnnouncement(e.target.value)}
              className="w-full rounded-xl bg-[#060608] border border-zinc-800 focus:border-zinc-300 focus:outline-none px-3.5 py-2.5 text-base sm:text-sm text-zinc-100 disabled:opacity-60"
            />
          </div>

          {settingsSavedMsg && (
            <p className="text-xs text-zinc-200 inline-flex items-center gap-1.5">
              <Check className="w-4 h-4" />
              {settingsSavedMsg}
            </p>
          )}

          {isSuper && (
            <div className="flex justify-end">
              <button
                type="submit"
                disabled={savingSettings}
                className="chrome-button w-full sm:w-auto px-5 py-2.5 text-xs sm:text-sm font-bold disabled:opacity-50 min-h-[44px]"
              >
                {savingSettings ? 'Збереження...' : 'Зберегти параметри'}
              </button>
            </div>
          )}
        </form>
      </section>

      {/* Discord Applications Webhook Integration */}
      <section className="chrome-surface border border-zinc-800 p-5 sm:p-7 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-zinc-800 pb-4">
          <div className="flex items-center gap-2.5">
            <MessageSquare className="w-5 h-5 text-zinc-200" />
            <h2 className="font-gothic text-2xl font-bold chrome-text">
              Сповіщення про нові заявки у Discord
            </h2>
          </div>

          <span className="text-xs font-mono-tabular px-3 py-1 border border-zinc-700 bg-[#070709] text-zinc-200">
            {discordStatusLoading
              ? 'Перевірка...'
              : discordConfigured
                ? 'Статус: Підключено'
                : discordInvalidFormat
                  ? 'Статус: Некоректний формат URL'
                  : 'Статус: Очікує DISCORD_WEBHOOK_URL'}
          </span>
        </div>

        <p className="text-sm text-zinc-300 leading-relaxed">
          Коли кандидат заповнює анкету на сайті, сервер автоматично надсилає картку нової заявки у
          ваш канал Discord через{' '}
          <span className="font-mono-tabular text-zinc-100">DISCORD_WEBHOOK_URL</span>.
        </p>

        <ol className="space-y-2 text-xs sm:text-sm text-zinc-400 bg-[#070709] border border-zinc-800 p-4 list-decimal list-inside">
          <li>
            У Discord створіть вебхук для каналу заявок (Налаштування каналу → Інтеграції → Вебхуки)
            та скопіюйте URL.
          </li>
          <li>
            У панелі <span className="text-zinc-200">Secrets</span> додайте секрет із назвою{' '}
            <span className="font-mono-tabular text-zinc-100">DISCORD_WEBHOOK_URL</span>.
          </li>
          <li>
            Натисніть кнопку перевірки нижче, щоб надіслати тестове сповіщення у Discord.
          </li>
        </ol>

        {discordTestResult && (
          <p className="text-xs sm:text-sm text-zinc-200 bg-[#070709] border border-zinc-700 px-4 py-3">
            {discordTestResult}
          </p>
        )}

        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-end gap-3">
          <button
            type="button"
            disabled={discordStatusLoading}
            onClick={() => void loadDiscordStatus()}
            className="chrome-outline-button w-full sm:w-auto inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs sm:text-sm font-medium min-h-[44px] disabled:opacity-50 cursor-pointer"
          >
            <RefreshCw className="w-4 h-4" />
            Оновити статус
          </button>

          <button
            type="button"
            disabled={testingDiscord || !discordConfigured}
            onClick={() => void handleTestDiscord()}
            className="chrome-button w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 py-2.5 text-xs sm:text-sm font-bold min-h-[44px] disabled:opacity-50 cursor-pointer"
          >
            <Send className="w-4 h-4" />
            {testingDiscord ? 'Надсилання...' : 'Надіслати тест у вебхук'}
          </button>
        </div>
      </section>

      {/* Discord Media Channel Webhook Integration (@everyone) */}
      <section className="chrome-surface border border-zinc-800 p-5 sm:p-7 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-zinc-800 pb-4">
          <div className="flex items-center gap-2.5">
            <MessageSquare className="w-5 h-5 text-zinc-200" />
            <h2 className="font-gothic text-2xl font-bold chrome-text">
              Сповіщення Медіа у Discord (@everyone)
            </h2>
          </div>

          <span className="text-xs font-mono-tabular px-3 py-1 border border-zinc-700 bg-[#070709] text-zinc-200">
            {discordStatusLoading
              ? 'Перевірка...'
              : discordMediaConfigured
                ? 'Статус: Підключено'
                : discordMediaInvalidFormat
                  ? 'Статус: Некоректний формат URL'
                  : 'Статус: Очікує DISCORD_MEDIA_WEBHOOK_URL'}
          </span>
        </div>

        <p className="text-sm text-zinc-300 leading-relaxed">
          Коли будь-який стрімер, доданий в адмін-панелі (Twitch, YouTube, Kick або TikTok),
          запускає прямий ефір, сервер автоматично надсилає анонс з тегом{' '}
          <span className="font-mono-tabular text-white">@everyone</span>, посиланням і промокодом у
          ваш канал Discord.
        </p>

        <ol className="space-y-2 text-xs sm:text-sm text-zinc-400 bg-[#070709] border border-zinc-800 p-4 list-decimal list-inside">
          <li>
            У Discord створіть вебхук для каналу новин/стрімів ({' '}
            <span className="text-zinc-200">Налаштування каналу → Інтеграції → Вебхуки</span>) та скопіюйте URL.
          </li>
          <li>
            У панелі <span className="text-zinc-200">Secrets</span> додайте секрет із назвою{' '}
            <span className="font-mono-tabular text-zinc-100">DISCORD_MEDIA_WEBHOOK_URL</span>.
          </li>
          <li>
            Натисніть тестову кнопку нижче, щоб перевірити доставку анонсу з тегом{' '}
            <span className="font-mono-tabular text-zinc-100">@everyone</span>.
          </li>
        </ol>

        {discordMediaTestResult && (
          <p className="text-xs sm:text-sm text-zinc-200 bg-[#070709] border border-zinc-700 px-4 py-3">
            {discordMediaTestResult}
          </p>
        )}

        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-end gap-3">
          <button
            type="button"
            disabled={discordStatusLoading}
            onClick={() => void loadDiscordStatus()}
            className="chrome-outline-button w-full sm:w-auto inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs sm:text-sm font-medium min-h-[44px] disabled:opacity-50 cursor-pointer"
          >
            <RefreshCw className="w-4 h-4" />
            Оновити статус
          </button>

          <button
            type="button"
            disabled={testingMediaDiscord || !discordMediaConfigured}
            onClick={() => void handleTestMediaDiscord()}
            className="chrome-button w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 py-2.5 text-xs sm:text-sm font-bold min-h-[44px] disabled:opacity-50 cursor-pointer"
          >
            <Send className="w-4 h-4" />
            {testingMediaDiscord ? 'Надсилання...' : 'Надіслати тестове медіа-сповіщення'}
          </button>
        </div>
      </section>

      {/* Discord Website Dev Log Webhook Integration */}
      <section className="chrome-surface border border-zinc-800 p-5 sm:p-7 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-zinc-800 pb-4">
          <div className="flex items-center gap-2.5">
            <MessageSquare className="w-5 h-5 text-zinc-200" />
            <h2 className="font-gothic text-2xl font-bold chrome-text">
              Dev log website у Discord (оновлення сайту)
            </h2>
          </div>

          <span className="text-xs font-mono-tabular px-3 py-1 border border-zinc-700 bg-[#070709] text-zinc-200">
            {discordStatusLoading
              ? 'Перевірка...'
              : devlogConfigured
                ? 'Статус: Підключено'
                : devlogInvalidFormat
                  ? 'Статус: Некоректний формат URL'
                  : 'Статус: Очікує DISCORD_DEVLOG_WEBHOOK_URL'}
          </span>
        </div>

        <p className="text-sm text-zinc-300 leading-relaxed">
          Автоматично надсилає в Discord тепле та точне сповіщення{' '}
          <span className="text-white font-semibold">«Dev log website — STAR FamQ ✨»</span>{' '}
          коли перезапускається бойова версія сайту з новим релізом у{' '}
          <span className="font-mono-tabular text-zinc-100">devlog.config.json</span>. Відвідування,
          оновлення сторінок або тестові dev-перезапуски не дублюють відправку.
        </p>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs bg-[#070709] border border-zinc-800 p-4">
          <div>
            <p className="text-zinc-500 uppercase tracking-wider">Актуальний реліз у конфігу</p>
            <p className="mt-1 font-mono-tabular text-sm font-semibold text-zinc-100">
              {devlogVersion ? `v${devlogVersion}` : 'Не визначено'}
            </p>
          </div>
          <div>
            <p className="text-zinc-500 uppercase tracking-wider">Останній надісланий Dev log</p>
            <p className="mt-1 font-mono-tabular text-sm text-zinc-200">
              {devlogLastSentVersion
                ? `v${devlogLastSentVersion}${devlogLastSentAt ? ` · ${new Date(devlogLastSentAt).toLocaleString('uk-UA')}` : ''}`
                : 'Ще не надсилався з поточного оточення'}
            </p>
          </div>
        </div>

        <ol className="space-y-2 text-xs sm:text-sm text-zinc-400 bg-[#070709] border border-zinc-800 p-4 list-decimal list-inside">
          <li>
            У Discord створіть вебхук для каналу новин оновлень сайту та скопіюйте його URL.
          </li>
          <li>
            У панелі <span className="text-zinc-200">Secrets</span> додайте секрет із назвою{' '}
            <span className="font-mono-tabular text-zinc-100">DISCORD_DEVLOG_WEBHOOK_URL</span>.
          </li>
          <li>
            Для нового релізу оновіть версію та точні пункти змін у{' '}
            <span className="font-mono-tabular text-zinc-100">devlog.config.json</span> — сповіщення
            надішлеться рівно один раз під час перезапуску/деплою нової версії сайту.
          </li>
        </ol>

        {devlogTestResult && (
          <p className="text-xs sm:text-sm text-zinc-200 bg-[#070709] border border-zinc-700 px-4 py-3">
            {devlogTestResult}
          </p>
        )}

        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-end gap-3">
          <button
            type="button"
            disabled={discordStatusLoading}
            onClick={() => void loadDiscordStatus()}
            className="chrome-outline-button w-full sm:w-auto inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs sm:text-sm font-medium min-h-[44px] disabled:opacity-50 cursor-pointer"
          >
            <RefreshCw className="w-4 h-4" />
            Оновити статус
          </button>

          <button
            type="button"
            disabled={testingDevLog || !devlogConfigured}
            onClick={() => void handleTestDevLogDiscord()}
            className="chrome-button w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 py-2.5 text-xs sm:text-sm font-bold min-h-[44px] disabled:opacity-50 cursor-pointer"
          >
            <Send className="w-4 h-4" />
            {testingDevLog ? 'Надсилання...' : 'Надіслати тестовий Dev log'}
          </button>
        </div>
      </section>

      {/* Roles Matrix */}
      <section className="chrome-surface border border-zinc-800 p-5 sm:p-7 space-y-4">
        <h2 className="font-gothic text-2xl font-bold chrome-text">Матриця ролей</h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {(roles.length > 0
            ? roles
            : [
                {
                  code: 'super_admin' as AdminRole,
                  title: 'SUPER ADMIN',
                  description:
                    'Повний доступ до заявок, видалення спаму, налаштувань рекрутингу та керування ролями адміністрації.',
                  canProcessApplications: true,
                  canDeleteApplications: true,
                  canManageAdmins: true,
                  canManageSettings: true,
                  updatedAt: null,
                },
                {
                  code: 'admin' as AdminRole,
                  title: 'Адміністратор',
                  description:
                    'Перегляд заявок, зміна статусів, внутрішні коментарі та аудит історії.',
                  canProcessApplications: true,
                  canDeleteApplications: false,
                  canManageAdmins: false,
                  canManageSettings: false,
                  updatedAt: null,
                },
              ]
          ).map((r) => (
            <div key={r.code} className="bg-[#070709] border border-zinc-800 p-4 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="font-semibold text-zinc-100 inline-flex items-center gap-2">
                  <Shield className="w-4 h-4 text-zinc-300" />
                  {r.title}
                </span>
                <span className="font-mono-tabular text-xs text-zinc-500">{r.code}</span>
              </div>
              <p className="text-xs text-zinc-400 leading-relaxed">{r.description}</p>
              <div className="pt-2 border-t border-zinc-800/80 grid grid-cols-2 gap-2 text-xs text-zinc-300">
                <span>Заявки: {r.canProcessApplications ? 'Так' : 'Ні'}</span>
                <span>Видалення спаму: {r.canDeleteApplications ? 'Так' : 'Ні'}</span>
                <span>Адміністратори: {r.canManageAdmins ? 'Так' : 'Ні'}</span>
                <span>Налаштування: {r.canManageSettings ? 'Так' : 'Ні'}</span>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Admins Management */}
      <section className="chrome-surface border border-zinc-800 p-5 sm:p-7 space-y-5">
        <h2 className="font-gothic text-2xl font-bold chrome-text">Склад адміністрації</h2>

        {isSuper && (
          <form
            onSubmit={handleAddAdmin}
            className="bg-[#070709] border border-zinc-800 p-4 space-y-4"
          >
            <p className="text-xs font-medium uppercase tracking-[0.14em] text-zinc-400">
              Надати доступ новому адміністратору
            </p>
            {adminError && <p className="text-xs text-zinc-200">{adminError}</p>}
            <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
              <input
                type="email"
                value={newEmail}
                onChange={(e) => setNewEmail(e.target.value)}
                placeholder="Google Email"
                className="sm:col-span-2 rounded-xl bg-[#050506] border border-zinc-800 focus:border-zinc-300 focus:outline-none px-3.5 py-2.5 min-h-[44px] text-base sm:text-sm text-zinc-100 placeholder:text-zinc-600"
              />
              <input
                type="text"
                value={newName}
                maxLength={BLUEPRINT_LIMITS.displayName.max}
                onChange={(e) => setNewName(e.target.value)}
                placeholder="Ім’я або нікнейм"
                className="rounded-xl bg-[#050506] border border-zinc-800 focus:border-zinc-300 focus:outline-none px-3.5 py-2.5 min-h-[44px] text-base sm:text-sm text-zinc-100 placeholder:text-zinc-600"
              />
              <select
                value={newRole}
                onChange={(e) => setNewRole(e.target.value as AdminRole)}
                className="rounded-xl bg-[#050506] border border-zinc-800 focus:border-zinc-300 focus:outline-none px-3.5 py-2.5 min-h-[44px] text-base sm:text-sm text-zinc-100"
              >
                <option value="admin">Адміністратор</option>
                <option value="super_admin">SUPER ADMIN</option>
              </select>
            </div>
            <div className="flex justify-end">
              <button
                type="submit"
                disabled={savingAdmin}
                className="chrome-button w-full sm:w-auto inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs sm:text-sm font-bold disabled:opacity-50 min-h-[44px]"
              >
                <Plus className="w-4 h-4" />
                Додати адміністратора
              </button>
            </div>
          </form>
        )}

        <div className="divide-y divide-zinc-800/80 border border-zinc-800 bg-[#070709]">
          {admins.length === 0 ? (
            <div className="p-6 text-center text-sm text-zinc-400">
              Список адміністраторів завантажується...
            </div>
          ) : (
            admins.map((item) => {
              const isFounder = item.email === BOOTSTRAPPED_SUPER_ADMIN_EMAIL;
              const isSelf = item.email.toLowerCase() === currentUserEmail.trim().toLowerCase();
              const canRename = isSuper || isSelf;
              const isEditingThis = editingEmail === item.email;

              return (
                <div
                  key={item.email}
                  className="p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3"
                >
                  <div className="min-w-0 flex-1">
                    {isEditingThis ? (
                      <div className="space-y-2 max-w-md">
                        <div className="flex flex-wrap items-center gap-2">
                          <input
                            type="text"
                            value={editingNickname}
                            maxLength={BLUEPRINT_LIMITS.displayName.max}
                            onChange={(e) => setEditingNickname(e.target.value)}
                            placeholder="Новий нікнейм адміна"
                            className="flex-1 min-w-[180px] rounded-xl bg-[#050506] border border-zinc-600 focus:border-white focus:outline-none px-3 py-1.5 min-h-[38px] text-base sm:text-sm text-white"
                          />
                          <button
                            type="button"
                            disabled={savingAdmin}
                            onClick={() => handleSaveNickname(item)}
                            className="chrome-button inline-flex items-center gap-1 px-3 py-1.5 text-xs font-bold min-h-[38px] cursor-pointer"
                          >
                            <Check className="w-3.5 h-3.5" />
                            Зберегти
                          </button>
                          <button
                            type="button"
                            disabled={savingAdmin}
                            onClick={() => {
                              setEditingEmail(null);
                              setNicknameError(null);
                            }}
                            className="chrome-outline-button inline-flex items-center gap-1 px-2.5 py-1.5 text-xs min-h-[38px] cursor-pointer"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        </div>
                        {nicknameError && <p className="text-xs text-zinc-300">{nicknameError}</p>}
                      </div>
                    ) : (
                      <>
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-semibold text-zinc-100">{item.displayName}</span>
                          <span className="text-xs text-zinc-500">·</span>
                          <span className="text-xs font-mono-tabular text-zinc-300">
                            {item.role === 'super_admin' ? 'SUPER ADMIN' : 'Адміністратор'}
                          </span>
                          <span className="text-xs text-zinc-500">·</span>
                          <span className="text-xs text-zinc-400">
                            {item.active ? 'Активний' : 'Заблоковано'}
                          </span>
                        </div>
                        <p className="text-xs text-zinc-500 mt-0.5 truncate">
                          {isSelf ? 'Ваш акаунт' : 'Пошта прихована'}
                        </p>
                      </>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    {canRename && !isEditingThis && (
                      <button
                        type="button"
                        disabled={savingAdmin}
                        onClick={() => startEditNickname(item)}
                        className="chrome-outline-button inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium min-h-[36px] cursor-pointer"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                        Змінити нікнейм
                      </button>
                    )}

                    {isSuper && !isFounder && (
                      <>
                        <button
                          type="button"
                          disabled={savingAdmin}
                          onClick={() => handleToggleRole(item)}
                          className="chrome-outline-button px-3 py-1.5 text-xs font-medium min-h-[36px] cursor-pointer"
                        >
                          Змінити роль
                        </button>
                        <button
                          type="button"
                          disabled={savingAdmin}
                          onClick={() => handleToggleActive(item)}
                          className="chrome-outline-button inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium min-h-[36px] cursor-pointer"
                        >
                          {item.active ? (
                            <>
                              <UserX className="w-3.5 h-3.5" /> Деактивувати
                            </>
                          ) : (
                            <>
                              <UserCheck className="w-3.5 h-3.5" /> Активувати
                            </>
                          )}
                        </button>

                        {confirmRemoveEmail === item.email ? (
                          <button
                            type="button"
                            disabled={savingAdmin}
                            onClick={() => handleRemoveAdmin(item.email)}
                            className="chrome-button px-3 py-1.5 text-xs font-bold min-h-[36px] cursor-pointer"
                          >
                            Підтвердити
                          </button>
                        ) : (
                          <button
                            type="button"
                            disabled={savingAdmin}
                            onClick={() => setConfirmRemoveEmail(item.email)}
                            aria-label={`Видалити адміністратора ${item.displayName}`}
                            className="border border-zinc-800 bg-zinc-950 hover:border-zinc-500 text-zinc-400 hover:text-white p-2 min-h-[36px] cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>
      </section>
    </div>
  );
}
