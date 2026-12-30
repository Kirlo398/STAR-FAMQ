import { useMemo, useState } from 'react';
import { History, Search } from 'lucide-react';
import { AdminUserRecord, STATUS_LABELS_UK, StatusHistoryRecord } from '../../types';
import { formatUkDateTime, resolveAdminDisplayName } from '../../utils/validation';

interface AdminHistoryViewProps {
  history: StatusHistoryRecord[];
  admins: AdminUserRecord[];
  loading: boolean;
}

export function AdminHistoryView({ history, admins, loading }: AdminHistoryViewProps) {
  const [query, setQuery] = useState('');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return history;
    return history.filter((item) => {
      const actorName = resolveAdminDisplayName(item.changedByEmail, admins).toLowerCase();
      return (
        item.applicantNickname.toLowerCase().includes(q) ||
        item.applicantDiscord.toLowerCase().includes(q) ||
        actorName.includes(q)
      );
    });
  }, [history, admins, query]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4">
        <div>
          <p className="text-xs font-medium tracking-[0.18em] uppercase text-zinc-400">
            Журнал аудиту
          </p>
          <h1 className="mt-1 font-gothic text-3xl sm:text-4xl font-bold chrome-text">
            Історія змін заявок
          </h1>
        </div>

        <div className="relative w-full sm:w-80">
          <Search className="w-4 h-4 text-zinc-500 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Пошук за нікнеймом, Discord, адміном..."
            className="w-full rounded-xl bg-[#08080a] border border-zinc-800 focus:border-zinc-300 focus:outline-none pl-10 pr-4 py-2.5 min-h-[44px] text-base sm:text-sm text-zinc-100 placeholder:text-zinc-500 transition-colors"
          />
        </div>
      </div>

      {loading ? (
        <div className="space-y-3">
          {[0, 1, 2, 3].map((idx) => (
            <div key={idx} className="h-16 chrome-surface border border-zinc-800 animate-pulse" />
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <div className="chrome-surface border border-zinc-800 p-12 text-center space-y-2">
          <History className="w-8 h-8 text-zinc-500 mx-auto" />
          <p className="font-gothic text-2xl font-bold chrome-text">Записів історії немає</p>
          <p className="text-sm text-zinc-400">
            Кожна зміна статусу, коментар або видалення спаму фіксується тут автоматично.
          </p>
        </div>
      ) : (
        <div className="chrome-surface border border-zinc-800 divide-y divide-zinc-800/80">
          {filtered.map((entry) => {
            const actionLabel =
              entry.action === 'deleted'
                ? 'Видалення спаму'
                : entry.action === 'comment_update'
                  ? 'Оновлення коментаря'
                  : 'Зміна статусу';

            const statusTransition =
              entry.action === 'comment_update'
                ? STATUS_LABELS_UK[entry.previousStatus]
                : `${STATUS_LABELS_UK[entry.previousStatus]} -> ${
                    entry.newStatus === 'deleted' ? 'Видалено' : STATUS_LABELS_UK[entry.newStatus]
                  }`;

            return (
              <div
                key={entry.id}
                className="p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3"
              >
                <div className="space-y-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
                    <span className="font-semibold text-zinc-100">{entry.applicantNickname}</span>
                    <span className="text-xs text-zinc-500">·</span>
                    <span className="text-xs text-zinc-400">{entry.applicantDiscord}</span>
                    <span className="text-xs text-zinc-500">·</span>
                    <span className="text-xs font-medium text-zinc-200">{actionLabel}</span>
                  </div>

                  <p className="text-xs sm:text-sm text-zinc-300">
                    Результат: <span className="font-medium text-white">{statusTransition}</span>
                    {entry.commentSnapshot ? ` · Коментар: «${entry.commentSnapshot}»` : ''}
                  </p>
                </div>

                <div className="text-xs font-mono-tabular text-zinc-400 lg:text-right shrink-0">
                  <p>{formatUkDateTime(entry.changedAt)}</p>
                  <p className="text-zinc-500 mt-0.5">
                    {resolveAdminDisplayName(entry.changedByEmail, admins)}
                  </p>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
