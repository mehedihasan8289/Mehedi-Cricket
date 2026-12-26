import { useState } from 'react';
import { bowlingStyleLabel, overallRating, roleLabel } from '../game/rosters';
import type { RosterPlayer, TeamConfig } from '../game/types';
import { X, ArrowUp, ArrowDown } from 'lucide-react';

interface RosterModalProps {
  playerTeam: TeamConfig;
  opponentTeam: TeamConfig;
  playerOrder: RosterPlayer[];
  activeBowlerIndex?: number;
  isBowlingTurn?: boolean;
  onMoveOrder: (fromIdx: number, toIdx: number) => void;
  onSelectBowler?: (idx: number) => void;
  onClose: () => void;
}

export function RosterModal({
  playerTeam,
  opponentTeam,
  playerOrder,
  activeBowlerIndex,
  isBowlingTurn,
  onMoveOrder,
  onSelectBowler,
  onClose,
}: RosterModalProps) {
  const [side, setSide] = useState<'PLAYER' | 'OPP'>('PLAYER');
  const roster = side === 'PLAYER' ? playerOrder : opponentTeam.roster;
  const activeTeam = side === 'PLAYER' ? playerTeam : opponentTeam;

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-slate-950/82 p-3 sm:p-4 safe-x">
      <div className="w-full max-w-xl max-h-[90dvh] rounded-2xl bg-[#091c12] border border-white/15 shadow-2xl animate-pop-in flex flex-col overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between p-4 pb-3 border-b border-white/10">
          <div>
            <h2 className="font-display font-extrabold text-2xl sm:text-3xl text-white tracking-wide leading-none">
              PLAYING XI & ROSTER
            </h2>
            <p className="text-xs text-slate-300 mt-1">
              {activeTeam.name} · {activeTeam.stadiumName}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close roster"
            className="min-h-[42px] min-w-[42px] flex items-center justify-center rounded-xl bg-slate-900/70 border border-white/15 text-slate-200 hover:bg-slate-800"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Team toggle */}
        <div className="grid grid-cols-2 gap-1.5 p-1 mx-4 mt-3 rounded-xl bg-slate-950/75">
          <button
            type="button"
            onClick={() => setSide('PLAYER')}
            className={`min-h-[38px] rounded-lg font-display font-bold text-base tracking-wide transition ${
              side === 'PLAYER' ? 'bg-amber-500 text-slate-950' : 'text-slate-300 hover:text-white'
            }`}
          >
            {playerTeam.name} (You)
          </button>
          <button
            type="button"
            onClick={() => setSide('OPP')}
            className={`min-h-[38px] rounded-lg font-display font-bold text-base tracking-wide transition ${
              side === 'OPP' ? 'bg-sky-500 text-slate-950' : 'text-slate-300 hover:text-white'
            }`}
          >
            {opponentTeam.name}
          </button>
        </div>

        {/* Scrollable XI list */}
        <div className="flex-1 overflow-y-auto p-4 space-y-2">
          {roster.map((p, idx) => {
            const ovr = overallRating(p);
            const isBowlerSelected = side === 'PLAYER' && isBowlingTurn && activeBowlerIndex === idx;
            return (
              <div
                key={`${side}-${p.id}`}
                className={`rounded-xl border p-2.5 sm:p-3 flex items-center gap-2.5 ${
                  p.isCareerPlayer
                    ? 'bg-amber-500/12 border-amber-400/40'
                    : isBowlerSelected
                    ? 'bg-sky-500/15 border-sky-400/45'
                    : 'bg-slate-950/55 border-white/10'
                }`}
              >
                {/* Order # & Jersey */}
                <div className="w-9 h-9 rounded-lg flex flex-col items-center justify-center shrink-0 border border-white/10 bg-slate-900/90 tabular-nums">
                  <span className="text-[9px] text-slate-400 leading-none">#{idx + 1}</span>
                  <span className="font-display font-extrabold text-sm text-white leading-tight">
                    {p.jersey}
                  </span>
                </div>

                {/* Info */}
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="font-semibold text-sm text-white truncate">
                      {p.name}
                    </span>
                    {p.isCareerPlayer && (
                      <span className="text-[10px] font-bold text-amber-300">YOU</span>
                    )}
                    <span className="text-[10px] font-semibold text-slate-400">
                      {p.hand}
                    </span>
                  </div>
                  <div className="text-[11px] text-slate-400 truncate">
                    {roleLabel(p.role)} · {bowlingStyleLabel(p.bowlingStyle)}
                  </div>
                  {/* Compact rating bars */}
                  <div className="grid grid-cols-4 gap-2 mt-1.5 text-[10px] tabular-nums">
                    <div>
                      <span className="text-slate-400">TIM </span>
                      <span className="text-emerald-300 font-bold">{p.ratings.timing}</span>
                    </div>
                    <div>
                      <span className="text-slate-400">PWR </span>
                      <span className="text-amber-300 font-bold">{p.ratings.power}</span>
                    </div>
                    <div>
                      <span className="text-slate-400">BWL </span>
                      <span className="text-sky-300 font-bold">{p.ratings.bowling}</span>
                    </div>
                    <div>
                      <span className="text-slate-400">SPD </span>
                      <span className="text-slate-200 font-bold">{p.ratings.speed}</span>
                    </div>
                  </div>
                </div>

                {/* OVR */}
                <div className="text-center shrink-0 pr-1 tabular-nums">
                  <div className="font-display font-extrabold text-2xl text-amber-400 leading-none">
                    {ovr}
                  </div>
                  <div className="text-[9px] text-slate-400">OVR</div>
                </div>

                {/* Controls on player team */}
                {side === 'PLAYER' && (
                  <div className="flex flex-col gap-1 shrink-0">
                    {isBowlingTurn && onSelectBowler ? (
                      <button
                        type="button"
                        onClick={() => onSelectBowler(idx)}
                        className={`min-h-[34px] px-2.5 rounded-lg font-display font-bold text-xs tracking-wide transition ${
                          isBowlerSelected
                            ? 'bg-sky-500 text-slate-950'
                            : 'bg-slate-800 text-slate-200 hover:bg-slate-700'
                        }`}
                      >
                        {isBowlerSelected ? 'ACTIVE' : 'BOWL'}
                      </button>
                    ) : (
                      <>
                        <button
                          type="button"
                          disabled={idx === 0}
                          onClick={() => onMoveOrder(idx, idx - 1)}
                          aria-label="Move up batting order"
                          className="w-8 h-7 flex items-center justify-center rounded bg-slate-800/90 text-slate-200 disabled:opacity-25 hover:bg-slate-700"
                        >
                          <ArrowUp className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          disabled={idx === roster.length - 1}
                          onClick={() => onMoveOrder(idx, idx + 1)}
                          aria-label="Move down batting order"
                          className="w-8 h-7 flex items-center justify-center rounded bg-slate-800/90 text-slate-200 disabled:opacity-25 hover:bg-slate-700"
                        >
                          <ArrowDown className="w-3.5 h-3.5" />
                        </button>
                      </>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>

        <div className="p-3.5 border-t border-white/10">
          <button
            type="button"
            onClick={onClose}
            className="w-full min-h-[46px] rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-display font-extrabold text-xl tracking-wide transition active:scale-95"
          >
            DONE
          </button>
        </div>
      </div>
    </div>
  );
}
