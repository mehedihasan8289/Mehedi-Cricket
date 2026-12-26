import { BOUNDARY_RX, BOUNDARY_RY } from '../game/constants';
import type { BallEventRecord, InningsSummary } from '../game/types';

function outcomeColor(b: BallEventRecord): string {
  if (b.outcome === 'SIX') return '#FACC15';
  if (b.outcome === 'FOUR') return '#38BDF8';
  if (
    b.outcome === 'WICKET_BOWLED' ||
    b.outcome === 'WICKET_CAUGHT' ||
    b.outcome === 'WICKET_LBW'
  ) {
    return '#EF4444';
  }
  if (b.outcome === 'WIDE' || b.outcome === 'NO_BALL') return '#FDE047';
  if (b.runs > 0) return '#4ADE80';
  return '#94A3B8';
}

export function WagonWheelChart({ balls }: { balls: BallEventRecord[] }) {
  const shots = balls.filter(
    (b) => b.hitAngle !== undefined && b.hitDistance !== undefined && b.runs > 0
  );
  const cx = 130;
  const cy = 120;
  const rx = 104;
  const ry = 94;

  const offRuns = shots
    .filter((s) => (s.hitAngle ?? 0) < -0.25)
    .reduce((sum, s) => sum + s.runs, 0);
  const strRuns = shots
    .filter((s) => Math.abs(s.hitAngle ?? 0) <= 0.25)
    .reduce((sum, s) => sum + s.runs, 0);
  const legRuns = shots
    .filter((s) => (s.hitAngle ?? 0) > 0.25)
    .reduce((sum, s) => sum + s.runs, 0);

  return (
    <div className="flex flex-col items-center gap-2">
      <svg viewBox="0 0 260 240" className="w-full max-w-[280px] h-auto" role="img" aria-label="Wagon Wheel shot chart">
        {/* Outfield turf oval */}
        <ellipse cx={cx} cy={cy} rx={rx + 8} ry={ry + 8} fill="#0B2D1A" stroke="#334155" strokeWidth="2" />
        <ellipse cx={cx} cy={cy} rx={rx} ry={ry} fill="#14532D" stroke="#E2E8F0" strokeWidth="1.5" opacity="0.95" />
        {/* 30-yard circle */}
        <ellipse cx={cx} cy={cy} rx={rx * 0.45} ry={ry * 0.45} fill="none" stroke="rgba(255,255,255,0.4)" strokeDasharray="4 4" strokeWidth="1.2" />
        {/* Pitch strip */}
        <rect x={cx - 6} y={cy - 18} width="12" height="36" rx="2" fill="#D6B78A" />
        {/* Compass labels */}
        <text x={cx} y={19} textAnchor="middle" fontSize="9" fontWeight="700" fill="#CBD5E1">STRAIGHT</text>
        <text x={18} y={cy + 3} textAnchor="start" fontSize="9" fontWeight="700" fill="#CBD5E1">OFF</text>
        <text x={242} y={cy + 3} textAnchor="end" fontSize="9" fontWeight="700" fill="#CBD5E1">LEG</text>

        {/* Shot rays */}
        {shots.map((s, idx) => {
          const ang = s.hitAngle ?? 0;
          const distRatio = Math.min(
            s.outcome === 'SIX' ? 1.06 : s.outcome === 'FOUR' ? 0.99 : 0.9,
            (s.hitDistance ?? 20) / Math.max(BOUNDARY_RX, BOUNDARY_RY)
          );
          const tx = cx + Math.sin(ang) * rx * distRatio;
          const ty = cy - Math.cos(ang) * ry * distRatio;
          const c = outcomeColor(s);
          return (
            <g key={idx}>
              <line
                x1={cx}
                y1={cy + 10}
                x2={tx}
                y2={ty}
                stroke={c}
                strokeWidth={s.outcome === 'SIX' ? 2.8 : s.outcome === 'FOUR' ? 2.2 : 1.6}
                strokeLinecap="round"
                opacity="0.92"
              />
              <circle cx={tx} cy={ty} r={s.outcome === 'SIX' ? 4 : 2.8} fill={c} />
            </g>
          );
        })}

        {shots.length === 0 && (
          <text x={cx} y={cy + 46} textAnchor="middle" fontSize="11" fill="#CBD5E1">
            Hit shots to populate wagon wheel
          </text>
        )}
      </svg>

      {/* Directional run split */}
      <div className="grid grid-cols-3 gap-3 w-full text-center text-xs tabular-nums border-t border-white/10 pt-2">
        <div>
          <span className="text-slate-400 block">Off Side</span>
          <span className="font-display font-bold text-lg text-white">{offRuns}</span>
        </div>
        <div>
          <span className="text-slate-400 block">Straight</span>
          <span className="font-display font-bold text-lg text-white">{strRuns}</span>
        </div>
        <div>
          <span className="text-slate-400 block">Leg Side</span>
          <span className="font-display font-bold text-lg text-white">{legRuns}</span>
        </div>
      </div>

      {/* Legend */}
      <div className="flex items-center justify-center gap-3 text-[11px] text-slate-300">
        <span className="flex items-center gap-1"><span className="w-2.5 h-2.5 rounded-full bg-emerald-400" />1-3s</span>
        <span className="flex items-center gap-1"><span className="w-2.5 h-2.5 rounded-full bg-sky-400" />4s</span>
        <span className="flex items-center gap-1"><span className="w-2.5 h-2.5 rounded-full bg-amber-400" />6s</span>
      </div>
    </div>
  );
}

export function PitchMapChart({ balls }: { balls: BallEventRecord[] }) {
  const w = 220;
  const h = 230;
  const mapX = (px: number) => 110 + (px / 1.8) * 62;
  const mapY = (py: number) => {
    // py: -9.2 (yorker bottom) .. +2.5 (short top)
    const norm = (py - 2.5) / (-9.2 - 2.5); // 0 top .. 1 bottom
    return 32 + Math.max(0, Math.min(1, norm)) * 165;
  };

  return (
    <div className="flex flex-col items-center gap-2">
      <svg viewBox={`0 0 ${w} ${h}`} className="w-full max-w-[230px] h-auto" role="img" aria-label="Pitch bounce map">
        <rect x="0" y="0" width={w} height={h} rx="12" fill="#0B2D1A" />
        {/* Clay pitch strip */}
        <rect x="50" y="20" width="120" height="190" rx="6" fill="#C9A87B" stroke="#8C6B43" strokeWidth="1.5" />
        {/* Zone bands */}
        <line x1="50" y1="74" x2="170" y2="74" stroke="rgba(15,23,42,0.28)" strokeDasharray="3 3" />
        <text x="176" y="52" fontSize="8" fontWeight="700" fill="#CBD5E1">SHORT</text>
        <line x1="50" y1="128" x2="170" y2="128" stroke="rgba(15,23,42,0.28)" strokeDasharray="3 3" />
        <text x="176" y="105" fontSize="8" fontWeight="700" fill="#CBD5E1">GOOD</text>
        <line x1="50" y1="168" x2="170" y2="168" stroke="rgba(15,23,42,0.28)" strokeDasharray="3 3" />
        <text x="176" y="152" fontSize="8" fontWeight="700" fill="#CBD5E1">FULL</text>
        <text x="176" y="190" fontSize="8" fontWeight="700" fill="#FDE047">YORK</text>

        {/* Crease & stumps */}
        <line x1="46" y1="186" x2="174" y2="186" stroke="#FFFFFF" strokeWidth="2" opacity="0.85" />
        <circle cx="101" cy="202" r="2.2" fill="#78350F" />
        <circle cx="110" cy="202" r="2.2" fill="#78350F" />
        <circle cx="119" cy="202" r="2.2" fill="#78350F" />

        {/* Delivery bounce dots */}
        {balls.map((b, i) => (
          <circle
            key={i}
            cx={Math.max(40, Math.min(180, mapX(b.pitchX)))}
            cy={mapY(b.pitchY)}
            r={b.label === 'W' || b.outcome === 'SIX' ? 5.2 : 4}
            fill={outcomeColor(b)}
            stroke="#0F172A"
            strokeWidth="1.2"
          />
        ))}

        {balls.length === 0 && (
          <text x="110" y="116" textAnchor="middle" fontSize="10" fontWeight="600" fill="#1E293B">
            No deliveries yet
          </text>
        )}
      </svg>

      <div className="flex items-center justify-center gap-3 text-[11px] text-slate-300 flex-wrap">
        <span className="flex items-center gap-1"><span className="w-2.5 h-2.5 rounded-full bg-red-500" />Wkt</span>
        <span className="flex items-center gap-1"><span className="w-2.5 h-2.5 rounded-full bg-amber-400" />6</span>
        <span className="flex items-center gap-1"><span className="w-2.5 h-2.5 rounded-full bg-sky-400" />4</span>
        <span className="flex items-center gap-1"><span className="w-2.5 h-2.5 rounded-full bg-emerald-400" />1-3</span>
        <span className="flex items-center gap-1"><span className="w-2.5 h-2.5 rounded-full bg-slate-400" />Dot</span>
      </div>
    </div>
  );
}

export function OverManhattanChart({ summary }: { summary: InningsSummary }) {
  const overRuns = summary.overRuns.length > 0 ? summary.overRuns : [summary.runs];
  const maxVal = Math.max(12, ...overRuns);
  const w = 280;
  const h = 130;
  const padB = 22;
  const padT = 18;
  const usableH = h - padB - padT;
  const barW = Math.min(34, (w - 32) / overRuns.length - 8);

  return (
    <div className="w-full">
      <div className="text-xs font-semibold text-slate-300 mb-1.5">Runs Per Over</div>
      <svg viewBox={`0 0 ${w} ${h}`} className="w-full h-auto bg-slate-950/50 rounded-xl border border-white/10">
        {overRuns.map((r, idx) => {
          const x = 16 + idx * ((w - 32) / overRuns.length) + ((w - 32) / overRuns.length - barW) * 0.5;
          const bh = Math.max(4, (r / maxVal) * usableH);
          const y = h - padB - bh;
          const wkts = summary.overWickets[idx] ?? 0;
          return (
            <g key={idx}>
              <rect x={x} y={y} width={barW} height={bh} rx="4" fill="#38BDF8" />
              <text x={x + barW * 0.5} y={y - 4} textAnchor="middle" fontSize="10" fontWeight="700" fill="#F8FAFC">
                {r}
              </text>
              {wkts > 0 && (
                <circle cx={x + barW * 0.5} cy={Math.max(8, y - 16)} r="4.5" fill="#EF4444" stroke="#0F172A" strokeWidth="1" />
              )}
              <text x={x + barW * 0.5} y={h - 6} textAnchor="middle" fontSize="9" fill="#94A3B8">
                Ov {idx + 1}
              </text>
            </g>
          );
        })}
      </svg>
    </div>
  );
}

export function RunWormChart({
  first,
  second,
  target,
}: {
  first: InningsSummary;
  second?: InningsSummary | null;
  target?: number | null;
}) {
  const buildSeries = (s: InningsSummary) => {
    const pts: number[] = [0];
    let acc = 0;
    for (const r of s.overRuns) {
      acc += r;
      pts.push(acc);
    }
    if (pts.length === 1) pts.push(s.runs);
    return pts;
  };

  const s1 = buildSeries(first);
  const s2 = second ? buildSeries(second) : null;
  const maxOvers = Math.max(s1.length - 1, s2 ? s2.length - 1 : 0, 1);
  const maxRuns = Math.max(target ?? 0, ...s1, ...(s2 ?? []), 15);

  const w = 280;
  const h = 128;
  const padL = 26;
  const padR = 14;
  const padT = 14;
  const padB = 22;

  const px = (i: number) => padL + (i / maxOvers) * (w - padL - padR);
  const py = (val: number) => h - padB - (val / maxRuns) * (h - padT - padB);

  const toPath = (arr: number[]) =>
    arr.map((v, i) => `${i === 0 ? 'M' : 'L'} ${px(i).toFixed(1)} ${py(v).toFixed(1)}`).join(' ');

  return (
    <div className="w-full">
      <div className="text-xs font-semibold text-slate-300 mb-1.5">Run Progression Worm</div>
      <svg viewBox={`0 0 ${w} ${h}`} className="w-full h-auto bg-slate-950/50 rounded-xl border border-white/10">
        {/* Horizontal grid */}
        <line x1={padL} y1={padT} x2={w - padR} y2={padT} stroke="rgba(255,255,255,0.08)" />
        <line x1={padL} y1={(padT + h - padB) / 2} x2={w - padR} y2={(padT + h - padB) / 2} stroke="rgba(255,255,255,0.08)" />
        <text x={padL - 4} y={padT + 4} textAnchor="end" fontSize="8" fill="#94A3B8">{maxRuns}</text>
        <text x={padL - 4} y={h - padB} textAnchor="end" fontSize="8" fill="#94A3B8">0</text>

        {target && (
          <line
            x1={px(0)}
            y1={py(0)}
            x2={px(maxOvers)}
            y2={py(target)}
            stroke="#F59E0B"
            strokeDasharray="4 4"
            strokeWidth="1.4"
            opacity="0.7"
          />
        )}

        <path d={toPath(s1)} fill="none" stroke="#4ADE80" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
        {s1.map((v, i) => (
          <circle key={`a-${i}`} cx={px(i)} cy={py(v)} r="3" fill="#4ADE80" />
        ))}

        {s2 && (
          <>
            <path d={toPath(s2)} fill="none" stroke="#38BDF8" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
            {s2.map((v, i) => (
              <circle key={`b-${i}`} cx={px(i)} cy={py(v)} r="3" fill="#38BDF8" />
            ))}
          </>
        )}
      </svg>
    </div>
  );
}
