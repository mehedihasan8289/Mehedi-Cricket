import { useRef, useState } from 'react';
import { BOUNDARY_RX, BOUNDARY_RY } from '../game/constants';
import type { DeliveryReadInfo, FielderRadarDot } from '../game/types';

interface FieldAimJoystickProps {
  aimAngle: number;
  fielders: FielderRadarDot[];
  deliveryRead?: DeliveryReadInfo | null;
  aimConfirmed?: boolean;
  onChange: (angleRad: number) => void;
  onConfirmAim?: () => void;
}

function sectorLabel(angleRad: number): string {
  const deg = (angleRad * 180) / Math.PI; // -180..180, 0 = straight up, +90 = leg (right), -90 = off (left)
  if (deg >= -18 && deg <= 18) return 'STRAIGHT';
  if (deg > 18 && deg <= 52) return 'LONG-ON';
  if (deg > 52 && deg <= 100) return 'MID-WKT';
  if (deg > 100 && deg <= 145) return 'SQ LEG';
  if (deg > 145 || deg < -145) return 'FINE';
  if (deg >= -145 && deg < -100) return '3RD MAN';
  if (deg >= -100 && deg < -52) return 'POINT';
  return 'COVER';
}

function angleDiff(a: number, b: number): number {
  let d = a - b;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return Math.abs(d);
}

/**
 * Circular 360° ground radar with live fielder positions, ball-merit zone arc, and draggable joystick knob.
 * Allows players to play on the merit of the delivery while spotting gaps away from active fielders.
 */
export function FieldAimJoystick({
  aimAngle,
  fielders,
  deliveryRead,
  aimConfirmed,
  onChange,
  onConfirmAim,
}: FieldAimJoystickProps) {
  const padRef = useRef<HTMLDivElement | null>(null);
  const pointerIdRef = useRef<number | null>(null);
  const [dragging, setDragging] = useState(false);

  const SIZE = 120;
  const CX = SIZE / 2;
  const CY = SIZE / 2;
  const FIELD_R = 52;
  const KNOB_MAX_R = 38;

  const updateFromEvent = (e: React.PointerEvent<HTMLDivElement>) => {
    const el = padRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const dx = e.clientX - (rect.left + rect.width / 2);
    const dy = e.clientY - (rect.top + rect.height / 2);
    if (Math.hypot(dx, dy) < 6) return;
    // Match engine launchHitBall convention: vx = sin(a), vy = cos(a) (+Y straight up)
    const angle = Math.atan2(dx, -dy);
    onChange(angle);
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    pointerIdRef.current = e.pointerId;
    setDragging(true);
    e.currentTarget.setPointerCapture(e.pointerId);
    updateFromEvent(e);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (pointerIdRef.current !== e.pointerId) return;
    e.preventDefault();
    e.stopPropagation();
    updateFromEvent(e);
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (pointerIdRef.current !== e.pointerId) return;
    pointerIdRef.current = null;
    setDragging(false);
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
    if (onConfirmAim) onConfirmAim();
  };

  // Compute aim cone wedge (+/- 17 deg)
  const coneHalf = 0.29;
  const a1 = aimAngle - coneHalf;
  const a2 = aimAngle + coneHalf;
  const x1 = CX + Math.sin(a1) * FIELD_R;
  const y1 = CY - Math.cos(a1) * FIELD_R;
  const x2 = CX + Math.sin(a2) * FIELD_R;
  const y2 = CY - Math.cos(a2) * FIELD_R;

  // Compute incoming ball merit arc on outer rim
  let meritArcPath = '';
  let onMerit = true;
  if (deliveryRead) {
    const m1 = deliveryRead.meritAngleMin;
    const m2 = deliveryRead.meritAngleMax;
    const mx1 = CX + Math.sin(m1) * (FIELD_R - 2);
    const my1 = CY - Math.cos(m1) * (FIELD_R - 2);
    const mx2 = CX + Math.sin(m2) * (FIELD_R - 2);
    const my2 = CY - Math.cos(m2) * (FIELD_R - 2);
    meritArcPath = `M ${mx1} ${my1} A ${FIELD_R - 2} ${FIELD_R - 2} 0 0 1 ${mx2} ${my2}`;
    const halfSpan = angleDiff(deliveryRead.meritAngleMax, deliveryRead.meritAngleCenter);
    onMerit = angleDiff(aimAngle, deliveryRead.meritAngleCenter) <= halfSpan;
  }

  const knobX = CX + Math.sin(aimAngle) * KNOB_MAX_R;
  const knobY = CY - Math.cos(aimAngle) * KNOB_MAX_R;
  const tipX = CX + Math.sin(aimAngle) * (FIELD_R - 1);
  const tipY = CY - Math.cos(aimAngle) * (FIELD_R - 1);

  return (
    <div className="pointer-events-auto flex flex-col items-center gap-1 select-none">
      <div
        ref={padRef}
        role="slider"
        aria-label="360 degree shot direction radar joystick"
        aria-valuemin={-180}
        aria-valuemax={180}
        aria-valuenow={Math.round((aimAngle * 180) / Math.PI)}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        className={`relative w-[114px] h-[114px] sm:w-[130px] sm:h-[130px] rounded-full touch-none cursor-grab active:cursor-grabbing border-2 shadow-xl transition-colors ${
          dragging
            ? 'border-amber-300 bg-[#081910]/96'
            : deliveryRead && onMerit
            ? 'border-emerald-300/75 bg-[#081910]/92'
            : 'border-emerald-300/35 bg-[#081910]/90'
        }`}
      >
        <svg viewBox={`0 0 ${SIZE} ${SIZE}`} className="w-full h-full block overflow-visible">
          {/* Outer lush turf field */}
          <circle cx={CX} cy={CY} r={FIELD_R} fill="#144427" stroke="#e2f2e8" strokeOpacity="0.45" strokeWidth="1.2" />

          {/* Subtle mow ring */}
          <circle cx={CX} cy={CY} r={FIELD_R * 0.72} fill="#18502e" fillOpacity="0.65" />

          {/* 30-yard inner circle */}
          <circle
            cx={CX}
            cy={CY}
            r={FIELD_R * 0.46}
            fill="none"
            stroke="#e2f2e8"
            strokeOpacity="0.45"
            strokeWidth="0.9"
            strokeDasharray="3 2.5"
          />

          {/* Ball-Merit Optimal Arc */}
          {meritArcPath && (
            <path
              d={meritArcPath}
              fill="none"
              stroke={deliveryRead?.color ?? '#34d399'}
              strokeWidth="4.2"
              strokeLinecap="round"
              strokeOpacity={0.85}
            />
          )}

          {/* Aimed gap cone */}
          <path
            d={`M ${CX} ${CY} L ${x1} ${y1} A ${FIELD_R} ${FIELD_R} 0 0 1 ${x2} ${y2} Z`}
            fill={deliveryRead && !onMerit ? '#fb7185' : '#f59e0b'}
            fillOpacity={dragging ? 0.34 : 0.24}
          />

          {/* Center pitch strip */}
          <rect
            x={CX - 2.6}
            y={CY - 8.5}
            width={5.2}
            height={17}
            rx={1}
            fill="#d9c398"
            stroke="#7c633a"
            strokeWidth="0.6"
          />

          {/* Aim direction line */}
          <line
            x1={CX}
            y1={CY}
            x2={tipX}
            y2={tipY}
            stroke={deliveryRead && !onMerit ? '#fda4af' : '#fbbf24'}
            strokeWidth={dragging ? 2.4 : 1.9}
            strokeLinecap="round"
          />

          {/* Live opponent fielder dots (including 3rd Man, Slip, Fine Leg!) */}
          {fielders.map((f, i) => {
            const nx = Math.max(-0.96, Math.min(0.96, f.x / BOUNDARY_RX));
            const ny = Math.max(-0.96, Math.min(0.96, f.y / BOUNDARY_RY));
            const fx = CX + nx * FIELD_R;
            const fy = CY - ny * FIELD_R; // +Y is straight up toward bowler
            const isKeeper = f.role === 'WK';
            return (
              <g key={`${f.role}-${i}`}>
                <circle
                  cx={fx}
                  cy={fy}
                  r={isKeeper ? 3.2 : 3.6}
                  fill={isKeeper ? '#94a3b8' : '#ef4444'}
                  stroke="#050a08"
                  strokeWidth="1"
                />
              </g>
            );
          })}

          {/* Origin batter marker */}
          <circle cx={CX} cy={CY} r={2.8} fill="#fef3c7" stroke="#091811" strokeWidth="0.9" />

          {/* Draggable joystick thumb knob */}
          <circle
            cx={knobX}
            cy={knobY}
            r={dragging ? 9.5 : 8.2}
            fill={deliveryRead && !onMerit ? '#fb7185' : '#f59e0b'}
            stroke="#fef3c7"
            strokeWidth="2"
          />
          <circle cx={knobX} cy={knobY} r={2.5} fill="#091811" />
        </svg>

        {/* Compass labels inside rim */}
        <span className="pointer-events-none absolute top-[2px] left-1/2 -translate-x-1/2 text-[7px] font-display font-bold tracking-wider text-emerald-100/65">
          STR
        </span>
        <span className="pointer-events-none absolute left-[4px] top-1/2 -translate-y-1/2 text-[7px] font-display font-bold tracking-wider text-emerald-100/65">
          OFF
        </span>
        <span className="pointer-events-none absolute right-[4px] top-1/2 -translate-y-1/2 text-[7px] font-display font-bold tracking-wider text-emerald-100/65">
          LEG
        </span>
      </div>

      {/* Crisp direction chip */}
      <div
        className={`px-2 py-0.5 rounded-md border text-[10px] font-display font-bold tracking-wider tabular-nums leading-tight shadow-md ${
          aimConfirmed === false
            ? 'bg-amber-500 border-amber-200 text-slate-950'
            : 'bg-[#081910]/92 border-amber-400/35 text-amber-300'
        }`}
      >
        {aimConfirmed === false ? `AIM & RELEASE · ${sectorLabel(aimAngle)}` : `AIM · ${sectorLabel(aimAngle)}`}
      </div>
    </div>
  );
}
