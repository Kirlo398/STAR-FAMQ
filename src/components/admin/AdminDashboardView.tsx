import { ArrowRight, CheckCircle2, Clock, Eye, FileText, Sparkles, XCircle } from 'lucide-react';
import {
  AdminUserRecord,
  ApplicationRecord,
  formatApplicationDirectionsUk,
  normalizeApplicationDirections,
  STATUS_LABELS_UK,
  StatusHistoryRecord,
} from '../../types';
import { formatUkDateTime, resolveAdminDisplayName } from '../../utils/validation';
import { ApplicationFilterTab } from './AdminApplicationsView';

interface AdminDashboardViewProps {
  applications: ApplicationRecord[];
  history: StatusHistoryRecord[];
  admins: AdminUserRecord[];
  loading: boolean;
  onOpenApplications: (filter?: ApplicationFilterTab) => void;
  onSelectApplication: (app: ApplicationRecord) => void;
}

export function AdminDashboardView({
  applications,
  history,
  admins,
  loading,
  onOpenApplications,
  onSelectApplication,
}: AdminDashboardViewProps) {
  const newCount = applications.filter((a) => a.status === 'new').length;
  const reviewedCount = applications.filter((a) => a.status === 'reviewed').length;
  const activeCount = newCount + reviewedCount;
  const acceptedCount = applications.filter((a) => a.status === 'accepted').length;
  const rejectedCount = applications.filter((a) => a.status === 'rejected').length;

  const stats: {
    label: string;
    value: number;
    icon: React.ComponentType<{ className?: string }>;
    filter: ApplicationFilterTab;
    highlight?: 'new' | 'reviewed';
  }[] = [
    { label: 'Активні в черзі', value: activeCount, icon: FileText, filter: 'active' },
    {
      label: 'Нові заявки',
      value: newCount,
      icon: Clock,
      filter: 'new',
      highlight: newCount > 0 ? 'new' : undefined,
    },
    {
      label: 'На розгляді',
      value: reviewedCount,
      icon: Eye,
      filter: 'reviewed',
      highlight: reviewedCount > 0 ? 'reviewed' : undefined,
    },
    { label: 'Прийняті (архів)', value: acceptedCount, icon: CheckCircle2, filter: 'accepted' },
    { label: 'Відхилені (архів)', value: rejectedCount, icon: XCircle, filter: 'rejected' },
  ];

  // Show only active applications (new + under review) so accepted ones do not clutter the workspace
  const recentApps = applications
    .filter((a) => a.status === 'new' || a.status === 'reviewed')
    .slice(0, 6);
  const recentHistory = history.slice(0, 6);

  return (
    <div className="space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4">
        <div>
          <p className="text-xs font-medium tracking-[0.18em] uppercase text-zinc-400">
            Аналітика рекрутингу
          </p>
          <h1 className="mt-1 font-gothic text-3xl sm:text-4xl font-bold chrome-text">
            Dashboard
          </h1>
        </div>
        <button
          type="button"
          onClick={() => onOpenApplications(newCount > 0 ? 'new' : 'active')}
          className={`inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-bold transition-transform active:scale-[0.98] whitespace-nowrap min-h-[42px] cursor-pointer ${
            newCount > 0
              ? 'rounded-xl border border-emerald-400/70 bg-emerald-400 text-black glow-new-app'
              : 'chrome-button'
          }`}
        >
          <span>{newCount > 0 ? `Нові заявки (${newCount})` : 'Перейти до заявок'}</span>
          <ArrowRight className="w-4 h-4" />
        </button>
      </div>

      {/* Real Firestore KPI grid */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3 sm:gap-4">
        {stats.map((item, idx) => {
          const Icon = item.icon;
          const isLastOdd = idx === stats.length - 1;
          const tone =
            item.highlight === 'new'
              ? 'border-emerald-400/60 glow-new-app bg-gradient-to-br from-emerald-500/[0.08] via-transparent to-transparent'
              : item.highlight === 'reviewed'
                ? 'border-amber-400/55 glow-review-app bg-gradient-to-br from-amber-500/[0.08] via-transparent to-transparent'
                : 'border-zinc-800 hover:border-zinc-600';

          return (
            <button
              key={item.label}
              type="button"
              onClick={() => onOpenApplications(item.filter)}
              className={`chrome-surface border p-4 sm:p-5 flex flex-col justify-between text-left transition-colors cursor-pointer ${tone} ${
                isLastOdd ? 'col-span-2 sm:col-span-1' : ''
              }`}
            >
              <div className="flex items-center justify-between gap-2 text-zinc-300 w-full">
                <span className="text-xs font-medium">{item.label}</span>
                <Icon
                  className={`w-4 h-4 shrink-0 ${
                    item.highlight === 'new'
                      ? 'text-emerald-300'
                      : item.highlight === 'reviewed'
                        ? 'text-amber-300'
                        : 'text-zinc-500'
                  }`}
                />
              </div>
              <p
                className={`mt-2.5 sm:mt-3 font-mono-tabular text-2xl sm:text-3xl font-semibold ${
                  item.highlight === 'new'
                    ? 'text-emerald-200'
                    : item.highlight === 'reviewed'
                      ? 'text-amber-200'
                      : 'text-zinc-100'
                }`}
              >
                {loading ? '—' : item.value}
              </p>
            </button>
          );
        })}
      </div>

      {/* Two-column activity overview */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        <div className="xl:col-span-7 chrome-surface border border-zinc-800 p-5 sm:p-6">
          <div className="flex items-center justify-between gap-4 mb-4">
            <h2 className="font-gothic text-2xl font-bold chrome-text">Активні заявки</h2>
            <button
              type="button"
              onClick={() => onOpenApplications('active')}
              className="text-xs font-medium text-zinc-400 hover:text-zinc-100 transition-colors cursor-pointer"
            >
              Усі активні
            </button>
          </div>

          {loading ? (
            <div className="space-y-3">
              {[0, 1, 2].map((i) => (
                <div key={i} className="h-14 bg-zinc-900/70 border border-zinc-800 animate-pulse" />
              ))}
            </div>
          ) : recentApps.length === 0 ? (
            <div className="py-10 text-center text-sm text-zinc-400 border border-dashed border-zinc-800 rounded-xl px-4">
              Усі заявки вже оброблено. Нові анкети з’являться тут автоматично.
            </div>
          ) : (
            <div className="space-y-2.5">
              {recentApps.map((app) => {
                const isNew = app.status === 'new';
                const isReviewed = app.status === 'reviewed';
                return (
                  <button
                    key={app.id}
                    type="button"
                    onClick={() => onSelectApplication(app)}
                    className={`w-full rounded-xl border p-3.5 flex items-center justify-between gap-4 text-left transition-colors cursor-pointer ${
                      isNew
                        ? 'border-emerald-400/50 bg-emerald-500/[0.06] hover:border-emerald-300/80 shadow-[0_0_16px_-6px_rgba(52,211,153,0.4)]'
                        : isReviewed
                          ? 'border-amber-400/50 bg-amber-500/[0.06] hover:border-amber-300/80 shadow-[0_0_16px_-6px_rgba(251,191,36,0.35)]'
                          : 'border-zinc-800/80 hover:bg-zinc-900/50'
                    }`}
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-zinc-100 truncate">
                        {app.nickname}
                        {app.realName ? (
                          <span className="font-normal text-zinc-400"> · {app.realName}</span>
                        ) : null}
                      </p>
                      <p className="text-xs text-zinc-400 truncate mt-0.5">
                        {normalizeApplicationDirections(app).length > 0
                          ? `${formatApplicationDirectionsUk(normalizeApplicationDirections(app), 'short')} · `
                          : ''}
                        {app.discord} · {app.hoursInGame} год · {formatUkDateTime(app.createdAt)}
                      </p>
                    </div>
                    <span
                      className={`inline-flex items-center gap-1.5 rounded-lg text-xs font-bold border px-2.5 py-1 whitespace-nowrap shrink-0 ${
                        isNew
                          ? 'border-emerald-400/60 bg-emerald-500/15 text-emerald-200'
                          : isReviewed
                            ? 'border-amber-400/60 bg-amber-500/15 text-amber-200'
                            : 'text-zinc-200 border-zinc-700 bg-zinc-900/90'
                      }`}
                    >
                      {isNew && (
                        <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-ping" />
                      )}
                      {isReviewed && <Sparkles className="w-3 h-3 text-amber-300 animate-pulse" />}
                      {STATUS_LABELS_UK[app.status]}
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        <div className="xl:col-span-5 chrome-surface border border-zinc-800 p-5 sm:p-6">
          <h2 className="font-gothic text-2xl font-bold chrome-text mb-4">Останні дії</h2>
          {loading ? (
            <div className="space-y-3">
              {[0, 1, 2].map((i) => (
                <div key={i} className="h-12 bg-zinc-900/70 border border-zinc-800 animate-pulse" />
              ))}
            </div>
          ) : recentHistory.length === 0 ? (
            <div className="py-10 text-center text-sm text-zinc-400 border border-dashed border-zinc-800">
              Історія змін статусів порожня.
            </div>
          ) : (
            <div className="divide-y divide-zinc-800/80 border-y border-zinc-800/80">
              {recentHistory.map((entry) => (
                <div key={entry.id} className="py-3 text-xs space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-zinc-100 truncate">
                      {entry.applicantNickname}
                    </span>
                    <span className="font-mono-tabular text-zinc-500 shrink-0">
                      {formatUkDateTime(entry.changedAt)}
                    </span>
                  </div>
                  <p className="text-zinc-400">
                    {entry.action === 'deleted'
                      ? 'Заявку видалено як спам'
                      : entry.action === 'comment_update'
                        ? 'Оновлено внутрішній коментар'
                        : `Статус: ${STATUS_LABELS_UK[entry.previousStatus]} -> ${
                            entry.newStatus === 'deleted'
                              ? 'Видалено'
                              : STATUS_LABELS_UK[entry.newStatus]
                          }`}
                  </p>
                  <p className="text-zinc-500 truncate">
                    {resolveAdminDisplayName(entry.changedByEmail, admins)}
                  </p>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
