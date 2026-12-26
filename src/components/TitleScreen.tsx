import { rankTitleForLevel } from '../game/career';
import { TIER_META } from '../game/careerWorld';
import { CUP_STAGES, MODE_CONFIG, TEAM_ORDER, TEAMS } from '../game/constants';
import type { CareerProfile, CareerStats, MatchMode, TeamId } from '../game/types';
import { Volume2, VolumeX, Play, User, Users, Trophy } from 'lucide-react';

interface TitleScreenProps {
  mode: MatchMode;
  playerTeam: TeamId;
  opponentTeam: TeamId;
  career: CareerStats;
  careerProfile: CareerProfile;
  muted: boolean;
  onSelectMode: (mode: MatchMode) => void;
  onSelectPlayerTeam: (team: TeamId) => void;
  onSelectOpponentTeam: (team: TeamId) => void;
  onOpenCareer: () => void;
  onStartCareer: () => void;
  onNewCareer: () => void;
  onOpenRoster: () => void;
  onStart: () => void;
  onToggleMute: () => void;
}

const MODES: MatchMode[] = ['SUPER_OVER', 'QUICK_2', 'QUICK_5', 'FULL_2', 'CUP', 'ENDLESS'];

export function TitleScreen({
  mode,
  playerTeam,
  opponentTeam,
  careerProfile,
  muted,
  onSelectMode,
  onSelectPlayerTeam,
  onSelectOpponentTeam,
  onOpenCareer,
  onStartCareer,
  onNewCareer,
  onOpenRoster,
  onStart,
  onToggleMute,
}: TitleScreenProps) {
  const modeCfg = MODE_CONFIG[mode];
  const careerStarted = Boolean(careerProfile.careerStarted);
  const activeTierLabel = careerProfile.world
    ? `${careerProfile.world.currentTeamShort} · ${TIER_META[careerProfile.world.tier].shortLabel} S${careerProfile.world.season}`
    : careerProfile.cup.active
    ? CUP_STAGES[careerProfile.cup.stage] || 'CUP MATCH'
    : 'START CUP';

  return (
    <div className="absolute inset-0 z-20 flex flex-col justify-between bg-gradient-to-t from-[#06180f]/95 via-[#06180f]/42 to-[#0b2338]/72 safe-top safe-bottom safe-x pointer-events-auto">
      {/* Top quiet bar with Career & Squad buttons */}
      <div className="flex items-center justify-between gap-2 pt-1">
        <button
          type="button"
          onClick={onOpenCareer}
          className="min-h-[44px] px-3 rounded-xl bg-slate-950/65 border border-amber-400/35 text-left flex items-center gap-2 hover:bg-slate-900/80 active:scale-95 transition"
        >
          <span
            className="w-7 h-7 rounded-lg flex items-center justify-center font-display font-extrabold text-sm text-white shrink-0 border border-amber-300/60 tabular-nums"
            style={{ backgroundColor: TEAMS[careerProfile.country].primary }}
          >
            {careerProfile.level}
          </span>
          <div className="leading-tight min-w-0">
            <div className="text-xs font-bold text-white truncate max-w-[110px] sm:max-w-[160px]">
              {careerProfile.name}
            </div>
            <div className="text-[10px] text-amber-200/90 tabular-nums truncate">
              {rankTitleForLevel(careerProfile.level)} · {careerProfile.skillPoints > 0 ? `${careerProfile.skillPoints} SP` : `${careerProfile.totalRuns}R`}
            </div>
          </div>
        </button>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={onOpenRoster}
            aria-label="Open squad roster"
            className="min-h-[44px] px-3 rounded-xl bg-slate-950/65 border border-white/15 text-slate-100 hover:bg-slate-900/80 active:scale-95 transition flex items-center gap-1.5 font-display font-bold text-sm tracking-wide"
          >
            <Users className="w-4 h-4" />
            <span className="hidden sm:inline">ROSTER</span>
          </button>
          <button
            type="button"
            onClick={onOpenCareer}
            aria-label="Open career hub"
            className="min-h-[44px] px-3 rounded-xl bg-amber-500/20 border border-amber-400/45 text-amber-200 hover:bg-amber-500/30 active:scale-95 transition flex items-center gap-1.5 font-display font-bold text-sm tracking-wide"
          >
            <User className="w-4 h-4" />
            <span className="hidden sm:inline">CAREER</span>
          </button>
          <button
            type="button"
            onClick={onToggleMute}
            aria-label={muted ? 'Unmute audio' : 'Mute audio'}
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl bg-slate-950/65 border border-white/15 text-slate-100 hover:bg-slate-900/80 active:scale-95 transition"
          >
            {muted ? <VolumeX className="w-5 h-5" /> : <Volume2 className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {/* Center hero lockup */}
      <div className="flex flex-col items-center text-center my-auto py-1">
        <div className="w-14 h-14 sm:w-20 sm:h-20 rounded-2xl overflow-hidden border-2 border-amber-400/70 shadow-2xl mb-2 bg-[#0B2D1A] flex items-center justify-center">
          <img
            src="/src/assets/images/cricket_app_icon_1798273829652.jpg"
            alt="Pitch Kings Cricket emblem"
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover"
          />
        </div>

        <svg
          viewBox="0 0 420 96"
          className="w-[280px] sm:w-[370px] h-auto drop-shadow-[0_6px_18px_rgba(0,0,0,0.65)]"
          role="img"
          aria-label="Pitch Kings"
        >
          <defs>
            <linearGradient id="pkGold" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#FEF08A" />
              <stop offset="55%" stopColor="#F59E0B" />
              <stop offset="100%" stopColor="#B45309" />
            </linearGradient>
          </defs>
          <text
            x="210"
            y="58"
            textAnchor="middle"
            fontFamily="Barlow Condensed, sans-serif"
            fontWeight="800"
            fontSize="66"
            letterSpacing="3"
            fill="#F8FAFC"
            stroke="#0F172A"
            strokeWidth="8"
            paintOrder="stroke fill"
          >
            PITCH <tspan fill="url(#pkGold)">KINGS</tspan>
          </text>
          <line x1="90" y1="74" x2="330" y2="74" stroke="#F59E0B" strokeWidth="2.5" strokeLinecap="round" opacity="0.85" />
          <text
            x="210"
            y="91"
            textAnchor="middle"
            fontFamily="DM Sans, sans-serif"
            fontWeight="600"
            fontSize="13"
            letterSpacing="4"
            fill="#E2E8F0"
          >
            {TEAMS[playerTeam].stadiumName.toUpperCase()}
          </text>
        </svg>

        <p className="mt-1.5 text-xs sm:text-sm text-slate-200/90 max-w-sm">
          {modeCfg.description}
        </p>
      </div>

      {/* Bottom setup panel */}
      <div className="w-full max-w-lg mx-auto bg-[#081a11]/92 border border-white/15 rounded-2xl p-3 sm:p-4 flex flex-col gap-2.5 shadow-2xl">
        {/* Explicit Game Mode header + live selected mode readout */}
        <div className="flex items-baseline justify-between gap-2 px-0.5">
          <span className="font-display font-bold text-xs tracking-widest text-amber-400">
            CHOOSE GAME MODE
          </span>
          <span className="text-[11px] font-semibold text-slate-200 truncate">
            {modeCfg.label} · {modeCfg.maxBalls ? `${Math.floor(modeCfg.maxBalls / 6)} Ov` : 'No Limit'}
          </span>
        </div>

        {/* Mode segmented tabs */}
        <div className="grid grid-cols-6 gap-1 p-1 rounded-xl bg-slate-950/75">
          {MODES.map((m) => {
            const active = m === mode;
            return (
              <button
                key={m}
                type="button"
                onClick={() => onSelectMode(m)}
                className={`min-h-[40px] px-0.5 rounded-lg font-display font-bold text-[11px] sm:text-sm tracking-wide whitespace-nowrap transition-colors ${
                  active
                    ? 'bg-amber-500 text-slate-950'
                    : 'text-slate-300 hover:text-white hover:bg-white/5'
                }`}
              >
                {MODE_CONFIG[m].shortLabel}
              </button>
            );
          })}
        </div>

        <div className="text-[11px] text-slate-300/90 text-center -mt-1 truncate">
          {modeCfg.description}
        </div>

        {/* Team vs Opponent selector */}
        <div className="grid grid-cols-2 gap-3">
          <div>
            <div className="flex items-center justify-between text-[11px] font-semibold text-slate-300/90 mb-1 px-0.5">
              <span>YOUR TEAM</span>
              <span className="text-amber-300 truncate">{TEAMS[playerTeam].name}</span>
            </div>
            <div className="grid grid-cols-3 gap-1">
              {TEAM_ORDER.map((tid) => {
                const t = TEAMS[tid];
                const active = tid === playerTeam;
                return (
                  <button
                    key={tid}
                    type="button"
                    onClick={() => onSelectPlayerTeam(tid)}
                    className={`min-h-[36px] rounded-lg font-display font-bold text-sm tracking-wide flex items-center justify-center gap-1 border transition ${
                      active
                        ? 'border-amber-400 text-white shadow-sm'
                        : 'border-white/10 bg-slate-900/60 text-slate-300 hover:bg-slate-800/70'
                    }`}
                    style={active ? { backgroundColor: t.primary } : undefined}
                  >
                    <span className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: t.secondary }} />
                    {t.shortName}
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between text-[11px] font-semibold text-slate-300/90 mb-1 px-0.5">
              <span>OPPONENT</span>
              <span className="text-sky-300 truncate">{TEAMS[opponentTeam].name}</span>
            </div>
            <div className="grid grid-cols-3 gap-1">
              {TEAM_ORDER.map((tid) => {
                const t = TEAMS[tid];
                const active = tid === opponentTeam;
                const disabled = tid === playerTeam;
                return (
                  <button
                    key={tid}
                    type="button"
                    disabled={disabled}
                    onClick={() => onSelectOpponentTeam(tid)}
                    className={`min-h-[36px] rounded-lg font-display font-bold text-sm tracking-wide flex items-center justify-center gap-1 border transition ${
                      disabled
                        ? 'opacity-30 border-white/5 bg-slate-950/40 text-slate-500 cursor-not-allowed'
                        : active
                        ? 'border-sky-300 text-white shadow-sm'
                        : 'border-white/10 bg-slate-900/60 text-slate-300 hover:bg-slate-800/70'
                    }`}
                    style={active ? { backgroundColor: t.primary } : undefined}
                  >
                    <span className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: t.secondary }} />
                    {t.shortName}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Dual Primary CTAs: Start/Continue Career + Mode-Named Play */}
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={onStartCareer}
            className="min-h-[54px] px-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 active:scale-[0.98] border border-emerald-300/60 text-white flex flex-col items-center justify-center shadow-lg transition cursor-pointer"
          >
            <div className="flex items-center gap-1.5 font-display font-extrabold text-base sm:text-lg tracking-wider leading-none whitespace-nowrap">
              <Trophy className="w-4 h-4 text-amber-300 shrink-0" />
              {careerStarted ? 'CONTINUE CAREER' : 'START CAREER'}
            </div>
            <span className="text-[10px] font-semibold text-emerald-100/90 mt-0.5 tabular-nums truncate">
              {careerStarted ? activeTierLabel : 'Club → Domestic → Intl'}
            </span>
          </button>

          <button
            type="button"
            onClick={onStart}
            className="min-h-[54px] px-2 rounded-xl bg-amber-500 hover:bg-amber-400 active:scale-[0.98] text-slate-950 flex flex-col items-center justify-center shadow-lg transition cursor-pointer"
          >
            <div className="flex items-center gap-1.5 font-display font-extrabold text-base sm:text-lg tracking-wider leading-none whitespace-nowrap">
              <Play className="w-4 h-4 fill-slate-950 shrink-0" />
              PLAY {modeCfg.shortLabel}
            </div>
            <span className="text-[10px] font-bold text-slate-950/75 mt-0.5 truncate">
              {mode === 'CUP' && careerProfile.cup.active
                ? CUP_STAGES[careerProfile.cup.stage] || modeCfg.label
                : modeCfg.label}
            </span>
          </button>
        </div>

        {/* Explicit Create New Career action */}
        <button
          type="button"
          onClick={onNewCareer}
          className="w-full min-h-[38px] rounded-xl bg-slate-900/90 hover:bg-slate-800 border border-amber-400/35 text-amber-200 font-display font-bold text-sm tracking-wider flex items-center justify-center gap-2 transition active:scale-[0.99] cursor-pointer"
        >
          <User className="w-4 h-4 text-amber-400" />
          CREATE NEW CAREER
        </button>

        <div className="text-center text-[11px] sm:text-xs text-slate-300/85 tracking-tight">
          Tap/Swipe to Hit · A/D Aim · Space Drive · Shift Loft · Esc Pause
        </div>
      </div>
    </div>
  );
}
