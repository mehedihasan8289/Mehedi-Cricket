import { audio } from './audio';
import {
  applyMatchToCareer,
  buildCupOpponents,
  createCareerRosterPlayer,
  getBattingAverage,
  getCareerStrikeRate,
  loadCareerProfile,
  saveCareerProfile,
  upgradeAttribute,
} from './career';
import {
  applyCareerFixtureOutcome,
  createInitialCareerWorld,
  getActiveFixture,
  getWorldTeamById,
  TIER_META,
} from './careerWorld';
import {
  BOUNDARY_RX,
  BOUNDARY_RY,
  BOWLER_CREASE_Y,
  BOWLER_STUMPS_Y,
  CUP_STAGES,
  DELIVERY_META,
  FIELDING_PRESET,
  FIELDING_PRESETS,
  formatOvers,
  GRAVITY,
  MODE_CONFIG,
  STRIKER_CREASE_Y,
  STRIKER_STUMPS_Y,
  STUMP_HALF_WIDTH,
  STUMP_HEIGHT,
  TEAM_ORDER,
  TEAMS,
} from './constants';
import { loadCareerStats, saveCareerStats } from './storage';
import type {
  ActiveDelivery,
  BallEventRecord,
  BatterCardState,
  BatterInningsStats,
  BattingHand,
  BowlerInningsStats,
  BowlerSelectKind,
  BowlingStyle,
  CalloutText,
  CameraViewMode,
  CareerAttributes,
  CareerProfile,
  CareerStats,
  CareerTier,
  DeliveryKind,
  DeliveryReadInfo,
  FallOfWicket,
  Fielder,
  FieldingPreset,
  FlyingStump,
  GameScreen,
  InningsRole,
  InningsSummary,
  MatchMode,
  MatchRewardReport,
  MatchWeather,
  OutcomeKind,
  Particle,
  PitchCondition,
  PlayerRole,
  PlayPhase,
  RosterPlayer,
  ShotDirection,
  ShotPower,
  SimEventEntry,
  SimOverlayState,
  TeamId,
  TimingGrade,
  TrailPoint,
  UISnapshot,
  UmpireSignal,
  Vec3,
} from './types';

const MAX_PARTICLES = 180;
const BAT_SWING_DURATION = 0.36;
const RESULT_DISPLAY_DURATION = 1.6;
const WICKET_ANIM_DURATION = 1.6;

function clamp(v: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, v));
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function randRange(a: number, b: number): number {
  return a + Math.random() * (b - a);
}

function inEllipse(x: number, y: number, rx: number, ry: number): number {
  return (x * x) / (rx * rx) + (y * y) / (ry * ry);
}

export class CricketEngine {
  public screen: GameScreen = 'TITLE';
  public mode: MatchMode = 'QUICK_2';
  public role: InningsRole = 'BAT';
  public phase: PlayPhase = 'PRE_DELIVERY';
  public inningsNumber: 1 | 2 = 1;

  public playerTeamId: TeamId = 'BAN';
  public opponentTeamId: TeamId = 'IND';

  // Active XI rosters (with career player inserted at #1 on player team!)
  public playerOrder: RosterPlayer[] = [];
  public opponentOrder: RosterPlayer[] = [];

  // Match scoreboard state
  public runs = 0;
  public wickets = 0;
  public maxWickets = 5;
  public legalBalls = 0;
  public maxBalls: number | null = 12;
  public target: number | null = null;
  public freeHit = false;
  public extras = 0;
  public wides = 0;
  public noBalls = 0;
  public fours = 0;
  public sixes = 0;
  public dots = 0;
  public bestShotRuns = 0;
  public recentBalls: BallEventRecord[] = [];
  public allBalls: BallEventRecord[] = [];
  public currentOverBalls: BallEventRecord[] = [];
  public overRuns: number[] = [];
  public overWickets: number[] = [];
  private currentOverRunsAcc = 0;

  // Per-player live stats
  public batterStats: BatterInningsStats[] = [];
  public bowlerStats: BowlerInningsStats[] = [];
  public fallOfWickets: FallOfWicket[] = [];

  // Last shot physics for Wagon Wheel
  private lastHitAngle: number | undefined;
  private lastHitDistance: number | undefined;
  private lastDeliveryKind: DeliveryKind = 'FAST';
  private lastPitchX = 0;
  private lastPitchY = -4;
  private lastDismissalFielder = '';

  public firstInningsSummary: InningsSummary | null = null;
  public secondInningsSummary: InningsSummary | null = null;
  public resultHeadline = '';
  public resultDetail = '';
  public isPlayerVictory: boolean | null = null;
  public isNewBest = false;
  public rewardReport: MatchRewardReport | null = null;

  public career: CareerStats;
  public careerProfile: CareerProfile;

  // World & time
  public worldTime = 0;
  public phaseTimer = 0;
  public hitstopTimer = 0;
  public shakeTime = 0;
  public shakeIntensity = 0;
  public flashAlpha = 0;
  public flashColor = '#FFFFFF';

  // Camera state
  public camMode: 'TITLE' | 'PITCH' | 'OUTFIELD' | 'WICKET' = 'TITLE';
  public cameraMode: CameraViewMode = 'BATTER';
  public camX = 0;
  public camY = 0;
  public camBlend = 0;

  // Ball physics
  public ballPos: Vec3 = { x: 0.35, y: 12.5, z: 1.5 };
  public ballVel: Vec3 = { x: 0, y: 0, z: 0 };
  public ballVisible = false;
  public ballSpinAngle = 0;
  public ballBouncedSinceHit = false;
  public ballMaxDist = 0;
  public ballTrail: TrailPoint[] = [];
  public activeDelivery: ActiveDelivery | null = null;

  // Return throw animation state
  public returnThrowActive = false;
  public returnThrowStart: Vec3 = { x: 0, y: 0, z: 1 };
  public returnThrowT = 0;

  // Batting biomechanics
  public shotDirection: ShotDirection = 'STRAIGHT';
  public swingActive = false;
  public swingTimer = 0;
  public swingPower: ShotPower = 'DRIVE';
  public swingDirection: ShotDirection = 'STRAIGHT';
  public hasSwungThisBall = false;
  public swingResolved = false;
  public bufferedSwing: { power: ShotPower; direction: ShotDirection; ttl: number } | null = null;
  public lastTiming: TimingGrade = null;
  public timingFeedbackValue: number | null = null;
  public timingBannerTimer = 0;

  public batterShiftX = 0;
  public batterStrideY = 0; // front foot (+) / back foot (-) lean
  public batterBacklift = 0; // 0..1 raise as bowler approaches
  public batterRunProgress = 0;
  public runnersSwapping = false;
  public runnerCount = 0;
  public runnerTimer = 0;
  public aimConfirmed = false;

  // Bowler biomechanics
  public bowlerPos = { x: 0.55, y: 16.0 };
  public bowlerLeapZ = 0;
  public bowlerArmAngle = 0; // full wheel-mill rotation
  public bowlerRunCycle = 0;
  public bowlerFollowThrough = 0;
  public bowlerReleasePlayed = false;

  public strikerIndex = 0;
  public nonStrikerIndex = 1;
  public bowlerIndex = 7; // default to first specialist bowler
  private nextBatterSlot = 2;

  // Player bowling state
  public selectedBowlKind: BowlerSelectKind = 'FAST';
  public bowlAimX = 0.0;
  public bowlAimY = -4.8;
  public releaseGauge = 0;
  public releaseDir = 1;
  public releaseSweetSpot = 0.72;
  public releaseAccuracy = 0.8;

  // Fielders, stumps, particles, callouts
  public fielders: Fielder[] = [];
  public strikerStumpsIntact = true;
  public flyingStumps: FlyingStump[] = [];
  public particles: Particle[] = [];
  public callout: CalloutText | null = null;
  public umpireSignal: UmpireSignal = { kind: 'NONE', timer: 0 };
  public lastCallout = '';
  public lastCalloutSub = '';
  public boundaryRingFlash = 0;
  public fireworksTimer = 0;
  public crowdExcitement = 0.22;
  public fieldingPreset: FieldingPreset = 'BALANCED';
  public ballSpeedKmh = 0;
  public commentary = 'Welcome to the ground! Pick your shot and time the swing.';

  // Cricket 26 Be-a-Pro Career Simulation State
  public isCareerMatch = false;
  public careerPlayerDismissed = false;
  public simOverlay: SimOverlayState | null = null;
  public simHighlights: SimEventEntry[] = [];
  private simOverlayTimer = 0;
  private wasAutoSimulated = false;

  // Live Batter Confidence, 360 Aim & Match Atmosphere
  public batterConfidence = 50;
  public aimAngle = 0; // radians: 0=straight (+Y), -PI/2=off (-X), +PI/2=leg (+X), +-PI=behind
  public matchWeather: MatchWeather = 'GOLDEN';
  public matchPitch: PitchCondition = 'FLAT';
  public activeVenueName = '';
  public activeFixtureLabel = '';
  public activeWorldPlayerTeamId = '';
  public activeWorldOppTeamId = '';
  public batterCard: BatterCardState | null = null;
  private batterCardTimer = 0;

  private onSnapshot: (snap: UISnapshot) => void;
  private snapshotAccum = 0;
  private lastSavedAt = 0;
  private aiBowlerTarget = { x: 0, y: -4.5 };

  public clouds: { x: number; y: number; w: number; speed: number; alpha: number }[] = [];
  public birds: { x: number; y: number; speed: number; wingPhase: number }[] = [];

  constructor(onSnapshot: (snap: UISnapshot) => void) {
    this.onSnapshot = onSnapshot;
    this.career = loadCareerStats();
    this.careerProfile = loadCareerProfile();
    this.playerTeamId = this.careerProfile.country || this.career.preferredTeam || 'BAN';
    this.opponentTeamId = this.pickDefaultOpponent(this.playerTeamId);
    this.career.muted = this.careerProfile.muted;
    audio.setMuted(this.career.muted);

    this.rebuildRosters();

    for (let i = 0; i < MAX_PARTICLES; i++) {
      this.particles.push({
        active: false,
        x: 0,
        y: 0,
        z: 0,
        vx: 0,
        vy: 0,
        vz: 0,
        life: 0,
        maxLife: 1,
        size: 0.1,
        color: '#fff',
        gravity: GRAVITY,
      });
    }

    for (let i = 0; i < 6; i++) {
      this.clouds.push({
        x: Math.random() * 1.4 - 0.2,
        y: 0.05 + Math.random() * 0.15,
        w: 0.12 + Math.random() * 0.16,
        speed: 0.004 + Math.random() * 0.007,
        alpha: 0.24 + Math.random() * 0.22,
      });
    }

    for (let i = 0; i < 5; i++) {
      this.birds.push({
        x: Math.random(),
        y: 0.08 + Math.random() * 0.13,
        speed: 0.025 + Math.random() * 0.02,
        wingPhase: Math.random() * Math.PI * 2,
      });
    }

    this.resetFielders();
    this.initInningsStatTables();
    this.emitSnapshot(true);
  }

  private pickDefaultOpponent(team: TeamId): TeamId {
    return team === 'IND' ? 'PAK' : team === 'BAN' ? 'IND' : 'AUS';
  }

  public rebuildRosters() {
    const careerP = createCareerRosterPlayer(this.careerProfile);
    const basePlayer = TEAMS[this.playerTeamId].roster.map((p) => ({ ...p, ratings: { ...p.ratings } }));
    // Put Career Player as opener #1 replacing last duplicate or opener slot while keeping 11 players
    this.playerOrder = [careerP, ...basePlayer.slice(0, 10)];
    this.opponentOrder = TEAMS[this.opponentTeamId].roster.map((p) => ({ ...p, ratings: { ...p.ratings } }));
  }

  public getActiveBattingRoster(): RosterPlayer[] {
    return this.role === 'BAT' ? this.playerOrder : this.opponentOrder;
  }

  public getActiveBowlingRoster(): RosterPlayer[] {
    return this.role === 'BAT' ? this.opponentOrder : this.playerOrder;
  }

  public getActiveStriker(): RosterPlayer {
    const r = this.getActiveBattingRoster();
    return r[this.strikerIndex % r.length];
  }

  public getActiveNonStriker(): RosterPlayer {
    const r = this.getActiveBattingRoster();
    return r[this.nonStrikerIndex % r.length];
  }

  public getActiveBowler(): RosterPlayer {
    const r = this.getActiveBowlingRoster();
    return r[this.bowlerIndex % r.length];
  }

  public get battingTeamId(): TeamId {
    return this.role === 'BAT' ? this.playerTeamId : this.opponentTeamId;
  }

  public get bowlingTeamId(): TeamId {
    return this.role === 'BAT' ? this.opponentTeamId : this.playerTeamId;
  }

  private resetFielders() {
    const bowlRoster = this.getActiveBowlingRoster();
    const preset = FIELDING_PRESETS[this.fieldingPreset] ?? FIELDING_PRESET;
    this.fielders = preset.map((f, idx) => {
      const p = bowlRoster[idx % bowlRoster.length];
      return {
        id: idx,
        role: f.role,
        homeX: f.x,
        homeY: f.y,
        x: f.x,
        y: f.y,
        vx: 0,
        vy: 0,
        facingAngle: Math.atan2(-f.y, -f.x),
        runCycle: 0,
        diving: false,
        diveTimer: 0,
        sliding: false,
        slideTimer: 0,
        hasBall: false,
        throwing: false,
        throwTimer: 0,
        speedRating: p ? p.ratings.fielding : 82,
      };
    });
  }

  private resetStumps() {
    this.strikerStumpsIntact = true;
    this.flyingStumps = [];
  }

  private initInningsStatTables() {
    const batRoster = this.getActiveBattingRoster();
    const bowlRoster = this.getActiveBowlingRoster();
    this.batterStats = batRoster.map((p, idx) => ({
      playerId: p.id,
      name: p.name,
      jersey: p.jersey,
      role: p.role,
      hand: p.hand,
      runs: 0,
      balls: 0,
      fours: 0,
      sixes: 0,
      dots: 0,
      dismissal: idx <= 1 ? 'not out' : 'yet to bat',
      isOut: false,
      didBat: idx <= 1,
    }));

    this.bowlerStats = bowlRoster.map((p) => ({
      playerId: p.id,
      name: p.name,
      jersey: p.jersey,
      bowlingStyle: p.bowlingStyle,
      legalBalls: 0,
      runsConceded: 0,
      wickets: 0,
      dots: 0,
      wides: 0,
      noBalls: 0,
      maidens: 0,
    }));

    this.fallOfWickets = [];
    this.overRuns = [];
    this.overWickets = [];
    this.currentOverRunsAcc = 0;
  }

  // Career Profile management actions
  public updateCareerProfile(patch: {
    name?: string;
    jersey?: number;
    country?: TeamId;
    role?: PlayerRole;
    hand?: BattingHand;
    bowlingStyle?: BowlingStyle;
  }) {
    this.careerProfile = {
      ...this.careerProfile,
      ...patch,
    };
    if (patch.country) {
      this.playerTeamId = patch.country;
      this.career.preferredTeam = patch.country;
      if (this.opponentTeamId === patch.country) {
        this.opponentTeamId = TEAM_ORDER.find((t) => t !== patch.country) || 'IND';
      }
      if (!this.careerProfile.careerStarted) {
        this.careerProfile.world = createInitialCareerWorld(
          patch.country,
          this.careerProfile.name
        );
      }
      saveCareerStats(this.career);
    }
    saveCareerProfile(this.careerProfile);
    this.rebuildRosters();
    audio.playClick();
    this.emitSnapshot(true);
  }

  public upgradeCareerAttribute(key: keyof CareerAttributes) {
    this.careerProfile = upgradeAttribute(this.careerProfile, key);
    this.rebuildRosters();
    audio.playFreeHitChime();
    this.emitSnapshot(true);
  }

  public swapPlayerOrder(fromIdx: number, toIdx: number) {
    if (fromIdx < 0 || toIdx < 0 || fromIdx >= this.playerOrder.length || toIdx >= this.playerOrder.length) return;
    const arr = [...this.playerOrder];
    const [moved] = arr.splice(fromIdx, 1);
    arr.splice(toIdx, 0, moved);
    this.playerOrder = arr;
    audio.playClick();
    this.emitSnapshot(true);
  }

  public selectActiveBowler(idx: number) {
    if (idx < 0 || idx >= this.playerOrder.length) return;
    this.bowlerIndex = idx;
    audio.playClick();
    this.emitSnapshot(true);
  }

  public setMode(mode: MatchMode) {
    this.mode = mode;
    if (mode === 'CUP' && !this.careerProfile.cup.active) {
      this.careerProfile.cup = {
        ...this.careerProfile.cup,
        active: true,
        stage: 0,
        opponents: buildCupOpponents(this.playerTeamId),
        wins: 0,
      };
      this.opponentTeamId = this.careerProfile.cup.opponents[0];
      saveCareerProfile(this.careerProfile);
      this.rebuildRosters();
    } else if (mode === 'CUP' && this.careerProfile.cup.active) {
      const opp = this.careerProfile.cup.opponents[this.careerProfile.cup.stage] || 'IND';
      this.opponentTeamId = opp;
      this.rebuildRosters();
    }
    audio.playClick();
    this.emitSnapshot(true);
  }

  public setPlayerTeam(team: TeamId) {
    this.playerTeamId = team;
    this.career.preferredTeam = team;
    this.careerProfile.country = team;
    saveCareerStats(this.career);
    saveCareerProfile(this.careerProfile);
    if (this.opponentTeamId === team) {
      this.opponentTeamId = TEAM_ORDER.find((t) => t !== team) || 'IND';
    }
    this.rebuildRosters();
    audio.playClick();
    this.emitSnapshot(true);
  }

  public setOpponentTeam(team: TeamId) {
    if (team === this.playerTeamId) return;
    this.opponentTeamId = team;
    this.rebuildRosters();
    audio.playClick();
    this.emitSnapshot(true);
  }

  public toggleMute() {
    audio.unlock();
    this.career.muted = !this.career.muted;
    this.careerProfile.muted = this.career.muted;
    audio.setMuted(this.career.muted);
    saveCareerStats(this.career);
    saveCareerProfile(this.careerProfile);
    if (!this.career.muted) audio.playClick();
    this.emitSnapshot(true);
  }

  public setShotDirection(dir: ShotDirection) {
    this.shotDirection = dir;
    this.aimAngle = dir === 'OFF' ? -0.78 : dir === 'LEG' ? 0.78 : 0;
    if (this.screen === 'PLAYING' && this.role === 'BAT') {
      if (this.phase === 'PRE_DELIVERY') {
        this.aimConfirmed = true;
        this.phaseTimer = 0.25;
      }
      this.emitSnapshot(true);
    }
  }

  public setAimAngle(angleRad: number) {
    // Normalize to -PI..PI
    let a = angleRad;
    while (a > Math.PI) a -= Math.PI * 2;
    while (a < -Math.PI) a += Math.PI * 2;
    this.aimAngle = a;
    if (a < -0.35 && a > -2.75) this.shotDirection = 'OFF';
    else if (a > 0.35 && a < 2.75) this.shotDirection = 'LEG';
    else this.shotDirection = 'STRAIGHT';
    if (this.screen === 'PLAYING' && this.role === 'BAT') {
      this.emitSnapshot(true);
    }
  }

  public confirmAim() {
    if (this.screen !== 'PLAYING' || this.role !== 'BAT') return;
    if (this.phase === 'PRE_DELIVERY' && !this.aimConfirmed) {
      audio.unlock();
      audio.playClick();
      this.aimConfirmed = true;
      this.phaseTimer = 0;
      this.emitSnapshot(true);
    }
  }

  public dismissBatterCard() {
    if (!this.batterCard) return;
    audio.playClick();
    const kind = this.batterCard.kind;
    this.batterCard = null;
    this.batterCardTimer = 0;
    if (kind === 'WALK_OUT') {
      this.simulateRestOfMatchAndFinish(true);
    } else {
      this.prepareNextBall(false);
      this.emitSnapshot(true);
    }
  }

  private buildBatterCard(kind: 'WALK_IN' | 'WALK_OUT'): BatterCardState {
    const p = this.careerProfile;
    const myBat = this.batterStats.find((b) => b.playerId === 'career-player');
    const innRuns = myBat?.runs ?? 0;
    const innBalls = myBat?.balls ?? 0;
    const inn4 = myBat?.fours ?? 0;
    const inn6 = myBat?.sixes ?? 0;
    const innSR = innBalls > 0 ? Math.round((innRuns / innBalls) * 100).toString() : '0';

    // Projected updated career stats on WALK_OUT
    const addOut = kind === 'WALK_OUT' && !!myBat?.isOut;
    const projMatches = p.matchesPlayed + (kind === 'WALK_OUT' ? 1 : 0);
    const projInnings = p.inningsBatted + (kind === 'WALK_OUT' ? 1 : 0);
    const projRuns = p.totalRuns + (kind === 'WALK_OUT' ? innRuns : 0);
    const projBalls = p.totalBallsFaced + (kind === 'WALK_OUT' ? innBalls : 0);
    const projOuts = Math.max(0, p.inningsBatted - p.notOuts) + (addOut ? 1 : 0);
    const projAvg =
      kind === 'WALK_OUT'
        ? projOuts === 0
          ? projRuns.toFixed(1)
          : (projRuns / projOuts).toFixed(1)
        : getBattingAverage(p);
    const projSR =
      kind === 'WALK_OUT'
        ? projBalls > 0
          ? Math.round((projRuns / projBalls) * 100).toString()
          : '0'
        : getCareerStrikeRate(p);
    const projHS =
      kind === 'WALK_OUT' && innRuns > p.highScore
        ? `${innRuns}${addOut ? '' : '*'}`
        : `${p.highScore}${p.highScoreNotOut ? '*' : ''}`;

    const srVal = innBalls > 0 ? (innRuns / innBalls) * 100 : 0;
    let rating = 5.0 + Math.min(2.8, innRuns * 0.085);
    if (innBalls >= 3 && srVal >= 140) rating += Math.min(1.2, (srVal - 120) / 110);
    else if (innBalls >= 4 && srVal < 80) rating -= 0.7;
    rating += inn4 * 0.14 + inn6 * 0.25;
    if (innRuns === 0 && addOut) rating -= 1.6;
    const matchRating = Math.round(clamp(rating, 1.5, 10.0) * 10) / 10;

    const myTeam =
      this.isCareerMatch && this.activeWorldPlayerTeamId
        ? getWorldTeamById(this.activeWorldPlayerTeamId)
        : null;

    return {
      kind,
      name: p.name,
      jersey: p.jersey,
      teamName: myTeam ? myTeam.name : TEAMS[this.playerTeamId].name,
      teamPrimary: myTeam ? myTeam.primary : TEAMS[this.playerTeamId].primary,
      roleLabel: p.role.replace('_', ' '),
      hand: p.hand,
      inningsRuns: innRuns,
      inningsBalls: innBalls,
      inningsFours: inn4,
      inningsSixes: inn6,
      inningsSR: innSR,
      dismissal: myBat?.dismissal,
      careerMatches: projMatches,
      careerInnings: projInnings,
      careerRuns: projRuns,
      careerHS: projHS,
      careerAvg: projAvg,
      careerSR: projSR,
      careerFours: p.fours + (kind === 'WALK_OUT' ? inn4 : 0),
      careerSixes: p.sixes + (kind === 'WALK_OUT' ? inn6 : 0),
      careerMilestones: `${p.thirties}/${p.fifties}/${p.hundreds}`,
      matchRating: kind === 'WALK_OUT' ? matchRating : undefined,
      tierLabel: this.isCareerMatch ? TIER_META[p.world.tier].label : MODE_CONFIG[this.mode].label,
    };
  }

  public setBowlKind(kind: BowlerSelectKind) {
    this.selectedBowlKind = kind;
    audio.playClick();
    this.emitSnapshot(true);
  }

  public setBowlAim(worldX: number, worldY: number) {
    if (this.phase !== 'BOWL_AIM' || this.role !== 'BOWL') return;
    this.bowlAimX = clamp(worldX, -1.65, 1.65);
    this.bowlAimY = clamp(worldY, -9.0, 1.8);
  }

  public setFieldingPreset(preset: FieldingPreset) {
    this.fieldingPreset = preset;
    this.resetFielders();
    audio.playClick();
    this.commentary = `Field adjusted to ${preset.toLowerCase()} formation.`;
    this.emitSnapshot(true);
  }

  public setCameraMode(mode: CameraViewMode) {
    this.cameraMode = mode;
    audio.playClick();
    this.emitSnapshot(true);
  }

  public cycleCameraMode() {
    const order: CameraViewMode[] = ['BATTER', 'TELECAST', 'TV', 'BOWLER'];
    const idx = order.indexOf(this.cameraMode);
    this.cameraMode = order[(idx + 1) % order.length];
    audio.playClick();
    this.emitSnapshot(true);
  }

  public createNewCareer(opts: {
    name: string;
    jersey: number;
    country: TeamId;
    role: PlayerRole;
    hand: BattingHand;
    bowlingStyle: BowlingStyle;
    startTier: CareerTier;
    difficulty: 'ROOKIE' | 'PRO' | 'LEGEND';
  }) {
    const cleanName = opts.name.trim() || 'Rising Star';
    const world = createInitialCareerWorld(opts.country, cleanName, opts.startTier, opts.difficulty);
    const tierBoost = opts.startTier === 'INTERNATIONAL' ? 3 : opts.startTier === 'FRANCHISE' ? 2 : opts.startTier === 'DOMESTIC' ? 1 : 0;
    this.careerProfile = {
      name: cleanName,
      jersey: Math.max(1, Math.min(99, opts.jersey || 7)),
      country: opts.country,
      role: opts.role,
      hand: opts.hand,
      bowlingStyle: opts.bowlingStyle,
      careerStarted: true,
      xp: 0,
      level: 1 + tierBoost,
      skillPoints: 3,
      attributes: {
        timing: 3 + tierBoost,
        power: 3 + tierBoost,
        speed: 3 + tierBoost,
        bowling: opts.role.includes('BOWLER') ? 4 + tierBoost : 3 + Math.max(0, tierBoost - 1),
        control: 3 + tierBoost,
        composure: 3 + tierBoost,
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
      bestEndless: this.careerProfile.bestEndless ?? 0,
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
        active: true,
        stage: 0,
        opponents: buildCupOpponents(opts.country),
        wins: 0,
        cupsWon: 0,
      },
      world,
      muted: this.careerProfile.muted,
    };
    this.playerTeamId = opts.country;
    this.career.preferredTeam = opts.country;
    saveCareerStats(this.career);
    saveCareerProfile(this.careerProfile);
    this.mode = 'CUP';
    this.rebuildRosters();
    this.startMatch();
  }

  public beginCareer() {
    this.careerProfile.careerStarted = true;
    this.playerTeamId = this.careerProfile.country;
    this.careerProfile.cup = {
      ...this.careerProfile.cup,
      active: true,
      stage: 0,
      opponents: buildCupOpponents(this.playerTeamId),
      wins: 0,
    };
    this.mode = 'CUP';
    this.opponentTeamId = this.careerProfile.cup.opponents[0];
    saveCareerProfile(this.careerProfile);
    this.rebuildRosters();
    this.startMatch();
  }

  public playNextCareerMatch() {
    this.careerProfile.careerStarted = true;
    this.careerProfile.world.pendingPromotion = null;
    this.mode = 'CUP';
    saveCareerProfile(this.careerProfile);
    this.startMatch();
  }

  public startCareerMatch() {
    this.careerProfile.careerStarted = true;
    this.mode = 'CUP';
    saveCareerProfile(this.careerProfile);
    this.startMatch();
  }

  public startCupSeries() {
    this.careerProfile.careerStarted = true;
    this.mode = 'CUP';
    saveCareerProfile(this.careerProfile);
    this.startMatch();
  }

  public startMatch() {
    audio.unlock();
    audio.playClick();
    const cfg = MODE_CONFIG[this.mode];
    this.isCareerMatch = this.mode === 'CUP';
    this.careerPlayerDismissed = false;
    this.wasAutoSimulated = false;
    this.simOverlay = null;
    this.simHighlights = [];
    this.simOverlayTimer = 0;
    this.batterCard = null;
    this.batterCardTimer = 0;
    this.aimAngle = 0;
    this.batterConfidence = this.isCareerMatch ? clamp(this.careerProfile.world.form, 35, 85) : 55;

    if (this.isCareerMatch) {
      const world = this.careerProfile.world;
      const fixture = getActiveFixture(world);
      const myWorldTeam = getWorldTeamById(world.currentTeamId);
      const oppWorldTeam = getWorldTeamById(fixture.opponentId);

      this.activeWorldPlayerTeamId = myWorldTeam.id;
      this.activeWorldOppTeamId = oppWorldTeam.id;
      this.playerTeamId = myWorldTeam.country;
      this.opponentTeamId = oppWorldTeam.country;
      this.matchWeather = fixture.weather;
      this.matchPitch = fixture.pitch;
      this.activeVenueName = fixture.stadiumName;
      this.activeFixtureLabel = fixture.isFinal
        ? `${TIER_META[fixture.tier].label} FINAL`
        : `${TIER_META[fixture.tier].shortLabel} · Rd ${fixture.round}/5`;

      const freshCareer = createCareerRosterPlayer(this.careerProfile);
      this.playerOrder = [
        freshCareer,
        ...myWorldTeam.roster.slice(1).map((p) => ({ ...p, ratings: { ...p.ratings } })),
      ];
      this.opponentOrder = oppWorldTeam.roster.map((p) => ({ ...p, ratings: { ...p.ratings } }));

      this.maxBalls = fixture.overs * 6;
      this.maxWickets = fixture.wickets;
    } else {
      this.activeWorldPlayerTeamId = '';
      this.activeWorldOppTeamId = '';
      this.matchWeather = 'NIGHT';
      this.matchPitch = 'FLAT';
      this.activeVenueName = TEAMS[this.playerTeamId].stadiumName;
      this.activeFixtureLabel = cfg.label;
      if (this.playerOrder.length === 0) {
        this.rebuildRosters();
      } else {
        const freshCareer = createCareerRosterPlayer(this.careerProfile);
        this.playerOrder = this.playerOrder.map((p) => (p.isCareerPlayer ? freshCareer : p));
        this.opponentOrder = TEAMS[this.opponentTeamId].roster.map((p) => ({
          ...p,
          ratings: { ...p.ratings },
        }));
      }
      this.maxBalls = cfg.maxBalls;
      this.maxWickets = cfg.maxWickets;
    }

    this.inningsNumber = 1;
    this.role = 'BAT';
    this.firstInningsSummary = null;
    this.secondInningsSummary = null;
    this.rewardReport = null;
    this.resultHeadline = '';
    this.resultDetail = '';
    this.isPlayerVictory = null;
    this.isNewBest = false;

    if (!cfg.hasSecondInnings && this.maxBalls !== null) {
      const avgPerOver = this.mode === 'SUPER_OVER' ? 14 : this.mode === 'QUICK_2' ? 11.5 : 9.8;
      const base = Math.round((this.maxBalls / 6) * avgPerOver);
      this.target = base + Math.floor(randRange(-2, 4));
    } else {
      this.target = null;
    }

    this.initInningsState();
    this.screen = 'PLAYING';
    this.camMode = 'PITCH';
    this.camBlend = 0;

    this.ballSpeedKmh = 0;
    this.commentary = this.isCareerMatch
      ? `${this.activeFixtureLabel} at ${this.activeVenueName} · ${this.matchPitch} pitch!`
      : this.target
      ? `${TEAMS[this.battingTeamId].name} need ${this.target} to win — ${cfg.label} is underway!`
      : `${TEAMS[this.battingTeamId].name} vs ${TEAMS[this.bowlingTeamId].name} — ${cfg.label} begins!`;
    this.showCallout(
      this.isCareerMatch ? this.activeFixtureLabel.toUpperCase() : this.target ? `CHASE ${this.target}` : 'INNINGS 1',
      this.isCareerMatch ? `${this.activeVenueName.toUpperCase()}` : cfg.label.toUpperCase(),
      '#F59E0B',
      1.45
    );

    if (this.isCareerMatch && !this.getActiveStriker()?.isCareerPlayer) {
      this.simulateUntilCareerPlayerReady('PRE_ENTRY');
      return;
    }

    if (this.isCareerMatch && this.getActiveStriker()?.isCareerPlayer) {
      this.batterCard = this.buildBatterCard('WALK_IN');
      this.batterCardTimer = 3.2;
      this.phase = 'BATTER_INTRO';
    }

    this.emitSnapshot(true);
  }

  public startSecondInnings() {
    audio.unlock();
    audio.playClick();
    this.inningsNumber = 2;
    this.role = 'BOWL';
    const cfg = MODE_CONFIG[this.mode];
    this.maxBalls = cfg.maxBalls;
    this.maxWickets = cfg.maxWickets;
    this.target = (this.firstInningsSummary?.runs ?? 0) + 1;
    this.initInningsState();
    this.screen = 'PLAYING';
    this.camMode = 'PITCH';
    this.camBlend = 0;
    this.showCallout(`DEFEND ${this.target - 1}`, 'YOUR TURN TO BOWL', '#38BDF8', 1.4);
    this.emitSnapshot(true);
  }

  private initInningsState() {
    this.runs = 0;
    this.wickets = 0;
    this.legalBalls = 0;
    this.freeHit = false;
    this.extras = 0;
    this.wides = 0;
    this.noBalls = 0;
    this.fours = 0;
    this.sixes = 0;
    this.dots = 0;
    this.bestShotRuns = 0;
    this.recentBalls = [];
    this.allBalls = [];
    this.currentOverBalls = [];
    this.strikerIndex = 0;
    this.nonStrikerIndex = 1;
    this.nextBatterSlot = 2;
    // Start bowling with Career Player if user is bowling and role is bowler/all-rounder, else specialist
    if (this.role === 'BOWL') {
      this.bowlerIndex = this.careerProfile.role === 'FAST_BOWLER' || this.careerProfile.role === 'SPIN_BOWLER' || this.careerProfile.role === 'ALL_ROUNDER' ? 0 : 8;
    } else {
      this.bowlerIndex = 8;
    }
    this.lastTiming = null;
    this.timingFeedbackValue = null;
    this.callout = null;
    this.umpireSignal = { kind: 'NONE', timer: 0 };
    this.returnThrowActive = false;
    this.resetStumps();
    this.resetFielders();
    this.initInningsStatTables();
    this.prepareNextBall(true);
  }

  public togglePause() {
    if (this.screen === 'PLAYING') {
      this.screen = 'PAUSED';
      audio.playClick();
      this.emitSnapshot(true);
    } else if (this.screen === 'PAUSED') {
      this.screen = 'PLAYING';
      audio.playClick();
      this.emitSnapshot(true);
    }
  }

  public goToTitle() {
    audio.playClick();
    this.screen = 'TITLE';
    this.isCareerMatch = false;
    this.simOverlay = null;
    this.simHighlights = [];
    this.careerPlayerDismissed = false;
    this.camMode = 'TITLE';
    this.camBlend = 0;
    this.ballVisible = false;
    this.callout = null;
    this.returnThrowActive = false;
    this.resetStumps();
    this.resetFielders();
    this.emitSnapshot(true);
  }

  public skipSimOverlay() {
    if (!this.simOverlay) return;
    audio.playClick();
    const wasPreEntry = this.simOverlay.kind === 'PRE_ENTRY';
    this.simOverlay = null;
    this.simOverlayTimer = 0;
    if (
      this.isCareerMatch &&
      !this.batterCard &&
      wasPreEntry &&
      this.getActiveStriker()?.isCareerPlayer &&
      (this.batterStats[this.strikerIndex]?.balls ?? 0) === 0
    ) {
      this.batterCard = this.buildBatterCard('WALK_IN');
      this.batterCardTimer = 3.2;
      this.phase = 'BATTER_INTRO';
    } else {
      this.prepareNextBall(false);
    }
    this.emitSnapshot(true);
  }

  public simulateMatchNow() {
    if (!this.isCareerMatch) return;
    audio.unlock();
    audio.playClick();
    this.screen = 'PLAYING';
    this.simulateRestOfMatchAndFinish(true);
  }

  public clearTransientInputs() {
    this.bufferedSwing = null;
  }

  public requestSwing(power: ShotPower, direction?: ShotDirection) {
    audio.unlock();
    if (this.screen !== 'PLAYING' || this.role !== 'BAT') return;
    const chosenDir = direction ?? this.shotDirection;
    this.shotDirection = chosenDir;

    if (this.phase === 'BALL_IN_FLIGHT' && !this.hasSwungThisBall) {
      this.executeSwing(power, chosenDir);
    } else if (this.phase === 'RUN_UP') {
      this.bufferedSwing = { power, direction: chosenDir, ttl: 0.38 };
    }
  }

  private executeSwing(power: ShotPower, direction: ShotDirection) {
    this.hasSwungThisBall = true;
    this.swingActive = true;
    this.swingTimer = BAT_SWING_DURATION;
    this.swingPower = power;
    this.swingDirection = direction;
    this.swingResolved = false;
    audio.playSwingWhoosh();
    this.evaluateBatBallContact();
  }

  public triggerBowlAction() {
    audio.unlock();
    if (this.screen !== 'PLAYING' || this.role !== 'BOWL') return;

    if (this.phase === 'BOWL_AIM') {
      this.phase = 'BOWL_RELEASE';
      this.releaseGauge = 0.05;
      this.releaseDir = 1;
      this.releaseSweetSpot = randRange(0.62, 0.8);
      audio.playClick();
      this.emitSnapshot(true);
    } else if (this.phase === 'BOWL_RELEASE') {
      // Career control attribute widens sweet spot slightly
      const bowler = this.getActiveBowler();
      const ctrlBonus = (bowler.ratings.bowling - 70) * 0.0022;
      const dist = Math.abs(this.releaseGauge - this.releaseSweetSpot);
      this.releaseAccuracy = clamp(1 - Math.max(0, dist - ctrlBonus) / 0.44, 0.15, 1.0);
      this.activeDelivery = this.buildPlayerDelivery();
      this.phase = 'RUN_UP';
      this.phaseTimer = 0;
      this.bowlerReleasePlayed = false;
      this.bowlerPos = { x: 0.65, y: 16.4 };
      this.bowlerLeapZ = 0;
      this.bowlerArmAngle = 0;
      this.bowlerFollowThrough = 0;
      if (this.releaseAccuracy >= 0.84) {
        this.showCallout('PERFECT RELEASE', this.activeDelivery.label, '#FACC15', 0.8);
      } else if (this.releaseAccuracy >= 0.55) {
        this.showCallout('GOOD LENGTH', this.activeDelivery.label, '#4ADE80', 0.75);
      } else {
        this.showCallout('LOOSE BALL', this.activeDelivery.label, '#F87171', 0.75);
      }
      audio.playClick();
      this.emitSnapshot(true);
    }
  }

  private prepareNextBall(immediate = false) {
    this.ballVisible = false;
    this.ballTrail = [];
    this.activeDelivery = null;
    this.hasSwungThisBall = false;
    this.swingActive = false;
    this.swingTimer = 0;
    this.swingResolved = false;
    this.bufferedSwing = null;
    this.ballBouncedSinceHit = false;
    this.ballMaxDist = 0;
    this.runnersSwapping = false;
    this.runnerCount = 0;
    this.runnerTimer = 0;
    this.batterRunProgress = 0;
    this.batterStrideY = 0;
    this.batterBacklift = 0;
    this.bowlerPos = { x: 0.65, y: 16.4 };
    this.bowlerLeapZ = 0;
    this.bowlerArmAngle = -0.35;
    this.bowlerFollowThrough = 0;
    this.bowlerReleasePlayed = false;
    this.returnThrowActive = false;
    this.umpireSignal = { kind: 'NONE', timer: 0 };
    this.lastHitAngle = undefined;
    this.lastHitDistance = undefined;
    this.lastDismissalFielder = '';
    this.camMode = 'PITCH';
    this.resetStumps();
    this.fielders.forEach((f) => {
      f.x = f.homeX;
      f.y = f.homeY;
      f.vx = 0;
      f.vy = 0;
      f.diving = false;
      f.diveTimer = 0;
      f.sliding = false;
      f.slideTimer = 0;
      f.hasBall = false;
      f.throwing = false;
      f.throwTimer = 0;
      f.facingAngle = Math.atan2(-f.homeY, -f.homeX);
    });

    if (this.role === 'BOWL') {
      this.phase = 'BOWL_AIM';
      this.phaseTimer = 0;
      this.bowlAimX = clamp(randRange(-0.45, 0.45), -1.3, 1.3);
      this.bowlAimY = randRange(-6.2, -3.2);
    } else {
      this.phase = 'PRE_DELIVERY';
      this.phaseTimer = 0;
      this.aimConfirmed = false;
      this.activeDelivery = this.buildAIDelivery();
    }
  }

  private buildAIDelivery(): ActiveDelivery {
    const bowler = this.getActiveBowler();
    const isSpinBowler = bowler.bowlingStyle.includes('SPIN');
    const progressFactor =
      this.mode === 'ENDLESS'
        ? clamp(this.legalBalls / 42 + this.runs / 140, 0, 1.15)
        : clamp(this.legalBalls / Math.max(6, this.maxBalls || 12), 0, 1);

    const pool: DeliveryKind[] = isSpinBowler
      ? ['OFFSPIN', 'LEGSPIN', 'OFF_CUTTER', 'LEG_CUTTER', 'SLOWER', 'HALF_LENGTH']
      : [
          'OFF_CUTTER',
          'LEG_CUTTER',
          'INSWING',
          'OUTSWING',
          'BOUNCER',
          'HALF_LENGTH',
          'YORKER',
          ...(progressFactor > 0.2 ? (['OFF_CUTTER', 'LEG_CUTTER', 'YORKER'] as DeliveryKind[]) : []),
        ];

    const kind = pool[Math.floor(Math.random() * pool.length)];
    const meta = DELIVERY_META[kind];
    const isWide = !this.freeHit && Math.random() < 0.065;
    const isNoBall = !this.freeHit && !isWide && Math.random() < 0.035;

    let targetX = randRange(-0.56, 0.56);
    if (isWide) {
      targetX = Math.random() < 0.5 ? randRange(-1.42, -1.14) : randRange(1.12, 1.4);
    } else if (kind === 'YORKER') {
      targetX = randRange(-0.34, 0.34);
    } else if (kind === 'FAST' || kind === 'HALF_LENGTH') {
      targetX = randRange(-0.48, 0.48);
    } else if (kind === 'OUTSWING' || kind === 'LEG_CUTTER') {
      // Moves away toward off (-X) from middle/off-stump
      targetX = randRange(-0.26, 0.28);
    } else if (kind === 'INSWING' || kind === 'OFF_CUTTER') {
      // Moves in toward stumps/leg (+X) from outside off
      targetX = randRange(-0.62, -0.05);
    } else if (kind === 'BOUNCER') {
      targetX = randRange(-0.44, 0.44);
    } else if (kind === 'OFFSPIN') {
      targetX = randRange(-0.68, -0.14);
    } else if (kind === 'LEGSPIN') {
      targetX = randRange(-0.14, 0.56);
    }

    const targetY = randRange(meta.lengthYRange[0], meta.lengthYRange[1]);
    // Dynamic opponent bowler strength scaling (Club ~55 = easier, Intl ~92 = tough!)
    const bowlerRating = bowler.ratings.bowling;
    const bowlerThreat = clamp((bowlerRating - 50) / 48, 0, 1); // 0..1
    const speedBoost = (0.82 + bowlerThreat * 0.34) * (1 + progressFactor * 0.08);
    const movementScale = 0.65 + bowlerThreat * 1.15;
    const speed = randRange(meta.speedRange[0], meta.speedRange[1]) * speedBoost;
    const swingAccel = randRange(meta.swingRange[0], meta.swingRange[1]) * movementScale;
    const spinTurn = randRange(meta.spinRange[0], meta.spinRange[1]) * movementScale;

    this.aiBowlerTarget = { x: targetX, y: targetY };
    this.lastDeliveryKind = kind;
    this.lastPitchX = targetX;
    this.lastPitchY = targetY;

    return {
      kind,
      label: isNoBall ? 'NO BALL' : isWide ? 'WIDE' : meta.label,
      targetX,
      targetY,
      speed,
      swingAccel,
      spinTurn,
      bounceFactor: meta.bounceFactor,
      releaseZ: kind === 'BOUNCER' ? 2.18 : kind === 'HALF_LENGTH' ? 2.04 : 1.98,
      isWide,
      isNoBall,
      hasBounced: false,
      color: isNoBall ? '#FACC15' : meta.color,
      difficulty: bowlerThreat,
    };
  }

  private wrapAngle(rad: number): number {
    let a = rad;
    while (a > Math.PI) a -= Math.PI * 2;
    while (a < -Math.PI) a += Math.PI * 2;
    return a;
  }

  public computeDeliveryRead(d: ActiveDelivery): DeliveryReadInfo {
    const lengthLabel: DeliveryReadInfo['lengthLabel'] = d.isWide
      ? 'WIDE'
      : d.targetY <= -7.0
      ? 'YORKER'
      : d.targetY >= -1.6
      ? 'SHORT'
      : d.targetY >= -4.2
      ? 'HALF LENGTH'
      : d.targetY <= -5.8
      ? 'FULL'
      : 'GOOD';

    let moveDir: DeliveryReadInfo['moveDir'] = 'STRAIGHT';
    let moveLabel = 'STRAIGHT ON';
    let center = 0;
    let halfSpan = 0.72;
    let recPower: ShotPower = 'DRIVE';
    let hint = 'STRAIGHT / DRIVE';

    if (d.isWide) {
      moveDir = d.targetX < 0 ? 'OUT' : 'IN';
      moveLabel = d.targetX < 0 ? '← WAY OFF' : 'WAY LEG →';
      center = d.targetX < 0 ? -1.18 : 1.18;
      halfSpan = 0.65;
      recPower = 'DEFEND';
      hint = d.targetX < 0 ? 'LEAVE / CUT WIDE' : 'LEAVE / GLANCE';
    } else if (d.kind === 'YORKER') {
      moveLabel = 'AT THE TOES';
      center = 0;
      halfSpan = 0.56;
      recPower = 'DEFEND';
      hint = 'BLOCK / STR DRIVE';
    } else if (d.kind === 'BOUNCER') {
      moveLabel = 'HIGH BOUNCE ↑';
      recPower = 'LOFT';
      if (d.targetX < -0.22) {
        center = -1.42;
        halfSpan = 0.74;
        hint = 'CUT POINT / 3RD';
      } else {
        center = 1.46;
        halfSpan = 0.76;
        hint = 'PULL SQ LEG / MID-WKT';
      }
    } else if (d.kind === 'OFF_CUTTER') {
      moveDir = 'IN';
      moveLabel = 'CUTS IN →';
      center = 0.58;
      halfSpan = 0.66;
      recPower = 'DRIVE';
      hint = 'WITH CUT · MID-ON';
    } else if (d.kind === 'LEG_CUTTER') {
      moveDir = 'OUT';
      moveLabel = '← CUTS AWAY';
      center = -0.66;
      halfSpan = 0.66;
      recPower = 'DRIVE';
      hint = 'WITH CUT · COVER';
    } else if (d.kind === 'INSWING') {
      moveDir = 'IN';
      moveLabel = 'SWINGS IN →';
      center = 0.5;
      halfSpan = 0.64;
      recPower = 'DRIVE';
      hint = 'SWINGS IN · MID-ON';
    } else if (d.kind === 'OUTSWING') {
      moveDir = 'OUT';
      moveLabel = '← SWINGS OUT';
      center = -0.64;
      halfSpan = 0.64;
      recPower = 'DRIVE';
      hint = 'DRIVE COVER / OFF';
    } else if (d.kind === 'OFFSPIN') {
      moveDir = 'IN';
      moveLabel = 'TURNS IN →';
      center = 0.64;
      halfSpan = 0.7;
      recPower = 'DRIVE';
      hint = 'SWEEP / MID-WKT';
    } else if (d.kind === 'LEGSPIN') {
      moveDir = 'OUT';
      moveLabel = '← TURNS OUT';
      center = -0.62;
      halfSpan = 0.7;
      recPower = 'DRIVE';
      hint = 'DRIVE COVER / POINT';
    } else if (d.kind === 'HALF_LENGTH') {
      moveLabel = 'NIP & BOUNCE';
      recPower = 'DRIVE';
      if (d.targetX < -0.18) {
        center = -0.78;
        halfSpan = 0.68;
        hint = 'DRIVE COVER / OFF';
      } else if (d.targetX > 0.18) {
        center = 0.78;
        halfSpan = 0.68;
        hint = 'WORK MID-WKT / ON';
      } else {
        center = 0;
        halfSpan = 0.76;
        hint = 'STRAIGHT / MID-ON';
      }
    } else {
      if (d.targetX < -0.22) {
        center = -0.66;
        halfSpan = 0.72;
        hint = 'DRIVE OFF / COVER';
      } else if (d.targetX > 0.22) {
        center = 0.66;
        halfSpan = 0.72;
        hint = 'FLICK MID-WKT / ON';
      } else {
        center = 0;
        halfSpan = 0.76;
        hint = 'STRAIGHT DRIVE';
      }
    }

    return {
      kind: d.kind,
      label: d.label,
      lengthLabel,
      moveDir,
      moveLabel,
      recommendedPower: recPower,
      meritAngleMin: this.wrapAngle(center - halfSpan),
      meritAngleMax: this.wrapAngle(center + halfSpan),
      meritAngleCenter: center,
      hint,
      color: d.color,
    };
  }

  private buildPlayerDelivery(): ActiveDelivery {
    const bowler = this.getActiveBowler();
    const skillFactor = 0.85 + (bowler.ratings.bowling / 100) * 0.25;

    let kind: DeliveryKind = 'FAST';
    if (this.selectedBowlKind === 'FAST') {
      kind = this.bowlAimY > -1.5 ? 'BOUNCER' : 'FAST';
    } else if (this.selectedBowlKind === 'SWING') {
      kind = this.bowlAimX >= 0 ? 'OUTSWING' : 'INSWING';
    } else if (this.selectedBowlKind === 'SPIN') {
      kind = this.bowlAimX <= 0 ? 'OFFSPIN' : 'LEGSPIN';
    } else {
      kind = 'YORKER';
    }

    const meta = DELIVERY_META[kind];
    const scatter = (1 - this.releaseAccuracy) * 0.72;
    const targetX = this.bowlAimX + randRange(-scatter, scatter);
    const targetY = clamp(this.bowlAimY + randRange(-scatter * 1.8, scatter * 1.8), -9.1, 2.2);
    const isWide = Math.abs(targetX) > 1.05;
    const isNoBall = !isWide && this.releaseAccuracy < 0.24 && Math.random() < 0.45;
    const speed =
      randRange(meta.speedRange[0], meta.speedRange[1]) * (0.86 + this.releaseAccuracy * 0.2) * skillFactor;

    this.lastDeliveryKind = kind;
    this.lastPitchX = targetX;
    this.lastPitchY = targetY;

    return {
      kind,
      label: meta.label,
      targetX,
      targetY,
      speed,
      swingAccel: randRange(meta.swingRange[0], meta.swingRange[1]) * (0.6 + this.releaseAccuracy * 0.6) * skillFactor,
      spinTurn: randRange(meta.spinRange[0], meta.spinRange[1]) * (0.6 + this.releaseAccuracy * 0.7) * skillFactor,
      bounceFactor: meta.bounceFactor,
      releaseZ: 2.02,
      isWide,
      isNoBall,
      hasBounced: false,
      color: meta.color,
      difficulty: this.releaseAccuracy,
    };
  }

  private releaseBallFromBowler() {
    const d = this.activeDelivery;
    if (!d) return;

    this.phase = 'BALL_IN_FLIGHT';
    this.phaseTimer = 0;
    this.ballVisible = true;
    this.ballTrail = [];
    this.bowlerReleasePlayed = true;
    this.bowlerFollowThrough = 0.01;

    const startX = 0.55;
    const startY = BOWLER_CREASE_Y - 0.1;
    const startZ = d.releaseZ;

    this.ballPos = { x: startX, y: startY, z: startZ };
    const vy = -d.speed;
    const timeToBounce = Math.max(0.24, Math.abs((d.targetY - startY) / vy));
    const vx = (d.targetX - startX - 0.5 * d.swingAccel * timeToBounce * timeToBounce) / timeToBounce;
    const vz = (0.04 - startZ + 0.5 * GRAVITY * timeToBounce * timeToBounce) / timeToBounce;

    this.ballVel = { x: vx, y: vy, z: vz };

    const isSpin = d.kind.includes('SPIN') || d.kind === 'SLOWER';
    const speedRaw = isSpin
      ? 82 + (d.speed - 14) * 3.8
      : 118 + (d.speed - 19) * 4.5;
    this.ballSpeedKmh = Math.round(clamp(speedRaw, 78, 154));

    if (this.role === 'BOWL') {
      this.hasSwungThisBall = false;
    }
  }

  public step(rawDt: number) {
    const dt = Math.min(rawDt, 0.05);
    this.worldTime += dt;

    for (const c of this.clouds) {
      c.x += c.speed * dt;
      if (c.x > 1.25) c.x = -c.w - 0.1;
    }
    for (const b of this.birds) {
      b.x += b.speed * dt;
      b.wingPhase += dt * 7.5;
      if (b.x > 1.15) {
        b.x = -0.1;
        b.y = 0.07 + Math.random() * 0.13;
      }
    }

    if (this.screen === 'PAUSED') return;

    this.flashAlpha = Math.max(0, this.flashAlpha - dt * 3.8);
    this.boundaryRingFlash = Math.max(0, this.boundaryRingFlash - dt * 1.4);
    this.crowdExcitement = lerp(this.crowdExcitement, 0.22, dt * 0.9);
    this.timingBannerTimer = Math.max(0, this.timingBannerTimer - dt);

    if (this.shakeTime > 0) this.shakeTime = Math.max(0, this.shakeTime - dt);

    if (this.fireworksTimer > 0) {
      this.fireworksTimer = Math.max(0, this.fireworksTimer - dt);
      if (Math.random() < dt * 7.5) {
        this.spawnFireworkBurst(randRange(-48, 48), randRange(26, 62), randRange(8, 22));
      }
    }

    if (this.callout) {
      this.callout.life -= dt;
      if (this.callout.life <= 0) this.callout = null;
    }

    if (this.umpireSignal.timer > 0) {
      this.umpireSignal.timer = Math.max(0, this.umpireSignal.timer - dt);
      if (this.umpireSignal.timer === 0) this.umpireSignal.kind = 'NONE';
    }

    if (this.hitstopTimer > 0) {
      this.hitstopTimer = Math.max(0, this.hitstopTimer - dt);
      return;
    }

    this.updateParticles(dt);
    this.updateFlyingStumps(dt);
    this.updateTrail(dt);

    // Biomechanical batter stance shift (respects RHB/LHB!)
    const striker = this.getActiveStriker();
    const handSign = striker.hand === 'LHB' ? -1 : 1;
    const baseShift = handSign * 0.12;
    const targetShiftX =
      baseShift + (this.shotDirection === 'OFF' ? -0.34 : this.shotDirection === 'LEG' ? 0.32 : 0);
    this.batterShiftX = lerp(this.batterShiftX, targetShiftX, Math.min(1, dt * 11));

    // Smooth stride forward/back during swing
    const targetStride = this.swingActive
      ? this.swingPower === 'DEFEND'
        ? 0.55
        : this.swingPower === 'DRIVE'
        ? 0.72
        : 0.42
      : 0;
    this.batterStrideY = lerp(this.batterStrideY, targetStride, Math.min(1, dt * 14));

    if (this.swingActive) {
      this.swingTimer -= dt;
      if (this.swingTimer <= 0) this.swingActive = false;
    }

    if (this.bufferedSwing) {
      this.bufferedSwing.ttl -= dt;
      if (this.bufferedSwing.ttl <= 0) this.bufferedSwing = null;
    }

    // Bowler follow-through momentum after release
    if (this.bowlerFollowThrough > 0 && this.bowlerFollowThrough < 1) {
      this.bowlerFollowThrough = Math.min(1, this.bowlerFollowThrough + dt * 2.2);
      this.bowlerPos.y = lerp(BOWLER_CREASE_Y + 0.15, BOWLER_CREASE_Y - 1.55, this.bowlerFollowThrough);
      this.bowlerArmAngle += dt * 10 * (1 - this.bowlerFollowThrough * 0.85);
      this.bowlerLeapZ = Math.max(0, this.bowlerLeapZ - dt * 2.5);
    }

    // Return throw ball arc animation after fielding stop
    if (this.returnThrowActive) {
      this.returnThrowT += dt * 2.2;
      if (this.returnThrowT >= 1) {
        this.returnThrowActive = false;
      } else {
        const t = this.returnThrowT;
        this.ballPos.x = lerp(this.returnThrowStart.x, 0, t);
        this.ballPos.y = lerp(this.returnThrowStart.y, STRIKER_STUMPS_Y, t);
        this.ballPos.z = lerp(this.returnThrowStart.z, 0.9, t) + Math.sin(t * Math.PI) * 3.8;
      }
    }

    // Camera blending
    const desiredBlend = this.camMode === 'OUTFIELD' ? 1 : 0;
    this.camBlend = lerp(this.camBlend, desiredBlend, Math.min(1, dt * 5.2));
    if (this.camMode === 'OUTFIELD') {
      const targetCamX = clamp(this.ballPos.x * 0.42, -26, 26);
      const targetCamY = clamp(this.ballPos.y * 0.48 + 8, -10, 32);
      this.camX = lerp(this.camX, targetCamX, Math.min(1, dt * 4.5));
      this.camY = lerp(this.camY, targetCamY, Math.min(1, dt * 4.5));
    } else {
      this.camX = lerp(this.camX, 0, Math.min(1, dt * 6));
      this.camY = lerp(this.camY, 0, Math.min(1, dt * 6));
    }

    if (this.screen !== 'PLAYING') return;

    this.phaseTimer += dt;

    switch (this.phase) {
      case 'BOWL_AIM':
        this.batterBacklift = lerp(this.batterBacklift, 0.1, dt * 5);
        break;

      case 'BOWL_RELEASE': {
        const speed = 1.45;
        this.releaseGauge += this.releaseDir * speed * dt;
        if (this.releaseGauge >= 1) {
          this.releaseGauge = 1;
          this.releaseDir = -1;
        } else if (this.releaseGauge <= 0) {
          this.releaseGauge = 0;
          this.releaseDir = 1;
        }
        break;
      }

      case 'PRE_DELIVERY':
        this.batterBacklift = lerp(this.batterBacklift, this.aimConfirmed ? 0.28 : 0.14, dt * 5);
        // Never bowl before the batter sets / confirms their shot direction!
        if (this.role === 'BAT' && !this.aimConfirmed) {
          this.phaseTimer = 0;
          break;
        }
        if (this.phaseTimer >= 0.48) {
          this.phase = 'RUN_UP';
          this.phaseTimer = 0;
          this.bowlerPos = { x: 0.65, y: 16.4 };
        }
        break;

      case 'RUN_UP': {
        const runDur = 0.84;
        const p = clamp(this.phaseTimer / runDur, 0, 1);
        // Realistic acceleration curve
        const accelP = p < 0.7 ? (p / 0.7) * (p / 0.7) * 0.66 : 0.66 + ((p - 0.7) / 0.3) * 0.34;
        this.bowlerPos.y = lerp(16.4, BOWLER_CREASE_Y + 0.15, accelP);
        this.bowlerRunCycle += dt * (11 + p * 10);
        // Gather leap right before delivery stride (p in 0.74..1.0)
        if (p > 0.72) {
          const lp = (p - 0.72) / 0.28;
          this.bowlerLeapZ = Math.sin(lp * Math.PI) * 0.58;
          this.bowlerArmAngle = -Math.PI * 0.2 + lp * Math.PI * 1.42;
        } else {
          this.bowlerLeapZ = 0;
          this.bowlerArmAngle = -0.35 + Math.sin(this.bowlerRunCycle) * 0.32;
        }
        // Batter raises bat into smooth backlift as bowler gathers
        this.batterBacklift = lerp(this.batterBacklift, Math.min(1, p * 1.25), dt * 8);
        if (p >= 1) {
          this.releaseBallFromBowler();
        }
        break;
      }

      case 'BALL_IN_FLIGHT':
        this.stepBallInFlight(dt);
        break;

      case 'BALL_HIT':
        this.stepBallHit(dt);
        break;

      case 'WICKET_ANIM':
        if (this.phaseTimer >= WICKET_ANIM_DURATION) {
          this.finishBallCycle();
        }
        break;

      case 'BALL_RESULT':
        if (this.phaseTimer >= RESULT_DISPLAY_DURATION) {
          this.finishBallCycle();
        }
        break;

      case 'CAREER_SIM':
        this.simOverlayTimer -= dt;
        if (this.simOverlayTimer <= 0) {
          const wasPreEntry = this.simOverlay?.kind === 'PRE_ENTRY';
          this.simOverlay = null;
          if (
            this.isCareerMatch &&
            !this.batterCard &&
            wasPreEntry &&
            this.getActiveStriker()?.isCareerPlayer &&
            (this.batterStats[this.strikerIndex]?.balls ?? 0) === 0
          ) {
            this.batterCard = this.buildBatterCard('WALK_IN');
            this.batterCardTimer = 3.2;
            this.phase = 'BATTER_INTRO';
          } else {
            this.prepareNextBall(false);
          }
          this.emitSnapshot(true);
        }
        break;

      case 'BATTER_INTRO':
        this.batterCardTimer -= dt;
        if (this.batterCardTimer <= 0) {
          this.batterCard = null;
          this.prepareNextBall(false);
          this.emitSnapshot(true);
        }
        break;

      case 'BATTER_OUT':
        this.batterCardTimer -= dt;
        if (this.batterCardTimer <= 0) {
          this.batterCard = null;
          this.simulateRestOfMatchAndFinish(true);
        }
        break;
    }

    this.snapshotAccum += dt;
    if (this.snapshotAccum >= 0.08) {
      this.snapshotAccum = 0;
      this.emitSnapshot(false);
    }
  }

  private stepBallInFlight(dt: number) {
    const d = this.activeDelivery;
    if (!d) return;

    this.ballSpinAngle += dt * (d.kind.includes('SPIN') ? 26 : 16);

    if (!d.hasBounced) {
      this.ballVel.x += d.swingAccel * dt;
    }

    this.ballPos.x += this.ballVel.x * dt;
    this.ballPos.y += this.ballVel.y * dt;
    this.ballVel.z -= GRAVITY * dt;
    this.ballPos.z += this.ballVel.z * dt;

    this.ballTrail.push({ x: this.ballPos.x, y: this.ballPos.y, z: this.ballPos.z, age: 0 });
    if (this.ballTrail.length > 18) this.ballTrail.shift();

    if (this.ballPos.z <= 0.04 && this.ballVel.z < 0 && !d.hasBounced) {
      this.ballPos.z = 0.04;
      d.hasBounced = true;
      this.ballVel.z = Math.abs(this.ballVel.z) * d.bounceFactor;
      this.ballVel.x += d.spinTurn;
      this.ballVel.y *= 0.96;
      audio.playBounce();
      this.spawnDustBurst(this.ballPos.x, this.ballPos.y, 9, '#E6CFA8');
    }

    if (this.role === 'BAT' && this.bufferedSwing && !this.hasSwungThisBall) {
      if (this.ballPos.y < -4.2) {
        const { power, direction } = this.bufferedSwing;
        this.bufferedSwing = null;
        this.executeSwing(power, direction);
      }
    }

    if (this.role === 'BOWL' && !this.hasSwungThisBall && this.ballPos.y <= -7.9) {
      this.performAIBatSwing();
    }

    if (this.role === 'BAT' && this.hasSwungThisBall && !this.swingResolved) {
      this.evaluateBatBallContact();
    }

    // Stumps collision
    if (this.ballPos.y <= STRIKER_STUMPS_Y + 0.16 && this.ballPos.y >= STRIKER_STUMPS_Y - 0.8) {
      const hitWidth = Math.abs(this.ballPos.x) <= STUMP_HALF_WIDTH;
      const hitHeight = this.ballPos.z <= STUMP_HEIGHT + 0.06;
      if (hitWidth && hitHeight && this.strikerStumpsIntact) {
        if (this.freeHit || d.isNoBall) {
          this.shatterStumps();
          this.resolveBallOutcome(d.isNoBall ? 'NO_BALL' : 'DOT', d.isNoBall ? 1 : 0, 'FREE HIT SAFE!');
          return;
        }
        this.shatterStumps();
        this.resolveBallOutcome('WICKET_BOWLED', 0, 'TIMBER! STUMPS SHATTERED');
        return;
      }
    }

    // LBW
    if (
      !this.hasSwungThisBall &&
      !d.isWide &&
      !d.isNoBall &&
      !this.freeHit &&
      this.ballPos.y <= STRIKER_CREASE_Y - 0.05 &&
      this.ballPos.y >= STRIKER_CREASE_Y - 0.45 &&
      Math.abs(this.ballPos.x) <= 0.22 &&
      this.ballPos.z <= 0.65 &&
      d.hasBounced &&
      Math.random() < 0.28
    ) {
      this.resolveBallOutcome('WICKET_LBW', 0, 'PLUMB IN FRONT · LBW!');
      return;
    }

    if (this.ballPos.y < STRIKER_STUMPS_Y - 2.6) {
      if (d.isNoBall) {
        this.resolveBallOutcome('NO_BALL', 1, 'OVERSTEPPED · FREE HIT NEXT');
      } else if (d.isWide) {
        this.resolveBallOutcome('WIDE', 1, 'DOWN THE CHANNEL · +1');
      } else {
        this.resolveBallOutcome('DOT', 0, 'BEATEN OUTSIDE STUMP');
      }
    }
  }

  private evaluateBatBallContact() {
    if (this.swingResolved || !this.activeDelivery) return;

    const d = this.activeDelivery;
    const read = this.computeDeliveryRead(d);
    const striker = this.getActiveStriker();
    const bowler = this.getActiveBowler();
    const confBonus = (this.batterConfidence - 50) * 0.00045;
    // Opponent bowler strength narrows the sweet spot dynamically! Elite bowlers (~93) are tough!
    const bowlerPenalty = (bowler.ratings.bowling - 66) * 0.0014;

    // Merit Match: check if player's 360° aim angle & shot power respect the ball's line/length/movement
    const angDiff = Math.abs(this.wrapAngle(this.aimAngle - read.meritAngleCenter));
    const halfSpan = Math.abs(this.wrapAngle(read.meritAngleMax - read.meritAngleCenter));
    const isBehindWicket = Math.abs(this.aimAngle) > 2.05;
    const isYorker = read.lengthLabel === 'YORKER';
    const isShort = read.lengthLabel === 'SHORT';

    let meritScore = 1.0;
    if (angDiff > halfSpan) {
      const over = angDiff - halfSpan;
      meritScore = clamp(1 - over * 0.56, 0.25, 1.0);
    }

    // Discourage mindless blind slogging behind the wicket on full/yorker/straight balls
    let meritWarning = '';
    if (isBehindWicket && !isShort && !d.isWide) {
      meritScore *= 0.36;
      meritWarning = 'WRONG SHOT · BEHIND';
    } else if (isYorker && this.swingPower === 'LOFT') {
      meritScore *= 0.42;
      meritWarning = 'TOUGH YORKER · BLOCK!';
    } else if (isShort && this.swingPower === 'DRIVE' && Math.abs(this.aimAngle) < 0.55) {
      meritScore *= 0.56;
      meritWarning = 'SHORT BALL · PULL/CUT';
    } else if (d.isWide && this.swingPower !== 'DEFEND') {
      meritScore *= 0.54;
      meritWarning = 'CHASING WIDE!';
    } else if (meritScore < 0.62) {
      meritWarning = 'AGAINST THE LINE';
    }

    const timingBonus = clamp(
      (striker.ratings.timing - 68) * 0.0008 + confBonus - bowlerPenalty - (1 - meritScore) * 0.032,
      -0.062,
      0.036
    );
    const contactY = STRIKER_CREASE_Y + 0.3;
    const forwardSpeed = Math.max(8, Math.abs(this.ballVel.y));
    const timeDiff = (this.ballPos.y - contactY) / forwardSpeed;

    const isDefend = this.swingPower === 'DEFEND';
    const maxWindow = Math.max(0.132, (isDefend ? 0.28 : 0.235) + timingBonus);
    if (Math.abs(timeDiff) > maxWindow) {
      if (timeDiff > maxWindow) return;
      this.swingResolved = true;
      this.lastTiming = 'MISS';
      this.batterConfidence = clamp(this.batterConfidence - 8, 20, 100);
      this.timingBannerTimer = 0.85;
      if (meritWarning) {
        this.showCallout('BEATEN!', meritWarning, '#FCA5A5', 0.72);
      }
      return;
    }

    this.swingResolved = true;
    const absT = Math.abs(timeDiff);
    const directionMatch = meritScore >= 0.72 || isDefend;

    this.timingFeedbackValue = clamp(timeDiff / 0.2, -1, 1);
    this.timingBannerTimer = 1.0;

    if (isDefend) {
      this.lastTiming = 'DEFENSE';
      this.batterConfidence = clamp(this.batterConfidence + (isYorker ? 5 : 2), 20, 100);
      this.launchHitBall(0.28 + meritScore * 0.14, this.swingDirection, 'DEFEND', absT, true, meritScore, meritWarning);
      return;
    }

    const perfectBand = 0.068 + timingBonus;
    const goodBand = 0.142 + timingBonus;

    // Very poor merit shot + slightly off timing = risk of edge/mishit directly backward or popped up!
    if (absT <= perfectBand && directionMatch && meritScore >= 0.78) {
      this.lastTiming = 'PERFECT';
      this.batterConfidence = clamp(this.batterConfidence + 14, 20, 100);
      this.launchHitBall(1.0 * (0.85 + meritScore * 0.15), this.swingDirection, this.swingPower, absT, true, meritScore, meritWarning);
    } else if (absT <= goodBand) {
      this.lastTiming = meritScore < 0.62 ? 'EARLY' : 'GOOD';
      this.batterConfidence = clamp(this.batterConfidence + (meritScore >= 0.72 ? 6 : -3), 20, 100);
      const q = (directionMatch ? 0.84 : 0.62) * (0.58 + meritScore * 0.42);
      this.launchHitBall(q, this.swingDirection, this.swingPower, absT, directionMatch, meritScore, meritWarning);
    } else {
      this.lastTiming = timeDiff > 0 ? 'EARLY' : 'LATE';
      this.batterConfidence = clamp(this.batterConfidence - 5, 20, 100);
      const q = (directionMatch ? 0.46 : 0.3) * (0.55 + meritScore * 0.45);
      this.launchHitBall(q, this.swingDirection, this.swingPower, absT, directionMatch, meritScore, meritWarning);
    }
  }

  private performAIBatSwing() {
    const d = this.activeDelivery;
    if (!d) return;
    this.hasSwungThisBall = true;
    this.swingActive = true;
    this.swingTimer = BAT_SWING_DURATION;

    if (d.isWide) {
      this.swingResolved = true;
      return;
    }

    const missChance = 0.18 + this.releaseAccuracy * 0.26;
    if (Math.random() < missChance) {
      this.swingResolved = true;
      this.lastTiming = 'MISS';
      return;
    }

    const dir: ShotDirection =
      this.ballPos.x < -0.25 ? 'OFF' : this.ballPos.x > 0.25 ? 'LEG' : 'STRAIGHT';
    const power: ShotPower =
      this.releaseAccuracy > 0.78
        ? Math.random() < 0.55
          ? 'DEFEND'
          : 'DRIVE'
        : Math.random() < 0.42
        ? 'LOFT'
        : 'DRIVE';

    this.swingDirection = dir;
    this.swingPower = power;
    this.swingResolved = true;

    const quality = clamp(
      (1.05 - this.releaseAccuracy * 0.55) * randRange(0.45, 1.05),
      0.24,
      0.98
    );
    this.launchHitBall(quality, dir, power, (1 - quality) * 0.14, true);
  }

  private launchHitBall(
    quality: number,
    direction: ShotDirection,
    power: ShotPower,
    _absTimeDiff: number,
    directionMatch: boolean,
    meritScore = 1.0,
    meritWarning = ''
  ) {
    const striker = this.getActiveStriker();
    const powerScale = 0.94 + (striker.ratings.power / 100) * 0.16;

    let angle = this.role === 'BAT' ? this.aimAngle : 0;
    if (this.role !== 'BAT') {
      if (direction === 'OFF') angle = randRange(-1.18, -0.42);
      else if (direction === 'LEG') angle = randRange(0.42, 1.18);
      else angle = randRange(-0.32, 0.32);
    } else {
      // Precision follows the 360° joystick angle; poor timing OR poor merit sprays wider!
      const spread = quality >= 0.88 && meritScore >= 0.78 ? 0.08 : quality >= 0.62 ? 0.18 : 0.38;
      angle += randRange(-spread, spread);
    }

    if (!directionMatch && this.role !== 'BAT') {
      angle += randRange(-0.42, 0.42);
    }

    let speed = 12;
    let elevAngle = 0.2;

    if (power === 'DEFEND') {
      speed = randRange(5.2, 10.8);
      elevAngle = randRange(0.03, 0.11);
      this.ballBouncedSinceHit = true;
    } else if (power === 'DRIVE') {
      // Stroke shots stay crisp along the carpet so timing & gaps yield maximum runs instead of cheap catches!
      const cappedQ = meritScore < 0.55 ? Math.min(quality, 0.62) : quality;
      speed = (lerp(13.5, 32.8, cappedQ) + randRange(-1.0, 2.2)) * powerScale;
      if (meritScore < 0.48 && quality < 0.5) {
        // Only severe wrong-line mishits pop up slightly
        elevAngle = randRange(0.32, 0.5);
        this.ballBouncedSinceHit = false;
      } else {
        elevAngle = randRange(0.04, 0.11);
        this.ballBouncedSinceHit = true; // Grounded carpet stroke!
      }
    } else {
      // LOFTED shot: middled sweet-spot sails cleanly over the field; off-middle pops high & catchable!
      const isMiddled = quality >= 0.76 && meritScore >= 0.68;
      if (isMiddled) {
        speed = (lerp(24.5, 35.0, quality) + randRange(0.0, 2.8)) * powerScale;
        elevAngle = randRange(0.45, 0.58);
      } else {
        speed = (lerp(10.5, 20.5, quality) + randRange(-1.0, 1.8)) * powerScale;
        elevAngle = randRange(0.76, 1.06); // High hanging skyball — easy catch if not middled!
      }
    }

    const horizSpeed = speed * Math.cos(elevAngle);
    this.ballVel = {
      x: Math.sin(angle) * horizSpeed,
      y: Math.cos(angle) * horizSpeed,
      z: speed * Math.sin(elevAngle),
    };

    this.lastHitAngle = angle;
    if (power === 'LOFT') {
      this.ballBouncedSinceHit = false;
    }
    this.ballMaxDist = 0;
    this.ballTrail = [];
    this.phase = 'BALL_HIT';
    this.phaseTimer = 0;
    this.camMode = power === 'DEFEND' ? 'PITCH' : 'OUTFIELD';

    audio.playBatCrack(quality);
    if (quality >= 0.88 && meritScore >= 0.78) {
      this.hitstopTimer = 0.055;
      this.triggerShake(0.32, 11);
      this.flashAlpha = 0.28;
      this.flashColor = '#FEF08A';
      this.crowdExcitement = 0.95;
      this.spawnSparkBurst(this.ballPos.x, this.ballPos.y, this.ballPos.z, 20, '#FACC15');
      if (this.role === 'BAT') {
        this.showCallout('PERFECT!', 'ON THE MERIT!', '#FACC15', 0.78);
      }
    } else if (meritWarning && this.role === 'BAT' && power !== 'DEFEND') {
      this.triggerShake(0.14, 4.5);
      this.showCallout('MISHIT!', meritWarning, '#FCA5A5', 0.82);
    } else if (quality >= 0.65) {
      this.hitstopTimer = 0.032;
      this.triggerShake(0.18, 5.5);
      this.flashAlpha = 0.14;
      this.flashColor = '#FFFFFF';
      this.spawnSparkBurst(this.ballPos.x, this.ballPos.y, this.ballPos.z, 12, '#FDE68A');
      if (this.role === 'BAT') {
        this.showCallout('WELL HIT', direction, '#4ADE80', 0.6);
      }
    } else if (power === 'DEFEND') {
      this.spawnDustBurst(this.ballPos.x, this.ballPos.y, 7, '#E6CFA8');
    } else {
      this.triggerShake(0.12, 3.5);
      if (this.role === 'BAT') {
        this.showCallout(this.lastTiming === 'EARLY' ? 'EARLY!' : 'LATE!', 'MISTIMED', '#FCA5A5', 0.6);
      }
    }

    if (power !== 'DEFEND') {
      this.runnersSwapping = true;
      this.runnerCount = 1;
      this.runnerTimer = 0;
    }
  }

  private stepBallHit(dt: number) {
    this.ballSpinAngle += dt * 18;
    const drag = this.ballPos.z > 0.15 ? 0.16 : 0.9;
    this.ballVel.x *= 1 - drag * dt;
    this.ballVel.y *= 1 - drag * dt;

    this.ballPos.x += this.ballVel.x * dt;
    this.ballPos.y += this.ballVel.y * dt;
    this.ballVel.z -= GRAVITY * dt;
    this.ballPos.z += this.ballVel.z * dt;

    if (this.ballPos.z <= 0.05) {
      this.ballPos.z = 0.05;
      if (Math.abs(this.ballVel.z) > 1.2) {
        this.ballVel.z = Math.abs(this.ballVel.z) * 0.48;
        this.ballVel.x *= 0.85;
        this.ballVel.y *= 0.85;
        audio.playBounce();
        this.spawnDustBurst(this.ballPos.x, this.ballPos.y, 6, '#65A30D');
      } else {
        this.ballVel.z = 0;
      }
      this.ballBouncedSinceHit = true;
    }

    this.ballTrail.push({ x: this.ballPos.x, y: this.ballPos.y, z: this.ballPos.z, age: 0 });
    if (this.ballTrail.length > 26) this.ballTrail.shift();

    const distFromPitch = Math.hypot(this.ballPos.x, this.ballPos.y);
    if (distFromPitch > this.ballMaxDist) this.ballMaxDist = distFromPitch;
    this.lastHitDistance = this.ballMaxDist;

    // Runners sprint boosted by batter speed rating
    const striker = this.getActiveStriker();
    const runSpeed = 0.56 + (striker.ratings.speed / 100) * 0.2;
    if (this.runnersSwapping) {
      this.runnerTimer += dt * runSpeed;
      this.batterRunProgress = Math.min(1, this.runnerTimer);
    }

    // Boundary check
    const ell = inEllipse(this.ballPos.x, this.ballPos.y, BOUNDARY_RX, BOUNDARY_RY);
    if (ell >= 1.0) {
      this.lastHitDistance = Math.max(distFromPitch, 64);
      if (!this.ballBouncedSinceHit) {
        this.lastHitDistance = Math.round(distFromPitch + 14);
        this.boundaryRingFlash = 1.0;
        this.fireworksTimer = 1.35;
        this.triggerShake(0.42, 10);
        this.spawnSparkBurst(this.ballPos.x, this.ballPos.y, Math.max(1, this.ballPos.z), 32, '#FACC15');
        this.resolveBallOutcome('SIX', 6, `${Math.round(distFromPitch + 14)}m HUGE HIT!`);
      } else {
        this.boundaryRingFlash = 0.8;
        this.triggerShake(0.24, 6);
        this.spawnSparkBurst(this.ballPos.x, this.ballPos.y, 0.6, 18, '#38BDF8');
        this.resolveBallOutcome('FOUR', 4, 'RACES TO THE ROPE!');
      }
      return;
    }

    // Hyper-active predictive fielder interception, athletic diving stops & sharp catching!
    const horizSpeed = Math.hypot(this.ballVel.x, this.ballVel.y);
    let intercepted = false;
    for (const f of this.fielders) {
      if (f.diving) {
        f.diveTimer += dt;
        f.x += f.vx * dt;
        f.y += f.vy * dt;
        f.vx *= 1 - 3.4 * dt;
        f.vy *= 1 - 3.4 * dt;
        if (f.diveTimer > 0.6) f.diving = false;
      } else if (f.sliding) {
        f.slideTimer += dt;
        f.x += f.vx * dt;
        f.y += f.vy * dt;
        f.vx *= 1 - 4.0 * dt;
        f.vy *= 1 - 4.0 * dt;
        if (Math.random() < dt * 18) this.spawnDustBurst(f.x, f.y, 1, '#4ADE80');
        if (f.slideTimer > 0.48) f.sliding = false;
      } else {
        // Predictive intercept look-ahead along ball velocity
        const lookAhead = clamp(Math.hypot(this.ballPos.x - f.x, this.ballPos.y - f.y) / 14, 0, 0.42);
        const predX = this.ballPos.x + this.ballVel.x * lookAhead;
        const predY = this.ballPos.y + this.ballVel.y * lookAhead;
        const dx = predX - f.x;
        const dy = predY - f.y;
        const d = Math.hypot(dx, dy);
        if (d > 0.25) {
          const maxSpd = 8.8 + (f.speedRating / 100) * 3.1;
          const desiredVx = (dx / d) * maxSpd;
          const desiredVy = (dy / d) * maxSpd;
          const accel = 23.0;
          f.vx = lerp(f.vx, desiredVx, Math.min(1, dt * accel * 0.5));
          f.vy = lerp(f.vy, desiredVy, Math.min(1, dt * accel * 0.5));
          f.x += f.vx * dt;
          f.y += f.vy * dt;
          f.facingAngle = Math.atan2(f.vy, f.vx);
          f.runCycle += dt * (4.5 + Math.hypot(f.vx, f.vy) * 1.2);
        }
      }

      const distToBall = Math.hypot(this.ballPos.x - f.x, this.ballPos.y - f.y);
      const catchGrace = this.phaseTimer > 0.22;
      const catchReach = 2.4 + (f.speedRating / 100) * 0.42;
      if (catchGrace && !this.ballBouncedSinceHit && this.ballPos.z <= 2.45 && this.ballPos.z >= 0.05 && distToBall < catchReach) {
        f.diving = true;
        f.diveTimer = 0;
        f.hasBall = true;
        this.lastDismissalFielder = f.role;
        this.spawnDustBurst(f.x, f.y, 10, '#86EFAC');
        if (this.freeHit || this.activeDelivery?.isNoBall) {
          this.resolveBallOutcome('RUN_1', 1, 'CAUGHT ON FREE HIT · +1');
        } else {
          this.resolveBallOutcome('WICKET_CAUGHT', 0, `CAUGHT BY ${f.role.toUpperCase()}`);
        }
        intercepted = true;
        break;
      }

      const diveStopReach = horizSpeed > 10 ? 2.65 : 2.15;
      if (catchGrace && this.ballBouncedSinceHit && this.ballPos.z <= 1.28 && distToBall < diveStopReach) {
        f.hasBall = true;
        if (horizSpeed > 9.5 || distToBall > 1.75) {
          f.sliding = true;
          f.slideTimer = 0;
          this.spawnDustBurst(f.x, f.y, 10, '#4ADE80');
        }
        f.throwing = true;
        f.throwTimer = 0.36;
        this.returnThrowActive = true;
        this.returnThrowStart = { x: f.x, y: f.y, z: 1.0 };
        this.returnThrowT = 0;
        intercepted = true;
        this.resolveFieldedRuns(this.ballMaxDist, f.role);
        break;
      }
    }

    if (intercepted) return;

    // Active Wicket Keeper catch/stop right behind the stumps!
    if (
      this.phaseTimer > 0.18 &&
      this.ballPos.y <= STRIKER_STUMPS_Y - 1.2 &&
      this.ballPos.y >= STRIKER_STUMPS_Y - 7.5 &&
      Math.abs(this.ballPos.x) <= 3.6 &&
      this.ballPos.z <= 2.7
    ) {
      if (!this.ballBouncedSinceHit) {
        this.lastDismissalFielder = 'WK';
        this.spawnDustBurst(this.ballPos.x, this.ballPos.y, 9, '#FDE68A');
        if (this.freeHit || this.activeDelivery?.isNoBall) {
          this.resolveBallOutcome('DOT', 0, 'WK CATCH ON FREE HIT');
        } else {
          this.resolveBallOutcome('WICKET_CAUGHT', 0, 'EDGED! CAUGHT BEHIND BY WK');
        }
        return;
      }
      if (this.ballPos.z <= 1.25) {
        this.resolveBallOutcome('DOT', 0, 'STOPPED BY KEEPER');
        return;
      }
    }

    if (this.ballBouncedSinceHit && horizSpeed < 0.85 && this.phaseTimer > 0.65) {
      if (this.ballMaxDist < 5.5) {
        this.resolveBallOutcome('DOT', 0, this.lastTiming === 'DEFENSE' ? 'SOLID DEFENSE' : 'NO RUN');
      } else {
        this.resolveFieldedRuns(this.ballMaxDist, 'Infield');
      }
    }

    if (this.phaseTimer > 5.5) {
      this.resolveFieldedRuns(this.ballMaxDist, 'Outfield');
    }
  }

  private resolveFieldedRuns(dist: number, fielderRole: string) {
    if (dist < 10) {
      this.resolveBallOutcome('DOT', 0, `STOPPED BY ${fielderRole.toUpperCase()}`);
    } else if (dist < 26) {
      this.resolveBallOutcome('RUN_1', 1, `QUICK SINGLE · ${fielderRole.toUpperCase()}`);
    } else if (dist < 44) {
      this.resolveBallOutcome('RUN_2', 2, 'GREAT RUNNING · 2 RUNS');
    } else {
      this.resolveBallOutcome('RUN_3', 3, 'ALL THREE RUNS!');
    }
  }

  private resolveBallOutcome(outcome: OutcomeKind, runsOffBatOrExtra: number, subText: string) {
    const isNoBall = this.activeDelivery?.isNoBall ?? false;
    const isWide = outcome === 'WIDE';
    const isLegal = !isWide && !isNoBall && outcome !== 'NO_BALL';
    const isWicket =
      outcome === 'WICKET_BOWLED' || outcome === 'WICKET_CAUGHT' || outcome === 'WICKET_LBW';

    const totalRunsAdded = runsOffBatOrExtra + (isNoBall && outcome !== 'NO_BALL' ? 1 : 0);
    const batStat = this.batterStats[this.strikerIndex];
    const bowlStat = this.bowlerStats[this.bowlerIndex];

    let label = `${runsOffBatOrExtra}`;
    let calloutTitle = `${runsOffBatOrExtra} RUN${runsOffBatOrExtra === 1 ? '' : 'S'}`;
    let calloutColor = '#F8FAFC';

    if (outcome === 'DOT') {
      label = '•';
      calloutTitle = 'DOT BALL';
      calloutColor = '#CBD5E1';
      this.dots += 1;
      if (batStat) batStat.dots += 1;
      if (bowlStat) bowlStat.dots += 1;
    } else if (outcome === 'FOUR') {
      label = '4';
      calloutTitle = 'FOUR!';
      calloutColor = '#38BDF8';
      this.fours += 1;
      if (batStat) batStat.fours += 1;
      this.crowdExcitement = 0.85;
      audio.playBoundaryFanfare(false);
      this.umpireSignal = { kind: 'FOUR', timer: 1.5 };
    } else if (outcome === 'SIX') {
      label = '6';
      calloutTitle = 'MAXIMUM SIX!';
      calloutColor = '#FACC15';
      this.sixes += 1;
      if (batStat) batStat.sixes += 1;
      this.crowdExcitement = 1.0;
      audio.playBoundaryFanfare(true);
      this.umpireSignal = { kind: 'SIX', timer: 1.8 };
    } else if (isWicket) {
      label = 'W';
      calloutTitle =
        outcome === 'WICKET_BOWLED'
          ? 'BOWLED!'
          : outcome === 'WICKET_CAUGHT'
          ? 'CAUGHT OUT!'
          : 'OUT! LBW';
      calloutColor = '#F87171';
      this.wickets += 1;
      this.crowdExcitement = 0.92;
      this.umpireSignal = { kind: 'OUT', timer: 1.8 };
      audio.playWicketSting();

      if (bowlStat) bowlStat.wickets += 1;
      if (batStat) {
        batStat.isOut = true;
        batStat.balls += 1;
        batStat.dismissal =
          outcome === 'WICKET_BOWLED'
            ? `b ${bowlStat?.name ?? 'Bowler'}`
            : outcome === 'WICKET_CAUGHT'
            ? `c ${this.lastDismissalFielder || 'Fielder'} b ${bowlStat?.name ?? 'Bowler'}`
            : `lbw b ${bowlStat?.name ?? 'Bowler'}`;
      }

      this.fallOfWickets.push({
        wicketNum: this.wickets,
        runs: this.runs,
        overs: formatOvers(this.legalBalls + (isLegal ? 1 : 0)),
        batterName: batStat?.name ?? 'Batter',
        bowlerName: bowlStat?.name ?? 'Bowler',
      });

      // Bring next batter in!
      const batRoster = this.getActiveBattingRoster();
      if (this.nextBatterSlot < batRoster.length) {
        this.strikerIndex = this.nextBatterSlot;
        this.nextBatterSlot += 1;
        const incoming = this.batterStats[this.strikerIndex];
        if (incoming) {
          incoming.didBat = true;
          incoming.dismissal = 'not out';
        }
      }
    } else if (outcome === 'WIDE') {
      label = 'Wd';
      calloutTitle = 'WIDE BALL';
      calloutColor = '#FDE047';
      this.extras += 1;
      this.wides += 1;
      if (bowlStat) bowlStat.wides += 1;
      this.umpireSignal = { kind: 'WIDE', timer: 1.4 };
    } else if (outcome === 'NO_BALL') {
      label = 'Nb';
      calloutTitle = 'NO BALL!';
      calloutColor = '#FACC15';
      this.extras += 1;
      this.noBalls += 1;
      if (bowlStat) bowlStat.noBalls += 1;
      this.umpireSignal = { kind: 'NO_BALL', timer: 1.5 };
      audio.playFreeHitChime();
    } else if (runsOffBatOrExtra >= 2) {
      calloutColor = '#4ADE80';
      audio.playCrowdRoar(0.45, 0.75);
    }

    // Update batter & bowler run/ball stats
    if (!isWicket && !isWide) {
      if (batStat) {
        if (outcome !== 'NO_BALL') batStat.balls += 1;
        if (outcome !== 'NO_BALL') batStat.runs += runsOffBatOrExtra;
      }
    }
    if (isNoBall && outcome !== 'NO_BALL') {
      this.extras += 1;
      this.noBalls += 1;
      if (bowlStat) bowlStat.noBalls += 1;
    }

    if (bowlStat) {
      bowlStat.runsConceded += totalRunsAdded;
      if (isLegal) bowlStat.legalBalls += 1;
    }

    this.runs += totalRunsAdded;
    this.currentOverRunsAcc += totalRunsAdded;
    if (runsOffBatOrExtra > this.bestShotRuns) this.bestShotRuns = runsOffBatOrExtra;

    if (outcome === 'NO_BALL' || isNoBall) {
      this.freeHit = true;
    } else if (isLegal) {
      this.freeHit = false;
    }

    if (runsOffBatOrExtra % 2 === 1 && !isWicket) {
      const tmp = this.strikerIndex;
      this.strikerIndex = this.nonStrikerIndex;
      this.nonStrikerIndex = tmp;
    }

    const overIndex = Math.floor(this.legalBalls / 6);
    const ballInOver = (this.legalBalls % 6) + (isLegal ? 1 : 0);

    if (isLegal) {
      this.legalBalls += 1;
    }

    const record: BallEventRecord = {
      label,
      outcome,
      runs: totalRunsAdded,
      isLegal,
      isFreeHit: this.freeHit,
      overIndex,
      ballInOver,
      deliveryKind: this.lastDeliveryKind,
      pitchX: this.lastPitchX,
      pitchY: this.lastPitchY,
      hitAngle: this.lastHitAngle,
      hitDistance: this.lastHitDistance,
      batterId: batStat?.playerId ?? '',
      batterName: batStat?.name ?? '',
      bowlerId: bowlStat?.playerId ?? '',
      bowlerName: bowlStat?.name ?? '',
    };

    this.recentBalls.push(record);
    this.allBalls.push(record);
    this.currentOverBalls.push(record);
    if (this.recentBalls.length > 12) this.recentBalls.shift();

    const bName = batStat?.name ?? 'Batter';
    const blName = bowlStat?.name ?? 'Bowler';
    const spd = this.ballSpeedKmh > 0 ? ` (${this.ballSpeedKmh} km/h)` : '';
    const hitDist = Math.round((this.lastHitDistance ?? 60) + 14);
    if (outcome === 'SIX') {
      this.commentary = `MASSIVE SIX! ${bName} launches ${blName}${spd} ${hitDist}m over the rope!`;
    } else if (outcome === 'FOUR') {
      this.commentary = `CRACKING FOUR! ${bName} threads the gap off ${blName}${spd} to the boundary!`;
    } else if (outcome === 'WICKET_BOWLED') {
      this.commentary = `TIMBER! ${blName}${spd} shatters the stumps to send ${bName} packing!`;
    } else if (outcome === 'WICKET_CAUGHT') {
      this.commentary = `OUT! ${bName} caught by ${this.lastDismissalFielder || 'the fielder'} off ${blName}!`;
    } else if (outcome === 'WICKET_LBW') {
      this.commentary = `PLUMB LBW! ${blName}${spd} traps ${bName} right in front of the stumps!`;
    } else if (outcome === 'NO_BALL') {
      this.commentary = `NO BALL from ${blName}! Overstepped the crease — FREE HIT coming up!`;
    } else if (outcome === 'WIDE') {
      this.commentary = `Wide called! ${blName} strays off line, extra run added to the total.`;
    } else if (outcome === 'DOT') {
      this.commentary = `Dot ball${spd}. Tight line from ${blName}, ${bName} can't beat the ring.`;
    } else if (runsOffBatOrExtra === 1) {
      this.commentary = `${bName} rotates strike with a smart single off ${blName}${spd}.`;
    } else if (runsOffBatOrExtra === 2) {
      this.commentary = `Sharp running between the wickets! ${bName} picks up 2 off ${blName}.`;
    } else {
      this.commentary = `Superb gap-finding! ${bName} hustles back for ${runsOffBatOrExtra} runs off ${blName}.`;
    }

    this.showCallout(calloutTitle, subText, calloutColor, isWicket ? 1.5 : outcome === 'SIX' ? 1.65 : 1.35);

    this.phase = isWicket ? 'WICKET_ANIM' : 'BALL_RESULT';
    this.phaseTimer = 0;
    if (isWicket) {
      this.camMode = outcome === 'WICKET_BOWLED' ? 'PITCH' : 'OUTFIELD';
    }

    this.emitSnapshot(true);
  }

  private shatterStumps() {
    this.strikerStumpsIntact = false;
    this.hitstopTimer = 0.065;
    this.triggerShake(0.45, 13);
    this.flashAlpha = 0.25;
    this.flashColor = '#FCA5A5';
    audio.playStumpsShatter();

    this.flyingStumps = [
      { x: -0.26, y: STRIKER_STUMPS_Y, z: 0.4, vx: -2.4, vy: -5.5, vz: 5.2, angle: 0, vAngle: -9.5, isBail: false, length: STUMP_HEIGHT },
      { x: 0, y: STRIKER_STUMPS_Y, z: 0.4, vx: randRange(-0.8, 0.8), vy: -7.2, vz: 6.4, angle: 0, vAngle: 12.2, isBail: false, length: STUMP_HEIGHT },
      { x: 0.26, y: STRIKER_STUMPS_Y, z: 0.4, vx: 2.5, vy: -5.2, vz: 4.8, angle: 0, vAngle: 8.8, isBail: false, length: STUMP_HEIGHT },
      { x: -0.13, y: STRIKER_STUMPS_Y, z: STUMP_HEIGHT + 0.04, vx: -3.2, vy: -6.8, vz: 8.5, angle: 0.3, vAngle: 18, isBail: true, length: 0.22 },
      { x: 0.13, y: STRIKER_STUMPS_Y, z: STUMP_HEIGHT + 0.04, vx: 3.1, vy: -6.1, vz: 8.2, angle: -0.3, vAngle: -19, isBail: true, length: 0.22 },
    ];

    this.spawnSparkBurst(0, STRIKER_STUMPS_Y, 0.55, 22, '#FDE68A');
  }

  private finishBallCycle() {
    // Check over completion
    if (this.legalBalls > 0 && this.legalBalls % 6 === 0 && this.currentOverBalls.some((b) => b.isLegal)) {
      const last = this.currentOverBalls[this.currentOverBalls.length - 1];
      if (last && last.isLegal) {
        this.overRuns.push(this.currentOverRunsAcc);
        const wktsInOver = this.currentOverBalls.filter(
          (b) => b.outcome === 'WICKET_BOWLED' || b.outcome === 'WICKET_CAUGHT' || b.outcome === 'WICKET_LBW'
        ).length;
        this.overWickets.push(wktsInOver);
        if (this.currentOverRunsAcc === 0 && this.bowlerStats[this.bowlerIndex]) {
          this.bowlerStats[this.bowlerIndex].maidens += 1;
        }
        this.currentOverRunsAcc = 0;
        this.currentOverBalls = [];
        const tmp = this.strikerIndex;
        this.strikerIndex = this.nonStrikerIndex;
        this.nonStrikerIndex = tmp;

        // Rotate bowler among bowling options
        const roster = this.getActiveBowlingRoster();
        if (this.role === 'BOWL') {
          this.bowlerIndex = (this.bowlerIndex + 1) % Math.min(roster.length, 11);
          if (this.bowlerIndex === 1) this.bowlerIndex = 8;
        } else {
          const candidates = [7, 8, 9, 10];
          const curIdx = candidates.indexOf(this.bowlerIndex);
          this.bowlerIndex = candidates[(curIdx + 1) % candidates.length];
        }
      }
    }

    const targetReached = this.target !== null && this.runs >= this.target;
    const allOut = this.wickets >= this.maxWickets;
    const oversDone = this.maxBalls !== null && this.legalBalls >= this.maxBalls;

    // Cricket 26 Career Mode: show Walk-Out stats card right when career player gets OUT, then simulate straight to result!
    if (this.isCareerMatch && this.inningsNumber === 1) {
      const myBat = this.batterStats.find((b) => b.playerId === 'career-player');
      if (myBat?.isOut) {
        this.careerPlayerDismissed = true;
        this.batterCard = this.buildBatterCard('WALK_OUT');
        this.batterCardTimer = 4.2;
        this.phase = 'BATTER_OUT';
        this.emitSnapshot(true);
        return;
      }
    }

    if (targetReached || allOut || oversDone) {
      this.flushPartialOver();
      if (this.isCareerMatch && this.inningsNumber === 1 && MODE_CONFIG[this.mode].hasSecondInnings) {
        this.simulateRestOfMatchAndFinish(true);
        return;
      }
      this.concludeInnings();
      return;
    }

    // Cricket 26 Career Mode: simulate partner deliveries until career player is back on strike!
    if (this.isCareerMatch && this.inningsNumber === 1 && !this.getActiveStriker()?.isCareerPlayer) {
      this.simulateUntilCareerPlayerReady('PARTNER');
      return;
    }

    this.prepareNextBall(false);
    this.emitSnapshot(true);
  }

  private flushPartialOver() {
    if (this.currentOverBalls.length > 0 && this.currentOverBalls.some((b) => b.isLegal)) {
      this.overRuns.push(this.currentOverRunsAcc);
      const wktsInOver = this.currentOverBalls.filter(
        (b) => b.outcome === 'WICKET_BOWLED' || b.outcome === 'WICKET_CAUGHT' || b.outcome === 'WICKET_LBW'
      ).length;
      this.overWickets.push(wktsInOver);
      this.currentOverRunsAcc = 0;
      this.currentOverBalls = [];
    }
  }

  private advanceOverIfCompleteSim() {
    if (this.legalBalls > 0 && this.legalBalls % 6 === 0 && this.currentOverBalls.some((b) => b.isLegal)) {
      const last = this.currentOverBalls[this.currentOverBalls.length - 1];
      if (last && last.isLegal) {
        this.overRuns.push(this.currentOverRunsAcc);
        const wktsInOver = this.currentOverBalls.filter(
          (b) => b.outcome === 'WICKET_BOWLED' || b.outcome === 'WICKET_CAUGHT' || b.outcome === 'WICKET_LBW'
        ).length;
        this.overWickets.push(wktsInOver);
        if (this.currentOverRunsAcc === 0 && this.bowlerStats[this.bowlerIndex]) {
          this.bowlerStats[this.bowlerIndex].maidens += 1;
        }
        this.currentOverRunsAcc = 0;
        this.currentOverBalls = [];
        const tmp = this.strikerIndex;
        this.strikerIndex = this.nonStrikerIndex;
        this.nonStrikerIndex = tmp;
        const candidates = [7, 8, 9, 10];
        const curIdx = candidates.indexOf(this.bowlerIndex);
        this.bowlerIndex = candidates[(curIdx + 1) % candidates.length];
      }
    }
  }

  private simulateSingleDelivery(protectCareerPlayer = false): SimEventEntry {
    const batRoster = this.getActiveBattingRoster();
    const bowlRoster = this.getActiveBowlingRoster();
    const striker = batRoster[this.strikerIndex] ?? batRoster[0];
    const bowler = bowlRoster[this.bowlerIndex] ?? bowlRoster[8] ?? bowlRoster[0];
    const batStat = this.batterStats[this.strikerIndex];
    const bowlStat = this.bowlerStats[this.bowlerIndex];

    const batRating = striker
      ? striker.ratings.timing * 0.45 + striker.ratings.power * 0.35 + striker.ratings.composure * 0.2
      : 75;
    const bowlRating = bowler ? bowler.ratings.bowling : 78;
    const edge = clamp((batRating - bowlRating) / 55, -0.35, 0.35);

    const isFreeHitBefore = this.freeHit;
    const r = Math.random();

    let outcome: OutcomeKind = 'DOT';
    let runsOffBat = 0;
    let isWide = false;
    let isNoBall = false;
    let label = '•';
    let detail = 'Defended into the ring';

    // Weighted cricket probability model
    const wideChance = isFreeHitBefore ? 0 : 0.032;
    const nbChance = isFreeHitBefore ? 0 : 0.022;
    const wicketChance =
      isFreeHitBefore || (protectCareerPlayer && striker?.isCareerPlayer)
        ? 0
        : clamp(0.088 - edge * 0.055, 0.035, 0.14);
    const sixChance = clamp(0.068 + edge * 0.048, 0.03, 0.15);
    const fourChance = clamp(0.132 + edge * 0.05, 0.08, 0.24);
    const twoChance = 0.095;
    const threeChance = 0.015;
    const oneChance = clamp(0.32 + edge * 0.04, 0.24, 0.39);

    let acc = 0;
    if (r < (acc += wideChance)) {
      outcome = 'WIDE';
      isWide = true;
      runsOffBat = 1;
      label = 'Wd';
      detail = 'Wide down leg';
    } else if (r < (acc += nbChance)) {
      outcome = 'NO_BALL';
      isNoBall = true;
      runsOffBat = 1;
      label = 'Nb';
      detail = 'Overstepped · Free Hit';
    } else if (r < (acc += wicketChance)) {
      const wr = Math.random();
      outcome = wr < 0.38 ? 'WICKET_BOWLED' : wr < 0.84 ? 'WICKET_CAUGHT' : 'WICKET_LBW';
      label = 'W';
      detail =
        outcome === 'WICKET_BOWLED'
          ? 'Bowled!'
          : outcome === 'WICKET_CAUGHT'
          ? 'Caught in the deep'
          : 'Trapped LBW';
    } else if (r < (acc += sixChance)) {
      outcome = 'SIX';
      runsOffBat = 6;
      label = '6';
      detail = 'Smoked over the rope!';
    } else if (r < (acc += fourChance)) {
      outcome = 'FOUR';
      runsOffBat = 4;
      label = '4';
      detail = 'Pierced the gap for 4';
    } else if (r < (acc += threeChance)) {
      outcome = 'RUN_3';
      runsOffBat = 3;
      label = '3';
      detail = 'Hard running for 3';
    } else if (r < (acc += twoChance)) {
      outcome = 'RUN_2';
      runsOffBat = 2;
      label = '2';
      detail = 'Quick brace into the gap';
    } else if (r < (acc += oneChance)) {
      outcome = 'RUN_1';
      runsOffBat = 1;
      label = '1';
      detail = 'Single rotated strike';
    } else {
      outcome = 'DOT';
      runsOffBat = 0;
      label = '•';
      detail = 'Tight dot ball';
    }

    const isLegal = !isWide && !isNoBall;
    const isWicket =
      outcome === 'WICKET_BOWLED' || outcome === 'WICKET_CAUGHT' || outcome === 'WICKET_LBW';

    const overIndex = Math.floor(this.legalBalls / 6);
    const ballInOver = (this.legalBalls % 6) + (isLegal ? 1 : 0);
    const overText = `${overIndex}.${ballInOver}`;

    if (outcome === 'DOT') {
      this.dots += 1;
      if (batStat) batStat.dots += 1;
      if (bowlStat) bowlStat.dots += 1;
    } else if (outcome === 'FOUR') {
      this.fours += 1;
      if (batStat) batStat.fours += 1;
    } else if (outcome === 'SIX') {
      this.sixes += 1;
      if (batStat) batStat.sixes += 1;
    } else if (outcome === 'WIDE') {
      this.extras += 1;
      this.wides += 1;
      if (bowlStat) bowlStat.wides += 1;
    } else if (outcome === 'NO_BALL') {
      this.extras += 1;
      this.noBalls += 1;
      if (bowlStat) bowlStat.noBalls += 1;
    }

    if (isWicket) {
      this.wickets += 1;
      if (bowlStat) bowlStat.wickets += 1;
      if (batStat) {
        batStat.isOut = true;
        batStat.balls += 1;
        const fielders = ['Mid-off', 'Cover', 'Long-on', 'Square Leg', 'Point'];
        const fName = fielders[Math.floor(Math.random() * fielders.length)];
        batStat.dismissal =
          outcome === 'WICKET_BOWLED'
            ? `b ${bowlStat?.name ?? 'Bowler'}`
            : outcome === 'WICKET_CAUGHT'
            ? `c ${fName} b ${bowlStat?.name ?? 'Bowler'}`
            : `lbw b ${bowlStat?.name ?? 'Bowler'}`;
      }
      this.fallOfWickets.push({
        wicketNum: this.wickets,
        runs: this.runs,
        overs: formatOvers(this.legalBalls + (isLegal ? 1 : 0)),
        batterName: batStat?.name ?? 'Batter',
        bowlerName: bowlStat?.name ?? 'Bowler',
      });
      if (this.nextBatterSlot < batRoster.length) {
        this.strikerIndex = this.nextBatterSlot;
        this.nextBatterSlot += 1;
        const incoming = this.batterStats[this.strikerIndex];
        if (incoming) {
          incoming.didBat = true;
          incoming.dismissal = 'not out';
        }
      }
    } else if (!isWide) {
      if (batStat && outcome !== 'NO_BALL') {
        batStat.balls += 1;
        batStat.runs += runsOffBat;
      }
    }

    if (bowlStat) {
      bowlStat.runsConceded += runsOffBat;
      if (isLegal) bowlStat.legalBalls += 1;
    }

    this.runs += runsOffBat;
    this.currentOverRunsAcc += runsOffBat;
    if (runsOffBat > this.bestShotRuns) this.bestShotRuns = runsOffBat;

    if (outcome === 'NO_BALL') this.freeHit = true;
    else if (isLegal) this.freeHit = false;

    if (!isWicket && runsOffBat % 2 === 1 && !isWide && !isNoBall) {
      const tmp = this.strikerIndex;
      this.strikerIndex = this.nonStrikerIndex;
      this.nonStrikerIndex = tmp;
    }

    if (isLegal) this.legalBalls += 1;

    const deliveryKind: DeliveryKind = bowler?.bowlingStyle.includes('SPIN')
      ? Math.random() < 0.5
        ? 'OFFSPIN'
        : 'LEGSPIN'
      : Math.random() < 0.45
      ? 'FAST'
      : Math.random() < 0.75
      ? 'OUTSWING'
      : 'YORKER';

    const hitAngle = runsOffBat > 0 && !isWide && !isNoBall ? randRange(-Math.PI * 0.9, Math.PI * 0.9) : undefined;
    const hitDistance =
      outcome === 'SIX'
        ? randRange(66, 92)
        : outcome === 'FOUR'
        ? randRange(58, 65)
        : runsOffBat >= 1 && !isWide && !isNoBall
        ? randRange(12, 44)
        : undefined;

    const record: BallEventRecord = {
      label,
      outcome,
      runs: runsOffBat,
      isLegal,
      isFreeHit: this.freeHit,
      overIndex,
      ballInOver,
      deliveryKind,
      pitchX: randRange(-0.55, 0.55),
      pitchY: deliveryKind === 'YORKER' ? randRange(-8.6, -7.2) : randRange(-6.8, -2.5),
      hitAngle,
      hitDistance,
      batterId: batStat?.playerId ?? '',
      batterName: batStat?.name ?? '',
      bowlerId: bowlStat?.playerId ?? '',
      bowlerName: bowlStat?.name ?? '',
    };

    this.recentBalls.push(record);
    this.allBalls.push(record);
    this.currentOverBalls.push(record);
    if (this.recentBalls.length > 12) this.recentBalls.shift();

    this.advanceOverIfCompleteSim();

    const entry: SimEventEntry = {
      overText,
      label,
      batterName: batStat?.name ?? 'Batter',
      bowlerName: bowlStat?.name ?? 'Bowler',
      outcome,
      runs: runsOffBat,
      detail,
    };

    if (isWicket || outcome === 'SIX' || outcome === 'FOUR') {
      this.simHighlights.push(entry);
      if (this.simHighlights.length > 18) this.simHighlights.shift();
    }

    return entry;
  }

  private simulateUntilCareerPlayerReady(kind: 'PRE_ENTRY' | 'PARTNER') {
    const events: SimEventEntry[] = [];
    let runsAdded = 0;
    let wicketsLost = 0;
    let guard = 0;

    while (guard < 120) {
      guard += 1;
      const targetReached = this.target !== null && this.runs >= this.target;
      const allOut = this.wickets >= this.maxWickets;
      const oversDone = this.maxBalls !== null && this.legalBalls >= this.maxBalls;
      if (targetReached || allOut || oversDone) {
        this.flushPartialOver();
        this.simulateRestOfMatchAndFinish(true);
        return;
      }
      if (this.getActiveStriker()?.isCareerPlayer) break;

      const ev = this.simulateSingleDelivery(true);
      events.push(ev);
      runsAdded += ev.runs;
      if (ev.label === 'W') wicketsLost += 1;
    }

    if (events.length > 0) {
      const lastEv = events[events.length - 1];
      this.commentary = `${events.length} ball${events.length === 1 ? '' : 's'} simulated (${runsAdded}R, ${wicketsLost}W) · ${lastEv.batterName}: ${lastEv.detail}`;
    }

    // Never show a blocking confirmation popup — go straight to the career batter's turn!
    this.simOverlay = null;
    this.simOverlayTimer = 0;
    if (
      this.isCareerMatch &&
      !this.batterCard &&
      kind === 'PRE_ENTRY' &&
      this.getActiveStriker()?.isCareerPlayer &&
      (this.batterStats[this.strikerIndex]?.balls ?? 0) === 0
    ) {
      this.batterCard = this.buildBatterCard('WALK_IN');
      this.batterCardTimer = 3.2;
      this.phase = 'BATTER_INTRO';
    } else {
      this.prepareNextBall(false);
    }
    this.emitSnapshot(true);
  }

  private simulateRestOfMatchAndFinish(wasAutoSim: boolean) {
    this.wasAutoSimulated = wasAutoSim;
    this.simOverlay = null;
    this.simOverlayTimer = 0;

    // 1. Finish current batting innings if still in innings 1
    if (this.inningsNumber === 1) {
      let guard = 0;
      while (guard < 160) {
        guard += 1;
        const targetReached = this.target !== null && this.runs >= this.target;
        const allOut = this.wickets >= this.maxWickets;
        const oversDone = this.maxBalls !== null && this.legalBalls >= this.maxBalls;
        if (targetReached || allOut || oversDone) break;
        this.simulateSingleDelivery(false);
      }
      this.flushPartialOver();
      this.firstInningsSummary = this.buildCurrentSummary();
    }

    // 2. Simulate full 2nd innings (opponent chase) if mode has 2 innings
    const cfg = MODE_CONFIG[this.mode];
    if (cfg.hasSecondInnings && this.inningsNumber === 1) {
      this.inningsNumber = 2;
      this.role = 'BOWL';
      this.maxBalls = cfg.maxBalls;
      this.maxWickets = cfg.maxWickets;
      this.target = (this.firstInningsSummary?.runs ?? 0) + 1;

      this.runs = 0;
      this.wickets = 0;
      this.legalBalls = 0;
      this.freeHit = false;
      this.extras = 0;
      this.wides = 0;
      this.noBalls = 0;
      this.fours = 0;
      this.sixes = 0;
      this.dots = 0;
      this.bestShotRuns = 0;
      this.recentBalls = [];
      this.allBalls = [];
      this.currentOverBalls = [];
      this.strikerIndex = 0;
      this.nonStrikerIndex = 1;
      this.nextBatterSlot = 2;
      this.bowlerIndex = 8;
      this.initInningsStatTables();

      let guard2 = 0;
      while (guard2 < 160) {
        guard2 += 1;
        const targetReached = this.target !== null && this.runs >= this.target;
        const allOut = this.wickets >= this.maxWickets;
        const oversDone = this.maxBalls !== null && this.legalBalls >= this.maxBalls;
        if (targetReached || allOut || oversDone) break;
        this.simulateSingleDelivery(false);
      }
      this.flushPartialOver();
      this.secondInningsSummary = this.buildCurrentSummary();
    }

    const finalSummary = this.secondInningsSummary ?? this.firstInningsSummary ?? this.buildCurrentSummary();
    this.finalizeMatchResult(finalSummary);
    this.screen = 'MATCH_OVER';
    this.commentary = wasAutoSim
      ? `Match simulated to completion! ${this.resultDetail}.`
      : this.commentary;
    this.emitSnapshot(true);
  }

  public buildCurrentSummary(): InningsSummary {
    return {
      battingTeam: this.battingTeamId,
      bowlingTeam: this.bowlingTeamId,
      runs: this.runs,
      wickets: this.wickets,
      legalBalls: this.legalBalls,
      maxBalls: this.maxBalls,
      maxWickets: this.maxWickets,
      fours: this.fours,
      sixes: this.sixes,
      dots: this.dots,
      extras: this.extras,
      wides: this.wides,
      noBalls: this.noBalls,
      bestShotRuns: this.bestShotRuns,
      recentBalls: [...this.recentBalls],
      allBalls: [...this.allBalls],
      batters: this.batterStats.map((b) => ({ ...b })),
      bowlers: this.bowlerStats.map((b) => ({ ...b })),
      fallOfWickets: [...this.fallOfWickets],
      overRuns:
        this.currentOverBalls.length > 0 && this.overRuns.length < Math.ceil(Math.max(1, this.legalBalls) / 6)
          ? [...this.overRuns, this.currentOverRunsAcc]
          : [...this.overRuns],
      overWickets: [...this.overWickets],
    };
  }

  private concludeInnings() {
    const summary = this.buildCurrentSummary();
    const cfg = MODE_CONFIG[this.mode];

    if (this.inningsNumber === 1 && cfg.hasSecondInnings) {
      this.firstInningsSummary = summary;
      this.screen = 'INNINGS_BREAK';
      audio.playFreeHitChime();
      this.emitSnapshot(true);
      return;
    }

    if (this.inningsNumber === 1) {
      this.firstInningsSummary = summary;
    } else {
      this.secondInningsSummary = summary;
    }

    this.finalizeMatchResult(summary);
    this.screen = 'MATCH_OVER';
    this.emitSnapshot(true);
  }

  private finalizeMatchResult(finalSummary: InningsSummary) {
    const playerBatSummary = this.firstInningsSummary ?? finalSummary;
    const playerBowlSummary = this.inningsNumber === 2 ? finalSummary : null;

    if (this.mode === 'ENDLESS') {
      this.isPlayerVictory = null;
      this.resultHeadline = `${playerBatSummary.runs} RUNS SCORED`;
      this.resultDetail = `${playerBatSummary.fours} fours · ${playerBatSummary.sixes} sixes in ${formatOvers(playerBatSummary.legalBalls)} overs`;
      if (playerBatSummary.runs > this.career.bestEndless) {
        this.career.bestEndless = playerBatSummary.runs;
        this.isNewBest = true;
      }
      if (playerBatSummary.runs > this.career.bestScore) {
        this.career.bestScore = playerBatSummary.runs;
        this.isNewBest = true;
      }
      audio.playVictoryChord();
    } else if (this.inningsNumber === 2 && this.firstInningsSummary) {
      const playerRuns = this.firstInningsSummary.runs;
      const oppRuns = finalSummary.runs;
      const myName = this.isCareerMatch && this.activeWorldPlayerTeamId
        ? getWorldTeamById(this.activeWorldPlayerTeamId).name
        : TEAMS[this.playerTeamId].name;
      const oppName = this.isCareerMatch && this.activeWorldOppTeamId
        ? getWorldTeamById(this.activeWorldOppTeamId).name
        : TEAMS[this.opponentTeamId].name;
      if (playerRuns > oppRuns) {
        this.isPlayerVictory = true;
        this.resultHeadline = 'VICTORY!';
        this.resultDetail = `${myName} won by ${playerRuns - oppRuns} run${playerRuns - oppRuns === 1 ? '' : 's'}`;
        audio.playVictoryChord();
      } else if (oppRuns > playerRuns) {
        this.isPlayerVictory = false;
        this.resultHeadline = 'MATCH LOST';
        const wkLeft = this.maxWickets - finalSummary.wickets;
        this.resultDetail = `${oppName} won by ${wkLeft} wicket${wkLeft === 1 ? '' : 's'}`;
        audio.playWicketSting();
      } else {
        this.isPlayerVictory = null;
        this.resultHeadline = 'MATCH TIED';
        this.resultDetail = `Scores level at ${playerRuns}`;
        audio.playFreeHitChime();
      }
      this.career.totalWickets += finalSummary.wickets;
    } else {
      const target = this.target ?? 0;
      if (finalSummary.runs >= target) {
        this.isPlayerVictory = true;
        const wkLeft = this.maxWickets - finalSummary.wickets;
        this.resultHeadline = 'VICTORY!';
        this.resultDetail = `Chased ${target} with ${wkLeft} wicket${wkLeft === 1 ? '' : 's'} left`;
        audio.playVictoryChord();
      } else if (finalSummary.runs === target - 1) {
        this.isPlayerVictory = null;
        this.resultHeadline = 'MATCH TIED';
        this.resultDetail = `One run short of victory`;
        audio.playFreeHitChime();
      } else {
        this.isPlayerVictory = false;
        const short = target - 1 - finalSummary.runs;
        this.resultHeadline = 'MATCH LOST';
        this.resultDetail = `Fell short by ${short} run${short === 1 ? '' : 's'}`;
        audio.playWicketSting();
      }
    }

    // Legacy summary stats
    this.career.matchesPlayed += 1;
    if (this.isPlayerVictory) this.career.matchesWon += 1;
    this.career.totalRuns += playerBatSummary.runs;
    this.career.totalFours += playerBatSummary.fours;
    this.career.totalSixes += playerBatSummary.sixes;
    if (playerBatSummary.runs > this.career.bestScore) {
      this.career.bestScore = playerBatSummary.runs;
      this.isNewBest = true;
    }
    saveCareerStats(this.career);

    // Rich Career Profile update for YOUR created player!
    const myBat = playerBatSummary.batters.find((b) => b.playerId === 'career-player');
    const myBowl = playerBowlSummary?.bowlers.find((b) => b.playerId === 'career-player');

    const myRuns = myBat?.runs ?? playerBatSummary.runs;
    const myBalls = myBat?.balls ?? playerBatSummary.legalBalls;
    const myFours = myBat?.fours ?? 0;
    const mySixes = myBat?.sixes ?? 0;
    const myNotOut = myBat ? !myBat.isOut : true;
    const myWkts = myBowl?.wickets ?? 0;
    const myRunsConc = myBowl?.runsConceded ?? 0;
    const myBallsBowl = myBowl?.legalBalls ?? 0;

    // Determine Player of the Match
    const topBatter = [...playerBatSummary.batters].sort((a, b) => b.runs - a.runs)[0];
    const myImpactScore = myRuns + myWkts * 18 + (this.isPlayerVictory ? 10 : 0);
    const topOtherScore = (topBatter?.playerId === 'career-player' ? myRuns : (topBatter?.runs ?? 0)) + 2;
    const isPotm = myImpactScore >= topOtherScore && (myRuns >= 10 || myWkts >= 1);
    const potmName = isPotm ? this.careerProfile.name : topBatter?.name ?? this.careerProfile.name;

    const xpEarned =
      35 +
      myRuns * 3 +
      myFours * 4 +
      mySixes * 8 +
      myWkts * 28 +
      (this.isPlayerVictory ? 55 : 10) +
      (isPotm ? 40 : 0);

    const prevStage = this.careerProfile.cup.stage;
    const cupWonStage = this.mode === 'CUP' && this.isPlayerVictory === true;

    const res = applyMatchToCareer(
      this.careerProfile,
      {
        mode: this.mode,
        team: this.playerTeamId,
        opponent: this.opponentTeamId,
        result:
          this.mode === 'ENDLESS'
            ? 'ENDLESS'
            : this.isPlayerVictory === true
            ? 'WIN'
            : this.isPlayerVictory === false
            ? 'LOSS'
            : 'TIE',
        teamScore: `${playerBatSummary.runs}/${playerBatSummary.wickets}`,
        oppScore: playerBowlSummary
          ? `${playerBowlSummary.runs}/${playerBowlSummary.wickets}`
          : this.target
          ? `${this.target - 1}`
          : undefined,
        playerRuns: myRuns,
        playerBalls: myBalls,
        playerFours: myFours,
        playerSixes: mySixes,
        playerWickets: myWkts,
        playerNotOut: myNotOut,
        xpEarned,
        isPotm,
        cupStage: this.mode === 'CUP' ? prevStage : undefined,
      },
      {
        runsConceded: myRunsConc,
        ballsBowled: myBallsBowl,
        potm: isPotm,
        cupWonStage,
      }
    );

    const sr = myBalls > 0 ? (myRuns / myBalls) * 100 : 0;
    let rating = 5.0;
    rating += Math.min(2.8, myRuns * 0.085);
    if (myBalls >= 3 && sr >= 140) rating += Math.min(1.2, (sr - 120) / 110);
    else if (myBalls >= 4 && sr < 80) rating -= 0.7;
    rating += myFours * 0.14 + mySixes * 0.25;
    if (myNotOut && myRuns >= 10) rating += 0.4;
    if (myRuns >= 30) rating += 0.4;
    if (myRuns >= 50) rating += 0.5;
    if (this.isPlayerVictory === true) rating += 0.6;
    else if (this.isPlayerVictory === false) rating -= 0.25;
    if (myRuns === 0 && !myNotOut) rating -= 1.6;
    const playerMatchRating = Math.round(clamp(rating, 1.5, 10.0) * 10) / 10;

    let promotedToTier: CareerTier | null = null;
    let reputationGained = 0;
    let seasonAwardHeadline: string | undefined;

    if (this.isCareerMatch) {
      const worldOutcome = applyCareerFixtureOutcome(res.profile, {
        result:
          this.isPlayerVictory === true
            ? 'WIN'
            : this.isPlayerVictory === false
            ? 'LOSS'
            : 'TIE',
        playerRuns: myRuns,
        playerBalls: myBalls,
        playerFours: myFours,
        playerSixes: mySixes,
        matchRating: playerMatchRating,
        teamScore: `${playerBatSummary.runs}/${playerBatSummary.wickets}`,
        oppScore: playerBowlSummary ? `${playerBowlSummary.runs}/${playerBowlSummary.wickets}` : '-',
        isPotm,
      });
      res.profile.world = worldOutcome.world;
      promotedToTier = worldOutcome.promotedToTier;
      reputationGained = worldOutcome.reputationGained;
      seasonAwardHeadline = worldOutcome.seasonAwardHeadline;
      saveCareerProfile(res.profile);
    }

    this.careerProfile = res.profile;
    this.rewardReport = {
      xpEarned,
      oldLevel: res.oldLevel,
      newLevel: res.newLevel,
      skillPointsGained: res.skillPointsGained,
      isPotm,
      potmName,
      newAchievements: res.newAchievements,
      cupAdvanced: cupWonStage && !this.isCareerMatch
        ? prevStage === 3
          ? 'CUP CHAMPION!'
          : `Advanced to ${CUP_STAGES[prevStage + 1]}`
        : undefined,
      playerMatchRating,
      wasAutoSimulated: this.wasAutoSimulated,
      promotedToTier,
      reputationGained,
      seasonAwardHeadline,
    };

    this.lastSavedAt = Date.now();
  }

  private showCallout(text: string, subText: string, color: string, duration: number) {
    this.callout = { text, subText, color, life: duration, maxLife: duration, scale: 1 };
    this.lastCallout = text;
    this.lastCalloutSub = subText;
  }

  private triggerShake(duration: number, intensity: number) {
    this.shakeTime = Math.max(this.shakeTime, duration);
    this.shakeIntensity = Math.max(this.shakeIntensity, intensity);
  }

  private spawnDustBurst(x: number, y: number, count: number, color: string) {
    let spawned = 0;
    for (const p of this.particles) {
      if (!p.active) {
        p.active = true;
        p.x = x + randRange(-0.14, 0.14);
        p.y = y + randRange(-0.14, 0.14);
        p.z = 0.08;
        p.vx = randRange(-2.6, 2.6);
        p.vy = randRange(-2.6, 2.6);
        p.vz = randRange(1.4, 3.8);
        p.life = randRange(0.28, 0.52);
        p.maxLife = p.life;
        p.size = randRange(0.08, 0.22);
        p.color = color;
        p.gravity = 9.0;
        spawned++;
        if (spawned >= count) break;
      }
    }
  }

  private spawnSparkBurst(x: number, y: number, z: number, count: number, color: string) {
    let spawned = 0;
    for (const p of this.particles) {
      if (!p.active) {
        p.active = true;
        p.x = x;
        p.y = y;
        p.z = z;
        const a = Math.random() * Math.PI * 2;
        const sp = randRange(3.0, 9.5);
        p.vx = Math.cos(a) * sp;
        p.vy = Math.sin(a) * sp;
        p.vz = randRange(2.2, 8.5);
        p.life = randRange(0.35, 0.72);
        p.maxLife = p.life;
        p.size = randRange(0.09, 0.2);
        p.color = spawned % 3 === 0 ? '#FFFFFF' : color;
        p.gravity = 12.0;
        spawned++;
        if (spawned >= count) break;
      }
    }
  }

  private spawnFireworkBurst(x: number, y: number, z: number) {
    const palette = ['#FACC15', '#38BDF8', '#F43F5E', '#4ADE80', '#FFFFFF'];
    const c = palette[Math.floor(Math.random() * palette.length)];
    this.spawnSparkBurst(x, y, z, 14, c);
  }

  private updateParticles(dt: number) {
    for (const p of this.particles) {
      if (!p.active) continue;
      p.life -= dt;
      if (p.life <= 0) {
        p.active = false;
        continue;
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vz -= p.gravity * dt;
      p.z = Math.max(0.02, p.z + p.vz * dt);
    }
  }

  private updateFlyingStumps(dt: number) {
    for (const s of this.flyingStumps) {
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      s.vz -= GRAVITY * dt;
      s.z += s.vz * dt;
      s.angle += s.vAngle * dt;
      if (s.z <= 0.04) {
        s.z = 0.04;
        s.vz = Math.abs(s.vz) * 0.35;
        s.vx *= 0.72;
        s.vy *= 0.72;
        s.vAngle *= 0.65;
      }
    }
  }

  private updateTrail(dt: number) {
    for (let i = this.ballTrail.length - 1; i >= 0; i--) {
      this.ballTrail[i].age += dt;
      if (this.ballTrail[i].age > 0.45) {
        this.ballTrail.splice(i, 1);
      }
    }
  }

  public getAiPitchTarget(): { x: number; y: number } {
    return this.role === 'BOWL' ? { x: this.bowlAimX, y: this.bowlAimY } : this.aiBowlerTarget;
  }

  public emitSnapshot(force = false) {
    if (!force && this.screen === 'TITLE') return;

    const myWorldTeam =
      this.isCareerMatch && this.activeWorldPlayerTeamId
        ? getWorldTeamById(this.activeWorldPlayerTeamId)
        : null;
    const oppWorldTeam =
      this.isCareerMatch && this.activeWorldOppTeamId
        ? getWorldTeamById(this.activeWorldOppTeamId)
        : null;

    const pTeamCfg = myWorldTeam
      ? {
          ...TEAMS[this.playerTeamId],
          name: myWorldTeam.name,
          shortName: myWorldTeam.shortName,
          primary: myWorldTeam.primary,
          secondary: myWorldTeam.secondary,
          accent: myWorldTeam.accent,
          helmet: myWorldTeam.helmet,
          stadiumName: this.activeVenueName || myWorldTeam.stadiumName,
          roster: this.playerOrder,
        }
      : { ...TEAMS[this.playerTeamId], roster: this.playerOrder };

    const oTeamCfg = oppWorldTeam
      ? {
          ...TEAMS[this.opponentTeamId],
          name: oppWorldTeam.name,
          shortName: oppWorldTeam.shortName,
          primary: oppWorldTeam.primary,
          secondary: oppWorldTeam.secondary,
          accent: oppWorldTeam.accent,
          helmet: oppWorldTeam.helmet,
          stadiumName: oppWorldTeam.stadiumName,
          roster: this.opponentOrder,
        }
      : { ...TEAMS[this.opponentTeamId], roster: this.opponentOrder };

    const batTeam = this.role === 'BAT' ? pTeamCfg : oTeamCfg;
    const bowlTeam = this.role === 'BAT' ? oTeamCfg : pTeamCfg;
    const striker = this.getActiveStriker();
    const nonStriker = this.getActiveNonStriker();
    const bowler = this.getActiveBowler();
    const sStat = this.batterStats[this.strikerIndex];
    const nsStat = this.batterStats[this.nonStrikerIndex];
    const bStat = this.bowlerStats[this.bowlerIndex];

    this.onSnapshot({
      screen: this.screen,
      mode: this.mode,
      role: this.role,
      phase: this.phase,
      inningsNumber: this.inningsNumber,
      playerTeam: pTeamCfg,
      opponentTeam: oTeamCfg,
      battingTeam: batTeam,
      bowlingTeam: bowlTeam,
      runs: this.runs,
      wickets: this.wickets,
      maxWickets: this.maxWickets,
      legalBalls: this.legalBalls,
      maxBalls: this.maxBalls,
      target: this.target,
      freeHit: this.freeHit,
      extras: this.extras,
      fours: this.fours,
      sixes: this.sixes,
      dots: this.dots,
      strikeName: striker?.name ?? 'Batter',
      strikeRuns: sStat?.runs ?? 0,
      strikeBalls: sStat?.balls ?? 0,
      strikeHand: striker?.hand ?? 'RHB',
      strikeIsCareer: !!striker?.isCareerPlayer,
      nonStrikeName: nonStriker?.name ?? 'Partner',
      nonStrikeRuns: nsStat?.runs ?? 0,
      nonStrikeBalls: nsStat?.balls ?? 0,
      bowlerName: bowler?.name ?? 'Bowler',
      bowlerWickets: bStat?.wickets ?? 0,
      bowlerRunsConceded: bStat?.runsConceded ?? 0,
      bowlerOvers: formatOvers(bStat?.legalBalls ?? 0),
      currentOverBalls: [...this.currentOverBalls],
      lastCallout: this.lastCallout,
      lastCalloutSub: this.lastCalloutSub,
      lastTiming: this.lastTiming,
      activeDeliveryLabel: this.activeDelivery?.label ?? '',
      shotDirection: this.shotDirection,
      selectedBowlKind: this.selectedBowlKind,
      releaseGauge: this.releaseGauge,
      releaseSweetSpot: this.releaseSweetSpot,
      canSwing: this.role === 'BAT' && (this.phase === 'BALL_IN_FLIGHT' || this.phase === 'RUN_UP'),
      canBowlRelease: this.role === 'BOWL' && (this.phase === 'BOWL_AIM' || this.phase === 'BOWL_RELEASE'),
      liveSummary: this.buildCurrentSummary(),
      firstInningsSummary: this.firstInningsSummary,
      secondInningsSummary: this.secondInningsSummary,
      resultHeadline: this.resultHeadline,
      resultDetail: this.resultDetail,
      isPlayerVictory: this.isPlayerVictory,
      careerProfile: this.careerProfile,
      career: { ...this.career },
      rewardReport: this.rewardReport,
      muted: this.career.muted,
      lastSavedAt: this.lastSavedAt,
      isNewBest: this.isNewBest,
      activePlayerOrder: [...this.playerOrder],
      activeBowlerIndex: this.bowlerIndex,
      ballSpeedKmh: this.ballSpeedKmh,
      commentary: this.commentary,
      fieldingPreset: this.fieldingPreset,
      isCareerMatch: this.isCareerMatch,
      careerPlayerDismissed: this.careerPlayerDismissed,
      simOverlay: this.simOverlay ? { ...this.simOverlay, events: [...this.simOverlay.events] } : null,
      simHighlights: [...this.simHighlights],
      batterConfidence: Math.round(this.batterConfidence),
      matchWeather: this.matchWeather,
      matchPitch: this.matchPitch,
      activeCareerTier: this.isCareerMatch ? this.careerProfile.world.tier : null,
      activeVenueName: this.activeVenueName,
      activeFixtureLabel: this.activeFixtureLabel,
      aimAngle: this.aimAngle,
      fielders: this.fielders.map((f) => ({ role: f.role, x: f.x, y: f.y })),
      bowlerRating: bowler?.ratings.bowling ?? 75,
      bowlerThreatLabel:
        (bowler?.ratings.bowling ?? 75) >= 88
          ? 'ELITE'
          : (bowler?.ratings.bowling ?? 75) >= 77
          ? 'HARD'
          : (bowler?.ratings.bowling ?? 75) >= 66
          ? 'MEDIUM'
          : 'EASY',
      batterCard: this.batterCard,
      deliveryRead:
        this.activeDelivery &&
        (this.phase === 'PRE_DELIVERY' || this.phase === 'RUN_UP' || this.phase === 'BALL_IN_FLIGHT')
          ? this.computeDeliveryRead(this.activeDelivery)
          : null,
      aimConfirmed: this.aimConfirmed,
      timingFeedbackValue: this.timingFeedbackValue ?? 0,
      cameraMode: this.cameraMode,
    });
  }
}
