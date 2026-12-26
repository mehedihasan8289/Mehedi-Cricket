import { ArrowRight, Play, ShieldAlert, TrendingUp } from 'lucide-react';
import type { BatterCardState } from '../game/types';

interface BatterStatsCardProps {
  card: BatterCardState;
  onDismiss: () => void;
}

/**
 * TV-broadcast style overlay card shown when the career batter walks in to bat
 * and when walking out after dismissal, presenting full career statistics.
 */
export function BatterStatsCard({ card, onDismiss }: BatterStatsCardProps) {
  const isOut = card.kind === 'WALK_OUT';

  return (
    <div className="absolute inset-0 z-30 flex items-center justify-center p-3 sm:p-5 bg-slate-950/45 pointer-events-auto">
      <div
        className={`w-full max-w-md rounded-2xl border-2 bg-[#091c12]/96 text-slate-100 shadow-2xl overflow-hidden animate-pop-in ${
          isOut ? 'border-red-400/75' : 'border-amber-400/75'
        }`}
      >
        {/* Broadcast Header Bar */}
        <div
          className={`px-4 py-3 flex items-center justify-between gap-3 border-b ${
            isOut
              ? 'bg-red-950/65 border-red-400/30'
              : 'bg-emerald-950/80 border-amber-400/25'
          }`}
        >
          <div className="flex items-center gap-3 min-w-0">
            <div
              className="w-11 h-11 rounded-xl flex items-center justify-center font-display font-extrabold text-xl text-white border border-white/25 shadow-md shrink-0 tabular-nums"
              style={{ backgroundColor: card.teamPrimary }}
            >
              {card.jersey}
            </div>
            <div className="min-w-0">
              <div className="font-display font-extrabold text-xl sm:text-2xl leading-none text-white truncate">
                {card.name}
              </div>
              <div className="text-[11px] sm:text-xs text-slate-300 mt-1 flex items-center gap-1.5 flex-wrap leading-tight">
                <span className="font-semibold text-amber-200">{card.teamName}</span>
                <span aria-hidden="true">·</span>
                <span>{card.roleLabel}</span>
                <span aria-hidden="true">·</span>
                <span>{card.hand}</span>
              </div>
            </div>
          </div>

          <span
            className={`px-2.5 py-1 rounded-lg font-display font-extrabold text-xs tracking-wider shrink-0 border ${
              isOut
                ? 'bg-red-600 text-white border-red-300/60'
                : 'bg-amber-400 text-slate-950 border-amber-200'
            }`}
          >
            {isOut ? 'WICKET' : 'BATTING IN'}
          </span>
        </div>

        <div className="p-4 flex flex-col gap-3.5">
          {/* Tier badge */}
          {card.tierLabel && (
            <div className="flex items-center justify-between text-[11px] uppercase tracking-wider font-display font-bold text-emerald-300">
              <span className="flex items-center gap-1.5">
                {isOut ? <ShieldAlert className="w-3.5 h-3.5 text-red-400" /> : <TrendingUp className="w-3.5 h-3.5 text-amber-300" />}
                {card.tierLabel}
              </span>
              {isOut && card.dismissal && (
                <span className="text-red-300 normal-case font-sans font-semibold text-xs truncate max-w-[62%]">
                  {card.dismissal}
                </span>
              )}
            </div>
          )}

          {/* This Innings Highlight (shown prominently on WALK_OUT) */}
          {isOut && (
            <div className="rounded-xl bg-[#0e291b] border border-red-400/35 p-3">
              <div className="text-[10px] font-display font-bold tracking-widest uppercase text-red-300 mb-2">
                This Innings
              </div>
              <div className="flex items-end justify-between gap-2">
                <div className="flex items-baseline gap-1.5 tabular-nums">
                  <span className="font-display font-extrabold text-4xl leading-none text-white">
                    {card.inningsRuns}
                  </span>
                  <span className="font-display font-bold text-lg text-slate-300">
                    ({card.inningsBalls})
                  </span>
                </div>

                <div className="grid grid-cols-3 gap-3 text-right tabular-nums">
                  <div>
                    <div className="text-[10px] text-slate-400 font-semibold uppercase">SR</div>
                    <div className="font-display font-bold text-lg text-amber-300 leading-tight">
                      {card.inningsSR}
                    </div>
                  </div>
                  <div>
                    <div className="text-[10px] text-slate-400 font-semibold uppercase">4s/6s</div>
                    <div className="font-display font-bold text-lg text-sky-300 leading-tight">
                      {card.inningsFours}/{card.inningsSixes}
                    </div>
                  </div>
                  <div>
                    <div className="text-[10px] text-slate-400 font-semibold uppercase">Rate</div>
                    <div className="font-display font-bold text-lg text-emerald-300 leading-tight">
                      {card.matchRating !== undefined ? card.matchRating.toFixed(1) : '-'}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Complete Career Stats Grid */}
          <div className="rounded-xl bg-[#06130c] border border-white/12 p-3">
            <div className="flex items-center justify-between mb-2">
              <span className="text-[10px] font-display font-bold tracking-widest uppercase text-amber-300">
                {isOut ? 'Updated Career Stats' : 'Complete Career Stats'}
              </span>
              <span className="text-[10px] font-display font-bold text-slate-400 tabular-nums">
                30s/50s/100s: <span className="text-slate-100">{card.careerMilestones}</span>
              </span>
            </div>

            <div className="grid grid-cols-3 gap-2 tabular-nums">
              <StatCell label="MATCHES" value={String(card.careerMatches)} />
              <StatCell label="INNINGS" value={String(card.careerInnings)} />
              <StatCell label="RUNS" value={String(card.careerRuns)} highlight="amber" />
              <StatCell label="HIGH SCORE" value={card.careerHS} highlight="emerald" />
              <StatCell label="AVERAGE" value={card.careerAvg} highlight="sky" />
              <StatCell label="STRIKE RATE" value={card.careerSR} highlight="amber" />
            </div>

            <div className="mt-2 pt-2 border-t border-white/10 flex items-center justify-between text-xs text-slate-300 tabular-nums">
              <span>
                Boundaries:{' '}
                <strong className="text-sky-300">{card.careerFours}</strong> 4s ·{' '}
                <strong className="text-amber-300">{card.careerSixes}</strong> 6s
              </span>
            </div>
          </div>

          {/* Action CTA */}
          <button
            type="button"
            onClick={onDismiss}
            className={`min-h-[48px] w-full rounded-xl font-display font-extrabold text-lg tracking-wider flex items-center justify-center gap-2 transition active:scale-[0.98] shadow-lg ${
              isOut
                ? 'bg-amber-500 hover:bg-amber-400 text-slate-950'
                : 'bg-emerald-500 hover:bg-emerald-400 text-slate-950'
            }`}
          >
            {isOut ? (
              <>
                SIMULATE TO RESULT
                <ArrowRight className="w-5 h-5" />
              </>
            ) : (
              <>
                <Play className="w-5 h-5 fill-slate-950" />
                START BATTING
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}

function StatCell({
  label,
  value,
  highlight,
}: {
  label: string;
  value: string;
  highlight?: 'amber' | 'sky' | 'emerald';
}) {
  const valueClass =
    highlight === 'amber'
      ? 'text-amber-300'
      : highlight === 'sky'
      ? 'text-sky-300'
      : highlight === 'emerald'
      ? 'text-emerald-300'
      : 'text-white';

  return (
    <div className="rounded-lg bg-[#0d2217] border border-white/8 px-2.5 py-2 flex flex-col">
      <span className="text-[9px] font-display font-bold tracking-wider text-slate-400 uppercase leading-none">
        {label}
      </span>
      <span className={`font-display font-extrabold text-xl leading-tight mt-1 ${valueClass}`}>
        {value}
      </span>
    </div>
  );
}
