import { useState } from 'react';
import {
  computeAchievements,
  getBattingAverage,
  getBestBowlingText,
  getCareerStrikeRate,
  rankTitleForLevel,
  xpForNextLevel,
} from '../game/career';
import { getActiveFixture, getTeamsForTier, SOCIAL_IMG, TIER_META, TIER_ORDER } from '../game/careerWorld';
import { TEAM_ORDER, TEAMS } from '../game/constants';
import type {
  BattingHand,
  BowlingStyle,
  CareerAttributes,
  CareerProfile,
  CareerTier,
  PlayerRole,
  TeamId,
} from '../game/types';
import {
  X,
  Plus,
  Trophy,
  Award,
  History,
  User,
  Shield,
  Globe2,
  Calendar,
  Newspaper,
  Play,
  Sun,
  Sunset,
  Moon,
  TrendingUp,
  ThumbsUp,
  MessageCircle,
  Repeat2,
  Heart,
  BadgeCheck,
  Share2,
} from 'lucide-react';

interface CareerModalProps {
  profile: CareerProfile;
  onUpdateProfile: (patch: {
    name?: string;
    jersey?: number;
    country?: TeamId;
    role?: PlayerRole;
    hand?: BattingHand;
    bowlingStyle?: BowlingStyle;
  }) => void;
  onUpgrade: (key: keyof CareerAttributes) => void;
  onStartCupMatch: () => void;
  onBeginCareer: () => void;
  onCreateNewCareer: (opts: {
    name: string;
    jersey: number;
    country: TeamId;
    role: PlayerRole;
    hand: BattingHand;
    bowlingStyle: BowlingStyle;
    startTier: CareerTier;
    difficulty: 'ROOKIE' | 'PRO' | 'LEGEND';
  }) => void;
  isNewCareerSetup?: boolean;
  onClose: () => void;
}

type CareerTab = 'HUB' | 'SOCIAL' | 'WORLD' | 'PROFILE' | 'RECORDS' | 'TROPHIES' | 'HISTORY';

const ATTR_META: { key: keyof CareerAttributes; label: string; desc: string }[] = [
  { key: 'timing', label: 'Timing', desc: 'Wider sweet spot window' },
  { key: 'power', label: 'Power', desc: 'Harder ball exit speed' },
  { key: 'speed', label: 'Speed', desc: 'Faster running & chase' },
  { key: 'bowling', label: 'Bowling Pace', desc: 'Faster deliveries & movement' },
  { key: 'control', label: 'Control', desc: 'Tighter release accuracy' },
  { key: 'composure', label: 'Composure', desc: 'Better form & pressure play' },
];

export function CareerModal({
  profile,
  onUpdateProfile,
  onUpgrade,
  onStartCupMatch,
  onBeginCareer,
  onCreateNewCareer,
  isNewCareerSetup,
  onClose,
}: CareerModalProps) {
  const showWizard = Boolean(isNewCareerSetup || !profile.careerStarted);
  const [wizardMode, setWizardMode] = useState<boolean>(showWizard);
  const [tab, setTab] = useState<CareerTab>(showWizard ? 'PROFILE' : 'HUB');
  const [socialFilter, setSocialFilter] = useState<'ALL' | 'FACEBOOK' | 'TWITTER' | 'NEWS'>('ALL');
  const [draftName, setDraftName] = useState(profile.name);
  const [draftJersey, setDraftJersey] = useState(profile.jersey);
  const [draftCountry, setDraftCountry] = useState<TeamId>(profile.country);
  const [draftHand, setDraftHand] = useState<BattingHand>(profile.hand);
  const [draftRole, setDraftRole] = useState<PlayerRole>(profile.role);
  const [draftBowlStyle, setDraftBowlStyle] = useState<BowlingStyle>(profile.bowlingStyle);
  const [draftTier, setDraftTier] = useState<CareerTier>('CLUB');
  const [draftDifficulty, setDraftDifficulty] = useState<'ROOKIE' | 'PRO' | 'LEGEND'>('PRO');

  const world = profile.world;
  const tierMeta = TIER_META[world.tier];
  const nextFixture = getActiveFixture(world);
  const nextXp = xpForNextLevel(profile.level);
  const xpPct = Math.min(100, Math.round((profile.xp / nextXp) * 100));
  const achievements = computeAchievements(profile);
  const unlockedCount = achievements.filter((a) => a.unlocked).length;
  const winPct =
    profile.matchesPlayed > 0
      ? Math.round((profile.matchesWon / profile.matchesPlayed) * 100)
      : 0;
  const avgAttr =
    (profile.attributes.timing +
      profile.attributes.power +
      profile.attributes.speed +
      profile.attributes.bowling +
      profile.attributes.control +
      profile.attributes.composure) /
    6;
  const ovrRating = Math.min(99, Math.round(56 + avgAttr * 4.2));
  const socialPosts = world.socialPosts ?? [
    {
      id: 'fb-fallback',
      platform: 'FACEBOOK' as const,
      author: `${world.currentTeamName} Official`,
      handle: world.currentTeamShort.toLowerCase(),
      verified: true,
      avatarColor: world.currentTeamPrimary,
      date: 'Today',
      content: `${profile.name} is locked in for ${tierMeta.leagueName} Season ${world.season}. Drop a thumbs up for the squad!`,
      likes: 642,
      comments: 94,
      tag: 'SQUAD',
    },
    {
      id: 'tw-fallback',
      platform: 'TWITTER' as const,
      author: 'CricketInsider26',
      handle: '@CricketInsider26',
      verified: true,
      avatarColor: '#0284C7',
      date: 'Today',
      content: `Keeping a close eye on ${profile.name} (${ovrRating} OVR) representing ${world.currentTeamShort}. Big things ahead! #PitchKings`,
      likes: 1120,
      comments: 148,
      reposts: 265,
      tag: 'TRENDING',
    },
  ];

  const tabs: { id: CareerTab; label: string; Icon: typeof User }[] = [
    { id: 'HUB', label: 'Season', Icon: Calendar },
    { id: 'SOCIAL', label: 'Social', Icon: Newspaper },
    { id: 'WORLD', label: 'World', Icon: Globe2 },
    { id: 'PROFILE', label: 'Player', Icon: User },
    { id: 'RECORDS', label: 'Stats', Icon: Shield },
    { id: 'TROPHIES', label: 'Trophies', Icon: Award },
    { id: 'HISTORY', label: 'Log', Icon: History },
  ];

  const WeatherIcon =
    nextFixture.weather === 'DAY' ? Sun : nextFixture.weather === 'GOLDEN' ? Sunset : Moon;

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-slate-950/88 p-2 sm:p-4 safe-x">
      <div className="w-full max-w-5xl max-h-[94dvh] rounded-2xl bg-[#081a11] border border-amber-400/30 shadow-2xl animate-pop-in flex flex-col overflow-hidden">
        {/* FC 27 / Cricket 26 Style Hero Header */}
        <div className="flex items-start justify-between gap-3 p-4 pb-3 border-b border-white/10 bg-[#0b2317]">
          <div className="flex items-center gap-3.5 min-w-0">
            {/* OVR Card Crest */}
            <div
              className="w-14 h-16 sm:w-16 sm:h-[72px] rounded-xl flex flex-col items-center justify-center border-2 border-amber-400 shadow-lg shrink-0 tabular-nums"
              style={{ backgroundColor: world.currentTeamPrimary }}
            >
              <span className="font-display font-extrabold text-2xl sm:text-3xl text-amber-200 leading-none">
                {ovrRating}
              </span>
              <span className="text-[9px] text-white/90 font-display font-bold tracking-wider uppercase leading-none mt-0.5">
                OVR
              </span>
              <span className="text-[9px] text-amber-300 font-bold leading-none mt-0.5">
                #{profile.jersey}
              </span>
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="font-display font-extrabold text-2xl sm:text-4xl text-white leading-none truncate">
                  {profile.name}
                </h2>
                <span
                  className="text-[10px] font-display font-extrabold tracking-wider px-2 py-0.5 rounded text-slate-950 shrink-0"
                  style={{ backgroundColor: tierMeta.badgeColor }}
                >
                  {tierMeta.shortLabel}
                </span>
              </div>
              <div className="text-xs sm:text-sm text-slate-300 mt-1 tabular-nums truncate">
                {world.currentTeamName} · Age {world.age} · Season {world.season} · Market Value{' '}
                <strong className="text-emerald-300">${world.marketValue}k</strong>
              </div>
              <div className="flex items-center gap-2.5 mt-1.5 flex-wrap">
                <div className="w-36 sm:w-56 h-2 rounded-full bg-slate-900 overflow-hidden">
                  <div className="h-full bg-amber-400 transition-all duration-300" style={{ width: `${xpPct}%` }} />
                </div>
                <span className="text-[11px] text-amber-200 font-semibold tabular-nums">
                  LVL {profile.level} · {rankTitleForLevel(profile.level)}
                </span>
                <span className="text-[11px] text-emerald-300 font-semibold tabular-nums hidden sm:inline">
                  · Form {world.form}%
                </span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {!wizardMode && (
              <button
                type="button"
                onClick={() => {
                  setWizardMode(true);
                  setTab('PROFILE');
                }}
                className="min-h-[38px] px-2.5 rounded-xl bg-amber-500/20 border border-amber-400/45 text-amber-200 hover:bg-amber-500/30 font-display font-bold text-xs tracking-wider whitespace-nowrap cursor-pointer"
              >
                + NEW CAREER
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="Close career hub"
              className="min-h-[42px] min-w-[42px] flex items-center justify-center rounded-xl bg-slate-900/70 border border-white/15 text-slate-200 hover:bg-slate-800 shrink-0 cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Navigation tabs */}
        <div className="grid grid-cols-7 gap-1 p-1 mx-3 sm:mx-4 mt-2.5 rounded-xl bg-slate-950/75 overflow-x-auto">
          {tabs.map(({ id, label, Icon }) => (
            <button
              key={id}
              type="button"
              onClick={() => setTab(id)}
              className={`min-h-[40px] rounded-lg font-display font-bold text-[10px] sm:text-xs tracking-wide flex items-center justify-center gap-1 whitespace-nowrap transition ${
                tab === id ? 'bg-amber-500 text-slate-950' : 'text-slate-300 hover:text-white'
              }`}
            >
              <Icon className="w-3.5 h-3.5 hidden sm:inline" />
              {label}
            </button>
          ))}
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 overflow-y-auto p-3.5 space-y-3.5">
          {/* HUB / SEASON TAB */}
          {tab === 'HUB' && (
            <>
              {/* Promotion Banner if just promoted */}
              {world.pendingPromotion && (
                <div className="rounded-xl bg-amber-500/18 border border-amber-400/60 p-3 flex items-center justify-between gap-2">
                  <div>
                    <div className="font-display font-extrabold text-lg text-amber-300 leading-tight">
                      {world.pendingPromotion === 'INTERNATIONAL'
                        ? 'NATIONAL CALL-UP EARNED!'
                        : `PROMOTED TO ${TIER_META[world.pendingPromotion].label.toUpperCase()}!`}
                    </div>
                    <div className="text-xs text-slate-200 mt-0.5">
                      Welcome to <strong>{world.currentTeamName}</strong> · New contract value ${world.marketValue}k
                    </div>
                  </div>
                  <Trophy className="w-7 h-7 text-amber-400 shrink-0" />
                </div>
              )}

              {/* Expanded FC 27 / Cricket 26 World Overview Bar */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 tabular-nums">
                <div className="rounded-xl bg-slate-950/65 border border-white/10 px-3 py-2">
                  <div className="text-[10px] text-slate-400 font-semibold">WORLD RANK</div>
                  <div className="font-display font-extrabold text-2xl text-amber-300 leading-tight">
                    #{world.worldRanking ?? 245}
                  </div>
                </div>
                <div className="rounded-xl bg-slate-950/65 border border-white/10 px-3 py-2">
                  <div className="text-[10px] text-slate-400 font-semibold">FOLLOWERS</div>
                  <div className="font-display font-extrabold text-2xl text-sky-300 leading-tight">
                    {(world.followers ?? 1240).toLocaleString()}
                  </div>
                </div>
                <div className="rounded-xl bg-slate-950/65 border border-white/10 px-3 py-2">
                  <div className="text-[10px] text-slate-400 font-semibold">ACTIVE SPONSOR</div>
                  <div className="text-xs sm:text-sm font-bold text-white truncate mt-1">
                    {world.sponsorName ?? 'Local Sportz Gear'}
                  </div>
                </div>
                <div className="rounded-xl bg-slate-950/65 border border-white/10 px-3 py-2">
                  <div className="text-[10px] text-slate-400 font-semibold">CONTRACT</div>
                  <div className="font-display font-extrabold text-xl text-emerald-300 leading-tight">
                    {world.contractYears ?? 2} YRS · ${world.marketValue}k
                  </div>
                </div>
              </div>

              {/* Next Scheduled Fixture Card */}
              <div className="rounded-xl bg-slate-950/65 border border-emerald-400/35 p-3.5 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <div className="text-[11px] font-display font-bold tracking-widest text-emerald-300">
                      {nextFixture.isFinal
                        ? `${tierMeta.leagueName.toUpperCase()} FINAL`
                        : `NEXT FIXTURE · ROUND ${nextFixture.round}/5`}
                    </div>
                    <div className="font-display font-extrabold text-2xl sm:text-3xl text-white leading-tight mt-0.5">
                      {world.currentTeamShort} <span className="text-slate-400 text-lg">vs</span>{' '}
                      {nextFixture.opponentShort}
                    </div>
                    <div className="text-xs text-slate-300">
                      {world.currentTeamName} vs {nextFixture.opponentName}
                    </div>
                  </div>

                  <div className="text-right text-[11px] text-slate-300 shrink-0 space-y-0.5">
                    <div className="inline-flex items-center gap-1 font-semibold text-amber-300">
                      <WeatherIcon className="w-3.5 h-3.5" />
                      {nextFixture.weather}
                    </div>
                    <div>{nextFixture.overs} Overs · {nextFixture.pitch} Pitch</div>
                    <div className="text-slate-400 truncate max-w-[140px]">{nextFixture.stadiumName}</div>
                  </div>
                </div>

                {/* Selector Reputation / Call-Up Progress */}
                <div className="rounded-lg bg-slate-900/75 border border-white/10 p-2.5 space-y-1.5">
                  <div className="flex items-center justify-between text-xs tabular-nums">
                    <span className="font-semibold text-slate-200 flex items-center gap-1.5">
                      <TrendingUp className="w-3.5 h-3.5 text-amber-400" />
                      {tierMeta.nextTier
                        ? `Selection Trust → ${TIER_META[tierMeta.nextTier].label}`
                        : 'World Ranking Progress'}
                    </span>
                    <span className="font-bold text-amber-300">{world.reputation}%</span>
                  </div>
                  <div className="w-full h-2 rounded-full bg-slate-950 overflow-hidden">
                    <div
                      className="h-full transition-all duration-300"
                      style={{
                        width: `${world.reputation}%`,
                        backgroundColor: tierMeta.badgeColor,
                      }}
                    />
                  </div>
                  <div className="flex items-center justify-between text-[10px] text-slate-400 tabular-nums">
                    <span>Batting Form: <strong className="text-emerald-300">{world.form}%</strong></span>
                    <span>Mode: Player Only · Auto-Sim Rest</span>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={onStartCupMatch}
                  className="w-full min-h-[50px] rounded-xl bg-amber-500 hover:bg-amber-400 active:scale-[0.98] text-slate-950 font-display font-extrabold text-xl tracking-wider flex items-center justify-center gap-2 shadow-lg transition cursor-pointer"
                >
                  <Play className="w-5 h-5 fill-slate-950" />
                  PLAY {nextFixture.isFinal ? 'FINAL' : `ROUND ${nextFixture.round}`}
                </button>
              </div>

              {/* Season Fixtures Mini Strip */}
              <div className="rounded-xl bg-slate-950/55 border border-white/10 p-3">
                <div className="text-xs font-semibold text-amber-300 mb-2">
                  Season {world.season} · {tierMeta.leagueName}
                </div>
                <div className="grid grid-cols-3 sm:grid-cols-6 gap-1.5">
                  {world.fixtures.map((f, idx) => {
                    const isNext = idx === world.currentFixtureIndex && !f.played;
                    return (
                      <div
                        key={f.id}
                        className={`rounded-lg p-1.5 border text-center tabular-nums ${
                          isNext
                            ? 'bg-amber-500/18 border-amber-400 text-amber-200'
                            : f.played
                            ? f.result === 'WIN'
                              ? 'bg-emerald-500/15 border-emerald-400/40 text-emerald-200'
                              : 'bg-red-500/15 border-red-400/40 text-red-200'
                            : 'bg-slate-900/60 border-white/10 text-slate-400'
                        }`}
                      >
                        <div className="text-[10px] font-bold">
                          {f.isFinal ? 'FINAL' : `R${f.round}`}
                        </div>
                        <div className="font-display font-extrabold text-sm text-white leading-tight">
                          {f.opponentShort}
                        </div>
                        <div className="text-[9px] font-semibold">
                          {f.played ? f.result : isNext ? 'NEXT' : f.weather}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Career World News & Social Quick Feed (FC 27 / Cricket 26 Grid) */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
                <div className="rounded-xl bg-slate-950/55 border border-white/10 p-3 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="flex items-center gap-1.5 text-xs font-semibold text-sky-300">
                      <Newspaper className="w-3.5 h-3.5" />
                      Press Headlines
                    </span>
                    <button
                      type="button"
                      onClick={() => setTab('SOCIAL')}
                      className="text-[11px] font-display font-bold text-amber-300 hover:text-amber-200"
                    >
                      OPEN SOCIAL →
                    </button>
                  </div>
                  <div className="space-y-2 max-h-[210px] overflow-y-auto">
                    {world.news.slice(0, 3).map((n) => (
                      <div key={n.id} className="rounded-lg bg-slate-900/75 border border-white/10 overflow-hidden flex gap-2.5 p-2">
                        <img
                          src={n.imageUrl || SOCIAL_IMG.tvStudio}
                          alt={n.headline}
                          className="w-20 h-16 rounded-md object-cover shrink-0 bg-slate-800"
                        />
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center justify-between gap-2">
                            <span
                              className={`text-[9px] font-bold px-1.5 py-0.5 rounded ${
                                n.category === 'CALLUP'
                                  ? 'bg-amber-500 text-slate-950'
                                  : n.category === 'SEASON'
                                  ? 'bg-purple-500/30 text-purple-200'
                                  : n.category === 'MILESTONE'
                                  ? 'bg-emerald-500/25 text-emerald-200'
                                  : 'bg-sky-500/20 text-sky-200'
                              }`}
                            >
                              {n.category}
                            </span>
                            <span className="text-[10px] text-slate-400 tabular-nums">{n.date}</span>
                          </div>
                          <div className="text-xs font-bold text-white mt-0.5 line-clamp-1">{n.headline}</div>
                          <div className="text-[11px] text-slate-300 line-clamp-2">{n.body}</div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Live Social Buzz Preview */}
                <div className="rounded-xl bg-slate-950/55 border border-white/10 p-3 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-amber-300">
                      Fan Buzz · Facebook &amp; X
                    </span>
                    <button
                      type="button"
                      onClick={() => setTab('SOCIAL')}
                      className="text-[11px] font-display font-bold text-sky-300 hover:text-sky-200"
                    >
                      VIEW ALL ({socialPosts.length})
                    </button>
                  </div>
                  <div className="space-y-2 max-h-[210px] overflow-y-auto">
                    {socialPosts.slice(0, 2).map((post) => (
                      <div
                        key={post.id}
                        className={`rounded-lg border p-2.5 ${
                          post.platform === 'FACEBOOK'
                            ? 'bg-[#101c31] border-blue-400/25'
                            : 'bg-[#0b121c] border-sky-400/25'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[11px] font-bold text-white flex items-center gap-1 truncate">
                            {post.author}
                            {post.verified && (
                              <BadgeCheck
                                className={`w-3.5 h-3.5 shrink-0 ${
                                  post.platform === 'FACEBOOK' ? 'text-blue-400' : 'text-sky-400'
                                }`}
                              />
                            )}
                          </span>
                          <span
                            className={`text-[9px] font-display font-extrabold px-1.5 py-0.5 rounded shrink-0 ${
                              post.platform === 'FACEBOOK'
                                ? 'bg-blue-600 text-white'
                                : 'bg-slate-800 text-sky-300 border border-sky-400/30'
                            }`}
                          >
                            {post.platform === 'FACEBOOK' ? 'FB' : 'X'}
                          </span>
                        </div>
                        <p className="text-[11px] text-slate-200 mt-1 line-clamp-2">{post.content}</p>
                        <div className="flex items-center gap-3 mt-1.5 text-[10px] text-slate-400 tabular-nums">
                          <span>{post.likes.toLocaleString()} likes</span>
                          <span>{post.comments.toLocaleString()} comments</span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </>
          )}

          {/* SOCIAL MEDIA & PRESS FEED TAB (Facebook, X/Twitter, Official News) */}
          {tab === 'SOCIAL' && (
            <div className="space-y-3">
              <div className="flex items-center gap-1.5 flex-wrap">
                {(
                  [
                    { id: 'ALL', label: 'All Feed' },
                    { id: 'FACEBOOK', label: 'Facebook' },
                    { id: 'TWITTER', label: 'X / Twitter' },
                    { id: 'NEWS', label: 'Press News' },
                  ] as const
                ).map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => setSocialFilter(f.id)}
                    className={`min-h-[36px] px-3 rounded-lg font-display font-bold text-xs tracking-wider transition ${
                      socialFilter === f.id
                        ? 'bg-amber-500 text-slate-950'
                        : 'bg-slate-900/75 text-slate-300 border border-white/10 hover:text-white'
                    }`}
                  >
                    {f.label}
                  </button>
                ))}
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {socialFilter !== 'NEWS' &&
                  socialPosts
                    .filter((p) => socialFilter === 'ALL' || p.platform === socialFilter)
                    .map((post) => {
                      const isFB = post.platform === 'FACEBOOK';
                      return (
                        <div
                          key={post.id}
                          className={`rounded-xl border p-3.5 flex flex-col gap-2.5 ${
                            isFB
                              ? 'bg-[#101c31] border-blue-400/30'
                              : 'bg-[#090f18] border-sky-400/28'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <div className="flex items-center gap-2.5 min-w-0">
                              <div
                                className="w-10 h-10 rounded-full flex items-center justify-center font-display font-extrabold text-sm text-white shrink-0 border border-white/20"
                                style={{ backgroundColor: post.avatarColor }}
                              >
                                {post.author.slice(0, 2).toUpperCase()}
                              </div>
                              <div className="min-w-0">
                                <div className="flex items-center gap-1 text-sm font-bold text-white truncate">
                                  {post.author}
                                  {post.verified && (
                                    <BadgeCheck
                                      className={`w-4 h-4 shrink-0 ${
                                        isFB ? 'text-blue-400' : 'text-sky-400'
                                      }`}
                                    />
                                  )}
                                </div>
                                <div className="text-[11px] text-slate-400 truncate">
                                  {isFB ? 'Official Page' : post.handle} · {post.date}
                                </div>
                              </div>
                            </div>
                            <span
                              className={`text-[10px] font-display font-extrabold px-2 py-0.5 rounded shrink-0 ${
                                isFB
                                  ? 'bg-blue-600 text-white'
                                  : 'bg-slate-800 text-white border border-white/20'
                              }`}
                            >
                              {isFB ? 'FACEBOOK' : 'X POST'}
                            </span>
                          </div>

                          <p className="text-xs sm:text-sm text-slate-100 leading-relaxed">
                            {post.content}
                          </p>

                          <div className="rounded-lg overflow-hidden border border-white/10 bg-slate-900">
                            <img
                              src={post.imageUrl || (isFB ? SOCIAL_IMG.stadium : SOCIAL_IMG.coverdrive)}
                              alt={post.tag}
                              className="w-full h-40 sm:h-44 object-cover"
                            />
                          </div>

                          <div className="flex items-center justify-between pt-2 border-t border-white/10 text-[11px] text-slate-300 tabular-nums">
                            <div className="flex items-center gap-4">
                              <span className="inline-flex items-center gap-1">
                                {isFB ? (
                                  <ThumbsUp className="w-3.5 h-3.5 text-blue-400" />
                                ) : (
                                  <Heart className="w-3.5 h-3.5 text-rose-400" />
                                )}
                                {post.likes.toLocaleString()}
                              </span>
                              <span className="inline-flex items-center gap-1">
                                <MessageCircle className="w-3.5 h-3.5 text-slate-400" />
                                {post.comments.toLocaleString()}
                              </span>
                              {!isFB && post.reposts !== undefined && (
                                <span className="inline-flex items-center gap-1">
                                  <Repeat2 className="w-3.5 h-3.5 text-emerald-400" />
                                  {post.reposts.toLocaleString()}
                                </span>
                              )}
                              {isFB && (
                                <span className="inline-flex items-center gap-1">
                                  <Share2 className="w-3.5 h-3.5 text-slate-400" />
                                  Share
                                </span>
                              )}
                            </div>
                            <span className="text-[10px] font-display font-bold text-amber-300">
                              {post.tag}
                            </span>
                          </div>
                        </div>
                      );
                    })}

                {(socialFilter === 'ALL' || socialFilter === 'NEWS') &&
                  world.news.map((n) => (
                    <div
                      key={n.id}
                      className="rounded-xl bg-slate-950/75 border border-white/12 overflow-hidden flex flex-col"
                    >
                      <img
                        src={n.imageUrl || SOCIAL_IMG.tvStudio}
                        alt={n.headline}
                        className="w-full h-36 object-cover bg-slate-900"
                      />
                      <div className="p-3.5 flex flex-col gap-1.5">
                        <div className="flex items-center justify-between gap-2">
                          <span
                            className={`text-[10px] font-display font-extrabold px-2 py-0.5 rounded ${
                              n.category === 'CALLUP'
                                ? 'bg-amber-500 text-slate-950'
                                : n.category === 'SEASON'
                                ? 'bg-purple-500/30 text-purple-200'
                                : n.category === 'MILESTONE'
                                ? 'bg-emerald-500/25 text-emerald-200'
                                : 'bg-sky-500/20 text-sky-200'
                            }`}
                          >
                            TV / PRESS · {n.category}
                          </span>
                          <span className="text-[11px] text-slate-400 tabular-nums">{n.date}</span>
                        </div>
                        <div className="text-sm font-bold text-white">{n.headline}</div>
                        <div className="text-xs text-slate-300 leading-relaxed">{n.body}</div>
                      </div>
                    </div>
                  ))}
              </div>
            </div>
          )}

          {/* WORLD PATHWAY & STANDINGS TAB */}
          {tab === 'WORLD' && (
            <div className="space-y-3.5">
              {/* Career Pathway Ladder */}
              <div className="space-y-2">
                <div className="text-xs font-semibold text-amber-300 px-0.5">
                  Road to International Debut
                </div>
                {TIER_ORDER.map((tKey, i) => {
                  const meta = TIER_META[tKey];
                  const curIdx = TIER_ORDER.indexOf(world.tier);
                  const isCurrent = tKey === world.tier;
                  const isUnlocked = i <= curIdx;
                  const teams = getTeamsForTier(tKey);
                  return (
                    <div
                      key={tKey}
                      className={`rounded-xl border p-3 ${
                        isCurrent
                          ? 'bg-amber-500/12 border-amber-400/60'
                          : isUnlocked
                          ? 'bg-emerald-500/10 border-emerald-400/30'
                          : 'bg-slate-950/50 border-white/10 opacity-75'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <span
                            className="w-2.5 h-6 rounded-sm shrink-0"
                            style={{ backgroundColor: meta.badgeColor }}
                          />
                          <div>
                            <div className="font-display font-extrabold text-lg text-white leading-none">
                              {i + 1}. {meta.label} — {meta.leagueName}
                            </div>
                            <div className="text-[11px] text-slate-300 mt-0.5">
                              {meta.description}
                            </div>
                          </div>
                        </div>
                        <span className="text-[10px] font-bold tabular-nums text-amber-300 shrink-0">
                          {isCurrent ? 'ACTIVE' : isUnlocked ? 'CLEARED' : 'LOCKED'}
                        </span>
                      </div>
                      <div className="flex flex-wrap gap-1 mt-2">
                        {teams.map((tm) => (
                          <span
                            key={tm.id}
                            className={`text-[10px] font-semibold px-1.5 py-0.5 rounded border ${
                              tm.id === world.currentTeamId
                                ? 'border-amber-400 text-white bg-amber-500/20'
                                : 'border-white/10 text-slate-300 bg-slate-900/60'
                            }`}
                          >
                            {tm.name}
                          </span>
                        ))}
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Current Season Points Table */}
              <div className="rounded-xl bg-slate-950/55 border border-white/10 overflow-hidden">
                <div className="px-3 py-2 border-b border-white/10 text-xs font-semibold text-sky-300">
                  {tierMeta.leagueName} Standings
                </div>
                <table className="w-full text-xs tabular-nums">
                  <thead className="bg-slate-900/90 text-slate-400">
                    <tr>
                      <th className="text-left py-2 px-2.5">Team</th>
                      <th className="text-right py-2 px-1.5">P</th>
                      <th className="text-right py-2 px-1.5">W</th>
                      <th className="text-right py-2 px-1.5">L</th>
                      <th className="text-right py-2 px-2">Pts</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/5">
                    {world.standings.map((row, idx) => (
                      <tr
                        key={row.teamId}
                        className={row.isPlayerTeam ? 'bg-amber-500/12 font-semibold' : ''}
                      >
                        <td className="py-1.5 px-2.5 text-white">
                          <span className="text-slate-400 mr-1.5">{idx + 1}.</span>
                          {row.name}
                        </td>
                        <td className="text-right py-1.5 px-1.5 text-slate-300">{row.played}</td>
                        <td className="text-right py-1.5 px-1.5 text-emerald-300">{row.won}</td>
                        <td className="text-right py-1.5 px-1.5 text-red-300">{row.lost}</td>
                        <td className="text-right py-1.5 px-2 font-bold text-amber-300">{row.points}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* PROFILE TAB */}
          {tab === 'PROFILE' && (
            <>
              {wizardMode && (
                <div className="rounded-xl bg-emerald-500/15 border border-emerald-400/50 p-3.5 space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <div className="font-display font-extrabold text-xl text-emerald-200 tracking-wide leading-tight">
                      CREATE NEW CAREER
                    </div>
                    {profile.careerStarted && (
                      <button
                        type="button"
                        onClick={() => setWizardMode(false)}
                        className="text-xs font-semibold text-slate-300 hover:text-white underline cursor-pointer"
                      >
                        Cancel
                      </button>
                    )}
                  </div>
                  <div className="text-xs text-slate-200/90">
                    Customize your player identity, starting league tier, bowling style, and difficulty — then launch a fresh cricket journey!
                  </div>
                </div>
              )}

              <div className="rounded-xl bg-slate-950/55 border border-white/10 p-3.5 space-y-3">
                <div className="text-xs font-semibold text-amber-300">Player Identity</div>
                <div className="grid grid-cols-3 gap-2.5">
                  <div className="col-span-2">
                    <label className="block text-[11px] text-slate-400 mb-1">Player Name</label>
                    <input
                      type="text"
                      maxLength={18}
                      value={wizardMode ? draftName : profile.name}
                      onChange={(e) => {
                        if (wizardMode) setDraftName(e.target.value);
                        else onUpdateProfile({ name: e.target.value });
                      }}
                      className="w-full min-h-[42px] px-3 rounded-lg bg-slate-900 border border-white/15 text-white text-sm font-semibold focus:outline-none focus:border-amber-400"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] text-slate-400 mb-1">Jersey #</label>
                    <input
                      type="number"
                      min={1}
                      max={99}
                      value={wizardMode ? draftJersey : profile.jersey}
                      onChange={(e) => {
                        const val = Math.max(1, Math.min(99, Number(e.target.value) || 7));
                        if (wizardMode) setDraftJersey(val);
                        else onUpdateProfile({ jersey: val });
                      }}
                      className="w-full min-h-[42px] px-3 rounded-lg bg-slate-900 border border-white/15 text-white text-sm font-bold tabular-nums focus:outline-none focus:border-amber-400"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-[11px] text-slate-400 mb-1">Home Country (Pathway)</label>
                  <div className="grid grid-cols-6 gap-1">
                    {TEAM_ORDER.map((tid) => {
                      const active = (wizardMode ? draftCountry : profile.country) === tid;
                      return (
                        <button
                          key={tid}
                          type="button"
                          onClick={() => {
                            if (wizardMode) setDraftCountry(tid);
                            else onUpdateProfile({ country: tid });
                          }}
                          className={`min-h-[38px] rounded-lg font-display font-bold text-sm border transition cursor-pointer ${
                            active
                              ? 'border-amber-400 text-white'
                              : 'border-white/10 bg-slate-900/70 text-slate-300'
                          }`}
                          style={active ? { backgroundColor: TEAMS[tid].primary } : undefined}
                        >
                          {tid}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  <div>
                    <label className="block text-[11px] text-slate-400 mb-1">Batting Hand</label>
                    <div className="grid grid-cols-2 gap-1">
                      {(['RHB', 'LHB'] as BattingHand[]).map((h) => (
                        <button
                          key={h}
                          type="button"
                          onClick={() => {
                            if (wizardMode) setDraftHand(h);
                            else onUpdateProfile({ hand: h });
                          }}
                          className={`min-h-[38px] rounded-lg font-display font-bold text-sm border transition cursor-pointer ${
                            (wizardMode ? draftHand : profile.hand) === h
                              ? 'bg-emerald-600 text-white border-emerald-400'
                              : 'bg-slate-900/70 text-slate-300 border-white/10'
                          }`}
                        >
                          {h === 'RHB' ? 'Right' : 'Left'}
                        </button>
                      ))}
                    </div>
                  </div>
                  <div>
                    <label className="block text-[11px] text-slate-400 mb-1">Playing Role</label>
                    <select
                      value={wizardMode ? draftRole : profile.role}
                      onChange={(e) => {
                        const r = e.target.value as PlayerRole;
                        if (wizardMode) setDraftRole(r);
                        else onUpdateProfile({ role: r });
                      }}
                      className="w-full min-h-[38px] px-2.5 rounded-lg bg-slate-900 border border-white/15 text-white text-xs font-semibold focus:outline-none focus:border-amber-400"
                    >
                      <option value="BATTER">Batter</option>
                      <option value="WK">Wicketkeeper</option>
                      <option value="ALL_ROUNDER">All-Rounder</option>
                      <option value="FAST_BOWLER">Fast Bowler</option>
                      <option value="SPIN_BOWLER">Spin Bowler</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-[11px] text-slate-400 mb-1">Bowling Style</label>
                    <select
                      value={wizardMode ? draftBowlStyle : profile.bowlingStyle}
                      onChange={(e) => {
                        const bs = e.target.value as BowlingStyle;
                        if (wizardMode) setDraftBowlStyle(bs);
                        else onUpdateProfile({ bowlingStyle: bs });
                      }}
                      className="w-full min-h-[38px] px-2.5 rounded-lg bg-slate-900 border border-white/15 text-white text-xs font-semibold focus:outline-none focus:border-amber-400"
                    >
                      <option value="RIGHT_FAST">Right-Arm Fast</option>
                      <option value="LEFT_FAST">Left-Arm Fast</option>
                      <option value="RIGHT_MED">Right-Arm Medium</option>
                      <option value="OFF_SPIN">Off Spin</option>
                      <option value="LEG_SPIN">Leg Spin</option>
                      <option value="LEFT_SPIN">Left-Arm Spin</option>
                    </select>
                  </div>
                </div>

                {wizardMode && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1 border-t border-white/10">
                    <div>
                      <label className="block text-[11px] text-amber-300 mb-1 font-semibold">Starting League Tier</label>
                      <div className="grid grid-cols-2 gap-1">
                        {TIER_ORDER.map((t) => (
                          <button
                            key={t}
                            type="button"
                            onClick={() => setDraftTier(t)}
                            className={`min-h-[36px] rounded-lg font-display font-bold text-xs tracking-wide border transition cursor-pointer ${
                              draftTier === t
                                ? 'bg-amber-500 text-slate-950 border-amber-300'
                                : 'bg-slate-900/75 text-slate-300 border-white/10'
                            }`}
                          >
                            {TIER_META[t].shortLabel}
                          </button>
                        ))}
                      </div>
                    </div>
                    <div>
                      <label className="block text-[11px] text-sky-300 mb-1 font-semibold">Difficulty</label>
                      <div className="grid grid-cols-3 gap-1">
                        {(['ROOKIE', 'PRO', 'LEGEND'] as const).map((diff) => (
                          <button
                            key={diff}
                            type="button"
                            onClick={() => setDraftDifficulty(diff)}
                            className={`min-h-[36px] rounded-lg font-display font-bold text-xs tracking-wide border transition cursor-pointer ${
                              draftDifficulty === diff
                                ? 'bg-sky-400 text-slate-950 border-sky-200'
                                : 'bg-slate-900/75 text-slate-300 border-white/10'
                            }`}
                          >
                            {diff}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>
                )}
              </div>

              <div className="rounded-xl bg-slate-950/55 border border-white/10 p-3.5 space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-amber-300">Player Attributes</span>
                  <span className="text-xs font-bold text-emerald-300 tabular-nums">
                    Skill Points: {profile.skillPoints}
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {ATTR_META.map((a) => {
                    const lvl = profile.attributes[a.key];
                    const canBuy = profile.skillPoints > 0 && lvl < 10;
                    return (
                      <div
                        key={a.key}
                        className="rounded-lg bg-slate-900/70 border border-white/10 p-2.5 flex items-center justify-between gap-2"
                      >
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center justify-between text-xs font-semibold text-white">
                            <span>{a.label}</span>
                            <span className="tabular-nums text-amber-300">{lvl}/10</span>
                          </div>
                          <div className="text-[10px] text-slate-400">{a.desc}</div>
                          <div className="w-full h-1.5 rounded-full bg-slate-950 mt-1.5 overflow-hidden">
                            <div className="h-full bg-emerald-400" style={{ width: `${lvl * 10}%` }} />
                          </div>
                        </div>
                        <button
                          type="button"
                          disabled={!canBuy}
                          onClick={() => onUpgrade(a.key)}
                          aria-label={`Upgrade ${a.label}`}
                          className={`min-h-[38px] min-w-[38px] rounded-lg flex items-center justify-center border transition shrink-0 ${
                            canBuy
                              ? 'bg-amber-500 text-slate-950 border-amber-300 hover:bg-amber-400 active:scale-95'
                              : 'bg-slate-800/60 text-slate-500 border-white/5 cursor-not-allowed'
                          }`}
                        >
                          <Plus className="w-4 h-4 stroke-[3]" />
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>
            </>
          )}

          {/* RECORDS / STATS SPLIT BY TIER */}
          {tab === 'RECORDS' && (
            <div className="space-y-3">
              <div className="rounded-xl bg-slate-950/55 border border-white/10 p-3.5">
                <div className="text-xs font-semibold text-amber-300 mb-2.5">Lifetime Career Batting</div>
                <div className="grid grid-cols-3 sm:grid-cols-4 gap-3 tabular-nums">
                  <StatCell label="Matches" val={profile.matchesPlayed} />
                  <StatCell label="Runs" val={profile.totalRuns} highlight />
                  <StatCell label="High Score" val={`${profile.highScore}${profile.highScoreNotOut ? '*' : ''}`} />
                  <StatCell label="Average" val={getBattingAverage(profile)} />
                  <StatCell label="Strike Rate" val={getCareerStrikeRate(profile)} />
                  <StatCell label="Fours / Sixes" val={`${profile.fours}/${profile.sixes}`} />
                  <StatCell label="Win Rate" val={`${winPct}%`} />
                  <StatCell label="POTM" val={profile.potmAwards} />
                </div>
              </div>

              <div className="rounded-xl bg-slate-950/55 border border-white/10 overflow-hidden">
                <div className="px-3 py-2 border-b border-white/10 text-xs font-semibold text-emerald-300">
                  Stats Split by Career Level
                </div>
                <table className="w-full text-xs tabular-nums">
                  <thead className="bg-slate-900/90 text-slate-400">
                    <tr>
                      <th className="text-left py-2 px-2.5">Tier</th>
                      <th className="text-right py-2 px-1.5">Mat</th>
                      <th className="text-right py-2 px-1.5">Runs</th>
                      <th className="text-right py-2 px-1.5">HS</th>
                      <th className="text-right py-2 px-2">Trophies</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/5">
                    {TIER_ORDER.map((t) => {
                      const s = world.tierStats[t];
                      return (
                        <tr key={t}>
                          <td className="py-2 px-2.5 font-semibold text-white">
                            {TIER_META[t].label}
                          </td>
                          <td className="text-right py-2 px-1.5 text-slate-300">{s.matches}</td>
                          <td className="text-right py-2 px-1.5 font-bold text-amber-300">{s.runs}</td>
                          <td className="text-right py-2 px-1.5 text-slate-200">{s.highScore}</td>
                          <td className="text-right py-2 px-2 text-emerald-300">{world.tierTrophies[t]}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              <div className="rounded-xl bg-slate-950/55 border border-white/10 p-3 flex items-center justify-between text-xs tabular-nums">
                <span className="text-slate-300">Best Bowling: <strong className="text-white">{getBestBowlingText(profile)}</strong></span>
                <span className="text-slate-300">Best Streak: <strong className="text-emerald-300">{profile.bestStreak}W</strong></span>
              </div>
            </div>
          )}

          {/* TROPHIES TAB */}
          {tab === 'TROPHIES' && (
            <div className="space-y-2">
              <div className="text-xs text-slate-300 tabular-nums px-0.5">
                Unlocked {unlockedCount} of {achievements.length} milestones
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {achievements.map((a) => {
                  const pct = Math.round((a.progress / a.target) * 100);
                  return (
                    <div
                      key={a.id}
                      className={`rounded-xl border p-3 ${
                        a.unlocked
                          ? 'bg-amber-500/12 border-amber-400/45'
                          : 'bg-slate-950/55 border-white/10'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className={`font-semibold text-sm ${a.unlocked ? 'text-amber-300' : 'text-white'}`}>
                          {a.title}
                        </span>
                        <span className="text-[11px] font-bold tabular-nums text-slate-300">
                          {a.unlocked ? 'UNLOCKED' : `${a.progress}/${a.target}`}
                        </span>
                      </div>
                      <div className="text-[11px] text-slate-400 mt-0.5">{a.desc}</div>
                      <div className="w-full h-1.5 rounded-full bg-slate-900 mt-2 overflow-hidden">
                        <div
                          className={`h-full ${a.unlocked ? 'bg-amber-400' : 'bg-emerald-500'}`}
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* HISTORY TAB */}
          {tab === 'HISTORY' && (
            <div className="space-y-2">
              {profile.matchHistory.length === 0 ? (
                <div className="text-center py-8 text-sm text-slate-400">
                  Play your Club Debut match to start building your career history.
                </div>
              ) : (
                profile.matchHistory.map((m) => (
                  <div
                    key={m.id}
                    className="rounded-xl bg-slate-950/55 border border-white/10 p-3 flex items-center justify-between gap-2 tabular-nums"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span
                          className={`text-[10px] font-bold px-1.5 py-0.5 rounded ${
                            m.result === 'WIN'
                              ? 'bg-emerald-500/25 text-emerald-300'
                              : m.result === 'LOSS'
                              ? 'bg-red-500/25 text-red-300'
                              : 'bg-sky-500/25 text-sky-300'
                          }`}
                        >
                          {m.result}
                        </span>
                        <span className="font-semibold text-sm text-white truncate">
                          {m.teamName ?? m.team} vs {m.opponentName ?? m.opponent}
                        </span>
                        {m.isPotm && <span className="text-[10px] font-bold text-amber-300">POTM</span>}
                      </div>
                      <div className="text-[11px] text-slate-400 mt-0.5">
                        {m.date} · {m.teamScore}{m.oppScore ? ` vs ${m.oppScore}` : ''}
                      </div>
                    </div>
                    <div className="text-right shrink-0">
                      <div className="font-display font-bold text-lg text-white leading-none">
                        {m.playerRuns}{m.playerNotOut ? '*' : ''} ({m.playerBalls})
                      </div>
                      <div className="text-[10px] text-amber-300 mt-0.5">+{m.xpEarned} XP</div>
                    </div>
                  </div>
                ))
              )}
            </div>
          )}
        </div>

        {/* Sticky New Career Debut Footer */}
        {wizardMode && (
          <div className="p-3 sm:p-4 border-t border-white/10 bg-[#0b2317]">
            <button
              type="button"
              onClick={() => {
                if (isNewCareerSetup || profile.careerStarted) {
                  onCreateNewCareer({
                    name: draftName,
                    jersey: draftJersey,
                    country: draftCountry,
                    role: draftRole,
                    hand: draftHand,
                    bowlingStyle: draftBowlStyle,
                    startTier: draftTier,
                    difficulty: draftDifficulty,
                  });
                } else {
                  onBeginCareer();
                }
              }}
              className="w-full min-h-[52px] rounded-xl bg-emerald-500 hover:bg-emerald-400 active:scale-[0.98] text-slate-950 font-display font-extrabold text-xl sm:text-2xl tracking-wider flex items-center justify-center gap-2 shadow-lg transition cursor-pointer"
            >
              <Trophy className="w-5 h-5" />
              LAUNCH {TIER_META[draftTier].shortLabel} CAREER · PLAY DEBUT
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

function StatCell({ label, val, highlight }: { label: string; val: string | number; highlight?: boolean }) {
  return (
    <div>
      <div className="text-[11px] text-slate-400">{label}</div>
      <div className={`font-display font-extrabold text-2xl leading-tight ${highlight ? 'text-amber-400' : 'text-white'}`}>
        {val}
      </div>
    </div>
  );
}
