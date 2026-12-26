import type { BattingHand, BowlingStyle, PlayerRole, RosterPlayer, TeamConfig, TeamId } from './types';

function makePlayer(
  id: string,
  name: string,
  jersey: number,
  role: PlayerRole,
  hand: BattingHand,
  bowlingStyle: BowlingStyle,
  timing: number,
  power: number,
  speed: number,
  bowling: number,
  fielding: number,
  composure: number
): RosterPlayer {
  return {
    id,
    name,
    jersey,
    role,
    hand,
    bowlingStyle,
    ratings: { timing, power, speed, bowling, fielding, composure },
  };
}

export const TEAM_ROSTERS: Record<TeamId, Omit<TeamConfig, 'roster'> & { roster: RosterPlayer[] }> = {
  BAN: {
    id: 'BAN',
    name: 'Bangladesh',
    shortName: 'BAN',
    primary: '#006A4E',
    secondary: '#F42A41',
    accent: '#FBBF24',
    helmet: '#044735',
    skin: '#C68D63',
    stadiumName: 'Sher-e-Bangla Arena',
    roster: [
      makePlayer('ban-1', 'L. Das', 16, 'WK', 'RHB', 'RIGHT_MED', 88, 84, 82, 42, 86, 84),
      makePlayer('ban-2', 'T. Hasan', 97, 'BATTER', 'LHB', 'OFF_SPIN', 82, 86, 84, 48, 82, 76),
      makePlayer('ban-3', 'N. Shanto', 99, 'BATTER', 'LHB', 'RIGHT_MED', 86, 79, 80, 52, 85, 86),
      makePlayer('ban-4', 'S. Al Hasan', 75, 'ALL_ROUNDER', 'LHB', 'LEFT_SPIN', 90, 82, 78, 92, 88, 94),
      makePlayer('ban-5', 'T. Hridoy', 77, 'BATTER', 'RHB', 'OFF_SPIN', 84, 85, 86, 46, 87, 81),
      makePlayer('ban-6', 'M. Rahim', 15, 'WK', 'RHB', 'RIGHT_MED', 89, 77, 80, 40, 88, 90),
      makePlayer('ban-7', 'M. Mahmud', 30, 'ALL_ROUNDER', 'RHB', 'OFF_SPIN', 81, 88, 76, 74, 82, 89),
      makePlayer('ban-8', 'M. Miraz', 53, 'ALL_ROUNDER', 'RHB', 'OFF_SPIN', 78, 74, 80, 86, 86, 84),
      makePlayer('ban-9', 'T. Ahmed', 3, 'FAST_BOWLER', 'LHB', 'RIGHT_FAST', 58, 66, 82, 91, 79, 80),
      makePlayer('ban-10', 'M. Rahman', 90, 'FAST_BOWLER', 'LHB', 'LEFT_FAST', 54, 58, 76, 93, 76, 86),
      makePlayer('ban-11', 'S. Islam', 47, 'FAST_BOWLER', 'LHB', 'LEFT_FAST', 52, 60, 78, 87, 78, 77),
    ],
  },
  IND: {
    id: 'IND',
    name: 'India',
    shortName: 'IND',
    primary: '#1554C9',
    secondary: '#FF7A18',
    accent: '#38BDF8',
    helmet: '#0E3A8F',
    skin: '#C99269',
    stadiumName: 'Grand Pavilion Oval',
    roster: [
      makePlayer('ind-1', 'R. Sharma', 45, 'BATTER', 'RHB', 'OFF_SPIN', 94, 95, 76, 48, 80, 92),
      makePlayer('ind-2', 'S. Gill', 77, 'BATTER', 'RHB', 'OFF_SPIN', 91, 84, 86, 44, 85, 86),
      makePlayer('ind-3', 'V. Kohli', 18, 'BATTER', 'RHB', 'RIGHT_MED', 97, 86, 90, 50, 92, 98),
      makePlayer('ind-4', 'S. Yadav', 63, 'BATTER', 'RHB', 'RIGHT_MED', 92, 94, 84, 42, 86, 88),
      makePlayer('ind-5', 'K. Rahul', 1, 'WK', 'RHB', 'RIGHT_MED', 90, 84, 82, 40, 86, 85),
      makePlayer('ind-6', 'H. Pandya', 33, 'ALL_ROUNDER', 'RHB', 'RIGHT_FAST', 84, 94, 84, 84, 88, 90),
      makePlayer('ind-7', 'R. Jadeja', 8, 'ALL_ROUNDER', 'LHB', 'LEFT_SPIN', 82, 84, 92, 89, 96, 88),
      makePlayer('ind-8', 'A. Patel', 20, 'ALL_ROUNDER', 'LHB', 'LEFT_SPIN', 78, 79, 82, 86, 85, 82),
      makePlayer('ind-9', 'K. Yadav', 23, 'SPIN_BOWLER', 'LHB', 'LEG_SPIN', 58, 56, 74, 92, 78, 84),
      makePlayer('ind-10', 'M. Siraj', 73, 'FAST_BOWLER', 'RHB', 'RIGHT_FAST', 52, 58, 82, 90, 80, 82),
      makePlayer('ind-11', 'J. Bumrah', 93, 'FAST_BOWLER', 'RHB', 'RIGHT_FAST', 56, 62, 78, 97, 82, 95),
    ],
  },
  PAK: {
    id: 'PAK',
    name: 'Pakistan',
    shortName: 'PAK',
    primary: '#0E5D36',
    secondary: '#A3E635',
    accent: '#FACC15',
    helmet: '#093D23',
    skin: '#C78E67',
    stadiumName: 'Gaddafi Floodlight Ground',
    roster: [
      makePlayer('pak-1', 'S. Ayub', 63, 'BATTER', 'LHB', 'OFF_SPIN', 84, 87, 86, 62, 83, 78),
      makePlayer('pak-2', 'M. Rizwan', 16, 'WK', 'RHB', 'RIGHT_MED', 90, 80, 88, 40, 90, 91),
      makePlayer('pak-3', 'B. Azam', 56, 'BATTER', 'RHB', 'OFF_SPIN', 95, 83, 82, 42, 86, 92),
      makePlayer('pak-4', 'F. Zaman', 39, 'BATTER', 'LHB', 'LEFT_SPIN', 85, 92, 84, 48, 84, 84),
      makePlayer('pak-5', 'I. Ahmed', 95, 'ALL_ROUNDER', 'RHB', 'OFF_SPIN', 81, 89, 75, 74, 80, 85),
      makePlayer('pak-6', 'S. Khan', 7, 'ALL_ROUNDER', 'RHB', 'LEG_SPIN', 78, 82, 88, 88, 91, 84),
      makePlayer('pak-7', 'I. Wasim', 9, 'ALL_ROUNDER', 'LHB', 'LEFT_SPIN', 79, 80, 79, 84, 83, 86),
      makePlayer('pak-8', 'S. Afridi', 10, 'FAST_BOWLER', 'LHB', 'LEFT_FAST', 66, 79, 80, 95, 80, 88),
      makePlayer('pak-9', 'N. Shah', 71, 'FAST_BOWLER', 'RHB', 'RIGHT_FAST', 58, 66, 82, 92, 82, 85),
      makePlayer('pak-10', 'H. Rauf', 97, 'FAST_BOWLER', 'RHB', 'RIGHT_FAST', 50, 58, 86, 93, 82, 82),
      makePlayer('pak-11', 'A. Ahmed', 40, 'SPIN_BOWLER', 'RHB', 'LEG_SPIN', 48, 52, 72, 88, 76, 79),
    ],
  },
  AUS: {
    id: 'AUS',
    name: 'Australia',
    shortName: 'AUS',
    primary: '#EAB308',
    secondary: '#14532D',
    accent: '#FEF08A',
    helmet: '#14532D',
    skin: '#E0B290',
    stadiumName: 'Melbourne Great Oval',
    roster: [
      makePlayer('aus-1', 'T. Head', 62, 'BATTER', 'LHB', 'OFF_SPIN', 91, 96, 84, 62, 86, 90),
      makePlayer('aus-2', 'M. Marsh', 8, 'ALL_ROUNDER', 'RHB', 'RIGHT_MED', 87, 94, 82, 76, 84, 88),
      makePlayer('aus-3', 'S. Smith', 49, 'BATTER', 'RHB', 'LEG_SPIN', 96, 81, 84, 58, 90, 96),
      makePlayer('aus-4', 'G. Maxwell', 32, 'ALL_ROUNDER', 'RHB', 'OFF_SPIN', 90, 97, 88, 78, 94, 91),
      makePlayer('aus-5', 'M. Stoinis', 17, 'ALL_ROUNDER', 'RHB', 'RIGHT_MED', 84, 92, 82, 80, 84, 86),
      makePlayer('aus-6', 'J. Inglis', 48, 'WK', 'RHB', 'RIGHT_MED', 86, 84, 85, 40, 88, 83),
      makePlayer('aus-7', 'T. David', 85, 'BATTER', 'RHB', 'OFF_SPIN', 80, 96, 82, 48, 83, 84),
      makePlayer('aus-8', 'P. Cummins', 30, 'FAST_BOWLER', 'RHB', 'RIGHT_FAST', 70, 76, 82, 95, 86, 96),
      makePlayer('aus-9', 'M. Starc', 56, 'FAST_BOWLER', 'LHB', 'LEFT_FAST', 66, 74, 84, 96, 82, 92),
      makePlayer('aus-10', 'A. Zampa', 88, 'SPIN_BOWLER', 'RHB', 'LEG_SPIN', 52, 54, 76, 93, 79, 86),
      makePlayer('aus-11', 'J. Hazlewood', 38, 'FAST_BOWLER', 'LHB', 'RIGHT_FAST', 48, 52, 76, 94, 81, 90),
    ],
  },
  ENG: {
    id: 'ENG',
    name: 'England',
    shortName: 'ENG',
    primary: '#1E3A8A',
    secondary: '#DC2626',
    accent: '#F8FAFC',
    helmet: '#172554',
    skin: '#E3B898',
    stadiumName: 'Heritage Lords Ground',
    roster: [
      makePlayer('eng-1', 'P. Salt', 61, 'WK', 'RHB', 'RIGHT_MED', 87, 94, 88, 40, 85, 83),
      makePlayer('eng-2', 'J. Buttler', 63, 'WK', 'RHB', 'RIGHT_MED', 94, 95, 86, 40, 89, 93),
      makePlayer('eng-3', 'J. Root', 66, 'BATTER', 'RHB', 'OFF_SPIN', 95, 79, 84, 68, 88, 95),
      makePlayer('eng-4', 'H. Brook', 88, 'BATTER', 'RHB', 'RIGHT_MED', 90, 91, 86, 46, 86, 86),
      makePlayer('eng-5', 'L. Livingstone', 23, 'ALL_ROUNDER', 'RHB', 'LEG_SPIN', 82, 96, 84, 78, 85, 82),
      makePlayer('eng-6', 'B. Stokes', 55, 'ALL_ROUNDER', 'LHB', 'RIGHT_FAST', 89, 91, 84, 86, 92, 97),
      makePlayer('eng-7', 'M. Ali', 18, 'ALL_ROUNDER', 'LHB', 'OFF_SPIN', 83, 86, 78, 84, 82, 86),
      makePlayer('eng-8', 'S. Curran', 58, 'ALL_ROUNDER', 'LHB', 'LEFT_FAST', 78, 79, 82, 88, 86, 87),
      makePlayer('eng-9', 'J. Archer', 22, 'FAST_BOWLER', 'RHB', 'RIGHT_FAST', 60, 74, 85, 95, 83, 88),
      makePlayer('eng-10', 'A. Rashid', 95, 'SPIN_BOWLER', 'RHB', 'LEG_SPIN', 62, 60, 75, 92, 80, 89),
      makePlayer('eng-11', 'M. Wood', 33, 'FAST_BOWLER', 'RHB', 'RIGHT_FAST', 52, 64, 88, 94, 84, 84),
    ],
  },
  SA: {
    id: 'SA',
    name: 'South Africa',
    shortName: 'SA',
    primary: '#15803D',
    secondary: '#FACC15',
    accent: '#4ADE80',
    helmet: '#14532D',
    skin: '#B97E56',
    stadiumName: 'Cape Table Mountain Oval',
    roster: [
      makePlayer('sa-1', 'Q. de Kock', 12, 'WK', 'LHB', 'RIGHT_MED', 91, 90, 86, 40, 89, 88),
      makePlayer('sa-2', 'R. Hendricks', 17, 'BATTER', 'RHB', 'RIGHT_MED', 85, 82, 82, 46, 84, 80),
      makePlayer('sa-3', 'A. Markram', 4, 'ALL_ROUNDER', 'RHB', 'OFF_SPIN', 90, 86, 86, 76, 91, 88),
      makePlayer('sa-4', 'H. Klaasen', 45, 'WK', 'RHB', 'OFF_SPIN', 92, 97, 84, 42, 86, 92),
      makePlayer('sa-5', 'D. Miller', 10, 'BATTER', 'LHB', 'OFF_SPIN', 88, 95, 84, 44, 90, 93),
      makePlayer('sa-6', 'T. Stubbs', 30, 'BATTER', 'RHB', 'OFF_SPIN', 85, 91, 87, 56, 88, 84),
      makePlayer('sa-7', 'M. Jansen', 70, 'ALL_ROUNDER', 'RHB', 'LEFT_FAST', 76, 84, 82, 90, 85, 84),
      makePlayer('sa-8', 'K. Maharaj', 16, 'SPIN_BOWLER', 'RHB', 'LEFT_SPIN', 64, 68, 76, 90, 81, 88),
      makePlayer('sa-9', 'K. Rabada', 25, 'FAST_BOWLER', 'LHB', 'RIGHT_FAST', 60, 68, 86, 95, 86, 91),
      makePlayer('sa-10', 'A. Nortje', 20, 'FAST_BOWLER', 'RHB', 'RIGHT_FAST', 50, 58, 84, 94, 80, 86),
      makePlayer('sa-11', 'T. Shamsi', 26, 'SPIN_BOWLER', 'RHB', 'LEG_SPIN', 48, 52, 74, 89, 78, 83),
    ],
  },
};

export function roleLabel(role: PlayerRole): string {
  switch (role) {
    case 'BATTER':
      return 'Batter';
    case 'WK':
      return 'Keeper';
    case 'ALL_ROUNDER':
      return 'All-Rounder';
    case 'FAST_BOWLER':
      return 'Fast Bowler';
    case 'SPIN_BOWLER':
      return 'Spin Bowler';
  }
}

export function bowlingStyleLabel(style: BowlingStyle): string {
  switch (style) {
    case 'RIGHT_FAST':
      return 'Right-arm Fast';
    case 'LEFT_FAST':
      return 'Left-arm Fast';
    case 'RIGHT_MED':
      return 'Right-arm Medium';
    case 'OFF_SPIN':
      return 'Off-Spin';
    case 'LEG_SPIN':
      return 'Leg-Spin';
    case 'LEFT_SPIN':
      return 'Left-arm Spin';
  }
}

export function overallRating(p: RosterPlayer): number {
  const r = p.ratings;
  if (p.role === 'FAST_BOWLER' || p.role === 'SPIN_BOWLER') {
    return Math.round(r.bowling * 0.55 + r.fielding * 0.2 + r.composure * 0.15 + r.speed * 0.1);
  }
  if (p.role === 'ALL_ROUNDER') {
    return Math.round(r.timing * 0.24 + r.power * 0.22 + r.bowling * 0.28 + r.fielding * 0.14 + r.composure * 0.12);
  }
  return Math.round(r.timing * 0.35 + r.power * 0.3 + r.composure * 0.2 + r.speed * 0.15);
}
