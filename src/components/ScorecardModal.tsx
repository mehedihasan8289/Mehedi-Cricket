import { useState } from 'react';
import { TIER_META } from '../game/careerWorld';
import { calcRunRate, calcStrikeRate, formatOvers, TEAMS } from '../game/constants';
import type { InningsSummary, MatchRewardReport, SimEventEntry } from '../game/types';
import { OverManhattanChart, PitchMapChart, RunWormChart, WagonWheelChart } from './AnalysisCharts';
import { X, Trophy, Award, ArrowUpCircle, FastForward, Star, Calendar } from 'lucide-react';

interface ScorecardModalProps {
  title: string;
  subtitle?: string;
  first: InningsSummary;
  second?: InningsSummary | null;
  target?: number | null;
  rewardReport?: MatchRewardReport | null;
  simHighlights?: SimEventEntry[];
  isMatchOver?: boolean;
  isCareerMatch?: boolean;
  isPlayerVictory?: boolean | null;
  isNewBest?: boolean;
  onClose: () => void;
  onPlayAgain?: () => void;
  onNextCareerMatch?: () => void;
  onOpenCareerHub?: () => void;
  onMenu?: () => void;
}

type TabId = 'SUMMARY' | 'SCORECARD' | 'WAGON' | 'PITCH' | 'GRAPH';

export function ScorecardModal({
  title,
  subtitle,
  first,
  second,
  target,
  rewardReport,
  simHighlights,
  isMatchOver,
  isCareerMatch,
  isPlayerVictory,
  isNewBest,
  onClose,
  onPlayAgain,
  onNextCareerMatch,
  onOpenCareerHub,
  onMenu,
}: ScorecardModalProps) {
  const [tab, setTab] = useState<TabId>(isMatchOver ? 'SUMMARY' : 'SCORECARD');
  const [innIdx, setInnIdx] = useState<0 | 1>(second && !isMatchOver ? 1 : 0);

  const activeInn = innIdx === 1 && second ? second : first;
  const activeBatTeam = TEAMS[activeInn.battingTeam];
  const activeBowlTeam = TEAMS[activeInn.bowlingTeam];

  const tabs: { id: TabId; label: string }[] = [
    { id: 'SUMMARY', label: 'Summary' },
    { id: 'SCORECARD', label: 'Scorecard' },
    { id: 'WAGON', label: 'Wagon' },
    { id: 'PITCH', label: 'Pitch Map' },
    { id: 'GRAPH', label: 'Graphs' },
  ];

  const battersWhoBatted = activeInn.batters.filter((b) => b.didBat || b.balls > 0 || b.runs > 0);
  const bowlersWhoBowled = activeInn.bowlers.filter(
    (b) => b.legalBalls > 0 || b.wides > 0 || b.noBalls > 0 || b.wickets > 0
  );

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-slate-950/88 p-3 sm:p-4 safe-x">
      <div className="w-full max-w-2xl max-h-[92dvh] rounded-2xl bg-[#07160f] border border-amber-400/30 shadow-2xl animate-pop-in flex flex-col overflow-hidden">
        {/* Top Broadcast Accent Strip */}
        <div
          className="h-1.5 w-full shrink-0"
          style={{
            background: `linear-gradient(90deg, ${activeBatTeam.primary} 0%, #f59e0b 50%, ${activeBowlTeam.primary} 100%)`,
          }}
        />
        {/* Header */}
        <div className="flex items-start justify-between gap-3 p-4 pb-2.5 border-b border-white/10 bg-[#0a2116]">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              {isMatchOver && (
                <Trophy
                  className={`w-5 h-5 shrink-0 ${
                    isPlayerVictory === false ? 'text-slate-400' : 'text-amber-400'
                  }`}
                />
              )}
              <h2
                className={`font-display font-extrabold text-2xl sm:text-3xl leading-none tracking-wide truncate ${
                  isMatchOver
                    ? isPlayerVictory === true
                      ? 'text-amber-400'
                      : isPlayerVictory === false
                      ? 'text-red-400'
                      : 'text-sky-300'
                    : 'text-white'
                }`}
              >
                {title}
              </h2>
            </div>
            {subtitle && (
              <p className="text-xs sm:text-sm text-slate-300 mt-1">{subtitle}</p>
            )}
            {isNewBest && (
              <div className="text-[11px] font-bold text-amber-300 mt-0.5 tracking-wide">
                NEW PERSONAL BEST
              </div>
            )}
          </div>
          {!isMatchOver && (
            <button
              type="button"
              onClick={onClose}
              aria-label="Close scorecard"
              className="min-h-[42px] min-w-[42px] flex items-center justify-center rounded-xl bg-slate-900/70 border border-white/15 text-slate-200 hover:bg-slate-800"
            >
              <X className="w-5 h-5" />
            </button>
          )}
        </div>

        {/* Innings switch if 2 innings exist */}
        {second && (
          <div className="flex gap-1.5 px-4 pt-2.5">
            {[first, second].map((inn, i) => (
              <button
                key={i}
                type="button"
                onClick={() => setInnIdx(i as 0 | 1)}
                className={`flex-1 min-h-[36px] rounded-lg font-display font-bold text-sm tracking-wide border transition tabular-nums ${
                  innIdx === i
                    ? 'bg-emerald-600 text-white border-emerald-400'
                    : 'bg-slate-950/60 text-slate-300 border-white/10'
                }`}
              >
                {TEAMS[inn.battingTeam].shortName} {inn.runs}/{inn.wickets} ({formatOvers(inn.legalBalls)})
              </button>
            ))}
          </div>
        )}

        {/* Section tabs */}
        <div className="grid grid-cols-5 gap-1 p-1 mx-4 mt-2.5 rounded-xl bg-slate-950/75">
          {tabs.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`min-h-[36px] rounded-lg font-display font-bold text-xs sm:text-sm tracking-wide whitespace-nowrap transition ${
                tab === t.id
                  ? 'bg-amber-500 text-slate-950'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto p-4 space-y-3">
          {tab === 'SUMMARY' && (
            <>
              {/* Broadcast Score Hero Banner */}
              <div className="rounded-xl overflow-hidden bg-slate-950/75 border border-white/12 shadow-lg">
                <div
                  className="px-3.5 py-2.5 flex items-center justify-between gap-2"
                  style={{
                    background: `linear-gradient(120deg, ${activeBatTeam.primary} 0%, #091712 75%)`,
                  }}
                >
                  <div>
                    <div className="text-[10px] font-display font-bold tracking-widest text-amber-300 uppercase">
                      {activeBatTeam.shortName} vs {activeBowlTeam.shortName}
                    </div>
                    <span className="font-display font-extrabold text-xl sm:text-2xl text-white">
                      {activeBatTeam.name}
                    </span>
                  </div>
                  <div className="text-right tabular-nums">
                    <div className="font-display font-extrabold text-3xl sm:text-4xl text-white leading-none">
                      {activeInn.runs}/{activeInn.wickets}
                    </div>
                    <div className="text-xs font-semibold text-amber-300 mt-0.5">
                      {formatOvers(activeInn.legalBalls)} Overs
                    </div>
                  </div>
                </div>
                <div className="grid grid-cols-4 gap-2 text-center p-3 tabular-nums">
                  <div>
                    <div className="font-display font-extrabold text-2xl text-sky-400">{activeInn.fours}</div>
                    <div className="text-[10px] font-semibold text-slate-400 uppercase tracking-wider">Fours</div>
                  </div>
                  <div>
                    <div className="font-display font-extrabold text-2xl text-amber-400">{activeInn.sixes}</div>
                    <div className="text-[10px] font-semibold text-slate-400 uppercase tracking-wider">Sixes</div>
                  </div>
                  <div>
                    <div className="font-display font-extrabold text-2xl text-white">
                      {calcRunRate(activeInn.runs, activeInn.legalBalls)}
                    </div>
                    <div className="text-[10px] font-semibold text-slate-400 uppercase tracking-wider">Run Rate</div>
                  </div>
                  <div>
                    <div className="font-display font-extrabold text-2xl text-emerald-400">{activeInn.extras}</div>
                    <div className="text-[10px] font-semibold text-slate-400 uppercase tracking-wider">Extras</div>
                  </div>
                </div>
              </div>

              {/* Career XP & Rewards card (post-match) */}
              {rewardReport && (
                <div className="rounded-xl bg-amber-500/10 border border-amber-400/30 p-3.5 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 text-amber-300 font-display font-bold text-lg">
                      <Award className="w-5 h-5" />
                      CAREER REWARDS
                    </div>
                    <div className="flex items-center gap-2 tabular-nums">
                      {typeof rewardReport.playerMatchRating === 'number' && (
                        <span className="inline-flex items-center gap-1 rounded-lg bg-emerald-500/20 border border-emerald-400/40 px-2 py-0.5 font-display font-extrabold text-sm text-emerald-300">
                          <Star className="w-3.5 h-3.5 fill-emerald-300" />
                          {rewardReport.playerMatchRating.toFixed(1)}/10
                        </span>
                      )}
                      <span className="font-display font-extrabold text-xl text-amber-300">
                        +{rewardReport.xpEarned} XP
                      </span>
                    </div>
                  </div>
                  {rewardReport.promotedToTier && (
                    <div className="rounded-lg bg-amber-500/20 border border-amber-400/60 px-2.5 py-2 text-xs font-bold text-amber-200 flex items-center gap-2">
                      <Trophy className="w-4 h-4 text-amber-400 shrink-0" />
                      {rewardReport.promotedToTier === 'INTERNATIONAL'
                        ? 'INTERNATIONAL DEBUT CALL-UP! Selected for your National Team!'
                        : `PROMOTED TO ${TIER_META[rewardReport.promotedToTier].label.toUpperCase()}! New contract signed!`}
                    </div>
                  )}
                  {rewardReport.seasonAwardHeadline && (
                    <div className="text-xs font-bold text-emerald-300">
                      🏆 {rewardReport.seasonAwardHeadline}
                    </div>
                  )}
                  {rewardReport.wasAutoSimulated && (
                    <div className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-sky-300">
                      <FastForward className="w-3.5 h-3.5" />
                      Remaining innings &amp; chase simulated to result
                    </div>
                  )}
                  <div className="text-xs text-slate-200 flex flex-wrap gap-x-3 gap-y-1">
                    <span>Player of Match: <strong className="text-white">{rewardReport.potmName}</strong></span>
                    {typeof rewardReport.reputationGained === 'number' && rewardReport.reputationGained > 0 && (
                      <span className="text-emerald-300 font-semibold">
                        Selection Trust +{rewardReport.reputationGained}%
                      </span>
                    )}
                    {rewardReport.newLevel > rewardReport.oldLevel && (
                      <span className="inline-flex items-center gap-1 text-emerald-300 font-bold">
                        <ArrowUpCircle className="w-3.5 h-3.5" />
                        Level Up {rewardReport.oldLevel} → {rewardReport.newLevel} (+{rewardReport.skillPointsGained} SP)
                      </span>
                    )}
                    {rewardReport.cupAdvanced && (
                      <span className="text-sky-300 font-bold">{rewardReport.cupAdvanced}</span>
                    )}
                  </div>
                  {rewardReport.newAchievements.length > 0 && (
                    <div className="text-xs text-amber-200 border-t border-amber-400/20 pt-2">
                      Unlocked: {rewardReport.newAchievements.join(' · ')}
                    </div>
                  )}
                </div>
              )}

              {/* Simulation Highlights log (Career Mode) */}
              {simHighlights && simHighlights.length > 0 && (
                <div className="rounded-xl bg-slate-950/50 border border-white/10 p-3 space-y-1.5">
                  <div className="flex items-center gap-1.5 text-xs font-semibold text-emerald-300">
                    <FastForward className="w-3.5 h-3.5" />
                    Simulated Key Moments
                  </div>
                  <div className="space-y-1 max-h-[120px] overflow-y-auto tabular-nums">
                    {simHighlights.slice(-6).map((ev, i) => (
                      <div key={`${i}-${ev.overText}`} className="flex items-center justify-between gap-2 text-xs">
                        <span className="text-slate-400 w-7 shrink-0">{ev.overText}</span>
                        <span className="text-slate-200 flex-1 truncate">
                          <strong className="text-white">{ev.batterName}</strong> · {ev.detail}
                        </span>
                        <span
                          className={`font-display font-bold shrink-0 ${
                            ev.label === 'W'
                              ? 'text-red-400'
                              : ev.label === '6'
                              ? 'text-amber-300'
                              : 'text-sky-300'
                          }`}
                        >
                          {ev.label}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Quick Wagon & Fall of Wickets preview */}
              {activeInn.fallOfWickets.length > 0 && (
                <div className="rounded-xl bg-slate-950/50 border border-white/10 p-3">
                  <div className="text-xs font-semibold text-slate-300 mb-1.5">Fall of Wickets</div>
                  <div className="text-xs text-slate-200 leading-relaxed tabular-nums">
                    {activeInn.fallOfWickets
                      .map((f) => `${f.wicketNum}-${f.runs} (${f.batterName}, ${f.overs})`)
                      .join(' · ')}
                  </div>
                </div>
              )}
            </>
          )}

          {tab === 'SCORECARD' && (
            <div className="space-y-4">
              {/* Batting Table */}
              <div>
                <div className="flex items-center justify-between text-xs font-semibold text-amber-300 mb-1.5 px-1">
                  <span>{activeBatTeam.name} Batting</span>
                  <span>Extras {activeInn.extras} (wd {activeInn.wides}, nb {activeInn.noBalls})</span>
                </div>
                <div className="rounded-xl overflow-hidden border border-white/10 bg-slate-950/50">
                  <table className="w-full text-xs tabular-nums">
                    <thead className="bg-slate-900/90 text-slate-400">
                      <tr>
                        <th className="text-left py-2 px-2.5 font-semibold">Batter</th>
                        <th className="text-right py-2 px-1.5 font-semibold">R</th>
                        <th className="text-right py-2 px-1.5 font-semibold">B</th>
                        <th className="text-right py-2 px-1.5 font-semibold">4s</th>
                        <th className="text-right py-2 px-1.5 font-semibold">6s</th>
                        <th className="text-right py-2 px-2 font-semibold">SR</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-white/5">
                      {battersWhoBatted.map((b) => (
                        <tr key={b.playerId} className={b.playerId === 'career-player' ? 'bg-amber-500/10' : ''}>
                          <td className="py-2 px-2.5">
                            <div className="font-semibold text-white">
                              {b.name} {!b.isOut && b.didBat ? '*' : ''}
                            </div>
                            <div className="text-[10px] text-slate-400">{b.dismissal}</div>
                          </td>
                          <td className="text-right py-2 px-1.5 font-bold text-white">{b.runs}</td>
                          <td className="text-right py-2 px-1.5 text-slate-300">{b.balls}</td>
                          <td className="text-right py-2 px-1.5 text-sky-300">{b.fours}</td>
                          <td className="text-right py-2 px-1.5 text-amber-300">{b.sixes}</td>
                          <td className="text-right py-2 px-2 text-slate-200">{calcStrikeRate(b.runs, b.balls)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Bowling Table */}
              <div>
                <div className="text-xs font-semibold text-sky-300 mb-1.5 px-1">
                  {activeBowlTeam.name} Bowling
                </div>
                <div className="rounded-xl overflow-hidden border border-white/10 bg-slate-950/50">
                  <table className="w-full text-xs tabular-nums">
                    <thead className="bg-slate-900/90 text-slate-400">
                      <tr>
                        <th className="text-left py-2 px-2.5 font-semibold">Bowler</th>
                        <th className="text-right py-2 px-1.5 font-semibold">O</th>
                        <th className="text-right py-2 px-1.5 font-semibold">R</th>
                        <th className="text-right py-2 px-1.5 font-semibold">W</th>
                        <th className="text-right py-2 px-2 font-semibold">Econ</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-white/5">
                      {bowlersWhoBowled.length === 0 ? (
                        <tr>
                          <td colSpan={5} className="py-3 text-center text-slate-400">
                            No overs bowled yet
                          </td>
                        </tr>
                      ) : (
                        bowlersWhoBowled.map((bw) => {
                          const econ =
                            bw.legalBalls > 0 ? ((bw.runsConceded / bw.legalBalls) * 6).toFixed(2) : '0.00';
                          return (
                            <tr key={bw.playerId} className={bw.playerId === 'career-player' ? 'bg-amber-500/10' : ''}>
                              <td className="py-2 px-2.5 font-semibold text-white">{bw.name}</td>
                              <td className="text-right py-2 px-1.5 text-slate-300">{formatOvers(bw.legalBalls)}</td>
                              <td className="text-right py-2 px-1.5 text-slate-200">{bw.runsConceded}</td>
                              <td className="text-right py-2 px-1.5 font-bold text-red-400">{bw.wickets}</td>
                              <td className="text-right py-2 px-2 text-slate-300">{econ}</td>
                            </tr>
                          );
                        })
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {tab === 'WAGON' && <WagonWheelChart balls={activeInn.allBalls} />}
          {tab === 'PITCH' && <PitchMapChart balls={activeInn.allBalls} />}
          {tab === 'GRAPH' && (
            <div className="space-y-4">
              <OverManhattanChart summary={activeInn} />
              <RunWormChart first={first} second={second} target={target} />
            </div>
          )}
        </div>

        {/* Footer actions */}
        <div className="p-3.5 border-t border-white/10 flex gap-2.5">
          {isMatchOver ? (
            isCareerMatch ? (
              <>
                <button
                  type="button"
                  onClick={onOpenCareerHub}
                  className="flex-1 min-h-[48px] rounded-xl bg-emerald-600/25 border border-emerald-400/50 text-emerald-200 hover:bg-emerald-600/35 font-display font-bold text-lg sm:text-xl tracking-wide flex items-center justify-center gap-1.5 transition active:scale-95"
                >
                  <Calendar className="w-4 h-4" />
                  CAREER HUB
                </button>
                <button
                  type="button"
                  onClick={onNextCareerMatch}
                  className="flex-1 min-h-[48px] rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-display font-extrabold text-lg sm:text-xl tracking-wide transition active:scale-95"
                >
                  NEXT MATCH →
                </button>
              </>
            ) : (
              <>
                <button
                  type="button"
                  onClick={onMenu}
                  className="flex-1 min-h-[48px] rounded-xl border border-white/15 text-slate-200 hover:bg-white/5 font-display font-bold text-xl tracking-wide transition active:scale-95"
                >
                  MENU
                </button>
                <button
                  type="button"
                  onClick={onPlayAgain}
                  className="flex-1 min-h-[48px] rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-display font-extrabold text-xl tracking-wide transition active:scale-95"
                >
                  PLAY AGAIN
                </button>
              </>
            )
          ) : (
            <button
              type="button"
              onClick={onClose}
              className="w-full min-h-[46px] rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-display font-extrabold text-xl tracking-wide transition active:scale-95"
            >
              BACK TO MATCH
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
