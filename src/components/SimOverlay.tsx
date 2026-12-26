import type { SimOverlayState } from '../game/types';
import { FastForward, Play } from 'lucide-react';

interface SimOverlayProps {
  sim: SimOverlayState;
  onSkip: () => void;
}

function simChipColor(label: string): string {
  if (label === '6') return 'bg-amber-500 text-slate-950 border-amber-300';
  if (label === '4') return 'bg-sky-500 text-slate-950 border-sky-300';
  if (label === 'W') return 'bg-red-600 text-white border-red-400';
  if (label === 'Wd' || label === 'Nb') return 'bg-yellow-400 text-slate-950 border-yellow-200';
  if (label === '1' || label === '2' || label === '3') return 'bg-emerald-500 text-slate-950 border-emerald-300';
  return 'bg-slate-800 text-slate-200 border-white/15';
}

export function SimOverlay({ sim, onSkip }: SimOverlayProps) {
  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center bg-slate-950/60 p-4 safe-x pointer-events-auto">
      <div className="w-full max-w-sm rounded-2xl bg-[#091c12]/96 border border-amber-400/40 p-4 shadow-2xl animate-pop-in flex flex-col gap-3">
        <div className="flex items-start justify-between gap-2">
          <div>
            <div className="flex items-center gap-1.5 text-[11px] font-display font-bold tracking-widest text-amber-400">
              <FastForward className="w-3.5 h-3.5" />
              {sim.title}
            </div>
            <div className="text-sm font-bold text-white mt-0.5 tabular-nums">
              {sim.subtitle}
            </div>
          </div>
          <div className="text-right tabular-nums shrink-0">
            <div className="font-display font-extrabold text-xl text-emerald-300 leading-none">
              +{sim.runsAdded}R
              {sim.wicketsLost > 0 && <span className="text-red-400 ml-1">-{sim.wicketsLost}W</span>}
            </div>
            <div className="text-[10px] text-slate-400 mt-0.5">
              {sim.ballsSimmed} ball{sim.ballsSimmed === 1 ? '' : 's'} simmed
            </div>
          </div>
        </div>

        {/* Simulated event chips + brief log */}
        <div className="rounded-xl bg-slate-950/65 border border-white/10 p-2.5 space-y-2">
          <div className="flex items-center gap-1.5 flex-wrap">
            {sim.events.map((ev, i) => (
              <span
                key={`${i}-${ev.overText}`}
                className={`w-7 h-7 rounded-full border font-display font-extrabold text-xs flex items-center justify-center tabular-nums ${simChipColor(ev.label)}`}
              >
                {ev.label}
              </span>
            ))}
          </div>

          <div className="space-y-1 max-h-[120px] overflow-y-auto">
            {sim.events.slice(-4).map((ev, i) => (
              <div
                key={`${i}-${ev.overText}-row`}
                className="flex items-center justify-between gap-2 text-[11px] tabular-nums"
              >
                <span className="text-slate-400 w-7 shrink-0">{ev.overText}</span>
                <span className="text-slate-100 flex-1 truncate">
                  <strong className="text-white">{ev.batterName}</strong> · {ev.detail}
                </span>
                <span
                  className={`font-display font-bold text-xs shrink-0 ${
                    ev.label === 'W'
                      ? 'text-red-400'
                      : ev.label === '6'
                      ? 'text-amber-300'
                      : ev.label === '4'
                      ? 'text-sky-300'
                      : 'text-slate-300'
                  }`}
                >
                  {ev.label}
                </span>
              </div>
            ))}
          </div>
        </div>

        <button
          type="button"
          onClick={onSkip}
          className="w-full min-h-[46px] rounded-xl bg-amber-500 hover:bg-amber-400 active:scale-95 text-slate-950 font-display font-extrabold text-lg tracking-wider flex items-center justify-center gap-2 transition cursor-pointer"
        >
          <Play className="w-4 h-4 fill-slate-950" />
          BAT NOW
        </button>
      </div>
    </div>
  );
}
