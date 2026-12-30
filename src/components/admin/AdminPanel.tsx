import React, { useEffect, useRef, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut, User } from 'firebase/auth';
import {
  ArrowLeft,
  Check,
  CheckCircle2,
  FileText,
  History,
  LayoutDashboard,
  LogIn,
  LogOut,
  Menu,
  Pencil,
  RotateCcw,
  Settings,
  Shield,
  ShieldAlert,
  Tv,
  X,
} from 'lucide-react';
import { auth, googleProvider } from '../../firebase';
import {
  DEFAULT_RECRUITMENT_SETTINGS,
  deleteSpamApplication,
  ensureSuperAdminSeedData,
  resolveAdminRoleForEmail,
  saveApplicationComment,
  subscribeAdmins,
  subscribeApplications,
  subscribeMediaMembers,
  subscribeMediaStreams,
  subscribeRecruitmentSettings,
  subscribeRoles,
  subscribeStatusHistory,
  updateAdminNickname,
  updateApplicationStatus,
} from '../../services/firestoreService';
import {
  AdminRole,
  AdminUserRecord,
  ApplicationRecord,
  ApplicationStatus,
  MediaMemberRecord,
  MediaStreamRecord,
  RecruitmentSettingsRecord,
  RoleDefinitionRecord,
  StatusHistoryRecord,
} from '../../types';
import { AdminDashboardView } from './AdminDashboardView';
import { AdminApplicationsView, ApplicationFilterTab } from './AdminApplicationsView';
import { AdminHistoryView } from './AdminHistoryView';
import { AdminMediaView } from './AdminMediaView';
import { AdminSettingsView } from './AdminSettingsView';
import { ApplicationModal } from './ApplicationModal';
import { MediaImage } from '../ChromeOrnaments';
import { BLUEPRINT_LIMITS, resolveAdminDisplayName } from '../../utils/validation';

type AdminSection = 'dashboard' | 'applications' | 'history' | 'media' | 'settings';

interface StatusToastState {
  app: ApplicationRecord;
  prevStatus: ApplicationStatus;
  message: string;
}

interface AdminPanelProps {
  onBackToSite: () => void;
  onOpenMedia?: () => void;
}

export function AdminPanel({ onBackToSite, onOpenMedia }: AdminPanelProps) {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [roleChecking, setRoleChecking] = useState(false);
  const [authorizedRole, setAuthorizedRole] = useState<AdminRole | null>(null);
  const [authError, setAuthError] = useState<string | null>(null);

  const [section, setSection] = useState<AdminSection>('dashboard');
  const [appsFilter, setAppsFilter] = useState<ApplicationFilterTab>('active');
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  const [applications, setApplications] = useState<ApplicationRecord[]>([]);
  const [history, setHistory] = useState<StatusHistoryRecord[]>([]);
  const [admins, setAdmins] = useState<AdminUserRecord[]>([]);
  const [roles, setRoles] = useState<RoleDefinitionRecord[]>([]);
  const [mediaMembers, setMediaMembers] = useState<MediaMemberRecord[]>([]);
  const [mediaStreams, setMediaStreams] = useState<MediaStreamRecord[]>([]);
  const [settings, setSettings] = useState<RecruitmentSettingsRecord>(DEFAULT_RECRUITMENT_SETTINGS);
  const [dataLoading, setDataLoading] = useState(true);

  const [selectedAppId, setSelectedAppId] = useState<string | null>(null);
  const [busyAppId, setBusyAppId] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [statusToast, setStatusToast] = useState<StatusToastState | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  const [editingOwnNickname, setEditingOwnNickname] = useState(false);
  const [ownNicknameInput, setOwnNicknameInput] = useState('');
  const [savingOwnNickname, setSavingOwnNickname] = useState(false);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (nextUser) => {
      setUser(nextUser);
      setAuthError(null);

      if (!nextUser || !nextUser.email) {
        setAuthorizedRole(null);
        setAuthReady(true);
        return;
      }

      setRoleChecking(true);
      try {
        const res = await resolveAdminRoleForEmail(nextUser.email);
        if (res.isAuthorized && res.role) {
          setAuthorizedRole(res.role);
          if (res.role === 'super_admin') {
            await ensureSuperAdminSeedData(
              nextUser.email,
              nextUser.displayName || 'STAR Super Admin'
            );
          }
        } else {
          setAuthorizedRole(null);
        }
      } catch {
        setAuthorizedRole(null);
        setAuthError('Помилка перевірки прав адміністратора.');
      } finally {
        setRoleChecking(false);
        setAuthReady(true);
      }
    });
    return () => unsub();
  }, []);

  useEffect(() => {
    if (!authReady || !user || !authorizedRole) {
      setApplications([]);
      setHistory([]);
      setAdmins([]);
      setRoles([]);
      setMediaMembers([]);
      setMediaStreams([]);
      return;
    }

    setDataLoading(true);
    const unsubApps = subscribeApplications((items) => {
      setApplications(items);
      setDataLoading(false);
    });
    const unsubHistory = subscribeStatusHistory((items) => setHistory(items));
    const unsubAdmins = subscribeAdmins((items) => setAdmins(items));
    const unsubRoles = subscribeRoles((items) => setRoles(items));
    const unsubMediaMembers = subscribeMediaMembers((items) => setMediaMembers(items));
    const unsubMediaStreams = subscribeMediaStreams((items) => setMediaStreams(items));
    const unsubSettings = subscribeRecruitmentSettings((item) => setSettings(item));

    return () => {
      unsubApps();
      unsubHistory();
      unsubAdmins();
      unsubRoles();
      unsubMediaMembers();
      unsubMediaStreams();
      unsubSettings();
    };
  }, [authReady, user, authorizedRole]);

  const handleSignIn = async () => {
    setAuthError(null);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (error) {
      const msg = error instanceof Error ? error.message : '';
      if (!msg.includes('popup-closed-by-user')) {
        setAuthError('Не вдалося виконати вхід через Google. Дозвольте спливаючі вікна.');
      }
    }
  };

  const handleSignOut = async () => {
    await signOut(auth);
    setAuthorizedRole(null);
    setSelectedAppId(null);
    onBackToSite();
  };

  const newApplicationsCount = applications.filter((a) => a.status === 'new').length;
  const reviewedApplicationsCount = applications.filter((a) => a.status === 'reviewed').length;

  useEffect(() => {
    if (!authorizedRole) return;
    document.title =
      newApplicationsCount > 0
        ? `(${newApplicationsCount}) Нові заявки — Адмін-панель STAR famQ`
        : 'Адмін-панель — STAR famQ';
  }, [authorizedRole, newApplicationsCount]);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) {
        window.clearTimeout(toastTimerRef.current);
      }
    };
  }, []);

  const showToast = (toast: StatusToastState) => {
    if (toastTimerRef.current) {
      window.clearTimeout(toastTimerRef.current);
    }
    setStatusToast(toast);
    toastTimerRef.current = window.setTimeout(() => {
      setStatusToast(null);
    }, 7500);
  };

  const handleChangeStatus = async (
    app: ApplicationRecord,
    newStatus: ApplicationStatus,
    comment?: string,
    isUndo = false
  ) => {
    if (!user || !user.email) return;
    const prevStatus = app.status;
    setActionError(null);
    setBusyAppId(app.id);
    try {
      await updateApplicationStatus({
        application: app,
        newStatus,
        adminComment: comment,
        actorUid: user.uid,
        actorEmail: user.email,
      });

      if (newStatus === 'accepted' || newStatus === 'rejected') {
        setSelectedAppId(null);
      }
      if (isUndo) {
        setStatusToast(null);
      } else {
        const message =
          newStatus === 'accepted'
            ? `Заявку «${app.nickname}» прийнято та прибрано з активних`
            : newStatus === 'rejected'
              ? `Заявку «${app.nickname}» відхилено та прибрано з активних`
              : `Заявку «${app.nickname}» переведено «На розгляді»`;
        showToast({ app, prevStatus, message });
      }
    } catch (err) {
      setActionError(
        err instanceof Error && err.message
          ? err.message
          : 'Не вдалося оновити статус заявки. Спробуйте ще раз.'
      );
    } finally {
      setBusyAppId(null);
    }
  };

  const handleSaveComment = async (app: ApplicationRecord, comment: string) => {
    if (!user || !user.email) return;
    setBusyAppId(app.id);
    try {
      await saveApplicationComment({
        application: app,
        adminComment: comment,
        actorUid: user.uid,
        actorEmail: user.email,
      });
    } finally {
      setBusyAppId(null);
    }
  };

  const handleDeleteApp = async (app: ApplicationRecord) => {
    if (!user || !user.email || authorizedRole !== 'super_admin') return;
    setBusyAppId(app.id);
    try {
      await deleteSpamApplication({
        application: app,
        actorUid: user.uid,
        actorEmail: user.email,
      });
      setSelectedAppId(null);
    } finally {
      setBusyAppId(null);
    }
  };

  const selectedApplication = selectedAppId
    ? applications.find((a) => a.id === selectedAppId) || null
    : null;

  // Loading auth state
  if (!authReady || roleChecking) {
    return (
      <div className="relative z-10 min-h-[100dvh] bg-transparent text-zinc-100 flex items-center justify-center p-4 sm:p-6">
        <div className="chrome-surface border border-zinc-800 p-6 sm:p-8 max-w-md w-full text-center space-y-4">
          <div className="w-8 h-8 border-2 border-zinc-400 border-t-transparent rounded-full animate-spin mx-auto" />
          <p className="font-gothic text-2xl font-bold chrome-text">Перевірка доступу...</p>
          <p className="text-xs text-zinc-400">Звірка ролі адміністратора з базою даних Firestore</p>
        </div>
      </div>
    );
  }

  // Not signed in
  if (!user) {
    return (
      <div className="relative z-10 min-h-[100dvh] bg-transparent text-zinc-100 flex items-center justify-center p-4 sm:p-6">
        <div className="chrome-surface border border-zinc-800 max-w-md w-full p-6 sm:p-9 space-y-6">
          <div className="space-y-4 text-center">
            <div className="w-full max-w-[200px] sm:max-w-[220px] mx-auto star-logo-neon">
              <MediaImage
                src="/assets/aistudio/c69f4c97-184b-42b4-8fe4-72f9de9b39c9_3b4cea28.png"
                alt="Логотип STAR famQ"
                className="w-full h-auto block object-contain"
                fallbackTitle="STAR famQ"
              />
            </div>
            <h1 className="font-gothic text-3xl font-bold chrome-text">
              Адмін-панель STAR famQ
            </h1>
            <p className="text-sm text-zinc-400 leading-relaxed">
              Доступ дозволено лише авторизованим адміністраторам та SUPER ADMIN. Увійдіть за
              допомогою вашого Google акаунта.
            </p>
          </div>

          {authError && (
            <div className="border border-zinc-600 bg-zinc-900/90 p-3 text-xs text-zinc-200">
              {authError}
            </div>
          )}

          <div className="space-y-3">
            <button
              type="button"
              onClick={handleSignIn}
              className="chrome-button w-full inline-flex items-center justify-center gap-2.5 px-5 py-3 text-sm font-bold transition-transform active:scale-[0.98] min-h-[44px]"
            >
              <LogIn className="w-4 h-4" />
              Увійти через Google
            </button>

            <button
              type="button"
              onClick={onBackToSite}
              className="chrome-outline-button w-full inline-flex items-center justify-center gap-2 px-5 py-3 text-sm font-medium min-h-[44px]"
            >
              <ArrowLeft className="w-4 h-4" />
              Повернутися на сайт
            </button>
          </div>
        </div>
      </div>
    );
  }

  // Signed in but not authorized in Firestore admins
  if (!authorizedRole) {
    return (
      <div className="relative z-10 min-h-screen bg-transparent text-zinc-100 flex items-center justify-center p-4 sm:p-6">
        <div className="chrome-surface border border-zinc-700/80 max-w-md w-full p-7 sm:p-9 space-y-5 text-center">
          <ShieldAlert className="w-10 h-10 text-zinc-300 mx-auto" />
          <h1 className="font-gothic text-3xl font-bold chrome-text">Доступ заборонено</h1>
          <p className="text-sm text-zinc-400 leading-relaxed">
            Цей Google акаунт не має прав адміністратора в системі STAR famQ. Зверніться до
            SUPER ADMIN для активації доступу.
          </p>
          <div className="flex flex-col gap-3 pt-2">
            <button
              type="button"
              onClick={handleSignOut}
              className="chrome-button w-full inline-flex items-center justify-center gap-2 px-5 py-3 text-sm font-bold min-h-[44px]"
            >
              <LogOut className="w-4 h-4" />
              Вийти та повернутися
            </button>
          </div>
        </div>
      </div>
    );
  }

  const navItems: { id: AdminSection; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
    { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
    { id: 'applications', label: 'Заявки', icon: FileText },
    { id: 'history', label: 'Історія', icon: History },
    { id: 'media', label: 'Медіа', icon: Tv },
    { id: 'settings', label: 'Налаштування', icon: Settings },
  ];

  const currentAdminDisplayName = resolveAdminDisplayName(
    user.email,
    admins,
    user.displayName || 'Kirlo_Star'
  );

  const handleSaveOwnNickname = async () => {
    if (!user.email) return;
    const clean = ownNicknameInput.trim();
    if (clean.length < BLUEPRINT_LIMITS.displayName.min) return;
    setSavingOwnNickname(true);
    try {
      await updateAdminNickname({
        email: user.email,
        displayName: clean,
      });
      setEditingOwnNickname(false);
    } finally {
      setSavingOwnNickname(false);
    }
  };

  const handleSelectSection = (next: AdminSection) => {
    setSection(next);
    setMobileNavOpen(false);
  };

  const handleOpenApplications = (filter: ApplicationFilterTab = 'active') => {
    setAppsFilter(filter);
    setSection('applications');
    setMobileNavOpen(false);
  };

  return (
    <div className="relative z-10 min-h-[100dvh] bg-transparent text-[#f4f7ff] flex flex-col lg:flex-row">
      {/* Mobile Header */}
      <header className="lg:hidden sticky top-0 z-30 border-b border-[#bad4ff]/14 bg-[#060a16]/90 backdrop-blur-xl px-3.5 h-14 flex items-center justify-between gap-2">
        <span className="font-display text-base font-bold tracking-[0.06em] chrome-text whitespace-nowrap truncate">
          STAR famQ
        </span>
        <div className="flex items-center gap-2 shrink-0">
          {newApplicationsCount > 0 ? (
            <button
              type="button"
              onClick={() => handleOpenApplications('new')}
              className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-400/70 bg-emerald-500/20 px-2.5 py-1.5 text-xs font-bold text-emerald-200 glow-new-app cursor-pointer"
            >
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-ping" />
              <span>Нові: {newApplicationsCount}</span>
            </button>
          ) : reviewedApplicationsCount > 0 ? (
            <button
              type="button"
              onClick={() => handleOpenApplications('reviewed')}
              className="inline-flex items-center gap-1.5 rounded-xl border border-amber-400/55 bg-amber-500/15 px-2.5 py-1.5 text-xs font-bold text-amber-200 cursor-pointer"
            >
              <span className="w-1.5 h-1.5 rounded-full bg-amber-400 animate-pulse" />
              <span>Розгляд: {reviewedApplicationsCount}</span>
            </button>
          ) : null}
          <button
            type="button"
            onClick={onBackToSite}
            className="chrome-outline-button px-3 py-1.5 text-xs font-medium whitespace-nowrap min-h-[38px]"
          >
            На сайт
          </button>
          <button
            type="button"
            onClick={() => setMobileNavOpen((prev) => !prev)}
            aria-label={mobileNavOpen ? 'Закрити меню' : 'Відкрити меню'}
            className={`relative w-10 h-10 inline-flex items-center justify-center rounded-xl border bg-zinc-900 text-zinc-200 ${
              newApplicationsCount > 0 ? 'border-emerald-400/65' : 'border-zinc-800'
            }`}
          >
            {mobileNavOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </header>

      {/* Mobile Compact Menu */}
      {mobileNavOpen && (
        <div className="lg:hidden border-b border-zinc-800 bg-[#090a0d] px-3.5 py-3 space-y-1.5">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = section === item.id;
            const isAppsWithNew = item.id === 'applications' && newApplicationsCount > 0;
            const isAppsWithReview =
              item.id === 'applications' && !isAppsWithNew && reviewedApplicationsCount > 0;

            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleSelectSection(item.id)}
                className={`w-full flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium transition-all min-h-[46px] ${
                  isAppsWithNew
                    ? active
                      ? 'chrome-button font-bold ring-2 ring-emerald-400/80 shadow-[0_0_22px_rgba(52,211,153,0.4)]'
                      : 'border border-emerald-400/60 bg-emerald-500/14 text-emerald-100 font-bold glow-new-app'
                    : isAppsWithReview
                      ? active
                        ? 'chrome-button font-bold ring-2 ring-amber-400/60'
                        : 'border border-amber-400/50 bg-amber-500/10 text-amber-100 glow-review-app'
                      : active
                        ? 'chrome-button font-bold'
                        : 'text-zinc-300 hover:bg-zinc-900'
                }`}
              >
                <span className="inline-flex items-center gap-3">
                  <Icon className="w-4 h-4 shrink-0" />
                  <span>{item.label}</span>
                </span>
                {isAppsWithNew && (
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-400 text-black px-2 py-0.5 text-[11px] font-bold">
                    <span className="w-1.5 h-1.5 rounded-full bg-black animate-ping" />
                    +{newApplicationsCount}
                  </span>
                )}
                {isAppsWithReview && (
                  <span className="inline-flex items-center rounded-full border border-amber-400/60 bg-amber-500/20 text-amber-200 px-2 py-0.5 text-[11px] font-bold">
                    {reviewedApplicationsCount}
                  </span>
                )}
              </button>
            );
          })}
          <button
            type="button"
            onClick={handleSignOut}
            className="w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium text-zinc-400 hover:text-zinc-100 hover:bg-zinc-900 min-h-[46px]"
          >
            <LogOut className="w-4 h-4 shrink-0" />
            <span>Вийти</span>
          </button>
        </div>
      )}

      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:w-[272px] lg:shrink-0 lg:flex-col border-r border-[#bad4ff]/14 bg-[#060a16]/90 backdrop-blur-xl sticky top-0 h-screen">
        <div className="p-6 border-b border-[#bad4ff]/12 space-y-3">
          <div className="font-display text-lg font-bold tracking-[0.08em] chrome-text">
            STAR famQ
          </div>
          <div className="rounded-xl border border-[#bad4ff]/14 bg-[#090f22]/80 p-3 space-y-2">
            <div className="flex items-center justify-between gap-2 text-xs font-semibold text-zinc-100">
              <span className="inline-flex items-center gap-2 min-w-0">
                <Shield className="w-3.5 h-3.5 text-zinc-300 shrink-0" />
                <span className="truncate">
                  {authorizedRole === 'super_admin' ? 'SUPER ADMIN' : 'Адміністратор'}
                </span>
              </span>
              {!editingOwnNickname && (
                <button
                  type="button"
                  onClick={() => {
                    setOwnNicknameInput(currentAdminDisplayName);
                    setEditingOwnNickname(true);
                  }}
                  title="Змінити нікнейм"
                  aria-label="Змінити свій нікнейм"
                  className="text-zinc-400 hover:text-white p-1 transition-colors cursor-pointer"
                >
                  <Pencil className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            {editingOwnNickname ? (
              <div className="flex items-center gap-1.5">
                <input
                  type="text"
                  value={ownNicknameInput}
                  maxLength={BLUEPRINT_LIMITS.displayName.max}
                  onChange={(e) => setOwnNicknameInput(e.target.value)}
                  placeholder="Ваш нікнейм"
                  className="min-w-0 flex-1 rounded-lg bg-[#050506] border border-zinc-700 focus:border-white focus:outline-none px-2.5 py-1 text-xs text-white"
                />
                <button
                  type="button"
                  disabled={savingOwnNickname}
                  onClick={handleSaveOwnNickname}
                  aria-label="Зберегти нікнейм"
                  className="chrome-button p-1.5 cursor-pointer shrink-0"
                >
                  <Check className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  disabled={savingOwnNickname}
                  onClick={() => setEditingOwnNickname(false)}
                  aria-label="Скасувати"
                  className="chrome-outline-button p-1.5 cursor-pointer shrink-0"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            ) : (
              <p className="text-xs text-zinc-300 font-medium truncate">{currentAdminDisplayName}</p>
            )}
          </div>
        </div>

        <nav className="flex-1 p-4 space-y-2">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = section === item.id;
            const isAppsWithNew = item.id === 'applications' && newApplicationsCount > 0;
            const isAppsWithReview =
              item.id === 'applications' && !isAppsWithNew && reviewedApplicationsCount > 0;

            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleSelectSection(item.id)}
                className={`w-full flex items-center justify-between gap-2 px-4 py-3 rounded-xl text-sm font-medium transition-all min-h-[46px] cursor-pointer ${
                  isAppsWithNew
                    ? active
                      ? 'chrome-button font-bold ring-2 ring-emerald-400/80 shadow-[0_0_24px_rgba(52,211,153,0.45)]'
                      : 'border border-emerald-400/65 bg-emerald-500/14 text-emerald-100 hover:bg-emerald-500/20 font-bold glow-new-app'
                    : isAppsWithReview
                      ? active
                        ? 'chrome-button font-bold ring-2 ring-amber-400/65 shadow-[0_0_20px_rgba(251,191,36,0.35)]'
                        : 'border border-amber-400/50 bg-amber-500/10 text-amber-100 hover:bg-amber-500/16 glow-review-app'
                      : active
                        ? 'chrome-button font-bold'
                        : 'text-zinc-400 hover:text-zinc-100 hover:bg-zinc-900/70'
                }`}
              >
                <span className="inline-flex items-center gap-3 min-w-0">
                  <Icon className="w-4 h-4 shrink-0" />
                  <span className="truncate">{item.label}</span>
                </span>

                {isAppsWithNew && (
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-400 text-black px-2 py-0.5 text-[11px] font-bold shadow-[0_0_12px_rgba(52,211,153,0.75)] shrink-0">
                    <span className="w-1.5 h-1.5 rounded-full bg-black animate-ping" />
                    {newApplicationsCount}
                  </span>
                )}

                {isAppsWithReview && (
                  <span className="inline-flex items-center rounded-full border border-amber-400/60 bg-amber-500/20 text-amber-200 px-2 py-0.5 text-[11px] font-bold shrink-0">
                    {reviewedApplicationsCount}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t border-zinc-800 space-y-2">
          <button
            type="button"
            onClick={onBackToSite}
            className="chrome-outline-button w-full flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-medium min-h-[40px]"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            На головну сайту
          </button>
          <button
            type="button"
            onClick={handleSignOut}
            className="w-full flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-medium text-zinc-400 hover:text-zinc-100 hover:bg-zinc-900/70 transition-colors min-h-[40px]"
          >
            <LogOut className="w-3.5 h-3.5" />
            Вийти
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <main className="relative z-10 flex-1 min-w-0 p-4 sm:p-6 lg:p-10 max-w-[1320px]">
        {section === 'dashboard' && (
          <AdminDashboardView
            applications={applications}
            history={history}
            admins={admins}
            loading={dataLoading}
            onOpenApplications={handleOpenApplications}
            onSelectApplication={(app) => setSelectedAppId(app.id)}
          />
        )}

        {section === 'applications' && (
          <AdminApplicationsView
            applications={applications}
            loading={dataLoading}
            busyId={busyAppId}
            activeFilter={appsFilter}
            onFilterChange={setAppsFilter}
            onSelectApplication={(app) => setSelectedAppId(app.id)}
            onQuickStatusChange={handleChangeStatus}
          />
        )}

        {section === 'history' && (
          <AdminHistoryView history={history} admins={admins} loading={dataLoading} />
        )}

        {section === 'media' && user.email && (
          <AdminMediaView
            currentUserUid={user.uid}
            currentUserEmail={user.email}
            currentUserDisplayName={currentAdminDisplayName}
            admins={admins}
            mediaMembers={mediaMembers}
            mediaStreams={mediaStreams}
            onOpenMediaPage={() => {
              if (onOpenMedia) {
                onOpenMedia();
              } else {
                window.location.hash = '#media';
              }
            }}
          />
        )}

        {section === 'settings' && user.email && (
          <AdminSettingsView
            role={authorizedRole}
            currentUserEmail={user.email}
            settings={settings}
            admins={admins}
            roles={roles}
          />
        )}
      </main>

      {selectedApplication && (
        <ApplicationModal
          application={selectedApplication}
          role={authorizedRole}
          admins={admins}
          busy={busyAppId === selectedApplication.id}
          actionError={actionError}
          onDismissError={() => setActionError(null)}
          onClose={() => {
            setActionError(null);
            setSelectedAppId(null);
          }}
          onChangeStatus={handleChangeStatus}
          onSaveComment={handleSaveComment}
          onDelete={handleDeleteApp}
        />
      )}

      {actionError && !selectedApplication && (
        <div
          role="alert"
          className="fixed bottom-[max(1rem,env(safe-area-inset-bottom))] left-1/2 -translate-x-1/2 z-[60] w-[min(94vw,560px)] chrome-surface border border-rose-500/60 bg-[#12090b]/95 px-4 py-3.5 shadow-[0_20px_50px_rgba(0,0,0,0.9)] flex items-start justify-between gap-3"
        >
          <div className="flex items-start gap-2.5 min-w-0">
            <ShieldAlert className="w-4 h-4 text-rose-300 shrink-0 mt-0.5" />
            <span className="text-xs sm:text-sm text-rose-100 font-medium leading-relaxed">
              {actionError}
            </span>
          </div>
          <button
            type="button"
            onClick={() => setActionError(null)}
            aria-label="Закрити помилку"
            className="p-1 text-rose-200/80 hover:text-white cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {statusToast && (
        <div className="fixed bottom-[max(1rem,env(safe-area-inset-bottom))] left-1/2 -translate-x-1/2 z-50 w-[min(94vw,560px)] chrome-surface border border-white/25 px-4 py-3 shadow-[0_20px_50px_rgba(0,0,0,0.85)] flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <CheckCircle2 className="w-4 h-4 text-emerald-300 shrink-0" />
            <span className="text-xs sm:text-sm text-zinc-100 font-medium truncate">
              {statusToast.message}
            </span>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              disabled={busyAppId === statusToast.app.id}
              onClick={() =>
                void handleChangeStatus(statusToast.app, statusToast.prevStatus, undefined, true)
              }
              className="inline-flex items-center gap-1 rounded-lg border border-white/20 bg-white/[0.08] hover:bg-white/[0.16] px-2.5 py-1.5 text-xs font-semibold text-white transition-colors cursor-pointer"
            >
              <RotateCcw className="w-3 h-3" />
              Скасувати
            </button>
            <button
              type="button"
              onClick={() => setStatusToast(null)}
              aria-label="Закрити сповіщення"
              className="p-1 text-zinc-400 hover:text-white cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
