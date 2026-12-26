import { createInitialCareerWorld } from './careerWorld';
import { TEAM_ORDER } from './constants';
import type {
  AchievementItem,
  CareerAttributes,
  CareerMatchLog,
  CareerProfile,
  RosterPlayer,
  TeamId,
} from './types';

const CAREER_STORAGE_KEY = 'pitch_kings_career_profile_v2';

export const RANK_TITLES = [
  'Street Rookie',
  'Club Opener',
  'District Star',
  'Premier Prospect',
  'Domestic Captain',
  'National Call-Up',
  'Series Hero',
  'World XI Regular',
  'Stadium Icon',
  'Cricket Legend',
];

export const DEFAULT_CAREER: CareerProfile = {
  name: 'R. Hasan',
  jersey: 7,
  country: 'BAN',
  role: 'ALL_ROUNDER',
  hand: 'RHB',
  bowlingStyle: 'RIGHT_FAST',
  careerStarted: false,
  xp: 0,
  level: 1,
  skillPoints: 2, // Start with 2 SP to personalize immediately!
  attributes: {
    timing: 3,
    power: 3,
    speed: 3,
    bowling: 3,
    control: 3,
    composure: 3,
  },
  matchesPlayed: 0,
  matchesWon: 0,
  matchesLost: 0,
  matchesTied: 0,
  inningsBatted: 0,
  notOuts: 0,
  totalRuns: 0,
  totalBallsFaced: 0,
  highScore: 0,
  highScoreNotOut: false,
  bestEndless: 0,
  fours: 0,
  sixes: 0,
  thirties: 0,
  fifties: 0,
  hundreds: 0,
  ducks: 0,
  ballsBowled: 0,
  runsConceded: 0,
  wicketsTaken: 0,
  bestBowlingWkts: 0,
  bestBowlingRuns: 0,
  threeFors: 0,
  fiveFors: 0,
  currentStreak: 0,
  bestStreak: 0,
  potmAwards: 0,
  totalFoursMatches: 0,
  unlockedAchievements: [],
  matchHistory: [],
  cup: {
    active: false,
    stage: 0,
    opponents: ['PAK', 'AUS', 'ENG', 'IND'],
    wins: 0,
    cupsWon: 0,
  },
  world: createInitialCareerWorld('BAN', 'R. Hasan'),
  muted: false,
};

export function xpForNextLevel(level: number): number {
  return 180 + (level - 1) * 110;
}

export function rankTitleForLevel(level: number): string {
  const idx = Math.min(RANK_TITLES.length - 1, Math.max(0, Math.floor((level - 1) / 1)));
  return RANK_TITLES[idx];
}

export function loadCareerProfile(): CareerProfile {
  try {
    const raw = window.localStorage.getItem(CAREER_STORAGE_KEY);
    if (!raw) return structuredClone(DEFAULT_CAREER);
    const parsed = JSON.parse(raw) as Partial<CareerProfile>;
    const base = structuredClone(DEFAULT_CAREER);
    const country = (parsed.country ?? base.country) as TeamId;
    const name = parsed.name ?? base.name;
    const fallbackWorld = createInitialCareerWorld(country, name);
    const parsedWorld = parsed.world;
    return {
      ...base,
      ...parsed,
      attributes: {
        ...base.attributes,
        ...(parsed.attributes || {}),
      },
      cup: {
        ...base.cup,
        ...(parsed.cup || {}),
      },
      world:
        parsedWorld && Array.isArray(parsedWorld.fixtures) && parsedWorld.fixtures.length > 0
          ? {
              ...fallbackWorld,
              ...parsedWorld,
              tierTrophies: { ...fallbackWorld.tierTrophies, ...(parsedWorld.tierTrophies || {}) },
              tierStats: { ...fallbackWorld.tierStats, ...(parsedWorld.tierStats || {}) },
              news: Array.isArray(parsedWorld.news) ? parsedWorld.news : fallbackWorld.news,
              socialPosts: Array.isArray(parsedWorld.socialPosts) && parsedWorld.socialPosts.length > 0
                ? parsedWorld.socialPosts
                : fallbackWorld.socialPosts,
              standings: Array.isArray(parsedWorld.standings) && parsedWorld.standings.length > 0
                ? parsedWorld.standings
                : fallbackWorld.standings,
            }
          : fallbackWorld,
      matchHistory: Array.isArray(parsed.matchHistory) ? parsed.matchHistory : [],
      unlockedAchievements: Array.isArray(parsed.unlockedAchievements) ? parsed.unlockedAchievements : [],
    };
  } catch {
    return structuredClone(DEFAULT_CAREER);
  }
}

export function saveCareerProfile(profile: CareerProfile): void {
  try {
    window.localStorage.setItem(CAREER_STORAGE_KEY, JSON.stringify(profile));
  } catch {
    // Ignore storage quota errors
  }
}

export function createCareerRosterPlayer(profile: CareerProfile): RosterPlayer {
  const toRating = (lvl: number) => Math.min(99, 64 + lvl * 3.5);
  return {
    id: 'career-player',
    name: profile.name.trim() || 'Player',
    jersey: profile.jersey || 7,
    role: profile.role,
    hand: profile.hand,
    bowlingStyle: profile.bowlingStyle,
    isCareerPlayer: true,
    ratings: {
      timing: Math.round(toRating(profile.attributes.timing)),
      power: Math.round(toRating(profile.attributes.power)),
      speed: Math.round(toRating(profile.attributes.speed)),
      bowling: Math.round(toRating(profile.attributes.bowling)),
      fielding: Math.round(toRating((profile.attributes.speed + profile.attributes.control) * 0.5)),
      composure: Math.round(toRating(profile.attributes.composure)),
    },
  };
}

export function buildCupOpponents(playerTeam: TeamId): TeamId[] {
  const others = TEAM_ORDER.filter((t) => t !== playerTeam);
  // Deterministic shuffle with variety
  const shuffled = [...others].sort(() => Math.random() - 0.5);
  return shuffled.slice(0, 4);
}

export function upgradeAttribute(
  profile: CareerProfile,
  key: keyof CareerAttributes
): CareerProfile {
  if (profile.skillPoints <= 0) return profile;
  if (profile.attributes[key] >= 10) return profile;
  const next: CareerProfile = {
    ...profile,
    skillPoints: profile.skillPoints - 1,
    attributes: {
      ...profile.attributes,
      [key]: profile.attributes[key] + 1,
    },
  };
  saveCareerProfile(next);
  return next;
}

export function getBattingAverage(p: CareerProfile): string {
  const outs = Math.max(0, p.inningsBatted - p.notOuts);
  if (p.inningsBatted === 0) return '0.0';
  if (outs === 0) return p.totalRuns.toFixed(1);
  return (p.totalRuns / outs).toFixed(1);
}

export function getCareerStrikeRate(p: CareerProfile): string {
  if (p.totalBallsFaced <= 0) return '0';
  return Math.round((p.totalRuns / p.totalBallsFaced) * 100).toString();
}

export function getBowlingEconomy(p: CareerProfile): string {
  if (p.ballsBowled <= 0) return '0.00';
  return ((p.runsConceded / p.ballsBowled) * 6).toFixed(2);
}

export function getBestBowlingText(p: CareerProfile): string {
  if (p.bestBowlingWkts === 0 && p.ballsBowled === 0) return '0/0';
  return `${p.bestBowlingWkts}/${p.bestBowlingRuns}`;
}

export function computeAchievements(p: CareerProfile): AchievementItem[] {
  const tierIdx = ['CLUB', 'DOMESTIC', 'FRANCHISE', 'INTERNATIONAL'].indexOf(p.world?.tier ?? 'CLUB');
  return [
    { id: 'first_match', title: 'Club Debut', desc: 'Play your first career match', unlocked: p.matchesPlayed >= 1, progress: Math.min(p.matchesPlayed, 1), target: 1 },
    { id: 'first_win', title: 'Match Winner', desc: 'Win a match', unlocked: p.matchesWon >= 1, progress: Math.min(p.matchesWon, 1), target: 1 },
    { id: 'dom_callup', title: 'Domestic Pro', desc: 'Earn Domestic League selection', unlocked: tierIdx >= 1, progress: Math.min(tierIdx, 1), target: 1 },
    { id: 'fran_star', title: 'T20 Franchise Star', desc: 'Sign a Global T20 contract', unlocked: tierIdx >= 2, progress: Math.min(tierIdx >= 2 ? 1 : 0, 1), target: 1 },
    { id: 'intl_debut', title: 'National Cap', desc: 'Earn International Debut call-up', unlocked: Boolean(p.world?.internationalDebutDone) || tierIdx >= 3, progress: p.world?.internationalDebutDone || tierIdx >= 3 ? 1 : 0, target: 1 },
    { id: 'runs_100', title: 'Century Club', desc: 'Score 100 career runs', unlocked: p.totalRuns >= 100, progress: Math.min(p.totalRuns, 100), target: 100 },
    { id: 'runs_250', title: 'Consistent Bat', desc: 'Score 250 career runs', unlocked: p.totalRuns >= 250, progress: Math.min(p.totalRuns, 250), target: 250 },
    { id: 'runs_500', title: 'Run Machine', desc: 'Score 500 career runs', unlocked: p.totalRuns >= 500, progress: Math.min(p.totalRuns, 500), target: 500 },
    { id: 'sixes_10', title: 'Maximum Hitter', desc: 'Hit 10 career sixes', unlocked: p.sixes >= 10, progress: Math.min(p.sixes, 10), target: 10 },
    { id: 'sixes_30', title: 'Roof Clearer', desc: 'Hit 30 career sixes', unlocked: p.sixes >= 30, progress: Math.min(p.sixes, 30), target: 30 },
    { id: 'fours_20', title: 'Gap Finder', desc: 'Hit 20 career fours', unlocked: p.fours >= 20, progress: Math.min(p.fours, 20), target: 20 },
    { id: 'thirty_hs', title: 'Impact Knock', desc: 'Score 30+ in one innings', unlocked: p.highScore >= 30, progress: Math.min(p.highScore, 30), target: 30 },
    { id: 'fifty_hs', title: 'Half Century', desc: 'Score 50+ in one innings', unlocked: p.highScore >= 50, progress: Math.min(p.highScore, 50), target: 50 },
    { id: 'streak_3', title: 'Hot Streak', desc: 'Win 3 matches in a row', unlocked: p.bestStreak >= 3, progress: Math.min(p.bestStreak, 3), target: 3 },
    { id: 'club_champ', title: 'Club Champion', desc: 'Win the Club Championship trophy', unlocked: (p.world?.tierTrophies?.CLUB ?? 0) >= 1, progress: Math.min(p.world?.tierTrophies?.CLUB ?? 0, 1), target: 1 },
    { id: 'cup_champ', title: 'World Legend', desc: 'Lift an International / Cup Trophy', unlocked: p.cup.cupsWon >= 1 || (p.world?.tierTrophies?.INTERNATIONAL ?? 0) >= 1, progress: Math.min(p.cup.cupsWon + (p.world?.tierTrophies?.INTERNATIONAL ?? 0), 1), target: 1 },
  ];
}

export function applyMatchToCareer(
  current: CareerProfile,
  log: Omit<CareerMatchLog, 'id' | 'date'>,
  extraStats: {
    runsConceded: number;
    ballsBowled: number;
    potm: boolean;
    cupWonStage?: boolean;
  }
): { profile: CareerProfile; oldLevel: number; newLevel: number; skillPointsGained: number; newAchievements: string[] } {
  const next: CareerProfile = structuredClone(current);
  const oldLevel = next.level;

  next.matchesPlayed += 1;
  next.inningsBatted += 1;
  if (log.playerNotOut) next.notOuts += 1;

  if (log.result === 'WIN') {
    next.matchesWon += 1;
    next.currentStreak += 1;
    if (next.currentStreak > next.bestStreak) next.bestStreak = next.currentStreak;
  } else if (log.result === 'LOSS') {
    next.matchesLost += 1;
    next.currentStreak = 0;
  } else if (log.result === 'TIE') {
    next.matchesTied += 1;
  }

  next.totalRuns += log.playerRuns;
  next.totalBallsFaced += log.playerBalls;
  next.fours += log.playerFours;
  next.sixes += log.playerSixes;
  if (log.playerRuns === 0 && !log.playerNotOut) next.ducks += 1;
  if (log.playerRuns >= 100) next.hundreds += 1;
  else if (log.playerRuns >= 50) next.fifties += 1;
  else if (log.playerRuns >= 30) next.thirties += 1;

  if (log.playerRuns > next.highScore || (log.playerRuns === next.highScore && log.playerNotOut && !next.highScoreNotOut)) {
    next.highScore = log.playerRuns;
    next.highScoreNotOut = log.playerNotOut;
  }
  if (log.mode === 'ENDLESS' && log.playerRuns > next.bestEndless) {
    next.bestEndless = log.playerRuns;
  }

  // Bowling
  next.ballsBowled += extraStats.ballsBowled;
  next.runsConceded += extraStats.runsConceded;
  next.wicketsTaken += log.playerWickets;
  if (log.playerWickets >= 5) next.fiveFors += 1;
  else if (log.playerWickets >= 3) next.threeFors += 1;

  if (
    log.playerWickets > next.bestBowlingWkts ||
    (log.playerWickets === next.bestBowlingWkts &&
      log.playerWickets > 0 &&
      extraStats.runsConceded < next.bestBowlingRuns)
  ) {
    next.bestBowlingWkts = log.playerWickets;
    next.bestBowlingRuns = extraStats.runsConceded;
  }

  if (extraStats.potm) next.potmAwards += 1;

  // XP & Level-Up progression
  next.xp += log.xpEarned;
  let spGained = 0;
  while (next.xp >= xpForNextLevel(next.level)) {
    next.xp -= xpForNextLevel(next.level);
    next.level += 1;
    next.skillPoints += 1;
    spGained += 1;
  }

  // Cup progression
  if (log.mode === 'CUP' && extraStats.cupWonStage) {
    next.cup.wins += 1;
    next.cup.stage += 1;
    if (next.cup.stage >= 4) {
      next.cup.cupsWon += 1;
      next.cup.active = false;
      next.skillPoints += 2;
      spGained += 2;
    }
  } else if (log.mode === 'CUP' && log.result === 'LOSS') {
    next.cup.active = false;
    next.cup.stage = 0;
  }

  // Check newly unlocked achievements
  const prevSet = new Set(current.unlockedAchievements);
  const items = computeAchievements(next);
  const newAchievements: string[] = [];
  for (const a of items) {
    if (a.unlocked && !prevSet.has(a.id)) {
      newAchievements.push(a.title);
      next.unlockedAchievements.push(a.id);
      next.xp += 45; // bonus XP per trophy!
    }
  }

  // Re-check level after bonus trophy XP
  while (next.xp >= xpForNextLevel(next.level)) {
    next.xp -= xpForNextLevel(next.level);
    next.level += 1;
    next.skillPoints += 1;
    spGained += 1;
  }

  // Push match history (keep latest 25 matches)
  const record: CareerMatchLog = {
    ...log,
    id: `${Date.now()}-${Math.floor(Math.random() * 999)}`,
    date: new Date().toLocaleDateString('en-GB', { day: '2-digit', month: 'short' }),
  };
  next.matchHistory = [record, ...next.matchHistory].slice(0, 25);

  saveCareerProfile(next);
  return {
    profile: next,
    oldLevel,
    newLevel: next.level,
    skillPointsGained: spGained,
    newAchievements,
  };
}
