import { calcRunRate, formatOvers } from '../game/constants';
import type { BallEventRecord, CameraViewMode, UISnapshot } from '../game/types';
import { BarChart3, Camera, Pause, Users, Volume2, VolumeX } from 'lucide-react';

interface GameHUDProps {
  snap: UISnapshot;
  onPause: () => void;
  onToggleMute: () => void;
  onOpenScorecard: () => void;
  onOpenRoster: () => void;
  onSelectCamera: (mode: CameraViewMode) => void;
}

const CAM_MODES: { id: CameraViewMode; label: string; title: string }[] = [
  { id: 'BATTER', label: 'BAT', title: 'Batter View' },
  { id: 'TELECAST', label: 'TEL', title: 'Telecast View' },
  { id: 'TV', label: 'TV', title: 'TV Broadcast Side View' },
  { id: 'BOWLER', label: 'BWL', title: 'Bowler End View' },
];

function ballChipStyle(ball: BallEventRecord): string {
  if (ball.outcome === 'SIX') return 'bg-amber-400 text-slate-950 border-amber-200';
  if (ball.outcome === 'FOUR') return 'bg-sky-400 text-slate-950 border-sky-200';
  if (
    ball.outcome === 'WICKET_BOWLED' ||
    ball.outcome === 'WICKET_CAUGHT' ||
    ball.outcome === 'WICKET_LBW'
  ) {
    return 'bg-red-600 text-white border-red-300';
  }
  if (ball.outcome === 'WIDE' || ball.outcome === 'NO_BALL') {
    return 'bg-yellow-300 text-slate-950 border-yellow-100';
  }
  if (ball.runs > 0) return 'bg-emerald-400 text-slate-950 border-emerald-200';
  return 'bg-slate-800/90 text-slate-300 border-white/15';
}

/**
 * Clean, minimal TV-Broadcast UI:
 * - Top right: only compact utility icon buttons so the grand stadium breathes completely open.
 * - Bottom center: single gorgeous TV Score Bug holding score, batter/bowler, over chips,
 *   delivery read, timing indicator, and animated FOUR / SIX / WICKET celebration sweeps.
 */
export function GameHUD({
  snap,
  onPause,
  onToggleMute,
  onOpenScorecard,
  onOpenRoster,
  onSelectCamera,
}: GameHUDProps) {
  const crr = calcRunRate(snap.runs, snap.legalBalls);
  const runsNeeded = snap.target !== null ? Math.max(0, snap.target - snap.runs) : null;
  const ballsLeft =
    snap.maxBalls !== null ? Math.max(0, snap.maxBalls - snap.legalBalls) : null;
  const rrr =
    runsNeeded !== null && ballsLeft !== null && ballsLeft > 0
      ? ((runsNeeded / ballsLeft) * 6).toFixed(2)
      : null;

  // Detect live animated TV event inside the bottom score bug
  const latestBall = snap.currentOverBalls[snap.currentOverBalls.length - 1];
  const isResultPhase = snap.phase === 'BALL_RESULT' || snap.phase === 'WICKET_ANIM';
  const eventKind: 'FOUR' | 'SIX' | 'WICKET' | 'EXTRA' | null =
    isResultPhase && latestBall
      ? latestBall.outcome === 'SIX'
        ? 'SIX'
        : latestBall.outcome === 'FOUR'
        ? 'FOUR'
        : latestBall.outcome === 'WICKET_BOWLED' ||
          latestBall.outcome === 'WICKET_CAUGHT' ||
          latestBall.outcome === 'WICKET_LBW'
        ? 'WICKET'
        : latestBall.outcome === 'WIDE' || latestBall.outcome === 'NO_BALL'
        ? 'EXTRA'
        : null
      : null;

  return (
    <>
      {/* Compact Camera Mode Switcher (Top-Left, no backdrop blur over WebGL) */}
      <div className="pointer-events-none absolute top-0 left-0 z-20 safe-top safe-x">
        <div className="pointer-events-auto flex items-center gap-0.5 p-0.5 rounded-xl bg-[#07160f]/92 border border-white/15 shadow-md">
          <span className="px-1.5 text-amber-300 flex items-center" aria-hidden="true">
            <Camera className="w-3.5 h-3.5" />
          </span>
          {CAM_MODES.map((cm) => {
            const active = snap.cameraMode === cm.id;
            return (
              <button
                key={cm.id}
                type="button"
                title={cm.title}
                onClick={() => onSelectCamera(cm.id)}
                className={`min-h-[34px] px-2 rounded-lg font-display font-extrabold text-[11px] tracking-wide transition active:scale-95 cursor-pointer ${
                  active
                    ? 'bg-amber-500 text-slate-950'
                    : 'text-slate-200 hover:bg-white/10'
                }`}
              >
                {cm.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Minimal Top-Right Utility Icons Only (stadium sky & roof completely unobstructed) */}
      <div className="pointer-events-none absolute top-0 right-0 z-20 safe-top safe-x">
        <div className="pointer-events-auto flex items-center gap-1">
          <button
            type="button"
            onClick={onOpenScorecard}
            aria-label="Live scorecard and analysis"
            className="min-h-[38px] min-w-[38px] flex items-center justify-center rounded-xl bg-[#07160f]/92 border border-white/15 text-sky-300 hover:bg-slate-800 active:scale-95 transition shadow-md cursor-pointer"
          >
            <BarChart3 className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={onOpenRoster}
            aria-label="Squad and bowler"
            className="min-h-[38px] min-w-[38px] hidden sm:flex items-center justify-center rounded-xl bg-[#07160f]/82 border border-white/15 text-amber-300 hover:bg-slate-800/90 active:scale-95 transition shadow-md"
          >
            <Users className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={onToggleMute}
            aria-label={snap.muted ? 'Unmute sound' : 'Mute sound'}
            className="min-h-[38px] min-w-[38px] flex items-center justify-center rounded-xl bg-[#07160f]/82 border border-white/15 text-slate-100 hover:bg-slate-800/90 active:scale-95 transition shadow-md"
          >
            {snap.muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
          </button>
          <button
            type="button"
            onClick={onPause}
            aria-label="Pause game"
            className="min-h-[38px] min-w-[38px] flex items-center justify-center rounded-xl bg-[#07160f]/82 border border-white/15 text-slate-100 hover:bg-slate-800/90 active:scale-95 transition shadow-md"
          >
            <Pause className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Single Gorgeous Minimal TV-Broadcast Score Bug Pinned at Bottom */}
      <div className="pointer-events-none absolute bottom-0 left-0 right-0 z-20 flex justify-center safe-bottom px-2 md:px-4">
        <div
          className={`relative pointer-events-auto w-full max-w-[540px] lg:max-w-[490px] xl:max-w-[560px] rounded-xl overflow-hidden shadow-2xl border transition-colors duration-200 ${
            eventKind === 'FOUR'
              ? 'border-sky-300 bg-[#042338]/96'
              : eventKind === 'SIX'
              ? 'border-amber-300 bg-[#2d1c03]/96'
              : eventKind === 'WICKET'
              ? 'border-red-300 bg-[#2f080c]/96'
              : eventKind === 'EXTRA'
              ? 'border-yellow-200 bg-[#2a2204]/95'
              : 'border-white/18 bg-[#07160f]/94'
          }`}
        >
          {/* Animated TV Celebration Sweep Overlay for FOUR / SIX / WICKET */}
          {eventKind && (
            <div
              key={`${eventKind}-${snap.legalBalls}-${snap.runs}-${snap.wickets}`}
              className="pointer-events-none absolute inset-0 overflow-hidden"
            >
              <div
                className={`animate-tv-shine absolute inset-y-0 w-1/2 skew-x-[-20deg] ${
                  eventKind === 'FOUR'
                    ? 'bg-gradient-to-r from-transparent via-sky-300/45 to-transparent'
                    : eventKind === 'SIX'
                    ? 'bg-gradient-to-r from-transparent via-amber-300/55 to-transparent'
                    : eventKind === 'WICKET'
                    ? 'bg-gradient-to-r from-transparent via-red-400/50 to-transparent'
                    : 'bg-gradient-to-r from-transparent via-yellow-200/40 to-transparent'
                }`}
              />
            </div>
          )}

          {/* Main Broadcast Score Ribbon (Row 1) */}
          <div className="relative flex items-center justify-between gap-2 px-2.5 sm:px-3 py-1.5 border-b border-white/10">
            {/* Team + Score + Overs */}
            <div className="flex items-center gap-2 shrink-0">
              <span
                className="w-2 h-6 rounded-sm shrink-0"
                style={{ backgroundColor: snap.battingTeam.primary }}
              />
              <div className="flex items-baseline gap-1.5 tabular-nums">
                <span className="font-display font-bold text-sm sm:text-base tracking-wide text-slate-200">
                  {snap.battingTeam.shortName}
                </span>
                <span className="font-display font-extrabold text-xl sm:text-2xl leading-none text-white">
                  {snap.runs}/{snap.wickets}
                </span>
                <span className="font-display font-semibold text-xs sm:text-sm text-amber-300">
                  {formatOvers(snap.legalBalls)}
                  {snap.maxBalls !== null ? `/${Math.floor(snap.maxBalls / 6)}` : ''}
                </span>
              </div>
            </div>

            {/* Animated Event Badge OR Striker/Bowler Matchup */}
            {eventKind ? (
              <div
                key={`badge-${eventKind}-${snap.runs}-${snap.wickets}`}
                className="animate-tv-event flex items-center gap-2 min-w-0 justify-end"
              >
                <span
                  className={`font-display font-extrabold text-lg sm:text-xl tracking-wider leading-none ${
                    eventKind === 'FOUR'
                      ? 'text-sky-300'
                      : eventKind === 'SIX'
                      ? 'text-amber-300'
                      : eventKind === 'WICKET'
                      ? 'text-red-300'
                      : 'text-yellow-200'
                  }`}
                >
                  {eventKind === 'FOUR'
                    ? 'FOUR!'
                    : eventKind === 'SIX'
                    ? 'SIX!'
                    : eventKind === 'WICKET'
                    ? 'WICKET!'
                    : latestBall?.outcome === 'NO_BALL'
                    ? 'NO BALL'
                    : 'WIDE'}
                </span>
                <span className="hidden sm:inline text-[11px] font-display font-bold tracking-wide text-slate-100 truncate">
                  {eventKind === 'FOUR'
                    ? '4 RUNS'
                    : eventKind === 'SIX'
                    ? '6 RUNS'
                    : snap.lastCalloutSub || snap.lastCallout}
                </span>
              </div>
            ) : (
              <div className="flex items-center gap-2 text-[10px] sm:text-[11px] text-slate-200 tabular-nums min-w-0 truncate">
                <span className={`truncate ${snap.strikeIsCareer ? 'text-amber-300 font-bold' : 'font-semibold'}`}>
                  {snap.strikeName}* {snap.strikeRuns}({snap.strikeBalls})
                </span>
                <span className="text-white/25 hidden sm:inline">|</span>
                <span className="hidden sm:inline truncate text-slate-300">
                  {snap.bowlerName} {snap.bowlerWickets}/{snap.bowlerRunsConceded}
                </span>
                {snap.role === 'BAT' && (
                  <span
                    className={`px-1 py-[1px] rounded text-[8px] font-display font-extrabold tracking-wider shrink-0 ${
                      snap.bowlerThreatLabel === 'ELITE'
                        ? 'bg-red-600 text-white'
                        : snap.bowlerThreatLabel === 'HARD'
                        ? 'bg-amber-500 text-slate-950'
                        : snap.bowlerThreatLabel === 'MEDIUM'
                        ? 'bg-sky-500 text-slate-950'
                        : 'bg-emerald-500 text-slate-950'
                    }`}
                  >
                    {snap.bowlerRating} {snap.bowlerThreatLabel === 'MEDIUM' ? 'MED' : snap.bowlerThreatLabel}
                  </span>
                )}
              </div>
            )}
          </div>

          {/* Secondary Compact Broadcast Ticker (Row 2: CRR/Target + Over Chips + Delivery Read / Timing) */}
          <div className="relative flex items-center justify-between gap-2 px-2.5 sm:px-3 py-1 bg-black/25 text-[10px] tabular-nums">
            {/* Left: Target / CRR + Live Over Chips */}
            <div className="flex items-center gap-1.5 min-w-0">
              <span className="font-semibold text-slate-300 whitespace-nowrap">
                {snap.target !== null ? (
                  <>
                    <span className="text-amber-300">
                      {runsNeeded}({ballsLeft})
                    </span>
                    {rrr ? ` RRR ${rrr}` : ''}
                  </>
                ) : (
                  `CRR ${crr}`
                )}
              </span>
              {snap.freeHit && (
                <span className="px-1 rounded bg-yellow-400 text-slate-950 font-display font-extrabold text-[8px]">
                  FH
                </span>
              )}
              <div className="flex items-center gap-0.5 shrink-0">
                {snap.currentOverBalls.slice(-6).map((b, i) => (
                  <span
                    key={`${i}-${b.label}`}
                    className={`w-[17px] h-[17px] rounded-full border text-[9px] font-display font-bold flex items-center justify-center leading-none ${ballChipStyle(b)}`}
                  >
                    {b.label}
                  </span>
                ))}
              </div>
            </div>

            {/* Right: Incoming Delivery Read OR Aim Prompt OR Timing Gear */}
            <div className="flex items-center gap-1.5 min-w-0 justify-end">
              {snap.role === 'BAT' && snap.deliveryRead ? (
                <div className="flex items-center gap-1 min-w-0 truncate">
                  <span
                    className="w-2 h-2 rounded-full shrink-0"
                    style={{ backgroundColor: snap.deliveryRead.color }}
                  />
                  <span className="font-display font-extrabold text-[10px] sm:text-[11px] text-white tracking-wide truncate">
                    {snap.deliveryRead.label}
                  </span>
                  <span className="hidden sm:inline font-display font-bold text-[10px] text-amber-300">
                    · {snap.deliveryRead.lengthLabel}
                  </span>
                  <span className="text-emerald-300 font-display font-bold text-[9px] hidden sm:inline truncate">
                    · {snap.phase === 'PRE_DELIVERY' && !snap.aimConfirmed ? 'SET AIM' : snap.deliveryRead.hint}
                  </span>
                </div>
              ) : snap.role === 'BAT' && snap.lastTiming !== null ? (
                <div className="flex items-center gap-1.5 shrink-0">
                  <div className="relative w-14 h-1.5 rounded-full overflow-hidden flex bg-slate-900">
                    <div className="w-[22%] bg-red-500/80" />
                    <div className="w-[16%] bg-emerald-500/80" />
                    <div className="w-[24%] bg-amber-400" />
                    <div className="w-[16%] bg-emerald-500/80" />
                    <div className="w-[22%] bg-red-500/80" />
                    <div
                      className="absolute top-[-1px] w-1 h-2 bg-white rounded-sm"
                      style={{
                        left: `calc(${Math.max(4, Math.min(96, 50 + snap.timingFeedbackValue * 46))}% - 2px)`,
                      }}
                    />
                  </div>
                  <span
                    className={`font-display font-extrabold text-[9px] tracking-wider ${
                      snap.lastTiming === 'PERFECT'
                        ? 'text-amber-300'
                        : snap.lastTiming === 'GOOD' || snap.lastTiming === 'DEFENSE'
                        ? 'text-emerald-300'
                        : 'text-red-300'
                    }`}
                  >
                    {snap.lastTiming}
                  </span>
                </div>
              ) : (
                <span className="text-[10px] text-slate-300 font-semibold truncate">
                  {snap.ballSpeedKmh > 0 ? `${snap.ballSpeedKmh} km/h` : snap.activeDeliveryLabel || `${snap.battingTeam.shortName} v ${snap.bowlingTeam.shortName}`}
                </span>
              )}
            </div>
          </div>
        </div>
      </div>
    </>
  );
}
