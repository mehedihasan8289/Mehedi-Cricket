import { TEAMS } from './constants';
import type {
  BattingHand,
  BowlingStyle,
  CareerClubTeam,
  CareerFixture,
  CareerNewsItem,
  CareerProfile,
  CareerStandingRow,
  CareerTier,
  CareerWorldState,
  MatchWeather,
  PitchCondition,
  PlayerRole,
  RosterPlayer,
  SocialPost,
  TeamId,
  TierStatsSplit,
} from './types';

export const TIER_ORDER: CareerTier[] = ['CLUB', 'DOMESTIC', 'FRANCHISE', 'INTERNATIONAL'];

export const SOCIAL_IMG = {
  stadium: '/src/assets/images/social_stadium_night_1798280374670.jpg',
  coverdrive: '/src/assets/images/social_batter_coverdrive_1798280373486.jpg',
  trophy: '/src/assets/images/social_trophy_win_1798280370643.jpg',
  jersey: '/src/assets/images/social_national_jersey_1798280373704.jpg',
  bowler: '/src/assets/images/social_bowler_action_1798280390749.jpg',
  tvStudio: '/src/assets/images/social_tv_studio_1798280389636.jpg',
};

export const SPONSOR_BY_TIER: Record<CareerTier, string[]> = {
  CLUB: ['Local Sportz Gear', 'City Bank Youth', 'WillowCraft Academy'],
  DOMESTIC: ['PrimeEnergy Drink', 'Apex Cricket Willow', 'Metro Telecom'],
  FRANCHISE: ['SkyPulse Broadcast', 'GlobalAir Airlines', 'Titanium Watches'],
  INTERNATIONAL: ['Crown Heritage Sports', 'Emirates World Fly', 'Omega Chrono Pro'],
};

export const TIER_META: Record<
  CareerTier,
  {
    label: string;
    shortLabel: string;
    leagueName: string;
    description: string;
    badgeColor: string;
    overs: number;
    wickets: number;
    defaultWeather: MatchWeather;
    nextTier: CareerTier | null;
    repTarget: number;
    baseSalaryK: number;
  }
> = {
  CLUB: {
    label: 'Club Cricket',
    shortLabel: 'CLUB',
    leagueName: 'Metro Club Championship',
    description: 'Prove yourself in local club matches to earn a Domestic contract.',
    badgeColor: '#22C55E',
    overs: 2,
    wickets: 5,
    defaultWeather: 'DAY',
    nextTier: 'DOMESTIC',
    repTarget: 100,
    baseSalaryK: 15,
  },
  DOMESTIC: {
    label: 'Domestic League',
    shortLabel: 'DOMESTIC',
    leagueName: 'National Premier Cup',
    description: 'Dominate first-class rivals and attract Global T20 franchise scouts.',
    badgeColor: '#38BDF8',
    overs: 2,
    wickets: 6,
    defaultWeather: 'GOLDEN',
    nextTier: 'FRANCHISE',
    repTarget: 100,
    baseSalaryK: 95,
  },
  FRANCHISE: {
    label: 'Global T20 League',
    shortLabel: 'FRANCHISE',
    leagueName: 'World T20 Super League',
    description: 'Light up packed floodlit arenas to win your National Cap debut!',
    badgeColor: '#A855F7',
    overs: 3,
    wickets: 6,
    defaultWeather: 'NIGHT',
    nextTier: 'INTERNATIONAL',
    repTarget: 100,
    baseSalaryK: 420,
  },
  INTERNATIONAL: {
    label: 'International',
    shortLabel: 'INTL',
    leagueName: 'ICC World Championship',
    description: 'Represent your nation against the world’s top Test-playing teams.',
    badgeColor: '#F59E0B',
    overs: 3,
    wickets: 7,
    defaultWeather: 'NIGHT',
    nextTier: null,
    repTarget: 100,
    baseSalaryK: 1200,
  },
};

const FIRST_NAMES = [
  'A.', 'R.', 'M.', 'S.', 'K.', 'T.', 'N.', 'D.', 'J.', 'Z.', 'H.', 'F.', 'B.', 'L.', 'C.', 'V.',
];

const LAST_NAMES_BY_REGION: Record<TeamId, string[]> = {
  BAN: ['Rahman', 'Islam', 'Ahmed', 'Hossain', 'Hasan', 'Sarkar', 'Karim', 'Chowdhury', 'Molla', 'Khan', 'Roy', 'Alam'],
  IND: ['Sharma', 'Verma', 'Patel', 'Reddy', 'Nair', 'Singh', 'Gill', 'Iyer', 'Yadav', 'Kulkarni', 'Joshi', 'Rao'],
  PAK: ['Ali', 'Afridi', 'Babar', 'Zaman', 'Rizwan', 'Malik', 'Akram', 'Saeed', 'Nawaz', 'Rauf', 'Farooq', 'Tariq'],
  AUS: ['Smith', 'Marsh', 'Warner', 'Maxwell', 'Head', 'Starc', 'Cummins', 'Green', 'Inglis', 'Carey', 'Ellis', 'Short'],
  ENG: ['Root', 'Stokes', 'Buttler', 'Brook', 'Bairstow', 'Livingstone', 'Archer', 'Wood', 'Salt', 'Curran', 'Duckett', 'Rashid'],
  SA: ['Markram', 'Miller', 'Klaasen', 'de Kock', 'Rabada', 'Nortje', 'Jansen', 'Bavuma', 'Stubbs', 'Maharaj', 'Coetzee', 'Ngidi'],
};

function makeGeneratedRoster(
  prefix: string,
  country: TeamId,
  minRating: number,
  maxRating: number,
  seed: number
): RosterPlayer[] {
  const names = LAST_NAMES_BY_REGION[country];
  const roles: PlayerRole[] = [
    'BATTER', 'BATTER', 'BATTER', 'ALL_ROUNDER', 'WK',
    'ALL_ROUNDER', 'BATTER', 'FAST_BOWLER', 'FAST_BOWLER', 'SPIN_BOWLER', 'FAST_BOWLER',
  ];
  const bowlStyles: BowlingStyle[] = ['RIGHT_FAST', 'LEFT_FAST', 'RIGHT_MED', 'OFF_SPIN', 'LEG_SPIN', 'LEFT_SPIN'];

  return roles.map((role, idx) => {
    const h = (seed * 31 + idx * 17) % 97;
    const fn = FIRST_NAMES[(seed + idx * 3) % FIRST_NAMES.length];
    const ln = names[(seed * 2 + idx) % names.length];
    const span = maxRating - minRating;
    const base = minRating + (h % Math.max(1, span));
    const isBowler = role === 'FAST_BOWLER' || role === 'SPIN_BOWLER';
    const hand: BattingHand = (seed + idx) % 4 === 0 ? 'LHB' : 'RHB';
    const bowlingStyle: BowlingStyle =
      role === 'SPIN_BOWLER'
        ? idx % 2 === 0
          ? 'OFF_SPIN'
          : 'LEG_SPIN'
        : bowlStyles[(seed + idx) % 3];

    return {
      id: `${prefix}-p-${idx}`,
      name: `${fn} ${ln}`,
      jersey: ((seed * 7 + idx * 11) % 98) + 1,
      role,
      hand,
      bowlingStyle,
      ratings: {
        timing: Math.min(98, Math.max(46, base + (isBowler ? -12 : 4))),
        power: Math.min(98, Math.max(46, base + (isBowler ? -10 : 3))),
        speed: Math.min(96, Math.max(52, base + 1)),
        bowling: Math.min(98, Math.max(46, base + (isBowler ? 8 : -16))),
        fielding: Math.min(96, Math.max(50, base)),
        composure: Math.min(97, Math.max(48, base)),
      },
    };
  });
}

export const CAREER_WORLD_TEAMS: CareerClubTeam[] = [
  // TIER 1: CLUB CRICKET (6 authentic clubs)
  {
    id: 'club-mirpur', name: 'Mirpur Tigers CC', shortName: 'MTC', tier: 'CLUB', country: 'BAN',
    primary: '#047857', secondary: '#F59E0B', accent: '#A7F3D0', helmet: '#064E3B',
    stadiumName: 'Mirpur Practice Oval', strength: 60,
    roster: makeGeneratedRoster('club-mirpur', 'BAN', 54, 66, 1),
  },
  {
    id: 'club-dhanmondi', name: 'Dhanmondi CC', shortName: 'DCC', tier: 'CLUB', country: 'BAN',
    primary: '#0369A1', secondary: '#FDE047', accent: '#BAE6FD', helmet: '#0C4A6E',
    stadiumName: 'Dhanmondi Lake Ground', strength: 58,
    roster: makeGeneratedRoster('club-dhanmondi', 'BAN', 52, 65, 2),
  },
  {
    id: 'club-gulshan', name: 'Gulshan Warriors', shortName: 'GW', tier: 'CLUB', country: 'BAN',
    primary: '#7C2D12', secondary: '#FB923C', accent: '#FED7AA', helmet: '#431407',
    stadiumName: 'Gulshan Youth Park', strength: 59,
    roster: makeGeneratedRoster('club-gulshan', 'BAN', 53, 65, 3),
  },
  {
    id: 'club-ctg', name: 'Chattogram Strikers', shortName: 'CTS', tier: 'CLUB', country: 'BAN',
    primary: '#1E3A8A', secondary: '#38BDF8', accent: '#BFDBFE', helmet: '#172554',
    stadiumName: 'Port City Turf', strength: 61,
    roster: makeGeneratedRoster('club-ctg', 'BAN', 55, 67, 4),
  },
  {
    id: 'club-sylhet', name: 'Sylhet Tea Rovers', shortName: 'STR', tier: 'CLUB', country: 'BAN',
    primary: '#3F6212', secondary: '#A3E635', accent: '#ECFCCB', helmet: '#1A2E05',
    stadiumName: 'Green Valley Ground', strength: 57,
    roster: makeGeneratedRoster('club-sylhet', 'BAN', 52, 64, 5),
  },
  {
    id: 'club-rajshahi', name: 'Rajshahi Lions', shortName: 'RJL', tier: 'CLUB', country: 'BAN',
    primary: '#991B1B', secondary: '#FBBF24', accent: '#FECACA', helmet: '#450A0A',
    stadiumName: 'Padma Riverside Oval', strength: 60,
    roster: makeGeneratedRoster('club-rajshahi', 'BAN', 54, 66, 6),
  },

  // TIER 2: DOMESTIC PREMIER LEAGUE
  {
    id: 'dom-dhaka', name: 'Dhaka Dynamites', shortName: 'DHD', tier: 'DOMESTIC', country: 'BAN',
    primary: '#065F46', secondary: '#EF4444', accent: '#6EE7B7', helmet: '#022C22',
    stadiumName: 'Sher-e-Bangla Arena', strength: 72,
    roster: makeGeneratedRoster('dom-dhaka', 'BAN', 66, 77, 11),
  },
  {
    id: 'dom-mumbai', name: 'Mumbai Royals', shortName: 'MMR', tier: 'DOMESTIC', country: 'IND',
    primary: '#1D4ED8', secondary: '#F59E0B', accent: '#93C5FD', helmet: '#1E3A8A',
    stadiumName: 'Marine Drive Ground', strength: 74,
    roster: makeGeneratedRoster('dom-mumbai', 'IND', 68, 79, 12),
  },
  {
    id: 'dom-lahore', name: 'Lahore Falcons', shortName: 'LHF', tier: 'DOMESTIC', country: 'PAK',
    primary: '#15803D', secondary: '#FACC15', accent: '#86EFAC', helmet: '#14532D',
    stadiumName: 'Gaddafi Dome', strength: 73,
    roster: makeGeneratedRoster('dom-lahore', 'PAK', 67, 78, 13),
  },
  {
    id: 'dom-melb', name: 'Melbourne Stars', shortName: 'MLS', tier: 'DOMESTIC', country: 'AUS',
    primary: '#16A34A', secondary: '#0F172A', accent: '#BBF7D0', helmet: '#14532D',
    stadiumName: 'Yarra Park Oval', strength: 74,
    roster: makeGeneratedRoster('dom-melb', 'AUS', 68, 79, 14),
  },
  {
    id: 'dom-london', name: 'London Spirit', shortName: 'LDS', tier: 'DOMESTIC', country: 'ENG',
    primary: '#1E293B', secondary: '#38BDF8', accent: '#CBD5E1', helmet: '#0F172A',
    stadiumName: 'Thames Pavilion', strength: 73,
    roster: makeGeneratedRoster('dom-london', 'ENG', 67, 78, 15),
  },
  {
    id: 'dom-cape', name: 'Cape Town Blitz', shortName: 'CTB', tier: 'DOMESTIC', country: 'SA',
    primary: '#0F766E', secondary: '#FB923C', accent: '#99F6E4', helmet: '#134E4A',
    stadiumName: 'Table Bay Stadium', strength: 72,
    roster: makeGeneratedRoster('dom-cape', 'SA', 66, 77, 16),
  },

  // TIER 3: GLOBAL T20 SUPER LEAGUE (FRANCHISE)
  {
    id: 'fran-dhaka', name: 'Dhaka Gladiators', shortName: 'DHG', tier: 'FRANCHISE', country: 'BAN',
    primary: '#4C1D95', secondary: '#F59E0B', accent: '#DDD6FE', helmet: '#2E1065',
    stadiumName: 'Dhaka Super Dome', strength: 82,
    roster: makeGeneratedRoster('fran-dhaka', 'BAN', 75, 86, 21),
  },
  {
    id: 'fran-blr', name: 'Bengaluru Titans', shortName: 'BLT', tier: 'FRANCHISE', country: 'IND',
    primary: '#B91C1C', secondary: '#FACC15', accent: '#FCA5A5', helmet: '#450A0A',
    stadiumName: 'Garden City Arena', strength: 84,
    roster: makeGeneratedRoster('fran-blr', 'IND', 77, 88, 22),
  },
  {
    id: 'fran-karachi', name: 'Karachi Kings XI', shortName: 'KKX', tier: 'FRANCHISE', country: 'PAK',
    primary: '#1E40AF', secondary: '#EF4444', accent: '#93C5FD', helmet: '#172554',
    stadiumName: 'Arabian Sea Colosseum', strength: 82,
    roster: makeGeneratedRoster('fran-karachi', 'PAK', 75, 86, 23),
  },
  {
    id: 'fran-sydney', name: 'Sydney Sixers Pro', shortName: 'SSP', tier: 'FRANCHISE', country: 'AUS',
    primary: '#BE185D', secondary: '#F472B6', accent: '#FBCFE8', helmet: '#831843',
    stadiumName: 'Harbour Lights Arena', strength: 84,
    roster: makeGeneratedRoster('fran-sydney', 'AUS', 77, 88, 24),
  },
  {
    id: 'fran-birm', name: 'Birmingham Bears', shortName: 'BRB', tier: 'FRANCHISE', country: 'ENG',
    primary: '#0F172A', secondary: '#FACC15', accent: '#E2E8F0', helmet: '#020617',
    stadiumName: 'Midlands Floodlit Park', strength: 83,
    roster: makeGeneratedRoster('fran-birm', 'ENG', 76, 87, 25),
  },
  {
    id: 'club-khulna', name: 'Khulna Blazers', shortName: 'KHB', tier: 'CLUB', country: 'BAN',
    primary: '#0F766E', secondary: '#FACC15', accent: '#99F6E4', helmet: '#134E4A',
    stadiumName: 'Sundarbans Oval', strength: 59,
    roster: makeGeneratedRoster('club-khulna', 'BAN', 54, 66, 7),
  },
  {
    id: 'club-barishal', name: 'Barishal Mariners', shortName: 'BSM', tier: 'CLUB', country: 'BAN',
    primary: '#1E40AF', secondary: '#60A5FA', accent: '#DBEAFE', helmet: '#172554',
    stadiumName: 'Riverbank Turf', strength: 58,
    roster: makeGeneratedRoster('club-barishal', 'BAN', 53, 65, 8),
  },
  {
    id: 'dom-chennai', name: 'Chennai Chargers', shortName: 'CNC', tier: 'DOMESTIC', country: 'IND',
    primary: '#CA8A04', secondary: '#1E3A8A', accent: '#FEF08A', helmet: '#713F12',
    stadiumName: 'Marina Bay Oval', strength: 75,
    roster: makeGeneratedRoster('dom-chennai', 'IND', 68, 80, 17),
  },
  {
    id: 'dom-karachi', name: 'Karachi Breeze', shortName: 'KRB', tier: 'DOMESTIC', country: 'PAK',
    primary: '#0284C7', secondary: '#22C55E', accent: '#BAE6FD', helmet: '#0C4A6E',
    stadiumName: 'Harbour Ground', strength: 73,
    roster: makeGeneratedRoster('dom-karachi', 'PAK', 67, 78, 18),
  },
  {
    id: 'fran-joburg', name: 'Joburg Super Kings', shortName: 'JSK', tier: 'FRANCHISE', country: 'SA',
    primary: '#CA8A04', secondary: '#0F172A', accent: '#FEF08A', helmet: '#713F12',
    stadiumName: 'Highveld Super Arena', strength: 83,
    roster: makeGeneratedRoster('fran-joburg', 'SA', 76, 87, 26),
  },
  {
    id: 'fran-dubai', name: 'Dubai Capitals', shortName: 'DBC', tier: 'FRANCHISE', country: 'PAK',
    primary: '#0F172A', secondary: '#EF4444', accent: '#FCA5A5', helmet: '#020617',
    stadiumName: 'Desert Dome Stadium', strength: 84,
    roster: makeGeneratedRoster('fran-dubai', 'PAK', 77, 88, 27),
  },
  {
    id: 'fran-auckland', name: 'Auckland Storm', shortName: 'AKS', tier: 'FRANCHISE', country: 'AUS',
    primary: '#1E3A8A', secondary: '#38BDF8', accent: '#BFDBFE', helmet: '#172554',
    stadiumName: 'Southern Cross Arena', strength: 83,
    roster: makeGeneratedRoster('fran-auckland', 'AUS', 76, 87, 28),
  },

  // TIER 4: INTERNATIONAL WORLD CRICKET (pulled from real TEAMS)
  ...(['BAN', 'IND', 'PAK', 'AUS', 'ENG', 'SA'] as TeamId[]).map((tid) => ({
    id: `intl-${tid}`,
    name: TEAMS[tid].name,
    shortName: TEAMS[tid].shortName,
    tier: 'INTERNATIONAL' as CareerTier,
    country: tid,
    primary: TEAMS[tid].primary,
    secondary: TEAMS[tid].secondary,
    accent: TEAMS[tid].accent,
    helmet: TEAMS[tid].helmet,
    stadiumName: TEAMS[tid].stadiumName,
    strength: 90,
    roster: TEAMS[tid].roster.map((r) => ({ ...r, ratings: { ...r.ratings } })),
  })),
];

export function getTeamsForTier(tier: CareerTier): CareerClubTeam[] {
  return CAREER_WORLD_TEAMS.filter((t) => t.tier === tier);
}

export function getWorldTeamById(id: string): CareerClubTeam {
  return CAREER_WORLD_TEAMS.find((t) => t.id === id) ?? CAREER_WORLD_TEAMS[0];
}

export function getDefaultPlayerTeamForTier(tier: CareerTier, country: TeamId): CareerClubTeam {
  const tierTeams = getTeamsForTier(tier);
  return tierTeams.find((t) => t.country === country) ?? tierTeams[0];
}

const PITCH_TYPES: PitchCondition[] = ['FLAT', 'GREEN', 'SPIN', 'BOUNCY'];
const WEATHERS_BY_TIER: Record<CareerTier, MatchWeather[]> = {
  CLUB: ['DAY', 'DAY', 'GOLDEN', 'DAY', 'GOLDEN'],
  DOMESTIC: ['GOLDEN', 'DAY', 'NIGHT', 'GOLDEN', 'NIGHT'],
  FRANCHISE: ['NIGHT', 'GOLDEN', 'NIGHT', 'NIGHT', 'NIGHT'],
  INTERNATIONAL: ['NIGHT', 'GOLDEN', 'DAY', 'NIGHT', 'NIGHT'],
};

export function generateSeasonSchedule(
  tier: CareerTier,
  season: number,
  playerTeam: CareerClubTeam
): { fixtures: CareerFixture[]; standings: CareerStandingRow[] } {
  const pool = getTeamsForTier(tier);
  const opponents = pool.filter((t) => t.id !== playerTeam.id);
  const shuffled = [...opponents].sort(() => Math.random() - 0.5);
  const meta = TIER_META[tier];
  const weatherList = WEATHERS_BY_TIER[tier];

  const fixtures: CareerFixture[] = shuffled.slice(0, 5).map((opp, idx) => ({
    id: `${tier}-s${season}-r${idx + 1}`,
    season,
    round: idx + 1,
    isFinal: false,
    tier,
    opponentId: opp.id,
    opponentName: opp.name,
    opponentShort: opp.shortName,
    stadiumName: idx % 2 === 0 ? playerTeam.stadiumName : opp.stadiumName,
    overs: meta.overs,
    wickets: meta.wickets,
    weather: weatherList[idx % weatherList.length],
    pitch: PITCH_TYPES[(season + idx) % PITCH_TYPES.length],
    played: false,
  }));

  // Round 6: Tier Grand Final
  const finalOpp = shuffled[0] ?? opponents[0];
  fixtures.push({
    id: `${tier}-s${season}-final`,
    season,
    round: 6,
    isFinal: true,
    tier,
    opponentId: finalOpp.id,
    opponentName: finalOpp.name,
    opponentShort: finalOpp.shortName,
    stadiumName: tier === 'INTERNATIONAL' ? 'Lord’s Grand Colosseum' : `${playerTeam.stadiumName}`,
    overs: meta.overs + (tier === 'CLUB' ? 0 : 1),
    wickets: meta.wickets,
    weather: tier === 'CLUB' ? 'GOLDEN' : 'NIGHT',
    pitch: 'FLAT',
    played: false,
  });

  const standings: CareerStandingRow[] = pool.map((t) => ({
    teamId: t.id,
    name: t.name,
    shortName: t.shortName,
    played: 0,
    won: 0,
    lost: 0,
    points: 0,
    nrr: 0,
    isPlayerTeam: t.id === playerTeam.id,
  }));

  return { fixtures, standings };
}

function emptySplit(): TierStatsSplit {
  return { matches: 0, runs: 0, balls: 0, fours: 0, sixes: 0, highScore: 0, wins: 0 };
}

export function createInitialCareerWorld(
  country: TeamId,
  playerName: string,
  startTier: CareerTier = 'CLUB',
  difficulty: 'ROOKIE' | 'PRO' | 'LEGEND' = 'PRO'
): CareerWorldState {
  const startTeam = getDefaultPlayerTeamForTier(startTier, country);
  const { fixtures, standings } = generateSeasonSchedule(startTier, 1, startTeam);
  const today = new Date().toLocaleDateString('en-GB', { day: '2-digit', month: 'short' });
  const tierIdx = TIER_ORDER.indexOf(startTier);
  const startFollowers = startTier === 'INTERNATIONAL' ? 85000 : startTier === 'FRANCHISE' ? 24000 : startTier === 'DOMESTIC' ? 6800 : 1240;
  const startRank = startTier === 'INTERNATIONAL' ? 42 : startTier === 'FRANCHISE' ? 95 : startTier === 'DOMESTIC' ? 168 : 245;

  return {
    age: startTier === 'CLUB' ? 18 : startTier === 'DOMESTIC' ? 20 : startTier === 'FRANCHISE' ? 22 : 24,
    season: 1,
    tier: startTier,
    reputation: 0,
    form: 70,
    marketValue: TIER_META[startTier].baseSalaryK,
    currentTeamId: startTeam.id,
    currentTeamName: startTeam.name,
    currentTeamShort: startTeam.shortName,
    currentTeamPrimary: startTeam.primary,
    currentTeamSecondary: startTeam.secondary,
    internationalDebutDone: startTier === 'INTERNATIONAL',
    sponsorName: SPONSOR_BY_TIER[startTier][0],
    contractYears: 2,
    followers: startFollowers,
    worldRanking: startRank,
    careerAwards: [],
    difficulty,
    tierTrophies: { CLUB: 0, DOMESTIC: 0, FRANCHISE: 0, INTERNATIONAL: 0 },
    tierStats: {
      CLUB: emptySplit(),
      DOMESTIC: emptySplit(),
      FRANCHISE: emptySplit(),
      INTERNATIONAL: emptySplit(),
    },
    fixtures,
    currentFixtureIndex: 0,
    standings,
    pendingPromotion: null,
    news: [
      {
        id: 'welcome-club',
        date: today,
        category: 'CONTRACT',
        headline: `${startTeam.name} Sign ${tierIdx >= 2 ? 'Star' : 'Rookie'} ${playerName}`,
        body: `Your cricket journey starts in the ${TIER_META[startTier].leagueName}. Perform strongly to climb rankings, unlock sponsors, and lift world trophies!`,
        imageUrl: startTier === 'INTERNATIONAL' ? SOCIAL_IMG.jersey : SOCIAL_IMG.stadium,
      },
      {
        id: 'tv-preview',
        date: today,
        category: 'SEASON',
        headline: `TV Studio Preview: Season 1 Kickoff`,
        body: `Analysts breakdown ${startTeam.name}'s lineup, pitch conditions, and ${playerName}'s debut expectations ahead of Round 1.`,
        imageUrl: SOCIAL_IMG.tvStudio,
      },
    ],
    socialPosts: [
      {
        id: 'fb-welcome',
        platform: 'FACEBOOK',
        author: `${startTeam.name} Official`,
        handle: startTeam.shortName.toLowerCase(),
        verified: true,
        avatarColor: startTeam.primary,
        date: today,
        content: `Welcome to the family, ${playerName}! Our exciting signing joins the squad for Season 1 of the ${TIER_META[startTier].leagueName}. Drop a reaction to wish them a smashing debut!`,
        likes: 412 + tierIdx * 850,
        comments: 68 + tierIdx * 120,
        tag: 'NEW SIGNING',
        imageUrl: startTier === 'INTERNATIONAL' ? SOCIAL_IMG.jersey : SOCIAL_IMG.stadium,
      },
      {
        id: 'tw-welcome',
        platform: 'TWITTER',
        author: 'CricketInsider26',
        handle: '@CricketInsider26',
        verified: true,
        avatarColor: '#0284C7',
        date: today,
        content: `Hearing big buzz around ${playerName} joining ${startTeam.name} this season. Broadcast analysts & scouts are tracking their timing ahead of the opener! #PitchKings #RisingStar`,
        likes: 894 + tierIdx * 1200,
        comments: 112 + tierIdx * 180,
        reposts: 204 + tierIdx * 340,
        tag: 'TV BUZZ',
        imageUrl: SOCIAL_IMG.tvStudio,
      },
    ],
  };
}

export function getActiveFixture(world: CareerWorldState): CareerFixture {
  return world.fixtures[world.currentFixtureIndex] ?? world.fixtures[world.fixtures.length - 1];
}

export function applyCareerFixtureOutcome(
  profile: CareerProfile,
  opts: {
    result: 'WIN' | 'LOSS' | 'TIE';
    playerRuns: number;
    playerBalls: number;
    playerFours: number;
    playerSixes: number;
    matchRating: number;
    teamScore: string;
    oppScore: string;
    isPotm: boolean;
  }
): {
  world: CareerWorldState;
  promotedToTier: CareerTier | null;
  reputationGained: number;
  seasonAwardHeadline?: string;
} {
  const next: CareerWorldState = structuredClone(profile.world);
  const fixture = next.fixtures[next.currentFixtureIndex];
  const today = new Date().toLocaleDateString('en-GB', { day: '2-digit', month: 'short' });

  // Update tier stats split
  const split = next.tierStats[next.tier];
  split.matches += 1;
  split.runs += opts.playerRuns;
  split.balls += opts.playerBalls;
  split.fours += opts.playerFours;
  split.sixes += opts.playerSixes;
  if (opts.playerRuns > split.highScore) split.highScore = opts.playerRuns;
  if (opts.result === 'WIN') split.wins += 1;

  // Mark fixture played
  if (fixture) {
    fixture.played = true;
    fixture.result = opts.result;
    fixture.scoreSummary = `${opts.teamScore} vs ${opts.oppScore}`;
  }

  // Update league standings (simulate other clubs' round games!)
  for (const row of next.standings) {
    row.played += 1;
    if (row.isPlayerTeam) {
      if (opts.result === 'WIN') {
        row.won += 1;
        row.points += 2;
        row.nrr = Math.round((row.nrr + 0.35) * 100) / 100;
      } else if (opts.result === 'LOSS') {
        row.lost += 1;
        row.nrr = Math.round((row.nrr - 0.28) * 100) / 100;
      } else {
        row.points += 1;
      }
    } else if (fixture && row.teamId === fixture.opponentId) {
      if (opts.result === 'LOSS') {
        row.won += 1;
        row.points += 2;
        row.nrr = Math.round((row.nrr + 0.28) * 100) / 100;
      } else if (opts.result === 'WIN') {
        row.lost += 1;
        row.nrr = Math.round((row.nrr - 0.35) * 100) / 100;
      } else {
        row.points += 1;
      }
    } else {
      const won = Math.random() < 0.5;
      if (won) {
        row.won += 1;
        row.points += 2;
        row.nrr = Math.round((row.nrr + 0.14) * 100) / 100;
      } else {
        row.lost += 1;
        row.nrr = Math.round((row.nrr - 0.14) * 100) / 100;
      }
    }
  }
  next.standings.sort((a, b) => b.points - a.points || b.nrr - a.nrr);

  // Form, Reputation & Market Value update
  const formDelta = Math.round((opts.matchRating - 5.2) * 5);
  next.form = Math.max(25, Math.min(100, next.form + formDelta));

  const tierMeta = TIER_META[next.tier];
  let repGain =
    14 +
    Math.round(opts.playerRuns * 0.7) +
    (opts.result === 'WIN' ? 12 : 3) +
    (opts.isPotm ? 10 : 0) +
    (fixture?.isFinal && opts.result === 'WIN' ? 28 : 0);
  if (next.tier === 'FRANCHISE') repGain = Math.round(repGain * 0.9);
  next.reputation = Math.min(100, next.reputation + repGain);

  const valBoost = Math.round(
    (tierMeta.baseSalaryK * 0.08) + opts.playerRuns * 0.5 + (opts.result === 'WIN' ? 4 : 0)
  );
  next.marketValue = Math.max(tierMeta.baseSalaryK, next.marketValue + valBoost);

  // Update Followers, World Ranking & Awards
  const followerBoost =
    180 +
    opts.playerRuns * (next.tier === 'INTERNATIONAL' ? 420 : next.tier === 'FRANCHISE' ? 190 : 55) +
    (opts.isPotm ? 1800 : 0) +
    (opts.result === 'WIN' ? 450 : 80);
  next.followers = (next.followers ?? 1240) + followerBoost;
  const rankShift = Math.max(1, Math.round(opts.playerRuns * 0.14 + (opts.result === 'WIN' ? 2 : 0) + (opts.isPotm ? 4 : 0)));
  next.worldRanking = Math.max(1, (next.worldRanking ?? 245) - rankShift);
  next.careerAwards = [...(next.careerAwards ?? [])];
  if (opts.isPotm && !next.careerAwards.includes('Player of the Match')) {
    next.careerAwards.push('Player of the Match');
  }

  // Push match report news with rich generated imagery
  const newsItems: CareerNewsItem[] = [
    {
      id: `match-${Date.now()}`,
      date: today,
      category: 'MATCH',
      headline:
        opts.result === 'WIN'
          ? `${next.currentTeamShort} Beat ${fixture?.opponentShort ?? 'Rivals'} — ${profile.name} Hits ${opts.playerRuns}`
          : `${next.currentTeamShort} Fall to ${fixture?.opponentShort ?? 'Rivals'} (${opts.playerRuns} off ${opts.playerBalls})`,
      body: `${opts.teamScore} vs ${opts.oppScore} · Rating ${opts.matchRating.toFixed(1)}/10${opts.isPotm ? ' · Player of the Match!' : ''}`,
      imageUrl: opts.playerRuns >= 25 ? SOCIAL_IMG.coverdrive : opts.result === 'WIN' ? SOCIAL_IMG.stadium : SOCIAL_IMG.bowler,
    },
  ];

  // Check Milestone News
  if (opts.playerRuns >= 50) {
    newsItems.unshift({
      id: `fifty-${Date.now()}`,
      date: today,
      category: 'MILESTONE',
      headline: `STUNNING FIFTY! ${profile.name} Scores ${opts.playerRuns} (${opts.playerBalls})`,
      body: `Selectors are buzzing after a commanding half-century in the ${tierMeta.leagueName}.`,
      imageUrl: SOCIAL_IMG.coverdrive,
    });
  } else if (opts.playerRuns >= 30) {
    newsItems.unshift({
      id: `thirty-${Date.now()}`,
      date: today,
      category: 'MILESTONE',
      headline: `Classy Knock: ${profile.name} Blasts ${opts.playerRuns} vs ${fixture?.opponentShort ?? 'OPP'}`,
      body: `Solid momentum boosted your selector trust by +${repGain}%.`,
      imageUrl: SOCIAL_IMG.tvStudio,
    });
  }

  // Advance Final / Trophy / Season / Promotion
  let promotedToTier: CareerTier | null = null;
  let seasonAwardHeadline: string | undefined;

  if (fixture?.isFinal && opts.result === 'WIN') {
    next.tierTrophies[next.tier] += 1;
    seasonAwardHeadline = `${tierMeta.leagueName} CHAMPION!`;
    next.careerAwards.push(`${tierMeta.shortLabel} Champion S${next.season}`);
    newsItems.unshift({
      id: `champ-${Date.now()}`,
      date: today,
      category: 'SEASON',
      headline: `CHAMPIONS! ${next.currentTeamName} Lift ${tierMeta.leagueName} Trophy`,
      body: `${profile.name} celebrates a historic title win in Season ${next.season}!`,
      imageUrl: SOCIAL_IMG.trophy,
    });
  }

  // Promotion check (when reputation hits 100 OR won tier final!)
  const earnedPromotion =
    tierMeta.nextTier !== null &&
    (next.reputation >= tierMeta.repTarget || (fixture?.isFinal && opts.result === 'WIN'));

  if (earnedPromotion && tierMeta.nextTier) {
    const newTier = tierMeta.nextTier;
    promotedToTier = newTier;
    next.tier = newTier;
    next.reputation = 0;
    next.season += 1;
    next.age += 1;
    next.pendingPromotion = newTier;

    const newTeam = getDefaultPlayerTeamForTier(newTier, profile.country);
    next.currentTeamId = newTeam.id;
    next.currentTeamName = newTeam.name;
    next.currentTeamShort = newTeam.shortName;
    next.currentTeamPrimary = newTeam.primary;
    next.currentTeamSecondary = newTeam.secondary;
    next.marketValue = Math.max(next.marketValue, TIER_META[newTier].baseSalaryK);
    next.sponsorName = SPONSOR_BY_TIER[newTier][next.season % SPONSOR_BY_TIER[newTier].length];
    next.contractYears = 3;
    next.followers = (next.followers ?? 1240) + (newTier === 'INTERNATIONAL' ? 120000 : newTier === 'FRANCHISE' ? 35000 : 8500);

    if (newTier === 'INTERNATIONAL') {
      next.internationalDebutDone = true;
    }

    const sched = generateSeasonSchedule(newTier, next.season, newTeam);
    next.fixtures = sched.fixtures;
    next.standings = sched.standings;
    next.currentFixtureIndex = 0;

    newsItems.unshift({
      id: `promo-${Date.now()}`,
      date: today,
      category: 'CALLUP',
      headline:
        newTier === 'INTERNATIONAL'
          ? `NATIONAL CALL-UP! ${profile.name} Selected for ${newTeam.name}!`
          : `PROMOTED! ${newTeam.name} Sign ${profile.name} for ${TIER_META[newTier].label}`,
      body:
        newTier === 'INTERNATIONAL'
          ? `A dream come true! After rising from Club cricket to Global T20 star, you've earned your International Cap.`
          : `Your consistent brilliance earned a contract upgrade to the ${TIER_META[newTier].leagueName} (Value: $${next.marketValue}k).`,
      imageUrl: SOCIAL_IMG.jersey,
    });
  } else if (next.currentFixtureIndex < next.fixtures.length - 1) {
    // Advance to next fixture in the same season
    next.currentFixtureIndex += 1;
  } else {
    // End of season — roll into next season in same tier!
    next.season += 1;
    next.age += 1;
    const sameTeam = getWorldTeamById(next.currentTeamId);
    const sched = generateSeasonSchedule(next.tier, next.season, sameTeam);
    next.fixtures = sched.fixtures;
    next.standings = sched.standings;
    next.currentFixtureIndex = 0;
    newsItems.unshift({
      id: `season-${Date.now()}`,
      date: today,
      category: 'SEASON',
      headline: `Season ${next.season} Fixture List Announced`,
      body: `${sameTeam.name} prepare for a fresh ${tierMeta.leagueName} campaign.`,
      imageUrl: SOCIAL_IMG.stadium,
    });
  }

  const newSocial: SocialPost[] = [
    {
      id: `tw-match-${Date.now()}`,
      platform: 'TWITTER',
      author: opts.isPotm ? 'ESPN CricPulse' : 'FanZone Cricket',
      handle: opts.isPotm ? '@CricPulseLive' : '@FanZoneXI',
      verified: opts.isPotm || next.tier !== 'CLUB',
      avatarColor: opts.result === 'WIN' ? '#10B981' : '#EF4444',
      date: today,
      content:
        opts.playerRuns >= 50
          ? `UNREAL knock from ${profile.name}! ${opts.playerRuns} (${opts.playerBalls}) with ${opts.playerFours} fours & ${opts.playerSixes} sixes vs ${fixture?.opponentShort ?? 'OPP'}. Rating: ${opts.matchRating.toFixed(1)}/10. Give this kid the big stage already! #${next.currentTeamShort} #MatchWinner`
          : opts.result === 'WIN'
          ? `Big win for ${next.currentTeamShort}! ${opts.teamScore} vs ${opts.oppScore}. ${profile.name} chipped in with ${opts.playerRuns} (${opts.playerBalls}). Momentum building! #${tierMeta.shortLabel}`
          : `Tough result for ${next.currentTeamShort} today vs ${fixture?.opponentShort ?? 'OPP'} (${opts.playerRuns} off ${opts.playerBalls}). Back stronger next round! #Cricket`,
      likes: 180 + opts.playerRuns * 38 + (opts.isPotm ? 1400 : 0) + (next.tier === 'INTERNATIONAL' ? 8500 : next.tier === 'FRANCHISE' ? 3200 : 0),
      comments: 24 + opts.playerRuns * 5 + (opts.isPotm ? 210 : 0),
      reposts: 45 + opts.playerRuns * 12 + (opts.isPotm ? 680 : 0),
      tag: opts.playerRuns >= 50 ? 'FIFTY' : opts.isPotm ? 'POTM' : opts.result,
      imageUrl: opts.playerRuns >= 30 ? SOCIAL_IMG.coverdrive : opts.isPotm ? SOCIAL_IMG.tvStudio : SOCIAL_IMG.bowler,
    },
    {
      id: `fb-match-${Date.now() + 1}`,
      platform: 'FACEBOOK',
      author: `${next.currentTeamName} Official`,
      handle: next.currentTeamShort.toLowerCase(),
      verified: true,
      avatarColor: next.currentTeamPrimary,
      date: today,
      content:
        opts.result === 'WIN'
          ? `FULL-TIME VICTORY! ${next.currentTeamName} defeated ${fixture?.opponentName ?? 'Rivals'} (${opts.teamScore} vs ${opts.oppScore}). ${profile.name} scored ${opts.playerRuns} (${opts.playerBalls}) — Match Rating ${opts.matchRating.toFixed(1)}/10.${opts.isPotm ? ' Congratulations on winning Player of the Match!' : ''}`
          : `Match Day Wrap: ${next.currentTeamName} fought hard against ${fixture?.opponentName ?? 'Rivals'} (${opts.teamScore} vs ${opts.oppScore}). Thank you fans for the incredible support! On to the next fixture.`,
      likes: 340 + opts.playerRuns * 42 + (opts.result === 'WIN' ? 920 : 180) + (next.tier === 'INTERNATIONAL' ? 12000 : 0),
      comments: 52 + opts.playerRuns * 6 + (opts.result === 'WIN' ? 140 : 45),
      tag: 'MATCH DAY',
      imageUrl: fixture?.isFinal && opts.result === 'WIN' ? SOCIAL_IMG.trophy : SOCIAL_IMG.stadium,
    },
  ];

  if (promotedToTier) {
    newSocial.unshift({
      id: `tw-promo-${Date.now()}`,
      platform: 'TWITTER',
      author: 'World Cricket Board',
      handle: '@WorldCricketHQ',
      verified: true,
      avatarColor: '#F59E0B',
      date: today,
      content:
        promotedToTier === 'INTERNATIONAL'
          ? `BREAKING: ${profile.name} receives their FIRST INTERNATIONAL CALL-UP for ${next.currentTeamName}! From Club grounds to the world stage. #InternationalDebut #${next.currentTeamShort}`
          : `OFFICIAL: ${profile.name} signs with ${next.currentTeamName} for the ${TIER_META[promotedToTier].leagueName}! Market value climbs to $${next.marketValue}k. #Signed #NextLevel`,
      likes: promotedToTier === 'INTERNATIONAL' ? 42800 : 9400,
      comments: promotedToTier === 'INTERNATIONAL' ? 6120 : 880,
      reposts: promotedToTier === 'INTERNATIONAL' ? 14200 : 2100,
      tag: promotedToTier === 'INTERNATIONAL' ? 'DEBUT CALL-UP' : 'TRANSFER',
      imageUrl: SOCIAL_IMG.jersey,
    });
  }

  next.news = [...newsItems, ...next.news].slice(0, 20);
  next.socialPosts = [...newSocial, ...(next.socialPosts ?? [])].slice(0, 24);
  return { world: next, promotedToTier, reputationGained: repGain, seasonAwardHeadline };
}
