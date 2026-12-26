import type { CareerStats } from './types';

const STORAGE_KEY = 'pitch_kings_cricket_stats_v1';

export const DEFAULT_STATS: CareerStats = {
  bestScore: 0,
  bestEndless: 0,
  matchesPlayed: 0,
  matchesWon: 0,
  totalRuns: 0,
  totalSixes: 0,
  totalFours: 0,
  totalWickets: 0,
  muted: false,
  preferredTeam: 'BAN',
};

export function loadCareerStats(): CareerStats {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return { ...DEFAULT_STATS };
    const parsed = JSON.parse(raw) as Partial<CareerStats>;
    return {
      ...DEFAULT_STATS,
      ...parsed,
    };
  } catch {
    return { ...DEFAULT_STATS };
  }
}

export function saveCareerStats(stats: CareerStats): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(stats));
  } catch {
    // Ignore storage quota or private-mode errors
  }
}
