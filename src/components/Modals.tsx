import { calcStrikeRate, formatOvers, TEAMS } from '../game/constants';
import type { InningsSummary } from '../game/types';
import { BarChart3, FastForward, Home, Play, RotateCcw, Target, Users } from 'lucide-react';

interface PauseModalProps {
  isCareerMatch?: boolean;
  onResume: () => void;
  onRestart: () => void;
  onSimulateMatch?: () => void;
  onOpenScorecard: () => void;
  onOpenRoster: () => void;
  onTitle: () => void;
}

export function PauseModal({
  isCareerMatch,
  onResume,
  onRestart,
  onSimulateMatch,
  onOpenScorecard,
  onOpenRoster,
  onTitle,
}: PauseModalProps) {
  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center bg-slate-950/72 p-4 safe-x">
      <div className="w-full max-w-xs rounded-2xl bg-[#091c12] border border-white/15 p-5 shadow-2xl animate-pop-in flex flex-col gap-2.5">
        <h2 className="font-display font-extrabold text-3xl text-white text-center tracking-wide mb-1">
          PAUSED
        </h2>
        <button
          type="button"
          onClick={onResume}
          className="w-full min-h-[48px] rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-display font-extrabold text-xl tracking-wide flex items-center justify-center gap-2 transition active:scale-95"
        >
          <Play className="w-5 h-5 fill-slate-950" />
          RESUME
        </button>
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={onOpenScorecard}
            className="min-h-[44px] rounded-xl bg-sky-500/20 border border-sky-400/40 text-sky-200 hover:bg-sky-500/30 font-display font-bold text-base tracking-wide flex items-center justify-center gap-1.5 transition active:scale-95"
          >
            <BarChart3 className="w-4 h-4" />
            STATS
          </button>
          <button
            type="button"
            onClick={onOpenRoster}
            className="min-h-[44px] rounded-xl bg-emerald-500/20 border border-emerald-400/40 text-emerald-200 hover:bg-emerald-500/30 font-display font-bold text-base tracking-wide flex items-center justify-center gap-1.5 transition active:scale-95"
          >
            <Users className="w-4 h-4" />
            ROSTER
          </button>
        </div>
        {isCareerMatch && onSimulateMatch && (
          <button
            type="button"
            onClick={onSimulateMatch}
            className="w-full min-h-[44px] rounded-xl bg-emerald-600 hover:bg-emerald-500 border border-emerald-300/50 text-white font-display font-bold text-lg tracking-wide flex items-center justify-center gap-2 transition active:scale-95"
          >
            <FastForward className="w-4 h-4" />
            SIMULATE TO RESULT
          </button>
        )}
        <button
          type="button"
          onClick={onRestart}
          className="w-full min-h-[44px] rounded-xl bg-slate-800 hover:bg-slate-700 text-white font-display font-bold text-lg tracking-wide flex items-center justify-center gap-2 transition active:scale-95"
        >
          <RotateCcw className="w-4 h-4" />
          RESTART
        </button>
        <button
          type="button"
          onClick={onTitle}
          className="w-full min-h-[44px] rounded-xl border border-white/15 text-slate-200 hover:bg-white/5 font-display font-bold text-lg tracking-wide flex items-center justify-center gap-2 transition active:scale-95"
        >
          <Home className="w-4 h-4" />
          MAIN MENU
        </button>
      </div>
    </div>
  );
}

interface InningsBreakModalProps {
  summary: InningsSummary;
  onStartBowling: () => void;
  onOpenScorecard: () => void;
}

export function InningsBreakModal({
  summary,
  onStartBowling,
  onOpenScorecard,
}: InningsBreakModalProps) {
  const batTeam = TEAMS[summary.battingTeam];
  const sr = calcStrikeRate(summary.runs, summary.legalBalls);

  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center bg-slate-950/75 p-4 safe-x">
      <div className="w-full max-w-sm rounded-2xl bg-[#091c12] border border-amber-400/35 p-5 shadow-2xl animate-pop-in flex flex-col gap-3.5">
        <div className="text-center">
          <div className="text-xs font-semibold text-amber-300 tracking-wider">
            INNINGS BREAK
          </div>
          <h2 className="font-display font-extrabold text-4xl text-white mt-0.5 tabular-nums">
            {batTeam.shortName} {summary.runs}/{summary.wickets}
          </h2>
          <p className="text-sm text-slate-300 mt-1 tabular-nums">
            {formatOvers(summary.legalBalls)} overs · SR {sr} · {summary.fours} fours · {summary.sixes} sixes
          </p>
        </div>

        <div className="rounded-xl bg-slate-950/60 border border-white/10 p-3.5 text-center">
          <div className="flex items-center justify-center gap-1.5 text-sky-300 text-xs font-semibold">
            <Target className="w-4 h-4" />
            Target for {TEAMS[summary.bowlingTeam].name}
          </div>
          <div className="font-display font-extrabold text-5xl text-amber-400 tabular-nums leading-none mt-1">
            {summary.runs + 1}
          </div>
          <div className="text-xs text-slate-400 mt-1">
            Defend your total with the ball!
          </div>
        </div>

        <button
          type="button"
          onClick={onOpenScorecard}
          className="w-full min-h-[44px] rounded-xl border border-white/15 text-slate-200 hover:bg-white/5 font-display font-bold text-lg tracking-wide flex items-center justify-center gap-2 transition active:scale-95"
        >
          <BarChart3 className="w-4 h-4" />
          VIEW SCORECARD & ANALYSIS
        </button>

        <button
          type="button"
          onClick={onStartBowling}
          className="w-full min-h-[54px] rounded-xl bg-sky-500 hover:bg-sky-400 text-slate-950 font-display font-extrabold text-2xl tracking-wide flex items-center justify-center gap-2 transition active:scale-95"
        >
          START BOWLING
        </button>
      </div>
    </div>
  );
}
