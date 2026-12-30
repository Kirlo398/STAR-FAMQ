import { useEffect, useState } from 'react';
import { Crosshair, Loader2, Snowflake, Trophy, X } from 'lucide-react';
import {
  dedupeTopAimRecords,
  dedupeTopDriftRecords,
  fetchAimRecords,
  fetchDriftRecords,
  loadSharedPlayerNickname,
} from '../services/gameRecordsService';
import { AimGameRecord, AimWeaponId, DriftGameRecord } from '../types';
import { StarMiniGameId } from './GameHubNav';

interface GameRecordsModalProps {
  initialTab: StarMiniGameId;
  onClose: () => void;
}

export function GameRecordsModal({ initialTab, onClose }: GameRecordsModalProps) {
  const [tab, setTab] = useState<StarMiniGameId>(initialTab);
  const [aimFilter, setAimFilter] = useState<AimWeaponId | 'all'>('all');
  const [loading, setLoading] = useState(true);
  const [driftRows, setDriftRows] = useState<DriftGameRecord[]>([]);
  const [aimRaw, setAimRaw] = useState<AimGameRecord[]>([]);

  const myNick = loadSharedPlayerNickname().trim().toLowerCase();

  useEffect(() => {
    let active = true;
    setLoading(true);
    Promise.all([
      fetchDriftRecords(60).catch(() => []),
      fetchAimRecords(80).catch(() => []),
    ])
      .then(([drift, aim]) => {
        if (!active) return;
        setDriftRows(dedupeTopDriftRecords(drift, 10));
        setAimRaw(aim);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  const aimRows = dedupeTopAimRecords(aimRaw, aimFilter, 10);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Рейтинг рекордів ігор STAR famQ"
      onClick={onClose}
      className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-3 sm:p-5"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-lg rounded-2xl border border-white/15 bg-[#090b12] shadow-[0_24px_70px_rgba(0,0,0,0.9)] overflow-hidden"
      >
        {/* Header */}
        <div className="flex items-center justify-between gap-3 px-4 py-3.5 border-b border-white/10">
          <div className="flex items-center gap-2 min-w-0">
            <Trophy className="w-4 h-4 text-amber-300 shrink-0" />
            <h2 className="font-gothic text-lg sm:text-xl font-bold chrome-text truncate">
              РЕЙТИНГ РЕКОРДІВ
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Закрити"
            className="p-2 rounded-lg border border-white/10 bg-white/[0.03] text-zinc-400 hover:text-white hover:border-white/25 transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Game Switcher Tabs */}
        <div className="px-4 pt-3 space-y-2.5">
          <div className="grid grid-cols-2 gap-1.5 rounded-xl bg-black/55 border border-white/10 p-1">
            <button
              type="button"
              onClick={() => setTab('drift')}
              className={`inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                tab === 'drift'
                  ? 'bg-sky-400/20 text-sky-100 border border-sky-300/40'
                  : 'text-zinc-400 hover:text-zinc-200 border border-transparent'
              }`}
            >
              <Snowflake className="w-3.5 h-3.5" />
              <span>Зимовий Дрифт</span>
            </button>
            <button
              type="button"
              onClick={() => setTab('aim')}
              className={`inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                tab === 'aim'
                  ? 'bg-purple-500/20 text-purple-100 border border-purple-400/45'
                  : 'text-zinc-400 hover:text-zinc-200 border border-transparent'
              }`}
            >
              <Crosshair className="w-3.5 h-3.5" />
              <span>Aim Trainer</span>
            </button>
          </div>

          {tab === 'aim' && (
            <div className="grid grid-cols-3 gap-1.5 rounded-lg bg-black/40 border border-white/10 p-1">
              {(
                [
                  { id: 'all', label: 'Всі' },
                  { id: 'revolver', label: 'Револьвер' },
                  { id: 'carbine', label: 'Карабін' },
                ] as const
              ).map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setAimFilter(item.id)}
                  className={`py-1.5 px-2 rounded-md text-[11px] font-medium transition-colors cursor-pointer ${
                    aimFilter === item.id
                      ? 'bg-white/12 text-white'
                      : 'text-zinc-400 hover:text-zinc-200'
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Records List */}
        <div className="p-4 max-h-[58dvh] overflow-y-auto">
          {loading ? (
            <div className="py-10 flex items-center justify-center gap-2 text-xs text-zinc-400">
              <Loader2 className="w-4 h-4 animate-spin text-sky-300" />
              <span>Завантаження таблиці...</span>
            </div>
          ) : tab === 'drift' ? (
            driftRows.length === 0 ? (
              <p className="py-8 text-center text-xs sm:text-sm text-zinc-400">
                Поки що рекордів немає — зіграй заїзд і стань першим!
              </p>
            ) : (
              <div className="divide-y divide-white/[0.07]">
                {driftRows.map((entry, idx) => {
                  const isMe = myNick !== '' && entry.playerName.trim().toLowerCase() === myNick;
                  return (
                    <div
                      key={entry.id}
                      className={`py-2.5 px-2 rounded-lg flex items-center justify-between gap-3 text-xs sm:text-sm ${
                        isMe ? 'bg-sky-400/10' : ''
                      }`}
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span
                          className={`font-mono-tabular w-6 text-center font-bold shrink-0 ${
                            idx === 0
                              ? 'text-amber-300'
                              : idx === 1
                                ? 'text-zinc-200'
                                : idx === 2
                                  ? 'text-sky-300'
                                  : 'text-zinc-500'
                          }`}
                        >
                          #{idx + 1}
                        </span>
                        <span className="font-medium text-white truncate">
                          {entry.playerName}
                        </span>
                        <span className="text-[11px] font-mono-tabular text-zinc-400 shrink-0">
                          x{entry.maxCombo}
                        </span>
                      </div>
                      <span className="font-mono-tabular font-bold text-sky-200 shrink-0">
                        {entry.score.toLocaleString('uk-UA')}
                      </span>
                    </div>
                  );
                })}
              </div>
            )
          ) : aimRows.length === 0 ? (
            <p className="py-8 text-center text-xs sm:text-sm text-zinc-400">
              Поки що рекордів у цьому режимі немає — покажи свій аім!
            </p>
          ) : (
            <div className="divide-y divide-white/[0.07]">
              {aimRows.map((entry, idx) => {
                const isMe = myNick !== '' && entry.playerName.trim().toLowerCase() === myNick;
                return (
                  <div
                    key={entry.id}
                    className={`py-2.5 px-2 rounded-lg flex items-center justify-between gap-3 text-xs sm:text-sm ${
                      isMe ? 'bg-purple-500/10' : ''
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span
                        className={`font-mono-tabular w-6 text-center font-bold shrink-0 ${
                          idx === 0
                            ? 'text-amber-300'
                            : idx === 1
                              ? 'text-zinc-200'
                              : idx === 2
                                ? 'text-purple-300'
                                : 'text-zinc-500'
                        }`}
                      >
                        #{idx + 1}
                      </span>
                      <span className="font-medium text-white truncate">
                        {entry.playerName}
                      </span>
                      <span className="text-[11px] font-mono-tabular text-zinc-400 shrink-0">
                        {entry.weapon === 'revolver' ? 'Rev' : 'Carb'} · {entry.accuracy}%
                      </span>
                    </div>
                    <span className="font-mono-tabular font-bold text-purple-200 shrink-0">
                      {entry.score.toLocaleString('uk-UA')}
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
