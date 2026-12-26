export type GameScreen = 'TITLE' | 'PLAYING' | 'INNINGS_BREAK' | 'PAUSED' | 'MATCH_OVER';

export type MatchMode = 'SUPER_OVER' | 'QUICK_2' | 'QUICK_5' | 'FULL_2' | 'ENDLESS' | 'CUP';

export type InningsRole = 'BAT' | 'BOWL';

export type TeamId = 'BAN' | 'IND' | 'PAK' | 'AUS' | 'ENG' | 'SA';

export type FieldingPreset = 'ATTACKING' | 'BALANCED' | 'DEFENSIVE';

export type CareerTier = 'CLUB' | 'DOMESTIC' | 'FRANCHISE' | 'INTERNATIONAL';

export type MatchWeather = 'DAY' | 'GOLDEN' | 'NIGHT';

export type CameraViewMode = 'BATTER' | 'TELECAST' | 'TV' | 'BOWLER';

export type PitchCondition = 'GREEN' | 'FLAT' | 'SPIN' | 'BOUNCY';

export type BattingHand = 'RHB' | 'LHB';

export type PlayerRole = 'BATTER' | 'WK' | 'ALL_ROUNDER' | 'FAST_BOWLER' | 'SPIN_BOWLER';

export type BowlingStyle =
  | 'RIGHT_FAST'
  | 'LEFT_FAST'
  | 'RIGHT_MED'
  | 'OFF_SPIN'
  | 'LEG_SPIN'
  | 'LEFT_SPIN';

export interface RosterPlayer {
  id: string;
  name: string;
  jersey: number;
  role: PlayerRole;
  hand: BattingHand;
  bowlingStyle: BowlingStyle;
  isCareerPlayer?: boolean;
  ratings: {
    timing: number;   // 40..99
    power: number;    // 40..99
    speed: number;    // 40..99
    bowling: number;  // 40..99
    fielding: number; // 40..99
    composure: number;// 40..99
  };
}

export interface TeamConfig {
  id: TeamId;
  name: string;
  shortName: string;
  primary: string;
  secondary: string;
  accent: string;
  helmet: string;
  skin: string;
  stadiumName: string;
  roster: RosterPlayer[];
}

export type ShotDirection = 'OFF' | 'STRAIGHT' | 'LEG';

export type ShotPower = 'DEFEND' | 'DRIVE' | 'LOFT';

export type DeliveryKind =
  | 'FAST'
  | 'HALF_LENGTH'
  | 'OUTSWING'
  | 'INSWING'
  | 'OFF_CUTTER'
  | 'LEG_CUTTER'
  | 'OFFSPIN'
  | 'LEGSPIN'
  | 'BOUNCER'
  | 'YORKER'
  | 'SLOWER';

export type BowlerSelectKind = 'FAST' | 'SWING' | 'SPIN' | 'YORKER';

export type PlayPhase =
  | 'BOWL_AIM'
  | 'BOWL_RELEASE'
  | 'PRE_DELIVERY'
  | 'RUN_UP'
  | 'BALL_IN_FLIGHT'
  | 'BALL_HIT'
  | 'WICKET_ANIM'
  | 'BALL_RESULT'
  | 'CAREER_SIM'
  | 'BATTER_INTRO'
  | 'BATTER_OUT';

export type OutcomeKind =
  | 'DOT'
  | 'RUN_1'
  | 'RUN_2'
  | 'RUN_3'
  | 'FOUR'
  | 'SIX'
  | 'WICKET_BOWLED'
  | 'WICKET_CAUGHT'
  | 'WICKET_LBW'
  | 'WIDE'
  | 'NO_BALL';

export type TimingGrade = 'EARLY' | 'GOOD' | 'PERFECT' | 'LATE' | 'MISS' | 'DEFENSE' | null;

export interface BallEventRecord {
  label: string;
  outcome: OutcomeKind;
  runs: number;
  isLegal: boolean;
  isFreeHit: boolean;
  overIndex: number; // 0-based over number
  ballInOver: number;
  deliveryKind: DeliveryKind;
  pitchX: number;
  pitchY: number;
  hitAngle?: number; // radians from straight (+Y)
  hitDistance?: number; // meters
  batterId: string;
  batterName: string;
  bowlerId: string;
  bowlerName: string;
}

export interface BatterInningsStats {
  playerId: string;
  name: string;
  jersey: number;
  role: PlayerRole;
  hand: BattingHand;
  runs: number;
  balls: number;
  fours: number;
  sixes: number;
  dots: number;
  dismissal: string; // "not out", "b J. Bumrah", "c Cover b M. Siraj", etc.
  isOut: boolean;
  didBat: boolean;
}

export interface BowlerInningsStats {
  playerId: string;
  name: string;
  jersey: number;
  bowlingStyle: BowlingStyle;
  legalBalls: number;
  runsConceded: number;
  wickets: number;
  dots: number;
  wides: number;
  noBalls: number;
  maidens: number;
}

export interface FallOfWicket {
  wicketNum: number;
  runs: number;
  overs: string;
  batterName: string;
  bowlerName: string;
}

export interface InningsSummary {
  battingTeam: TeamId;
  bowlingTeam: TeamId;
  runs: number;
  wickets: number;
  legalBalls: number;
  maxBalls: number | null;
  maxWickets: number;
  fours: number;
  sixes: number;
  dots: number;
  extras: number;
  wides: number;
  noBalls: number;
  bestShotRuns: number;
  recentBalls: BallEventRecord[];
  allBalls: BallEventRecord[];
  batters: BatterInningsStats[];
  bowlers: BowlerInningsStats[];
  fallOfWickets: FallOfWicket[];
  overRuns: number[];
  overWickets: number[];
}

export interface CareerAttributes {
  timing: number;    // 1..10 level
  power: number;     // 1..10
  speed: number;     // 1..10
  bowling: number;   // 1..10
  control: number;   // 1..10
  composure: number; // 1..10
}

export interface CareerMatchLog {
  id: string;
  date: string;
  mode: MatchMode;
  team: TeamId;
  opponent: TeamId;
  result: 'WIN' | 'LOSS' | 'TIE' | 'ENDLESS';
  teamScore: string;
  oppScore?: string;
  playerRuns: number;
  playerBalls: number;
  playerFours: number;
  playerSixes: number;
  playerWickets: number;
  playerNotOut: boolean;
  xpEarned: number;
  isPotm: boolean;
  cupStage?: number;
  tier?: CareerTier;
  opponentName?: string;
  teamName?: string;
  matchRating?: number;
}

export interface CareerClubTeam {
  id: string;
  name: string;
  shortName: string;
  tier: CareerTier;
  country: TeamId;
  primary: string;
  secondary: string;
  accent: string;
  helmet: string;
  stadiumName: string;
  strength: number;
  roster: RosterPlayer[];
}

export interface CareerFixture {
  id: string;
  season: number;
  round: number; // 1..6 (6 = Final)
  isFinal: boolean;
  tier: CareerTier;
  opponentId: string;
  opponentName: string;
  opponentShort: string;
  stadiumName: string;
  overs: number;
  wickets: number;
  weather: MatchWeather;
  pitch: PitchCondition;
  played: boolean;
  result?: 'WIN' | 'LOSS' | 'TIE';
  scoreSummary?: string;
}

export interface CareerStandingRow {
  teamId: string;
  name: string;
  shortName: string;
  played: number;
  won: number;
  lost: number;
  points: number;
  nrr: number;
  isPlayerTeam: boolean;
}

export interface CareerNewsItem {
  id: string;
  date: string;
  category: 'CALLUP' | 'MATCH' | 'MILESTONE' | 'CONTRACT' | 'SEASON';
  headline: string;
  body: string;
  imageUrl?: string;
}

export interface SocialPost {
  id: string;
  platform: 'FACEBOOK' | 'TWITTER';
  author: string;
  handle: string;
  verified: boolean;
  avatarColor: string;
  date: string;
  content: string;
  likes: number;
  comments: number;
  reposts?: number;
  tag: string;
  imageUrl?: string;
}

export interface TierStatsSplit {
  matches: number;
  runs: number;
  balls: number;
  fours: number;
  sixes: number;
  highScore: number;
  wins: number;
}

export interface CareerWorldState {
  age: number;
  season: number;
  tier: CareerTier;
  reputation: number; // 0..100 progress toward next tier promotion
  form: number;       // 0..100 current batting form
  marketValue: number;// in thousands USD
  currentTeamId: string;
  currentTeamName: string;
  currentTeamShort: string;
  currentTeamPrimary: string;
  currentTeamSecondary: string;
  internationalDebutDone: boolean;
  tierTrophies: Record<CareerTier, number>;
  tierStats: Record<CareerTier, TierStatsSplit>;
  fixtures: CareerFixture[];
  currentFixtureIndex: number;
  standings: CareerStandingRow[];
  news: CareerNewsItem[];
  socialPosts?: SocialPost[];
  pendingPromotion?: CareerTier | null;
  sponsorName?: string;
  contractYears?: number;
  followers?: number;
  worldRanking?: number;
  careerAwards?: string[];
  difficulty?: 'ROOKIE' | 'PRO' | 'LEGEND';
}

export interface AchievementItem {
  id: string;
  title: string;
  desc: string;
  unlocked: boolean;
  progress: number;
  target: number;
}

export interface CareerCupProgress {
  active: boolean;
  stage: number; // 0=Group, 1=Quarter, 2=Semi, 3=Final, 4=Champion
  opponents: TeamId[];
  wins: number;
  cupsWon: number;
}

export interface CareerProfile {
  name: string;
  jersey: number;
  country: TeamId;
  role: PlayerRole;
  hand: BattingHand;
  bowlingStyle: BowlingStyle;
  careerStarted?: boolean;
  xp: number;
  level: number;
  skillPoints: number;
  attributes: CareerAttributes;
  // Lifetime records
  matchesPlayed: number;
  matchesWon: number;
  matchesLost: number;
  matchesTied: number;
  inningsBatted: number;
  notOuts: number;
  totalRuns: number;
  totalBallsFaced: number;
  highScore: number;
  highScoreNotOut: boolean;
  bestEndless: number;
  fours: number;
  sixes: number;
  thirties: number;
  fifties: number;
  hundreds: number;
  ducks: number;
  // Bowling records
  ballsBowled: number;
  runsConceded: number;
  wicketsTaken: number;
  bestBowlingWkts: number;
  bestBowlingRuns: number;
  threeFors: number;
  fiveFors: number;
  // Streaks & awards
  currentStreak: number;
  bestStreak: number;
  potmAwards: number;
  totalFoursMatches: number;
  unlockedAchievements: string[];
  matchHistory: CareerMatchLog[];
  cup: CareerCupProgress;
  // Rich Cricket 26 Career World
  world: CareerWorldState;
  // Settings
  muted: boolean;
}

export interface CareerStats {
  bestScore: number;
  bestEndless: number;
  matchesPlayed: number;
  matchesWon: number;
  totalRuns: number;
  totalSixes: number;
  totalFours: number;
  totalWickets: number;
  muted: boolean;
  preferredTeam: TeamId;
}

export interface FielderRadarDot {
  role: string;
  x: number;
  y: number;
}

export interface BatterCardState {
  kind: 'WALK_IN' | 'WALK_OUT';
  name: string;
  jersey: number;
  teamName: string;
  teamPrimary: string;
  roleLabel: string;
  hand: BattingHand;
  inningsRuns: number;
  inningsBalls: number;
  inningsFours: number;
  inningsSixes: number;
  inningsSR: string;
  dismissal?: string;
  careerMatches: number;
  careerInnings: number;
  careerRuns: number;
  careerHS: string;
  careerAvg: string;
  careerSR: string;
  careerFours: number;
  careerSixes: number;
  careerMilestones: string;
  matchRating?: number;
  tierLabel?: string;
}

export interface SimEventEntry {
  overText: string;
  label: string;
  batterName: string;
  bowlerName: string;
  outcome: OutcomeKind;
  runs: number;
  detail: string;
}

export interface SimOverlayState {
  active: boolean;
  kind: 'PRE_ENTRY' | 'PARTNER';
  title: string;
  subtitle: string;
  events: SimEventEntry[];
  runsAdded: number;
  wicketsLost: number;
  ballsSimmed: number;
}

export interface MatchRewardReport {
  xpEarned: number;
  oldLevel: number;
  newLevel: number;
  skillPointsGained: number;
  isPotm: boolean;
  potmName: string;
  newAchievements: string[];
  cupAdvanced?: string;
  playerMatchRating?: number;
  wasAutoSimulated?: boolean;
  promotedToTier?: CareerTier | null;
  reputationGained?: number;
  seasonAwardHeadline?: string;
}

export interface Vec3 {
  x: number;
  y: number;
  z: number;
}

export interface FlyingStump {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  angle: number;
  vAngle: number;
  isBail: boolean;
  length: number;
}

export interface Fielder {
  id: number;
  role: string;
  homeX: number;
  homeY: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  facingAngle: number;
  runCycle: number;
  diving: boolean;
  diveTimer: number;
  sliding: boolean;
  slideTimer: number;
  hasBall: boolean;
  throwing: boolean;
  throwTimer: number;
  speedRating: number;
}

export interface Particle {
  active: boolean;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  maxLife: number;
  size: number;
  color: string;
  gravity: number;
}

export interface CalloutText {
  text: string;
  subText: string;
  color: string;
  life: number;
  maxLife: number;
  scale: number;
}

export interface UmpireSignal {
  kind: 'NONE' | 'SIX' | 'FOUR' | 'OUT' | 'WIDE' | 'NO_BALL';
  timer: number;
}

export interface TrailPoint {
  x: number;
  y: number;
  z: number;
  age: number;
}

export interface ActiveDelivery {
  kind: DeliveryKind;
  label: string;
  targetX: number;
  targetY: number;
  speed: number;
  swingAccel: number;
  spinTurn: number;
  bounceFactor: number;
  releaseZ: number;
  isWide: boolean;
  isNoBall: boolean;
  hasBounced: boolean;
  color: string;
  difficulty: number;
}

export interface DeliveryReadInfo {
  kind: DeliveryKind;
  label: string;
  lengthLabel: 'SHORT' | 'HALF LENGTH' | 'GOOD' | 'FULL' | 'YORKER' | 'WIDE';
  moveDir: 'IN' | 'OUT' | 'STRAIGHT';
  moveLabel: string;
  recommendedPower: ShotPower;
  meritAngleMin: number;
  meritAngleMax: number;
  meritAngleCenter: number;
  hint: string;
  color: string;
}

export interface UISnapshot {
  screen: GameScreen;
  mode: MatchMode;
  role: InningsRole;
  phase: PlayPhase;
  inningsNumber: 1 | 2;
  playerTeam: TeamConfig;
  opponentTeam: TeamConfig;
  battingTeam: TeamConfig;
  bowlingTeam: TeamConfig;
  runs: number;
  wickets: number;
  maxWickets: number;
  legalBalls: number;
  maxBalls: number | null;
  target: number | null;
  freeHit: boolean;
  extras: number;
  fours: number;
  sixes: number;
  dots: number;
  strikeName: string;
  strikeRuns: number;
  strikeBalls: number;
  strikeHand: BattingHand;
  strikeIsCareer: boolean;
  nonStrikeName: string;
  nonStrikeRuns: number;
  nonStrikeBalls: number;
  bowlerName: string;
  bowlerWickets: number;
  bowlerRunsConceded: number;
  bowlerOvers: string;
  currentOverBalls: BallEventRecord[];
  lastCallout: string;
  lastCalloutSub: string;
  lastTiming: TimingGrade;
  activeDeliveryLabel: string;
  shotDirection: ShotDirection;
  selectedBowlKind: BowlerSelectKind;
  releaseGauge: number;
  releaseSweetSpot: number;
  canSwing: boolean;
  canBowlRelease: boolean;
  liveSummary: InningsSummary;
  firstInningsSummary: InningsSummary | null;
  secondInningsSummary: InningsSummary | null;
  resultHeadline: string;
  resultDetail: string;
  isPlayerVictory: boolean | null;
  careerProfile: CareerProfile;
  career: CareerStats;
  rewardReport: MatchRewardReport | null;
  muted: boolean;
  lastSavedAt: number;
  isNewBest: boolean;
  activePlayerOrder: RosterPlayer[];
  activeBowlerIndex: number;
  ballSpeedKmh: number;
  commentary: string;
  fieldingPreset: FieldingPreset;
  isCareerMatch: boolean;
  careerPlayerDismissed: boolean;
  simOverlay: SimOverlayState | null;
  simHighlights: SimEventEntry[];
  batterConfidence: number; // 0..100 live momentum
  matchWeather: MatchWeather;
  matchPitch: PitchCondition;
  activeCareerTier: CareerTier | null;
  activeVenueName: string;
  activeFixtureLabel: string;
  aimAngle: number;
  fielders: FielderRadarDot[];
  bowlerRating: number;
  bowlerThreatLabel: 'EASY' | 'MEDIUM' | 'HARD' | 'ELITE';
  batterCard: BatterCardState | null;
  deliveryRead: DeliveryReadInfo | null;
  aimConfirmed: boolean;
  timingFeedbackValue: number;
  cameraMode: CameraViewMode;
}
