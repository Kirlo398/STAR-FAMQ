import { useState } from 'react';
import { Crosshair, Gamepad2, Snowflake, Trophy } from 'lucide-react';
import { GameRecordsModal } from './GameRecordsModal';

export type StarMiniGameId = 'drift' | 'aim';

interface GameHubNavProps {
  activeGame: StarMiniGameId;
  onSelectDrift: () => void;
  onSelectAim: () => void;
}

export function GameHubNav({
  activeGame,
  onSelectDrift,
  onSelectAim,
}: GameHubNavProps) {
  const [recordsOpen, setRecordsOpen] = useState(false);

  return (
    <>
      <section
        aria-label="Ігровий хаб STAR FamQ"
        className="rounded-2xl mono-glass frost-card-edge p-2.5 sm:p-3.5"
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
          <div className="flex items-center justify-between gap-2 px-1.5">
            <div className="flex items-center gap-2 min-w-0">
              <Gamepad2 className="w-4 h-4 text-[#7dd3fc] shrink-0" />
              <span className="text-[10px] sm:text-[11px] font-mono-tabular uppercase tracking-[0.2em] text-[#cbd7f0] whitespace-nowrap truncate">
                Ігровий хаб STAR famQ
              </span>
            </div>

            <button
              type="button"
              onClick={() => setRecordsOpen(true)}
              className="sm:hidden inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-[#7dd3fc]/35 bg-[#7dd3fc]/10 text-[#e0f2fe] text-[11px] font-semibold cursor-pointer active:scale-95 shrink-0"
            >
              <Trophy className="w-3.5 h-3.5 text-[#7dd3fc]" />
              <span>Рекорди</span>
            </button>
          </div>

          <div className="flex items-stretch gap-2 flex-1 sm:max-w-[760px]">
            <div className="grid grid-cols-2 gap-2 flex-1">
              <button
                type="button"
                onClick={() => {
                  if (activeGame !== 'drift') {
                    onSelectDrift();
                  }
                }}
                className={`group flex items-center justify-between gap-2 sm:gap-3 px-3 py-2.5 min-h-[50px] rounded-xl border text-left transition-all cursor-pointer active:scale-[0.98] ${
                  activeGame === 'drift'
                    ? 'border-[#7dd3fc]/60 bg-gradient-to-r from-[#7dd3fc]/20 to-[#818cf8]/12 text-white shadow-[0_0_24px_rgba(125,211,252,0.22)]'
                    : 'border-[#bad4ff]/12 bg-white/[0.025] text-[#cbd7f0] hover:border-[#7dd3fc]/38 hover:bg-[#7dd3fc]/[0.07] hover:text-white'
                }`}
              >
                <div className="flex items-center gap-2 sm:gap-2.5 min-w-0">
                  <div
                    className={`w-8 h-8 rounded-lg border flex items-center justify-center shrink-0 transition-colors ${
                      activeGame === 'drift'
                        ? 'border-[#7dd3fc]/50 bg-[#7dd3fc]/20 text-[#e0f2fe]'
                        : 'border-[#bad4ff]/14 bg-[#060914]/70 text-[#8d9cb8] group-hover:text-[#7dd3fc]'
                    }`}
                  >
                    <Snowflake className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-[11px] sm:text-xs font-display font-bold tracking-wide truncate">
                      ЗИМОВИЙ ДРИФТ
                    </p>
                    <p className="sm:hidden text-[10px] text-[#8d9cb8] truncate">
                      BMW M5 F90 3D
                    </p>
                    <p className="hidden sm:block text-[11px] text-[#8d9cb8] truncate">
                      BMW M5 F90 · Нічний Лос-Сантос
                    </p>
                  </div>
                </div>
                <span
                  className={`hidden sm:inline-flex text-[10px] font-mono-tabular uppercase tracking-wider px-2 py-0.5 rounded border shrink-0 ${
                    activeGame === 'drift'
                      ? 'border-[#7dd3fc]/45 bg-[#7dd3fc]/18 text-[#e0f2fe]'
                      : 'border-[#bad4ff]/14 text-[#8d9cb8]'
                  }`}
                >
                  {activeGame === 'drift' ? 'Активна' : 'Грати'}
                </span>
              </button>

              <button
                type="button"
                onClick={() => {
                  if (activeGame !== 'aim') {
                    onSelectAim();
                  }
                }}
                className={`group flex items-center justify-between gap-2 sm:gap-3 px-3 py-2.5 min-h-[50px] rounded-xl border text-left transition-all cursor-pointer active:scale-[0.98] ${
                  activeGame === 'aim'
                    ? 'border-[#a5b4fc]/60 bg-gradient-to-r from-[#818cf8]/24 to-[#7dd3fc]/12 text-white shadow-[0_0_24px_rgba(129,140,248,0.25)]'
                    : 'border-[#bad4ff]/12 bg-white/[0.025] text-[#cbd7f0] hover:border-[#a5b4fc]/40 hover:bg-[#818cf8]/[0.08] hover:text-white'
                }`}
              >
                <div className="flex items-center gap-2 sm:gap-2.5 min-w-0">
                  <div
                    className={`w-8 h-8 rounded-lg border flex items-center justify-center shrink-0 transition-colors ${
                      activeGame === 'aim'
                        ? 'border-[#a5b4fc]/55 bg-[#818cf8]/22 text-[#e0e7ff]'
                        : 'border-[#bad4ff]/14 bg-[#060914]/70 text-[#8d9cb8] group-hover:text-[#a5b4fc]'
                    }`}
                  >
                    <Crosshair className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-[11px] sm:text-xs font-display font-bold tracking-wide truncate">
                      AIM TRAINER
                    </p>
                    <p className="sm:hidden text-[10px] text-[#8d9cb8] truncate">
                      Revolver · Rifle
                    </p>
                    <p className="hidden sm:block text-[11px] text-[#8d9cb8] truncate">
                      Heavy Revolver Mk II &amp; Carbine Rifle Mk II
                    </p>
                  </div>
                </div>
                <span
                  className={`hidden sm:inline-flex text-[10px] font-mono-tabular uppercase tracking-wider px-2 py-0.5 rounded border shrink-0 ${
                    activeGame === 'aim'
                      ? 'border-[#a5b4fc]/50 bg-[#818cf8]/22 text-[#e0e7ff]'
                      : 'border-[#bad4ff]/14 text-[#8d9cb8]'
                  }`}
                >
                  {activeGame === 'aim' ? 'Активна' : 'Грати'}
                </span>
              </button>
            </div>

            <button
              type="button"
              onClick={() => setRecordsOpen(true)}
              className="hidden sm:inline-flex items-center justify-center gap-1.5 px-4 py-2.5 min-h-[50px] rounded-xl mono-outline-btn text-xs font-semibold cursor-pointer shrink-0"
            >
              <Trophy className="w-4 h-4 text-[#7dd3fc] shrink-0" />
              <span>Рекорди</span>
            </button>
          </div>
        </div>
      </section>

      {recordsOpen && (
        <GameRecordsModal
          initialTab={activeGame}
          onClose={() => setRecordsOpen(false)}
        />
      )}
    </>
  );
}
