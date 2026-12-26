import { TEAM_ROSTERS } from './rosters';
import type { BowlerSelectKind, DeliveryKind, MatchMode, TeamConfig, TeamId } from './types';

// Real-world inspired pitch & stadium coordinates (in meters)
// Origin (0, 0, 0) is center of the pitch
// -X = Off side (screen left for right-handed batter)
// +X = Leg side (screen right for right-handed batter)
// -Y = Striker end (near bottom of screen)
// +Y = Bowler end (near top of screen)
export const PITCH_HALF_LENGTH = 10.06;
export const PITCH_HALF_WIDTH = 1.52;
export const CREASE_Y_OFFSET = 1.22;
export const STRIKER_STUMPS_Y = -PITCH_HALF_LENGTH;
export const BOWLER_STUMPS_Y = PITCH_HALF_LENGTH;
export const STRIKER_CREASE_Y = STRIKER_STUMPS_Y + CREASE_Y_OFFSET; // -8.84
export const BOWLER_CREASE_Y = BOWLER_STUMPS_Y - CREASE_Y_OFFSET;   // +8.84

export const STUMP_HALF_WIDTH = 0.34;
export const STUMP_HEIGHT = 0.78;

export const INNER_CIRCLE_RADIUS = 27.4;
export const BOUNDARY_RX = 64;
export const BOUNDARY_RY = 58;
export const GRAVITY = 14.5;

export const MODE_CONFIG: Record<
  MatchMode,
  {
    label: string;
    shortLabel: string;
    maxBalls: number | null;
    maxWickets: number;
    hasSecondInnings: boolean;
    description: string;
  }
> = {
  SUPER_OVER: {
    label: 'Super Over',
    shortLabel: '1 OV',
    maxBalls: 6,
    maxWickets: 2,
    hasSecondInnings: false,
    description: '1 over chase · 2 wickets',
  },
  QUICK_2: {
    label: 'Quick 2',
    shortLabel: '2 OV',
    maxBalls: 12,
    maxWickets: 5,
    hasSecondInnings: false,
    description: '2 over chase · 5 wickets',
  },
  QUICK_5: {
    label: 'Quick 5',
    shortLabel: '5 OV',
    maxBalls: 30,
    maxWickets: 7,
    hasSecondInnings: false,
    description: '5 over chase · 7 wickets',
  },
  FULL_2: {
    label: 'Full Match',
    shortLabel: 'FULL',
    maxBalls: 12,
    maxWickets: 5,
    hasSecondInnings: true,
    description: 'Bat & bowl · 2 overs each',
  },
  CUP: {
    label: 'Cup Series',
    shortLabel: 'CUP',
    maxBalls: 12,
    maxWickets: 5,
    hasSecondInnings: true,
    description: '4-match knockout championship',
  },
  ENDLESS: {
    label: 'High Score',
    shortLabel: 'ENDLESS',
    maxBalls: null,
    maxWickets: 3,
    hasSecondInnings: false,
    description: '3 wickets · unlimited overs',
  },
};

export const TEAMS: Record<TeamId, TeamConfig> = TEAM_ROSTERS;

export const TEAM_ORDER: TeamId[] = ['BAN', 'IND', 'PAK', 'AUS', 'ENG', 'SA'];

export const DELIVERY_META: Record<
  DeliveryKind,
  {
    label: string;
    color: string;
    speedRange: [number, number];
    swingRange: [number, number];
    spinRange: [number, number];
    bounceFactor: number;
    lengthYRange: [number, number];
  }
> = {
  FAST: {
    label: 'FAST',
    color: '#DC2626',
    speedRange: [22.8, 25.4],
    swingRange: [-0.25, 0.25],
    spinRange: [-0.25, 0.25],
    bounceFactor: 0.62,
    lengthYRange: [-5.4, -2.6],
  },
  HALF_LENGTH: {
    label: 'HALF LENGTH',
    color: '#F43F5E',
    speedRange: [21.2, 23.8],
    swingRange: [-0.35, 0.35],
    spinRange: [-0.45, 0.45],
    bounceFactor: 0.68,
    lengthYRange: [-3.8, -1.6],
  },
  OUTSWING: {
    label: 'LEG SWING',
    color: '#F59E0B',
    speedRange: [20.6, 23.2],
    swingRange: [-3.2, -1.8],
    spinRange: [-0.65, -0.2],
    bounceFactor: 0.6,
    lengthYRange: [-5.9, -3.2],
  },
  INSWING: {
    label: 'OFF SWING',
    color: '#FB923C',
    speedRange: [20.6, 23.2],
    swingRange: [1.8, 3.2],
    spinRange: [0.2, 0.65],
    bounceFactor: 0.6,
    lengthYRange: [-6.1, -3.4],
  },
  OFF_CUTTER: {
    label: 'OFF CUTTER',
    color: '#10B981',
    speedRange: [17.8, 20.6],
    swingRange: [-0.2, 0.3],
    spinRange: [2.2, 3.5],
    bounceFactor: 0.66,
    lengthYRange: [-5.2, -2.4],
  },
  LEG_CUTTER: {
    label: 'LEG CUTTER',
    color: '#0EA5E9',
    speedRange: [17.8, 20.6],
    swingRange: [-0.3, 0.2],
    spinRange: [-3.5, -2.2],
    bounceFactor: 0.68,
    lengthYRange: [-5.2, -2.4],
  },
  OFFSPIN: {
    label: 'OFF SPIN',
    color: '#14B8A6',
    speedRange: [15.8, 17.8],
    swingRange: [0.0, 0.4],
    spinRange: [1.8, 3.0],
    bounceFactor: 0.68,
    lengthYRange: [-5.4, -2.6],
  },
  LEGSPIN: {
    label: 'LEG SPIN',
    color: '#06B6D4',
    speedRange: [15.4, 17.5],
    swingRange: [-0.4, 0.0],
    spinRange: [-3.0, -1.8],
    bounceFactor: 0.7,
    lengthYRange: [-5.4, -2.2],
  },
  BOUNCER: {
    label: 'SHORT BALL',
    color: '#A855F7',
    speedRange: [21.8, 24.4],
    swingRange: [-0.3, 0.3],
    spinRange: [0, 0],
    bounceFactor: 0.88,
    lengthYRange: [-1.1, 1.8],
  },
  YORKER: {
    label: 'YORKER',
    color: '#FACC15',
    speedRange: [23.4, 26.0],
    swingRange: [-0.35, 0.35],
    spinRange: [0, 0],
    bounceFactor: 0.44,
    lengthYRange: [-8.7, -7.2],
  },
  SLOWER: {
    label: 'SLOWER',
    color: '#60A5FA',
    speedRange: [14.5, 16.5],
    swingRange: [-0.4, 0.4],
    spinRange: [-0.5, 0.5],
    bounceFactor: 0.56,
    lengthYRange: [-5.2, -2.6],
  },
};

export const BOWL_SELECT_OPTIONS: { kind: BowlerSelectKind; label: string; color: string }[] = [
  { kind: 'FAST', label: 'FAST', color: '#DC2626' },
  { kind: 'SWING', label: 'SWING', color: '#F59E0B' },
  { kind: 'SPIN', label: 'SPIN', color: '#14B8A6' },
  { kind: 'YORKER', label: 'YORKER', color: '#EAB308' },
];

// Full 9-outfielder setups (+ WK + Bowler = 11) with real behind-the-wicket protection
export const FIELDING_PRESET: { role: string; x: number; y: number }[] = [
  { role: 'Third Man', x: -30, y: -33 },
  { role: 'Point', x: -26, y: -11 },
  { role: 'Cover', x: -25, y: 10 },
  { role: 'Mid-Off', x: -13, y: 27 },
  { role: 'Long-Off', x: -20, y: 47 },
  { role: 'Long-On', x: 20, y: 47 },
  { role: 'Mid-Wicket', x: 26, y: 8 },
  { role: 'Deep Sq Leg', x: 40, y: -14 },
  { role: 'Fine Leg', x: 28, y: -34 },
];

export const FIELDING_PRESETS: Record<
  'ATTACKING' | 'BALANCED' | 'DEFENSIVE',
  { role: string; x: number; y: number }[]
> = {
  ATTACKING: [
    { role: 'Slip', x: -7, y: -18 },
    { role: 'Third Man', x: -28, y: -34 },
    { role: 'Point', x: -20, y: -9 },
    { role: 'Cover', x: -19, y: 7 },
    { role: 'Mid-Off', x: -10, y: 20 },
    { role: 'Mid-On', x: 10, y: 20 },
    { role: 'Mid-Wicket', x: 20, y: 6 },
    { role: 'Square Leg', x: 22, y: -11 },
    { role: 'Fine Leg', x: 26, y: -32 },
  ],
  BALANCED: FIELDING_PRESET,
  DEFENSIVE: [
    { role: 'Deep 3rd Man', x: -34, y: -38 },
    { role: 'Deep Point', x: -48, y: -6 },
    { role: 'Deep Cover', x: -42, y: 22 },
    { role: 'Long-Off', x: -20, y: 50 },
    { role: 'Long-On', x: 20, y: 50 },
    { role: 'Cow Corner', x: 42, y: 24 },
    { role: 'Deep Mid-Wkt', x: 49, y: -4 },
    { role: 'Deep Sq Leg', x: 42, y: -22 },
    { role: 'Deep Fine Leg', x: 29, y: -39 },
  ],
};

export const CUP_STAGES = ['Group Match', 'Quarterfinal', 'Semifinal', 'Grand Final'];

export function formatOvers(legalBalls: number): string {
  const ov = Math.floor(legalBalls / 6);
  const balls = legalBalls % 6;
  return `${ov}.${balls}`;
}

export function calcRunRate(runs: number, legalBalls: number): string {
  if (legalBalls <= 0) return '0.00';
  return ((runs / legalBalls) * 6).toFixed(2);
}

export function calcStrikeRate(runs: number, balls: number): string {
  if (balls <= 0) return '0';
  return Math.round((runs / balls) * 100).toString();
}
