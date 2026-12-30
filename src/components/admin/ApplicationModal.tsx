import { useEffect, useState } from 'react';
import { motion } from 'motion/react';
import {
  Check,
  Clock,
  Copy,
  Eye,
  MessageSquare,
  ShieldAlert,
  Sparkles,
  Trash2,
  X,
  XCircle,
} from 'lucide-react';
import {
  AdminRole,
  AdminUserRecord,
  ApplicationRecord,
  ApplicationStatus,
  FAMILY_DIRECTION_SHORT_UK,
  normalizeApplicationDirections,
  STATUS_LABELS_UK,
} from '../../types';
import { BLUEPRINT_LIMITS, formatUkDateTime, resolveAdminDisplayName } from '../../utils/validation';

interface ApplicationModalProps {
  application: ApplicationRecord;
  role: AdminRole;
  admins: AdminUserRecord[];
  busy: boolean;
  actionError?: string | null;
  onDismissError?: () => void;
  onClose: () => void;
  onChangeStatus: (app: ApplicationRecord, status: ApplicationStatus, comment?: string) => Promise<void>;
  onSaveComment: (app: ApplicationRecord, comment: string) => Promise<void>;
  onDelete: (app: ApplicationRecord) => Promise<void>;
}

const QUICK_COMMENT_TEMPLATES = [
  'Відписав у Discord',
  'Запрошено на обдзвін',
  'Очікує відповіді у Discord',
  'Прийнято до сім’ї',
  'Не відповідає в Discord',
];

export function ApplicationModal({
  application,
  role,
  admins,
  busy,
  actionError,
  onDismissError,
  onClose,
  onChangeStatus,
  onSaveComment,
  onDelete,
}: ApplicationModalProps) {
  const [comment, setComment] = useState(application.adminComment || '');
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);
  const [copiedField, setCopiedField] = useState<'discord' | 'staticId' | null>(null);

  useEffect(() => {
    setComment(application.adminComment || '');
    setConfirmDeleteOpen(false);
  }, [application.id, application.adminComment]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !busy) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [busy, onClose]);

  const handleCopy = async (field: 'discord' | 'staticId', value: string) => {
    try {
      await navigator.clipboard.writeText(value);
    } catch {
      // Clipboard fallback ignored
    }
    setCopiedField(field);
    window.setTimeout(() => {
      setCopiedField((prev) => (prev === field ? null : prev));
    }, 1800);
  };

  const applyTemplate = (tpl: string) => {
    setComment((prev) => {
      const trimmed = prev.trim();
      if (!trimmed) return tpl;
      if (trimmed.includes(tpl)) return prev;
      return `${trimmed} · ${tpl}`.slice(0, BLUEPRINT_LIMITS.adminComment.max);
    });
  };

  const isNew = application.status === 'new';
  const isReviewed = application.status === 'reviewed';

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/80 backdrop-blur-sm p-0 sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-labelledby="modal-app-title"
    >
      <motion.div
        initial={{ opacity: 0, scale: 0.98, y: 16 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        transition={{ duration: 0.2 }}
        className="w-full max-w-3xl max-h-[92dvh] overflow-y-auto chrome-surface border border-zinc-700/80 rounded-t-2xl sm:rounded-2xl shadow-[0_32px_96px_-24px_rgba(0,0,0,0.95)] pb-[env(safe-area-inset-bottom)]"
      >
        {/* Header */}
        <div className="sticky top-0 z-10 flex items-center justify-between gap-4 px-5 sm:px-7 py-4 border-b border-zinc-800 bg-[#0b0c0e]/95 backdrop-blur-md">
          <div className="min-w-0">
            <div className="flex items-center gap-2.5">
              <p className="text-xs font-mono-tabular text-zinc-400 truncate">
                ID: {application.id}
              </p>
              <span
                className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[11px] font-bold shrink-0 ${
                  isNew
                    ? 'border-emerald-400/60 bg-emerald-500/15 text-emerald-200'
                    : isReviewed
                      ? 'border-amber-400/60 bg-amber-500/15 text-amber-200'
                      : 'border-zinc-700 bg-zinc-900 text-zinc-300'
                }`}
              >
                {isReviewed && <Sparkles className="w-3 h-3 text-amber-300" />}
                {STATUS_LABELS_UK[application.status]}
              </span>
            </div>
            <h2
              id="modal-app-title"
              className="font-gothic text-2xl sm:text-3xl font-bold chrome-text truncate mt-0.5"
            >
              {application.nickname}
            </h2>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Закрити вікно заявки"
            className="w-10 h-10 inline-flex items-center justify-center rounded-xl border border-zinc-800 bg-zinc-900/70 text-zinc-300 hover:text-white hover:border-zinc-600 transition-colors shrink-0 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content */}
        <div className="p-5 sm:p-7 space-y-6">
          {/* Metadata strip */}
          <div className="grid grid-cols-1 min-[380px]:grid-cols-2 sm:grid-cols-3 gap-3 border-b border-zinc-800 pb-6">
            <div className="bg-[#070709] border border-zinc-800/80 p-3.5 rounded-xl">
              <p className="text-xs text-zinc-400">Реальне ім’я</p>
              <p className="mt-1 text-sm font-semibold text-zinc-100 break-words">
                {application.realName || 'Не вказано'}
              </p>
            </div>

            <div className="bg-[#070709] border border-zinc-800/80 p-3.5 rounded-xl">
              <p className="text-xs text-zinc-400">Напрямок у сім’ї</p>
              <div className="mt-1.5 flex flex-wrap gap-1.5">
                {normalizeApplicationDirections(application).length > 0 ? (
                  normalizeApplicationDirections(application).map((dir) => (
                    <span
                      key={dir}
                      className={`inline-flex items-center rounded-lg border px-2 py-0.5 text-xs font-semibold ${
                        dir === 'crime'
                          ? 'border-rose-400/40 bg-rose-500/15 text-rose-200'
                          : 'border-amber-400/40 bg-amber-500/15 text-amber-200'
                      }`}
                    >
                      {FAMILY_DIRECTION_SHORT_UK[dir]}
                    </span>
                  ))
                ) : (
                  <span className="text-sm font-semibold text-zinc-400">Не вказано</span>
                )}
              </div>
            </div>

            <div className="bg-[#070709] border border-zinc-800/80 p-3.5 rounded-xl">
              <p className="text-xs text-zinc-400">Поточний статус</p>
              <p
                className={`mt-1 text-sm font-semibold ${
                  isNew ? 'text-emerald-300' : isReviewed ? 'text-amber-200' : 'text-zinc-100'
                }`}
              >
                {STATUS_LABELS_UK[application.status]}
              </p>
            </div>

            <button
              type="button"
              onClick={() => void handleCopy('discord', application.discord)}
              title="Натисніть, щоб скопіювати Discord"
              className="bg-[#070709] border border-zinc-800/80 hover:border-zinc-500 p-3.5 rounded-xl text-left transition-colors cursor-pointer group"
            >
              <div className="flex items-center justify-between gap-1">
                <p className="text-xs text-zinc-400">Discord</p>
                {copiedField === 'discord' ? (
                  <span className="inline-flex items-center gap-1 text-[11px] text-emerald-300 font-semibold">
                    <Check className="w-3 h-3" /> Скопійовано
                  </span>
                ) : (
                  <Copy className="w-3.5 h-3.5 text-zinc-500 group-hover:text-zinc-200" />
                )}
              </div>
              <p className="mt-1 text-sm font-medium text-zinc-100 break-all">
                {application.discord}
              </p>
            </button>

            <div className="bg-[#070709] border border-zinc-800/80 p-3.5 rounded-xl">
              <p className="text-xs text-zinc-400">Годин у грі</p>
              <p className="mt-1 text-sm font-mono-tabular font-semibold text-zinc-100">
                {application.hoursInGame} год
              </p>
            </div>

            <button
              type="button"
              onClick={() => void handleCopy('staticId', application.staticId)}
              title="Натисніть, щоб скопіювати Статичний ID"
              className="bg-[#070709] border border-zinc-800/80 hover:border-zinc-500 p-3.5 rounded-xl text-left transition-colors cursor-pointer group"
            >
              <div className="flex items-center justify-between gap-1">
                <p className="text-xs text-zinc-400">Вік / Статік ID</p>
                {copiedField === 'staticId' ? (
                  <span className="inline-flex items-center gap-1 text-[11px] text-emerald-300 font-semibold">
                    <Check className="w-3 h-3" /> Скопійовано
                  </span>
                ) : (
                  <Copy className="w-3.5 h-3.5 text-zinc-500 group-hover:text-zinc-200" />
                )}
              </div>
              <p className="mt-1 text-sm font-mono-tabular text-zinc-100 break-words">
                {application.age} р. · {application.staticId}
              </p>
            </button>
          </div>

          {/* Dates & last actor */}
          <div className="flex flex-wrap items-center gap-x-6 gap-y-2 text-xs text-zinc-400 font-mono-tabular">
            <span className="inline-flex items-center gap-1.5">
              <Clock className="w-3.5 h-3.5 text-zinc-500" />
              Подано: {formatUkDateTime(application.createdAt)}
            </span>
            <span>
              Остання зміна статусу: {formatUkDateTime(application.lastStatusChangeAt)}
            </span>
            {application.lastUpdatedByEmail && (
              <span>Обробив: {resolveAdminDisplayName(application.lastUpdatedByEmail, admins)}</span>
            )}
          </div>

          {/* Answers */}
          <div className="space-y-4">
            <div className="bg-[#070709] border border-zinc-800 rounded-xl p-4 sm:p-5">
              <h3 className="text-xs font-medium uppercase tracking-[0.16em] text-zinc-400 mb-2">
                Чому саме ми?
              </h3>
              <p className="text-sm sm:text-base text-zinc-100 whitespace-pre-wrap leading-relaxed">
                {application.whyUs}
              </p>
            </div>

            <div className="bg-[#070709] border border-zinc-800 rounded-xl p-4 sm:p-5">
              <h3 className="text-xs font-medium uppercase tracking-[0.16em] text-zinc-400 mb-2">
                Досвід у RP сім’ях та фракціях
              </h3>
              <p className="text-sm text-zinc-300 whitespace-pre-wrap leading-relaxed">
                {application.rpExperience ? application.rpExperience : 'Не вказано кандидатом.'}
              </p>
            </div>
          </div>

          {/* Internal Admin Comment */}
          <div className="border-t border-zinc-800 pt-6 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <label
                htmlFor="admin-comment"
                className="inline-flex items-center gap-2 text-sm font-medium text-zinc-200"
              >
                <MessageSquare className="w-4 h-4 text-zinc-400" />
                Внутрішній коментар адміністратора
              </label>
              <span className="text-xs font-mono-tabular text-zinc-500">
                {comment.length}/{BLUEPRINT_LIMITS.adminComment.max}
              </span>
            </div>

            <div className="flex flex-wrap gap-1.5">
              {QUICK_COMMENT_TEMPLATES.map((tpl) => (
                <button
                  key={tpl}
                  type="button"
                  onClick={() => applyTemplate(tpl)}
                  className="rounded-lg border border-zinc-800 bg-zinc-900/80 hover:border-zinc-500 hover:text-white px-2.5 py-1 text-[11px] text-zinc-300 transition-colors cursor-pointer"
                >
                  + {tpl}
                </button>
              ))}
            </div>

            <textarea
              id="admin-comment"
              rows={3}
              value={comment}
              maxLength={BLUEPRINT_LIMITS.adminComment.max}
              onChange={(e) => setComment(e.target.value)}
              placeholder="Додайте службову нотатку (результат обдзвону, рекомендація, причина рішення)..."
              className="w-full rounded-xl bg-[#060608] border border-zinc-800 focus:border-zinc-300 focus:outline-none px-4 py-3 text-base sm:text-sm text-zinc-100 placeholder:text-zinc-600 transition-colors"
            />
            <div className="flex justify-end">
              <button
                type="button"
                disabled={busy}
                onClick={() => onSaveComment(application, comment)}
                className="chrome-outline-button w-full sm:w-auto px-4 py-2.5 text-xs sm:text-sm font-medium transition-colors disabled:opacity-50 whitespace-nowrap min-h-[44px] cursor-pointer"
              >
                Зберегти коментар
              </button>
            </div>
          </div>

          {actionError && (
            <div
              role="alert"
              className="rounded-xl border border-rose-500/50 bg-rose-500/12 px-4 py-3 text-xs sm:text-sm text-rose-100 flex items-start justify-between gap-3"
            >
              <div className="flex items-start gap-2.5 min-w-0">
                <ShieldAlert className="w-4 h-4 text-rose-300 shrink-0 mt-0.5" />
                <span className="leading-relaxed">{actionError}</span>
              </div>
              {onDismissError && (
                <button
                  type="button"
                  onClick={onDismissError}
                  aria-label="Закрити повідомлення про помилку"
                  className="text-rose-200/80 hover:text-white p-0.5 shrink-0 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>
          )}

          {/* Decision Buttons */}
          <div className="border-t border-zinc-800 pt-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <div className="grid grid-cols-1 sm:flex sm:flex-wrap items-center gap-2.5">
              <button
                type="button"
                disabled={busy || application.status === 'accepted'}
                onClick={() => onChangeStatus(application, 'accepted', comment)}
                className="chrome-button inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs sm:text-sm font-bold tracking-wide transition-transform active:scale-[0.98] disabled:opacity-50 whitespace-nowrap min-h-[44px] cursor-pointer"
              >
                <Check className="w-4 h-4" />
                ПРИЙНЯТИ
              </button>

              <button
                type="button"
                disabled={busy || application.status === 'reviewed'}
                onClick={() => onChangeStatus(application, 'reviewed', comment)}
                className="rounded-xl border border-amber-400/45 bg-amber-500/12 hover:border-amber-300/75 hover:bg-amber-500/20 text-amber-200 inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs sm:text-sm font-semibold tracking-wide transition-colors disabled:opacity-50 whitespace-nowrap min-h-[44px] cursor-pointer"
              >
                <Eye className="w-4 h-4" />
                НА РОЗГЛЯД
              </button>

              <button
                type="button"
                disabled={busy || application.status === 'rejected'}
                onClick={() => onChangeStatus(application, 'rejected', comment)}
                className="rounded-xl border border-zinc-700 bg-[#08080a] hover:border-zinc-400 text-zinc-300 hover:text-white inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs sm:text-sm font-semibold tracking-wide transition-colors disabled:opacity-50 whitespace-nowrap min-h-[44px] cursor-pointer"
              >
                <XCircle className="w-4 h-4" />
                ВІДХИЛИТИ
              </button>
            </div>

            {role === 'super_admin' && (
              <button
                type="button"
                disabled={busy}
                onClick={() => setConfirmDeleteOpen(true)}
                className="rounded-xl border border-zinc-800 bg-zinc-950 hover:border-zinc-500 text-zinc-400 hover:text-zinc-100 inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs sm:text-sm font-medium transition-colors disabled:opacity-50 whitespace-nowrap min-h-[44px] cursor-pointer"
              >
                <Trash2 className="w-4 h-4" />
                Видалити спам
              </button>
            )}
          </div>

          {/* Delete Confirmation Box */}
          {confirmDeleteOpen && role === 'super_admin' && (
            <div className="border border-zinc-600 bg-[#08080a] rounded-xl p-4 sm:p-5 space-y-3">
              <div className="flex items-start gap-3">
                <ShieldAlert className="w-5 h-5 text-zinc-200 shrink-0 mt-0.5" />
                <div>
                  <h4 className="text-sm font-semibold text-zinc-100">
                    Підтвердіть видалення заявки
                  </h4>
                  <p className="mt-1 text-xs sm:text-sm text-zinc-400">
                    Ви дійсно хочете безповоротно видалити заявку гравця{' '}
                    <span className="text-zinc-100 font-medium">{application.nickname}</span> та
                    розблокувати Discord <span className="text-zinc-100">{application.discord}</span>?
                  </p>
                </div>
              </div>
              <div className="flex items-center justify-end gap-3">
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => setConfirmDeleteOpen(false)}
                  className="px-4 py-2 text-xs sm:text-sm text-zinc-300 hover:text-white border border-zinc-800 bg-zinc-900 rounded-lg min-h-[40px] cursor-pointer"
                >
                  Скасувати
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => onDelete(application)}
                  className="chrome-button px-4 py-2 text-xs sm:text-sm font-bold min-h-[40px] cursor-pointer"
                >
                  Підтвердити видалення
                </button>
              </div>
            </div>
          )}
        </div>
      </motion.div>
    </div>
  );
}
