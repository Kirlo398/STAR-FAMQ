import { useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Check, CheckCircle2, Clock, Copy, Eye, Search, Sparkles, XCircle } from 'lucide-react';
import {
  ApplicationRecord,
  ApplicationStatus,
  FAMILY_DIRECTION_SHORT_UK,
  formatApplicationDirectionsUk,
  normalizeApplicationDirections,
  STATUS_LABELS_UK,
} from '../../types';
import { formatUkDateTime } from '../../utils/validation';

export type ApplicationFilterTab = 'active' | 'new' | 'reviewed' | 'accepted' | 'rejected';

interface AdminApplicationsViewProps {
  applications: ApplicationRecord[];
  loading: boolean;
  busyId: string | null;
  activeFilter: ApplicationFilterTab;
  onFilterChange: (tab: ApplicationFilterTab) => void;
  onSelectApplication: (app: ApplicationRecord) => void;
  onQuickStatusChange: (app: ApplicationRecord, status: ApplicationStatus) => Promise<void>;
}

const FILTER_TABS: { id: ApplicationFilterTab; label: string }[] = [
  { id: 'active', label: 'Активні' },
  { id: 'new', label: 'Нові' },
  { id: 'reviewed', label: 'На розгляді' },
  { id: 'accepted', label: 'Прийняті' },
  { id: 'rejected', label: 'Відхилені' },
];

export function AdminApplicationsView({
  applications,
  loading,
  busyId,
  activeFilter,
  onFilterChange,
  onSelectApplication,
  onQuickStatusChange,
}: AdminApplicationsViewProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const handleCopy = async (key: string, value: string) => {
    try {
      await navigator.clipboard.writeText(value);
    } catch {
      // Clipboard fallback ignored in restricted contexts
    }
    setCopiedKey(key);
    window.setTimeout(() => {
      setCopiedKey((prev) => (prev === key ? null : prev));
    }, 1800);
  };

  const counts = useMemo(() => {
    const newCount = applications.filter((a) => a.status === 'new').length;
    const reviewedCount = applications.filter((a) => a.status === 'reviewed').length;
    return {
      active: newCount + reviewedCount,
      new: newCount,
      reviewed: reviewedCount,
      accepted: applications.filter((a) => a.status === 'accepted').length,
      rejected: applications.filter((a) => a.status === 'rejected').length,
    };
  }, [applications]);

  const filteredApplications = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return applications.filter((app) => {
      if (activeFilter === 'active') {
        if (app.status !== 'new' && app.status !== 'reviewed') return false;
      } else if (app.status !== activeFilter) {
        return false;
      }
      if (!q) return true;
      const dirs = normalizeApplicationDirections(app);
      const dirLabel = formatApplicationDirectionsUk(dirs, 'full').toLowerCase();
      return (
        app.nickname.toLowerCase().includes(q) ||
        (app.realName || '').toLowerCase().includes(q) ||
        dirLabel.includes(q) ||
        app.discord.toLowerCase().includes(q) ||
        app.staticId.toLowerCase().includes(q)
      );
    });
  }, [applications, activeFilter, searchQuery]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-3">
        <div>
          <p className="text-xs font-medium tracking-[0.18em] uppercase text-zinc-400">
            Керування кандидатами
          </p>
          <h1 className="mt-1 font-gothic text-3xl sm:text-4xl font-bold chrome-text">
            Заявки в сім’ю
          </h1>
        </div>

        {(counts.new > 0 || counts.reviewed > 0) && (
          <div className="flex flex-wrap items-center gap-2">
            {counts.new > 0 && (
              <button
                type="button"
                onClick={() => onFilterChange('new')}
                className="inline-flex items-center gap-2 rounded-xl border border-emerald-400/60 bg-emerald-500/15 px-3 py-1.5 text-xs font-bold text-emerald-200 glow-new-app cursor-pointer"
              >
                <span className="w-2 h-2 rounded-full bg-emerald-400 animate-ping" />
                <span>Нові заявки: {counts.new}</span>
              </button>
            )}
            {counts.reviewed > 0 && (
              <button
                type="button"
                onClick={() => onFilterChange('reviewed')}
                className="inline-flex items-center gap-2 rounded-xl border border-amber-400/55 bg-amber-500/15 px-3 py-1.5 text-xs font-bold text-amber-200 glow-review-app cursor-pointer"
              >
                <span className="w-2 h-2 rounded-full bg-amber-400 animate-pulse" />
                <span>На розгляді: {counts.reviewed}</span>
              </button>
            )}
          </div>
        )}
      </div>

      {/* Filters & Search */}
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3.5 sm:gap-4 border-b border-zinc-800 pb-5">
        <div className="flex items-center gap-1.5 overflow-x-auto bg-[#08080a] border border-zinc-800 p-1 rounded-xl">
          {FILTER_TABS.map((tab) => {
            const isActive = activeFilter === tab.id;
            const hasNewAlert = tab.id === 'new' && counts.new > 0;
            const hasReviewAlert = tab.id === 'reviewed' && counts.reviewed > 0;

            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => onFilterChange(tab.id)}
                className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs sm:text-sm font-medium transition-all whitespace-nowrap shrink-0 min-h-[40px] cursor-pointer ${
                  isActive
                    ? 'chrome-button font-bold'
                    : hasNewAlert
                      ? 'border border-emerald-400/50 bg-emerald-500/12 text-emerald-200 hover:bg-emerald-500/20 shadow-[0_0_14px_rgba(52,211,153,0.22)]'
                      : hasReviewAlert
                        ? 'border border-amber-400/45 bg-amber-500/10 text-amber-200 hover:bg-amber-500/20 shadow-[0_0_14px_rgba(251,191,36,0.2)]'
                        : 'text-zinc-400 hover:text-zinc-100 hover:bg-zinc-900'
                }`}
              >
                {hasNewAlert && !isActive && (
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse shrink-0" />
                )}
                {hasReviewAlert && !isActive && (
                  <span className="w-1.5 h-1.5 rounded-full bg-amber-400 animate-pulse shrink-0" />
                )}
                <span>
                  {tab.label} ({counts[tab.id]})
                </span>
              </button>
            );
          })}
        </div>

        <div className="relative w-full lg:w-80">
          <Search className="w-4 h-4 text-zinc-500 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Пошук за ніком, Discord, ID..."
            className="w-full rounded-xl bg-[#08080a] border border-zinc-800 focus:border-zinc-300 focus:outline-none pl-10 pr-4 py-2.5 min-h-[44px] text-base sm:text-sm text-zinc-100 placeholder:text-zinc-500 transition-colors"
          />
        </div>
      </div>

      {/* List */}
      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {[0, 1, 2, 3].map((idx) => (
            <div key={idx} className="h-56 chrome-surface border border-zinc-800 animate-pulse" />
          ))}
        </div>
      ) : filteredApplications.length === 0 ? (
        <div className="chrome-surface border border-zinc-800 p-10 sm:p-12 text-center space-y-2.5">
          <CheckCircle2 className="w-8 h-8 text-zinc-400 mx-auto" />
          <p className="font-gothic text-2xl font-bold chrome-text">
            {activeFilter === 'active'
              ? 'Усі активні заявки оброблено'
              : 'У цьому розділі заявок немає'}
          </p>
          <p className="text-sm text-zinc-400 max-w-md mx-auto">
            {activeFilter === 'active'
              ? 'Прийняті та відхилені анкети прибрано з робочої черги — їх можна переглянути у вкладках «Прийняті» або «Відхилені».'
              : applications.length === 0
                ? 'Щойно гравці заповнять форму на сайті, анкети автоматично з’являться тут.'
                : 'Спробуйте обрати іншу вкладку або змінити пошуковий запит.'}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <AnimatePresence>
            {filteredApplications.map((app) => {
              const isBusy = busyId === app.id;
              const isNew = app.status === 'new';
              const isReviewed = app.status === 'reviewed';

              const cardToneClass = isNew
                ? 'border-emerald-400/55 hover:border-emerald-300/80 glow-new-app bg-gradient-to-br from-emerald-500/[0.06] via-transparent to-transparent'
                : isReviewed
                  ? 'border-amber-400/55 hover:border-amber-300/80 glow-review-app bg-gradient-to-br from-amber-500/[0.07] via-transparent to-transparent'
                  : 'border-zinc-800 hover:border-zinc-500/70';

              const badgeClass = isNew
                ? 'border-emerald-400/60 bg-emerald-500/15 text-emerald-200 shadow-[0_0_14px_rgba(52,211,153,0.35)]'
                : isReviewed
                  ? 'border-amber-400/60 bg-amber-500/15 text-amber-200 shadow-[0_0_14px_rgba(251,191,36,0.35)]'
                  : 'border-zinc-700 bg-[#070709] text-zinc-300';

              return (
                <motion.article
                  key={app.id}
                  layout
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, scale: 0.95, y: -8 }}
                  transition={{ duration: 0.2 }}
                  onClick={() => onSelectApplication(app)}
                  className={`chrome-surface border p-5 flex flex-col justify-between gap-4 cursor-pointer transition-colors ${cardToneClass}`}
                >
                  <div className="space-y-3">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                          <h3 className="font-gothic text-2xl font-bold text-zinc-100 truncate">
                            {app.nickname}
                          </h3>
                          {app.realName && (
                            <span className="text-xs font-medium text-zinc-400 truncate">
                              ({app.realName})
                            </span>
                          )}
                        </div>
                        <div className="mt-1.5 flex flex-wrap items-center gap-2 text-xs text-zinc-300">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              void handleCopy(`dc-${app.id}`, app.discord);
                            }}
                            title="Скопіювати Discord"
                            className="inline-flex items-center gap-1.5 rounded-lg border border-white/12 bg-black/45 hover:border-white/35 px-2 py-1 text-zinc-200 transition-colors cursor-pointer"
                          >
                            <span className="truncate max-w-[160px]">{app.discord}</span>
                            {copiedKey === `dc-${app.id}` ? (
                              <Check className="w-3 h-3 text-emerald-300 shrink-0" />
                            ) : (
                              <Copy className="w-3 h-3 text-zinc-400 shrink-0" />
                            )}
                          </button>

                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              void handleCopy(`id-${app.id}`, app.staticId);
                            }}
                            title="Скопіювати Статичний ID"
                            className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 bg-black/35 hover:border-white/30 px-2 py-1 font-mono-tabular text-zinc-300 transition-colors cursor-pointer"
                          >
                            <span>{app.staticId}</span>
                            {copiedKey === `id-${app.id}` ? (
                              <Check className="w-3 h-3 text-emerald-300 shrink-0" />
                            ) : (
                              <Copy className="w-3 h-3 text-zinc-500 shrink-0" />
                            )}
                          </button>

                          <span className="font-mono-tabular text-zinc-400">
                            {app.age} р. · {app.hoursInGame} год
                          </span>

                          {normalizeApplicationDirections(app).map((dir) => (
                            <span
                              key={dir}
                              className={`inline-flex items-center rounded-lg border px-2 py-0.5 text-[11px] font-semibold ${
                                dir === 'crime'
                                  ? 'border-rose-400/35 bg-rose-500/12 text-rose-200'
                                  : 'border-amber-400/35 bg-amber-500/12 text-amber-200'
                              }`}
                            >
                              {FAMILY_DIRECTION_SHORT_UK[dir]}
                            </span>
                          ))}
                        </div>
                      </div>

                      <span
                        className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-bold whitespace-nowrap shrink-0 ${badgeClass}`}
                      >
                        {isNew && (
                          <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-ping" />
                        )}
                        {isReviewed && (
                          <Sparkles className="w-3 h-3 text-amber-300 animate-pulse" />
                        )}
                        {STATUS_LABELS_UK[app.status]}
                      </span>
                    </div>

                    <p className="text-sm text-zinc-300 line-clamp-3 leading-relaxed">
                      {app.whyUs}
                    </p>

                    {app.adminComment && (
                      <p className="text-xs text-zinc-300 border-t border-zinc-800/80 pt-2.5 truncate">
                        Коментар: <span className="text-zinc-200">{app.adminComment}</span>
                      </p>
                    )}
                  </div>

                  <div className="space-y-3 pt-2 border-t border-zinc-800/80">
                    <div className="flex items-center justify-between text-xs font-mono-tabular text-zinc-500">
                      <span className="inline-flex items-center gap-1.5">
                        <Clock className="w-3.5 h-3.5" />
                        {formatUkDateTime(app.createdAt)}
                      </span>
                      <span>Натисніть для деталей</span>
                    </div>

                    <div
                      className="grid grid-cols-1 sm:flex sm:flex-wrap items-center gap-2"
                      onClick={(e) => e.stopPropagation()}
                    >
                      {app.status !== 'accepted' && (
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => onQuickStatusChange(app, 'accepted')}
                          className="chrome-button inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-bold tracking-wide transition-transform active:scale-[0.98] disabled:opacity-50 whitespace-nowrap min-h-[42px] cursor-pointer"
                        >
                          <Check className="w-3.5 h-3.5" />
                          ПРИЙНЯТИ
                        </button>
                      )}

                      {app.status !== 'reviewed' && (
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => onQuickStatusChange(app, 'reviewed')}
                          className="rounded-xl border border-amber-400/40 bg-amber-500/10 hover:border-amber-300/70 hover:bg-amber-500/20 text-amber-200 inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold tracking-wide transition-colors disabled:opacity-50 whitespace-nowrap min-h-[42px] cursor-pointer"
                        >
                          <Eye className="w-3.5 h-3.5" />
                          НА РОЗГЛЯД
                        </button>
                      )}

                      {app.status !== 'rejected' && (
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => onQuickStatusChange(app, 'rejected')}
                          className="rounded-xl border border-zinc-700 bg-[#08080a] hover:border-zinc-400 text-zinc-300 hover:text-white inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold tracking-wide transition-colors disabled:opacity-50 whitespace-nowrap min-h-[42px] cursor-pointer"
                        >
                          <XCircle className="w-3.5 h-3.5" />
                          ВІДХИЛИТИ
                        </button>
                      )}
                    </div>
                  </div>
                </motion.article>
              );
            })}
          </AnimatePresence>
        </div>
      )}
    </div>
  );
}
