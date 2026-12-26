import { BOWL_SELECT_OPTIONS } from '../game/constants';
import type { BowlerSelectKind, FieldingPreset, ShotDirection, ShotPower, UISnapshot } from '../game/types';
import { Shield, Zap, Flame } from 'lucide-react';
import { FieldAimJoystick } from './FieldAimJoystick';

interface TouchControlsProps {
  snap: UISnapshot;
  onSetDirection: (dir: ShotDirection) => void;
  onSetAimAngle: (angleRad: number) => void;
  onConfirmAim: () => void;
  onSwing: (power: ShotPower, dir?: ShotDirection) => void;
  onSelectBowlKind: (kind: BowlerSelectKind) => void;
  onBowlAction: () => void;
  onSetFieldingPreset: (preset: FieldingPreset) => void;
}

export function TouchControls({
  snap,
  onSetAimAngle,
  onConfirmAim,
  onSwing,
  onSelectBowlKind,
  onBowlAction,
  onSetFieldingPreset,
}: TouchControlsProps) {
  if (snap.role === 'BOWL') {
    const isAim = snap.phase === 'BOWL_AIM';
    const isRelease = snap.phase === 'BOWL_RELEASE';

    return (
      <div className="pointer-events-none absolute bottom-[66px] lg:bottom-0 left-0 right-0 z-20 safe-bottom safe-x">
        <div className="max-w-2xl mx-auto flex flex-col gap-2">
          {/* Tactical fielding preset selector & delivery cue */}
          {isAim && (
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="text-[11px] sm:text-xs font-semibold text-amber-200 drop-shadow-[0_1px_3px_rgba(0,0,0,0.95)]">
                Drag target, pick ball, tap BOWL
              </div>
              <div className="pointer-events-auto flex items-center gap-1 rounded-xl bg-[#091811]/90 border border-white/15 p-0.5">
                {([
                  { id: 'ATTACKING', label: 'ATK' },
                  { id: 'BALANCED', label: 'BAL' },
                  { id: 'DEFENSIVE', label: 'DEF' },
                ] as { id: FieldingPreset; label: string }[]).map((p) => {
                  const active = snap.fieldingPreset === p.id;
                  return (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => onSetFieldingPreset(p.id)}
                      className={`min-h-[34px] px-2.5 rounded-lg font-display font-bold text-xs tracking-wider transition active:scale-95 ${
                        active
                          ? 'bg-emerald-500 text-slate-950'
                          : 'text-slate-300 hover:text-white'
                      }`}
                    >
                      {p.label}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          <div className="pointer-events-auto flex items-center justify-between gap-2">
            {/* Delivery types */}
            <div className="grid grid-cols-4 gap-1.5 flex-1">
              {BOWL_SELECT_OPTIONS.map((opt) => {
                const active = snap.selectedBowlKind === opt.kind;
                return (
                  <button
                    key={opt.kind}
                    type="button"
                    disabled={!isAim}
                    onClick={() => onSelectBowlKind(opt.kind)}
                    className={`min-h-[50px] rounded-xl border font-display font-bold text-sm sm:text-base tracking-wide transition active:scale-95 ${
                      active
                        ? 'text-slate-950 border-white shadow-md'
                        : 'bg-[#091811]/88 text-slate-200 border-white/15'
                    } ${!isAim ? 'opacity-55' : ''}`}
                    style={active ? { backgroundColor: opt.color } : undefined}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>

            {/* Big release button */}
            <button
              type="button"
              disabled={!isAim && !isRelease}
              onPointerDown={(e) => {
                e.preventDefault();
                onBowlAction();
              }}
              className={`min-h-[54px] min-w-[104px] sm:min-w-[126px] px-4 rounded-xl font-display font-extrabold text-xl tracking-wider border transition active:scale-95 shadow-xl ${
                isRelease
                  ? 'bg-amber-500 text-slate-950 border-amber-200'
                  : isAim
                  ? 'bg-sky-500 text-slate-950 border-sky-200'
                  : 'bg-slate-900/75 text-slate-500 border-white/10'
              }`}
            >
              {isRelease ? 'RELEASE!' : 'BOWL'}
            </button>
          </div>
        </div>
      </div>
    );
  }

  const waitingForAim = snap.phase === 'PRE_DELIVERY' && !snap.aimConfirmed;

  // BATTING CONTROLS (Thumb-First Android Layout with 360° Live Fielder Radar Joystick)
  return (
    <div className="pointer-events-none absolute bottom-[68px] lg:bottom-0 left-0 right-0 z-20 safe-bottom safe-x">
      <div className="max-w-full mx-auto flex items-end justify-between gap-2">
        {/* Left thumb: 360° Fielder Radar & Shot Aim Joystick */}
        <FieldAimJoystick
          aimAngle={snap.aimAngle}
          fielders={snap.fielders}
          deliveryRead={snap.deliveryRead}
          aimConfirmed={snap.aimConfirmed}
          onChange={onSetAimAngle}
          onConfirmAim={onConfirmAim}
        />

        {/* Right thumb: Shot Power Actions (or LOCK AIM button while waiting for direction) */}
        <div className="pointer-events-auto flex flex-col items-end gap-1.5">
          {waitingForAim && (
            <button
              type="button"
              onPointerDown={(e) => {
                e.preventDefault();
                onConfirmAim();
              }}
              className="min-h-[42px] px-4 rounded-xl bg-emerald-500 hover:bg-emerald-400 border border-emerald-200 text-slate-950 font-display font-extrabold text-sm tracking-wider shadow-lg active:scale-95 transition"
            >
              READY · PLAY BALL
            </button>
          )}
          <div className="flex items-center gap-1.5">
          <button
            type="button"
            onPointerDown={(e) => {
              e.preventDefault();
              onSwing('DEFEND');
            }}
            className="min-h-[52px] min-w-[52px] sm:min-w-[64px] px-2 rounded-xl bg-[#091811]/88 border border-emerald-400/50 text-emerald-200 flex flex-col items-center justify-center active:scale-95 transition"
          >
            <Shield className="w-5 h-5" />
            <span className="font-display font-bold text-xs tracking-wide leading-none mt-0.5">
              BLOCK
            </span>
          </button>

          <button
            type="button"
            onPointerDown={(e) => {
              e.preventDefault();
              onSwing('DRIVE');
            }}
            className="min-h-[60px] min-w-[74px] sm:min-w-[92px] px-3 rounded-xl bg-sky-500 hover:bg-sky-400 border border-sky-200 text-slate-950 flex flex-col items-center justify-center shadow-lg active:scale-95 transition"
          >
            <Zap className="w-5 h-5 fill-slate-950" />
            <span className="font-display font-extrabold text-base tracking-wider leading-none mt-0.5">
              DRIVE
            </span>
          </button>

          <button
            type="button"
            onPointerDown={(e) => {
              e.preventDefault();
              onSwing('LOFT');
            }}
            className="min-h-[60px] min-w-[74px] sm:min-w-[92px] px-3 rounded-xl bg-amber-500 hover:bg-amber-400 border border-amber-200 text-slate-950 flex flex-col items-center justify-center shadow-lg active:scale-95 transition"
          >
            <Flame className="w-5 h-5 fill-slate-950" />
            <span className="font-display font-extrabold text-base tracking-wider leading-none mt-0.5">
              LOFT
            </span>
          </button>
          </div>
        </div>
      </div>
    </div>
  );
}
