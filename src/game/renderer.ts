import {
  BOUNDARY_RX,
  BOUNDARY_RY,
  BOWLER_CREASE_Y,
  BOWLER_STUMPS_Y,
  formatOvers,
  INNER_CIRCLE_RADIUS,
  PITCH_HALF_LENGTH,
  PITCH_HALF_WIDTH,
  STRIKER_CREASE_Y,
  STRIKER_STUMPS_Y,
  STUMP_HALF_WIDTH,
  STUMP_HEIGHT,
  TEAMS,
} from './constants';
import type { CricketEngine } from './engine';
import type { Fielder } from './types';

interface ProjectedPoint {
  sx: number;
  sy: number;
  scale: number;
  visible: boolean;
}

export class CricketRenderer {
  private crowdSeeds: { t: number; row: number; phase: number; colorIdx: number; deck: number }[] = [];
  private pitchMarks: { x: number; y: number; rx: number; ry: number; alpha: number }[] = [];

  constructor() {
    // Rich dense two-deck spectator crowd
    for (let i = 0; i < 420; i++) {
      this.crowdSeeds.push({
        t: i / 420 + Math.sin(i * 23.7) * 0.0022,
        row: (i * 7) % 6,
        phase: (i * 1.43) % (Math.PI * 2),
        colorIdx: i % 6,
        deck: i % 2,
      });
    }

    // Authentic clay pitch scuffs & hairline cracks
    for (let i = 0; i < 28; i++) {
      this.pitchMarks.push({
        x: Math.sin(i * 17.3) * 1.05,
        y: -8.6 + (i / 28) * 17.2,
        rx: 0.16 + ((i * 3) % 5) * 0.06,
        ry: 0.08 + ((i * 5) % 4) * 0.05,
        alpha: 0.08 + (i % 4) * 0.035,
      });
    }
  }

  public project(
    wx: number,
    wy: number,
    wz: number,
    w: number,
    h: number,
    engine: CricketEngine
  ): ProjectedPoint {
    const b = engine.camBlend;

    // 1. PITCH perspective (wider, elevated broadcast view showcasing enlarged stadium)
    const camY1 = -17.4;
    const camZ1 = 4.45;
    const dy1 = Math.max(1.2, wy - camY1);
    const fovScale = Math.min(w * 0.84, h * 0.61);
    const persp = fovScale / (dy1 + 4.9);
    const horizonY = h * 0.345;
    const p1x = w * 0.5 + wx * persp * 1.18;
    const p1y = horizonY + (camZ1 - wz) * persp * 0.94 + (30 / (dy1 + 4.2)) * h * 0.082;
    const s1 = persp;

    // 2. OUTFIELD broadcast view (elevated grand stadium oval overview)
    const outfieldScale = Math.min(w / 142, h / 114) * (1.03 + Math.sin(b * 0.5) * 0.08);
    const cx2 = w * 0.5 - engine.camX * outfieldScale * 0.36;
    const cy2 = h * 0.51 + engine.camY * outfieldScale * 0.24;
    const p2x = cx2 + wx * outfieldScale;
    const p2y = cy2 - wy * outfieldScale * 0.72 - wz * outfieldScale * 1.08;
    const s2 = outfieldScale;

    return {
      sx: p1x + (p2x - p1x) * b,
      sy: p1y + (p2y - p1y) * b,
      scale: s1 + (s2 - s1) * b,
      visible: dy1 > 0.5 || b > 0.4,
    };
  }

  public screenToPitchWorld(
    sx: number,
    sy: number,
    w: number,
    h: number,
    _engine: CricketEngine
  ): { x: number; y: number } {
    const camY1 = -17.4;
    const camZ1 = 4.45;
    const fovScale = Math.min(w * 0.84, h * 0.61);
    const horizonY = h * 0.345;

    let lo = 6.5;
    let hi = 24.0;
    for (let i = 0; i < 16; i++) {
      const mid = (lo + hi) * 0.5;
      const persp = fovScale / (mid + 4.9);
      const testY = horizonY + camZ1 * persp * 0.94 + (30 / (mid + 4.2)) * h * 0.082;
      if (testY > sy) lo = mid;
      else hi = mid;
    }
    const dy = (lo + hi) * 0.5;
    const wy = camY1 + dy;
    const persp = fovScale / (dy + 4.8);
    const wx = (sx - w * 0.5) / (persp * 1.18);
    return { x: wx, y: wy };
  }

  public render(ctx: CanvasRenderingContext2D, w: number, h: number, engine: CricketEngine) {
    ctx.save();

    if (engine.shakeTime > 0) {
      const mag = engine.shakeIntensity * (engine.shakeTime / 0.35);
      const ox = (Math.random() * 2 - 1) * Math.min(14, mag);
      const oy = (Math.random() * 2 - 1) * Math.min(14, mag);
      ctx.translate(ox, oy);
    }

    if (engine.screen === 'TITLE') {
      const pan = Math.sin(engine.worldTime * 0.22) * 11;
      ctx.translate(pan, 0);
    }

    // Smooth camera crossfade so the realistic stadium NEVER disappears!
    if (engine.camBlend > 0.02) {
      this.drawAerialStadiumOuter(ctx, w, h, engine);
    }
    if (engine.camBlend < 0.96) {
      ctx.save();
      ctx.globalAlpha = 1 - Math.max(0, (engine.camBlend - 0.1) / 0.86);
      this.drawRealStadiumBackdrop(ctx, w, h, engine);
      ctx.restore();
    }

    this.drawGroundOval(ctx, w, h, engine);
    if (engine.camBlend > 0.12) {
      this.drawAerialStadiumRingDetails(ctx, w, h, engine);
    }
    this.drawPitch(ctx, w, h, engine);

    if (engine.screen === 'PLAYING') {
      this.drawPitchTarget(ctx, w, h, engine);
    }

    const b = engine.camBlend;
    if (b < 0.5) {
      this.drawStumps(ctx, w, h, engine, BOWLER_STUMPS_Y, true, false);
      this.drawUmpire(ctx, w, h, engine);
      this.drawBowler(ctx, w, h, engine);
      this.drawNonStriker(ctx, w, h, engine);
      this.drawFielders(ctx, w, h, engine);
      this.drawBallTrail(ctx, w, h, engine);
      this.drawBall(ctx, w, h, engine);
      this.drawStriker(ctx, w, h, engine);
      if (engine.strikerStumpsIntact) {
        this.drawStumps(ctx, w, h, engine, STRIKER_STUMPS_Y, true, true);
      } else {
        this.drawFlyingStumps(ctx, w, h, engine);
      }
      this.drawWicketKeeper(ctx, w, h, engine);
    } else {
      this.drawStumps(ctx, w, h, engine, BOWLER_STUMPS_Y, true, false);
      if (engine.strikerStumpsIntact) {
        this.drawStumps(ctx, w, h, engine, STRIKER_STUMPS_Y, true, true);
      } else {
        this.drawFlyingStumps(ctx, w, h, engine);
      }
      this.drawUmpire(ctx, w, h, engine);
      this.drawBowler(ctx, w, h, engine);
      this.drawNonStriker(ctx, w, h, engine);
      this.drawStriker(ctx, w, h, engine);
      this.drawFielders(ctx, w, h, engine);
      this.drawBallTrail(ctx, w, h, engine);
      this.drawBall(ctx, w, h, engine);
    }

    this.drawParticles(ctx, w, h, engine);

    if (engine.screen === 'PLAYING' && engine.camBlend < 0.45) {
      if (engine.role === 'BAT' && engine.phase === 'BALL_IN_FLIGHT') {
        this.drawTimingMeter(ctx, w, h, engine);
      }
      if (engine.role === 'BOWL' && engine.phase === 'BOWL_RELEASE') {
        this.drawBowlingReleaseGauge(ctx, w, h, engine);
      }
    }

    if (engine.flashAlpha > 0.01) {
      ctx.save();
      ctx.globalAlpha = engine.flashAlpha;
      ctx.fillStyle = engine.flashColor;
      ctx.fillRect(-30, -30, w + 60, h + 60);
      ctx.restore();
    }

    if (engine.callout && engine.screen === 'PLAYING') {
      this.drawCallout(ctx, w, h, engine);
    }

    ctx.restore();
  }

  private drawAerialStadiumOuter(
    ctx: CanvasRenderingContext2D,
    w: number,
    h: number,
    engine: CricketEngine
  ) {
    const b = engine.camBlend;
    ctx.save();
    ctx.globalAlpha = Math.min(1, b * 1.18);

    // Rich twilight outer city/parkland atmosphere surrounding the stadium
    const bg = ctx.createRadialGradient(
      w * 0.5,
      h * 0.52,
      Math.min(w, h) * 0.25,
      w * 0.5,
      h * 0.52,
      Math.max(w, h) * 0.85
    );
    bg.addColorStop(0, '#1B4D32');
    bg.addColorStop(0.55, '#12242C');
    bg.addColorStop(1, '#070E16');
    ctx.fillStyle = bg;
    ctx.fillRect(-30, -30, w + 60, h + 60);

    // Subtle warm outer concourse glow & urban tree rings outside the stadium
    const segs = 72;
    const drawEllipsePath = (rx: number, ry: number, z = 0) => {
      ctx.beginPath();
      for (let i = 0; i <= segs; i++) {
        const a = (i / segs) * Math.PI * 2;
        const p = this.project(Math.cos(a) * rx, Math.sin(a) * ry, z, w, h, engine);
        if (i === 0) ctx.moveTo(p.sx, p.sy);
        else ctx.lineTo(p.sx, p.sy);
      }
      ctx.closePath();
    };

    // Surrounding park tree clusters around the stadium footprint
    ctx.fillStyle = '#0D291C';
    for (let i = 0; i < 36; i++) {
      const a = (i / 36) * Math.PI * 2;
      const dist = 94 + ((i * 13) % 10);
      const tp = this.project(Math.cos(a) * dist, Math.sin(a) * (dist * 0.9), 0, w, h, engine);
      ctx.beginPath();
      ctx.arc(tp.sx, tp.sy, Math.max(8, tp.scale * 5.2), 0, Math.PI * 2);
      ctx.fill();
    }

    // Outer stadium concrete apron & drop shadow
    drawEllipsePath(BOUNDARY_RX + 25, BOUNDARY_RY + 23, 0);
    ctx.fillStyle = 'rgba(0, 0, 0, 0.55)';
    ctx.fill();

    // Stadium outer roof shell (metallic slate concrete ring)
    drawEllipsePath(BOUNDARY_RX + 22, BOUNDARY_RY + 20, 0);
    const bowlGrad = ctx.createRadialGradient(w * 0.5, h * 0.5, Math.min(w, h) * 0.22, w * 0.5, h * 0.5, Math.max(w, h) * 0.65);
    bowlGrad.addColorStop(0, '#1E293B');
    bowlGrad.addColorStop(0.65, '#334155');
    bowlGrad.addColorStop(1, '#0F172A');
    ctx.fillStyle = bowlGrad;
    ctx.fill();

    // Lower deck concrete tier ring
    drawEllipsePath(BOUNDARY_RX + 15, BOUNDARY_RY + 13.5, 0);
    ctx.fillStyle = '#152033';
    ctx.fill();

    // Radial structural concrete ribs & roof truss lines around 360 degrees
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.22)';
    ctx.lineWidth = 1.6;
    for (let i = 0; i < 32; i++) {
      const a = (i / 32) * Math.PI * 2;
      const inner = this.project(Math.cos(a) * (BOUNDARY_RX + 4), Math.sin(a) * (BOUNDARY_RY + 4), 0, w, h, engine);
      const outer = this.project(Math.cos(a) * (BOUNDARY_RX + 22), Math.sin(a) * (BOUNDARY_RY + 20), 0, w, h, engine);
      ctx.beginPath();
      ctx.moveTo(inner.sx, inner.sy);
      ctx.lineTo(outer.sx, outer.sy);
      ctx.stroke();
    }

    // Recessed dark vomitory tunnels spaced around the stands
    ctx.fillStyle = '#050A12';
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2;
      const vp = this.project(Math.cos(a) * (BOUNDARY_RX + 10.5), Math.sin(a) * (BOUNDARY_RY + 9.5), 0, w, h, engine);
      ctx.beginPath();
      ctx.ellipse(vp.sx, vp.sy, Math.max(3, vp.scale * 1.9), Math.max(2, vp.scale * 1.15), 0, 0, Math.PI * 2);
      ctx.fill();
    }

    // Cantilevered golden-lit roof rim around 360 degrees
    drawEllipsePath(BOUNDARY_RX + 17.5, BOUNDARY_RY + 15.8, 0);
    ctx.strokeStyle = 'rgba(253, 230, 138, 0.42)';
    ctx.lineWidth = 2.6;
    ctx.stroke();

    drawEllipsePath(BOUNDARY_RX + 21.8, BOUNDARY_RY + 19.8, 0);
    ctx.strokeStyle = '#64748B';
    ctx.lineWidth = 2.4;
    ctx.stroke();

    // Dense 360-degree animated waving crowd around the entire oval!
    const batTeam = TEAMS[engine.battingTeamId];
    const bowlTeam = TEAMS[engine.bowlingTeamId];
    const crowdColors = [batTeam.primary, batTeam.secondary, batTeam.accent, bowlTeam.primary, '#F8FAFC', '#E2E8F0'];
    const waveSpeed = 2.8 + engine.crowdExcitement * 5.2;
    for (let i = 0; i < this.crowdSeeds.length; i++) {
      const s = this.crowdSeeds[i];
      const ang = s.t * Math.PI * 2;
      const rowOffset = 4.6 + s.row * 1.65 + (s.deck === 1 ? 3.5 : 0);
      const cp = this.project(
        Math.cos(ang) * (BOUNDARY_RX + rowOffset),
        Math.sin(ang) * (BOUNDARY_RY + rowOffset * 0.92),
        0,
        w,
        h,
        engine
      );
      const hop = Math.max(0, Math.sin(engine.worldTime * waveSpeed + s.phase)) * (0.8 + engine.crowdExcitement * 2.4);
      ctx.fillStyle = crowdColors[s.colorIdx];
      ctx.fillRect(cp.sx - 1.3, cp.sy - 1.3 - hop, 2.7, 2.7);
    }

    ctx.restore();
  }

  private drawAerialStadiumRingDetails(
    ctx: CanvasRenderingContext2D,
    w: number,
    h: number,
    engine: CricketEngine
  ) {
    const b = engine.camBlend;
    const batTeam = TEAMS[engine.battingTeamId];
    const bowlTeam = TEAMS[engine.bowlingTeamId];

    ctx.save();
    ctx.globalAlpha = Math.min(1, (b - 0.1) * 1.35);

    // 1. Illuminated LED boundary advertising boards all around 360°
    const boardCount = 48;
    const scroll = Math.floor(engine.worldTime * 1.2) % 3;
    for (let i = 0; i < boardCount; i++) {
      const a0 = (i / boardCount) * Math.PI * 2;
      const a1 = ((i + 0.85) / boardCount) * Math.PI * 2;
      const p0 = this.project(Math.cos(a0) * (BOUNDARY_RX + 1.8), Math.sin(a0) * (BOUNDARY_RY + 1.6), 0, w, h, engine);
      const p1 = this.project(Math.cos(a1) * (BOUNDARY_RX + 1.8), Math.sin(a1) * (BOUNDARY_RY + 1.6), 0, w, h, engine);
      const cIdx = (i + scroll) % 3;
      ctx.strokeStyle = cIdx === 0 ? batTeam.primary : cIdx === 1 ? '#D97706' : bowlTeam.primary;
      ctx.lineWidth = Math.max(2.5, p0.scale * 0.85);
      ctx.beginPath();
      ctx.moveTo(p0.sx, p0.sy);
      ctx.lineTo(p1.sx, p1.sy);
      ctx.stroke();
    }

    // 2. North & South White Sightscreens
    const drawScreen = (wy: number) => {
      const sl = this.project(-9, wy, 0, w, h, engine);
      const sr = this.project(9, wy, 0, w, h, engine);
      ctx.strokeStyle = '#F8FAFC';
      ctx.lineWidth = Math.max(4, sl.scale * 1.4);
      ctx.beginPath();
      ctx.moveTo(sl.sx, sl.sy);
      ctx.lineTo(sr.sx, sr.sy);
      ctx.stroke();
      ctx.strokeStyle = '#64748B';
      ctx.lineWidth = 1;
      ctx.stroke();
    };
    drawScreen(BOUNDARY_RY + 3.2);
    drawScreen(-BOUNDARY_RY - 3.2);

    // 3. North Grand Pavilion & Live Jumbotron Scoreboard
    const pav = this.project(0, BOUNDARY_RY + 13.5, 0, w, h, engine);
    const pw = Math.max(66, pav.scale * 28);
    const ph = Math.max(22, pav.scale * 8.5);
    ctx.fillStyle = '#0F172A';
    ctx.strokeStyle = '#94A3B8';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.roundRect(pav.sx - pw * 0.5, pav.sy - ph * 0.65, pw, ph, 4);
    ctx.fill();
    ctx.stroke();
    ctx.textAlign = 'center';
    ctx.fillStyle = '#F8FAFC';
    ctx.font = `800 ${Math.max(8, ph * 0.42)}px "Barlow Condensed", sans-serif`;
    ctx.fillText(`${batTeam.shortName} ${engine.runs}/${engine.wickets}`, pav.sx, pav.sy - ph * 0.16);
    ctx.fillStyle = '#FACC15';
    ctx.font = `700 ${Math.max(7, ph * 0.3)}px "Barlow Condensed", sans-serif`;
    ctx.fillText(`OV ${formatOvers(engine.legalBalls)}`, pav.sx, pav.sy + ph * 0.22);

    // 4. Four Towering Corner Floodlight Pylons with warm light wash over grass!
    const corners = [
      { x: -58, y: 48 },
      { x: 58, y: 48 },
      { x: -58, y: -48 },
      { x: 58, y: -48 },
    ];
    for (const c of corners) {
      const cp = this.project(c.x, c.y, 0, w, h, engine);
      // Warm light pool illuminating the grass corner
      ctx.save();
      ctx.globalCompositeOperation = 'screen';
      const wash = ctx.createRadialGradient(cp.sx, cp.sy, 2, cp.sx, cp.sy, Math.max(38, cp.scale * 22));
      wash.addColorStop(0, 'rgba(254, 249, 195, 0.28)');
      wash.addColorStop(0.45, 'rgba(254, 240, 138, 0.08)');
      wash.addColorStop(1, 'rgba(254, 240, 138, 0)');
      ctx.fillStyle = wash;
      ctx.beginPath();
      ctx.arc(cp.sx, cp.sy, Math.max(38, cp.scale * 22), 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      // Tower lamp fixture head
      const py = this.project(c.x * 1.18, c.y * 1.16, 4, w, h, engine);
      ctx.fillStyle = '#0F172A';
      ctx.strokeStyle = '#64748B';
      ctx.lineWidth = 1.2;
      ctx.fillRect(py.sx - 8, py.sy - 5, 16, 10);
      ctx.strokeRect(py.sx - 8, py.sy - 5, 16, 10);
      ctx.fillStyle = '#FEF9C3';
      ctx.fillRect(py.sx - 6, py.sy - 3, 12, 6);
    }

    ctx.restore();
  }

  private drawRealStadiumBackdrop(ctx: CanvasRenderingContext2D, w: number, h: number, engine: CricketEngine) {
    const horizonY = h * 0.345;
    const batTeam = TEAMS[engine.battingTeamId];
    const bowlTeam = TEAMS[engine.bowlingTeamId];

    // 1. Dynamic layered sky based on match weather (DAY / GOLDEN / NIGHT)
    const sky = ctx.createLinearGradient(0, 0, 0, horizonY + 14);
    const weather = engine.matchWeather || 'GOLDEN';
    if (weather === 'DAY') {
      sky.addColorStop(0, '#0C4A6E');
      sky.addColorStop(0.32, '#0284C7');
      sky.addColorStop(0.68, '#38BDF8');
      sky.addColorStop(0.9, '#BAE6FD');
      sky.addColorStop(1, '#F0F9FF');
    } else if (weather === 'NIGHT') {
      sky.addColorStop(0, '#020617');
      sky.addColorStop(0.35, '#0F172A');
      sky.addColorStop(0.7, '#1E293B');
      sky.addColorStop(0.92, '#334155');
      sky.addColorStop(1, '#475569');
    } else {
      sky.addColorStop(0, '#10243E');
      sky.addColorStop(0.28, '#23476A');
      sky.addColorStop(0.56, '#9B5C4E');
      sky.addColorStop(0.8, '#E79647');
      sky.addColorStop(0.94, '#FBD37A');
      sky.addColorStop(1, '#FFF3C4');
    }
    ctx.fillStyle = sky;
    ctx.fillRect(-30, -30, w + 60, horizonY + 46);

    // Subtle crisp stars at night
    if (weather === 'NIGHT') {
      ctx.save();
      ctx.fillStyle = 'rgba(248, 250, 252, 0.72)';
      for (let i = 0; i < 36; i++) {
        const sx = ((i * 97.3) % 100) * 0.01 * w;
        const sy = ((i * 41.7) % 100) * 0.0022 * h + 6;
        const r = i % 5 === 0 ? 1.6 : 0.9;
        ctx.globalAlpha = 0.4 + 0.4 * Math.sin(engine.worldTime * 2 + i);
        ctx.beginPath();
        ctx.arc(sx, sy, r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    // 2. Sun disk / Night floodlight atmospheric bloom
    const sunX = weather === 'NIGHT' ? w * 0.5 : w * 0.31;
    const sunY = weather === 'NIGHT' ? horizonY - h * 0.14 : horizonY - h * 0.065;
    const sunGlow = ctx.createRadialGradient(sunX, sunY, 6, sunX, sunY, Math.max(w, h) * 0.38);
    if (weather === 'DAY') {
      sunGlow.addColorStop(0, 'rgba(255, 255, 240, 0.95)');
      sunGlow.addColorStop(0.22, 'rgba(254, 249, 195, 0.48)');
      sunGlow.addColorStop(0.55, 'rgba(186, 230, 253, 0.14)');
      sunGlow.addColorStop(1, 'rgba(186, 230, 253, 0)');
    } else if (weather === 'NIGHT') {
      sunGlow.addColorStop(0, 'rgba(226, 232, 240, 0.25)');
      sunGlow.addColorStop(0.38, 'rgba(56, 189, 248, 0.12)');
      sunGlow.addColorStop(1, 'rgba(15, 23, 42, 0)');
    } else {
      sunGlow.addColorStop(0, 'rgba(255, 250, 220, 0.94)');
      sunGlow.addColorStop(0.16, 'rgba(253, 206, 108, 0.52)');
      sunGlow.addColorStop(0.5, 'rgba(234, 150, 74, 0.18)');
      sunGlow.addColorStop(1, 'rgba(234, 150, 74, 0)');
    }
    ctx.fillStyle = sunGlow;
    ctx.fillRect(0, 0, w, horizonY + 30);

    // Subtle soft volumetric rays (day & golden hour)
    if (weather !== 'NIGHT') {
      ctx.save();
      ctx.globalAlpha = weather === 'DAY' ? 0.06 : 0.085;
      ctx.fillStyle = '#FEF08A';
      for (let i = 0; i < 5; i++) {
        ctx.beginPath();
        ctx.moveTo(sunX, sunY);
        const a1 = -0.4 + i * 0.24;
        ctx.lineTo(sunX + Math.cos(a1) * w * 0.65, horizonY + 130);
        ctx.lineTo(sunX + Math.cos(a1 + 0.1) * w * 0.65, horizonY + 130);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();
    }

    // 3. Layered clouds with warm under-rims
    for (const c of engine.clouds) {
      const cx = c.x * w;
      const cy = c.y * h;
      const cw = c.w * w;
      ctx.fillStyle = `rgba(255, 232, 194, ${c.alpha * 0.9})`;
      ctx.beginPath();
      ctx.ellipse(cx, cy, cw * 0.5, cw * 0.13, 0, 0, Math.PI * 2);
      ctx.ellipse(cx - cw * 0.24, cy + 3, cw * 0.29, cw * 0.1, 0, 0, Math.PI * 2);
      ctx.ellipse(cx + cw * 0.22, cy + 2, cw * 0.31, cw * 0.11, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = `rgba(253, 186, 116, ${c.alpha * 0.55})`;
      ctx.beginPath();
      ctx.ellipse(cx, cy + cw * 0.055, cw * 0.42, cw * 0.05, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    // Distant soaring birds
    ctx.strokeStyle = 'rgba(20, 30, 45, 0.45)';
    ctx.lineWidth = 1.6;
    for (const bird of engine.birds) {
      const bx = bird.x * w;
      const by = bird.y * h;
      const flap = Math.sin(bird.wingPhase) * 3.5;
      ctx.beginPath();
      ctx.moveTo(bx - 7, by + flap);
      ctx.quadraticCurveTo(bx - 3, by - 3, bx, by);
      ctx.quadraticCurveTo(bx + 3, by - 3, bx + 7, by + flap);
      ctx.stroke();
    }

    // 4. Distant city skyline & soft haze behind stadium
    const skyBase = horizonY + 4;
    ctx.fillStyle = 'rgba(30, 41, 59, 0.55)';
    for (let i = 0; i < 18; i++) {
      const bx = (i / 18) * w;
      const bw = w / 18 - 4;
      const bh = 22 + ((i * 29) % 34);
      ctx.fillRect(bx, skyBase - bh - h * 0.05, bw * 0.85, bh + h * 0.05);
    }

    // Lush far trees flanking edges
    ctx.fillStyle = '#193829';
    for (let i = 0; i < 16; i++) {
      const tx = (i / 15) * w;
      const tr = 12 + (i % 3) * 5;
      ctx.beginPath();
      ctx.arc(tx, horizonY - h * 0.032, tr, 0, Math.PI * 2);
      ctx.fill();
    }

    // 5. Lush deep green grass base below horizon with realistic mowed sheen
    const turfBase = ctx.createLinearGradient(0, horizonY, 0, h);
    if (weather === 'DAY') {
      turfBase.addColorStop(0, '#278A4C');
      turfBase.addColorStop(0.28, '#207640');
      turfBase.addColorStop(0.68, '#175E32');
      turfBase.addColorStop(1, '#104122');
    } else if (weather === 'NIGHT') {
      turfBase.addColorStop(0, '#1B6638');
      turfBase.addColorStop(0.28, '#16562E');
      turfBase.addColorStop(0.68, '#114424');
      turfBase.addColorStop(1, '#092B16');
    } else {
      turfBase.addColorStop(0, '#227441');
      turfBase.addColorStop(0.28, '#1C6437');
      turfBase.addColorStop(0.68, '#15502B');
      turfBase.addColorStop(1, '#0D341C');
    }
    ctx.fillStyle = turfBase;
    ctx.fillRect(-30, horizonY, w + 60, h - horizonY + 40);

    // 6. Real Multi-Tier Curved Stadium Grandstands & Cantilevered Roof
    // Enlarged sweeping curved double-deck stadium stands
    const roofTop = horizonY - h * 0.168;
    const deckMid = horizonY - h * 0.072;
    const standBot = horizonY + 12;

    // Back structural shell
    const standGrad = ctx.createLinearGradient(0, roofTop, 0, standBot);
    standGrad.addColorStop(0, '#334155');
    standGrad.addColorStop(0.45, '#1E293B');
    standGrad.addColorStop(1, '#0B1322');
    ctx.fillStyle = standGrad;
    ctx.beginPath();
    ctx.moveTo(-24, standBot);
    ctx.quadraticCurveTo(w * 0.5, roofTop + 10, w + 24, standBot);
    ctx.closePath();
    ctx.fill();

    // Glowing VIP Hospitality Glass Suite band along mid-tier
    ctx.save();
    ctx.strokeStyle = weather === 'DAY' ? 'rgba(186, 230, 253, 0.35)' : 'rgba(253, 224, 71, 0.42)';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(w * 0.06, deckMid + 8);
    ctx.quadraticCurveTo(w * 0.5, deckMid - 12, w * 0.94, deckMid + 8);
    ctx.stroke();

    // Animated crowd camera flash sparkles when excited!
    const flashCount = engine.crowdExcitement > 0.65 ? 16 : 4;
    ctx.fillStyle = '#FFFFFF';
    for (let i = 0; i < flashCount; i++) {
      const t = (Math.sin(engine.worldTime * (4.5 + i * 0.3) + i * 17.3) + 1) * 0.5;
      if (t > 0.94) {
        const fx = w * (0.08 + ((i * 37.9) % 84) * 0.01);
        const fy = deckMid - 4 + ((i * 19.3) % 24) - 8;
        ctx.globalAlpha = (t - 0.94) * 14;
        ctx.beginPath();
        ctx.arc(fx, fy, 2.2, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();

    // Concrete structural ribs
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.14)';
    ctx.lineWidth = 2;
    for (let i = 0; i <= 14; i++) {
      const rx = (i / 14) * w;
      ctx.beginPath();
      ctx.moveTo(rx, standBot);
      ctx.lineTo(rx + (rx - w * 0.5) * 0.06, roofTop + 26);
      ctx.stroke();
    }

    // Recessed dark vomitory tunnels on lower deck
    ctx.fillStyle = '#070D18';
    for (let i = 1; i <= 7; i++) {
      const vx = (i / 8) * w;
      ctx.fillRect(vx - 8, standBot - 22, 16, 14);
    }

    // Upper/Lower tier glowing fascia divider ribbon
    ctx.strokeStyle = 'rgba(248, 250, 252, 0.28)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(-10, deckMid + 14);
    ctx.quadraticCurveTo(w * 0.5, deckMid - 12, w + 10, deckMid + 14);
    ctx.stroke();

    // Illuminated LED fascia strip on middle deck
    ctx.strokeStyle = batTeam.accent;
    ctx.globalAlpha = 0.5;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(-10, deckMid + 16);
    ctx.quadraticCurveTo(w * 0.5, deckMid - 10, w + 10, deckMid + 16);
    ctx.stroke();
    ctx.globalAlpha = 1;

    // Dense two-deck cheering crowd dots
    const crowdColors = [batTeam.primary, batTeam.secondary, batTeam.accent, bowlTeam.primary, '#F8FAFC', '#E2E8F0'];
    const waveSpeed = 2.8 + engine.crowdExcitement * 5.2;
    for (const s of this.crowdSeeds) {
      const x = s.t * (w + 20) - 10;
      const arch = Math.sin(s.t * Math.PI);
      const deckBase = s.deck === 0 ? standBot - 6 : deckMid + 6;
      const baseRowY = deckBase - s.row * 5.2 - arch * (s.deck === 0 ? 11 : 14);
      const hop = Math.max(0, Math.sin(engine.worldTime * waveSpeed + s.phase)) * (1.2 + engine.crowdExcitement * 5.5);
      ctx.fillStyle = crowdColors[s.colorIdx];
      ctx.fillRect(x - 1.4, baseRowY - hop, 3, 3.2);
    }

    // Cantilevered steel roof canopy + warm under-soffit glow
    ctx.strokeStyle = '#94A3B8';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(-24, roofTop + 30);
    ctx.quadraticCurveTo(w * 0.5, roofTop - 6, w + 24, roofTop + 30);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(254, 243, 199, 0.55)';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(-24, roofTop + 33);
    ctx.quadraticCurveTo(w * 0.5, roofTop - 3, w + 24, roofTop + 33);
    ctx.stroke();

    // 7. Real Stadium Giant LED Jumbotron Scoreboard (upper-right stands!)
    this.drawStadiumJumbotron(ctx, w, h, horizonY, engine);

    // 8. Realistic Lattice Floodlight Towers + Soft Volumetric Beams
    this.drawFloodlightTower(ctx, w * 0.095, horizonY - h * 0.055, h * 0.255, 1);
    this.drawFloodlightTower(ctx, w * 0.905, horizonY - h * 0.055, h * 0.255, -1);

    // 9. Atmospheric golden mist along base of stands for real depth separation
    const mist = ctx.createLinearGradient(0, standBot - 18, 0, standBot + 16);
    mist.addColorStop(0, 'rgba(253, 230, 138, 0.16)');
    mist.addColorStop(1, 'rgba(253, 230, 138, 0)');
    ctx.fillStyle = mist;
    ctx.fillRect(0, standBot - 18, w, 34);

    // 10. Beveled Boundary LED Advertising Cushions
    ctx.fillStyle = '#0B1322';
    ctx.fillRect(-10, standBot - 5, w + 20, 11);
    const panelCount = 14;
    const scrollShift = (engine.worldTime * 0.4) % 2;
    for (let i = -1; i < panelCount + 1; i++) {
      const px = (i / panelCount) * w - (scrollShift * 0.5 * w) / panelCount;
      const pw = w / panelCount - 3;
      const idx = Math.abs(i) % 3;
      ctx.fillStyle = idx === 0 ? batTeam.primary : idx === 1 ? '#D97706' : '#0284C7';
      ctx.globalAlpha = 0.9;
      ctx.fillRect(px + 1.5, standBot - 3.5, pw, 8);
      ctx.fillStyle = 'rgba(255,255,255,0.22)';
      ctx.fillRect(px + 1.5, standBot - 3.5, pw, 2);
    }
    ctx.globalAlpha = 1;

    // 11. Slatted White Bowler's Sightscreen centered behind stumps
    const ssW = Math.min(126, w * 0.175);
    const ssH = Math.min(42, h * 0.058);
    const ssX = w * 0.5 - ssW * 0.5;
    const ssY = standBot - ssH + 3;
    ctx.fillStyle = '#E2E8F0';
    ctx.fillRect(ssX - 3, ssY - 3, ssW + 6, ssH + 3);
    ctx.fillStyle = '#F8FAFC';
    ctx.fillRect(ssX, ssY, ssW, ssH);
    ctx.strokeStyle = 'rgba(100, 116, 139, 0.25)';
    ctx.lineWidth = 1;
    for (let r = 1; r < 6; r++) {
      const sy = ssY + (r / 6) * ssH;
      ctx.beginPath();
      ctx.moveTo(ssX, sy);
      ctx.lineTo(ssX + ssW, sy);
      ctx.stroke();
    }
    ctx.strokeStyle = '#64748B';
    ctx.lineWidth = 1.6;
    ctx.strokeRect(ssX, ssY, ssW, ssH);

    // 12. Fluttering corner team flags
    this.drawFlag(ctx, w * 0.23, standBot - 2, batTeam.primary, batTeam.secondary, engine.worldTime);
    this.drawFlag(ctx, w * 0.77, standBot - 2, bowlTeam.primary, bowlTeam.secondary, engine.worldTime + 1.4);
  }

  private drawStadiumJumbotron(
    ctx: CanvasRenderingContext2D,
    w: number,
    h: number,
    horizonY: number,
    engine: CricketEngine
  ) {
    if (w < 340) return;
    const bw = Math.min(124, w * 0.18);
    const bh = Math.min(44, h * 0.06);
    const bx = w * 0.71 - bw * 0.5;
    const by = horizonY - h * 0.095;

    ctx.save();
    // Steel support frame
    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(bx + 12, by + bh);
    ctx.lineTo(bx + 12, horizonY);
    ctx.moveTo(bx + bw - 12, by + bh);
    ctx.lineTo(bx + bw - 12, horizonY);
    ctx.stroke();

    // Bezel
    ctx.fillStyle = '#0F172A';
    ctx.strokeStyle = '#64748B';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(bx, by, bw, bh, 4);
    ctx.fill();
    ctx.stroke();

    // Live glowing LED text
    const batShort = TEAMS[engine.battingTeamId].shortName;
    ctx.textAlign = 'center';
    if (engine.screen === 'TITLE') {
      ctx.fillStyle = '#FACC15';
      ctx.font = `800 ${Math.max(9, bh * 0.29)}px "Barlow Condensed", sans-serif`;
      ctx.fillText('MATCHDAY', bx + bw * 0.5, by + bh * 0.42);
      ctx.fillStyle = '#38BDF8';
      ctx.font = `700 ${Math.max(8, bh * 0.25)}px "Barlow Condensed", sans-serif`;
      ctx.fillText('FLOODLIGHTS ON', bx + bw * 0.5, by + bh * 0.76);
    } else {
      ctx.fillStyle = '#F8FAFC';
      ctx.font = `800 ${Math.max(10, bh * 0.34)}px "Barlow Condensed", sans-serif`;
      ctx.fillText(`${batShort} ${engine.runs}/${engine.wickets}`, bx + bw * 0.5, by + bh * 0.44);
      ctx.fillStyle = '#FACC15';
      ctx.font = `700 ${Math.max(8, bh * 0.26)}px "Barlow Condensed", sans-serif`;
      ctx.fillText(`OV ${formatOvers(engine.legalBalls)}`, bx + bw * 0.5, by + bh * 0.78);
    }
    ctx.restore();
  }

  private drawFloodlightTower(
    ctx: CanvasRenderingContext2D,
    x: number,
    baseY: number,
    towerH: number,
    tilt: number
  ) {
    const topY = baseY - towerH;
    const headX = x + tilt * 8;

    // Cross-braced lattice mast
    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(x - 8, baseY);
    ctx.lineTo(headX - 3, topY);
    ctx.moveTo(x + 8, baseY);
    ctx.lineTo(headX + 3, topY);
    ctx.stroke();

    ctx.strokeStyle = '#475569';
    ctx.lineWidth = 1.2;
    for (let i = 1; i <= 5; i++) {
      const t = i / 6;
      const ly = baseY - towerH * t;
      const lx = x + tilt * 8 * t;
      ctx.beginPath();
      ctx.moveTo(lx - 7 * (1 - t * 0.4), ly);
      ctx.lineTo(lx + 7 * (1 - t * 0.4), ly);
      ctx.stroke();
    }

    // Soft volumetric light cone shining down toward the pitch!
    ctx.save();
    ctx.globalCompositeOperation = 'screen';
    const beam = ctx.createLinearGradient(headX, topY, x + tilt * 120, baseY + 140);
    beam.addColorStop(0, 'rgba(254, 249, 195, 0.22)');
    beam.addColorStop(0.55, 'rgba(254, 243, 199, 0.05)');
    beam.addColorStop(1, 'rgba(254, 243, 199, 0)');
    ctx.fillStyle = beam;
    ctx.beginPath();
    ctx.moveTo(headX - 18, topY);
    ctx.lineTo(headX + 18, topY);
    ctx.lineTo(x + tilt * 185, baseY + 160);
    ctx.lineTo(x + tilt * 45, baseY + 160);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    // Head LED lamp bank
    const headW = 42;
    const headH = 18;
    ctx.save();
    ctx.translate(headX, topY);
    ctx.rotate(tilt * 0.14);
    ctx.fillStyle = '#0F172A';
    ctx.strokeStyle = '#475569';
    ctx.lineWidth = 1.5;
    ctx.fillRect(-headW * 0.5, -headH * 0.5, headW, headH);
    ctx.strokeRect(-headW * 0.5, -headH * 0.5, headW, headH);

    ctx.fillStyle = '#FEF9C3';
    for (let r = 0; r < 2; r++) {
      for (let c = 0; c < 6; c++) {
        ctx.fillRect(-headW * 0.5 + 4 + c * 6, -headH * 0.5 + 4 + r * 6, 4, 4);
      }
    }

    const glow = ctx.createRadialGradient(0, 0, 2, 0, 0, 74);
    glow.addColorStop(0, 'rgba(254, 249, 195, 0.45)');
    glow.addColorStop(1, 'rgba(254, 249, 195, 0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(0, 0, 74, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  private drawFlag(ctx: CanvasRenderingContext2D, x: number, y: number, c1: string, c2: string, t: number) {
    ctx.strokeStyle = '#CBD5E1';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x, y - 32);
    ctx.stroke();

    const wave = Math.sin(t * 4.5) * 4;
    ctx.fillStyle = c1;
    ctx.beginPath();
    ctx.moveTo(x, y - 32);
    ctx.quadraticCurveTo(x + 11, y - 35 + wave, x + 24, y - 28 + wave);
    ctx.lineTo(x + 24, y - 18 + wave);
    ctx.quadraticCurveTo(x + 11, y - 23 + wave, x, y - 19);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = c2;
    ctx.beginPath();
    ctx.arc(x + 11, y - 25.5 + wave * 0.5, 3.2, 0, Math.PI * 2);
    ctx.fill();
  }

  private drawGroundOval(ctx: CanvasRenderingContext2D, w: number, h: number, engine: CricketEngine) {
    const b = engine.camBlend;

    if (b > 0.05) {
      ctx.save();
      ctx.globalAlpha = Math.min(1, b * 1.4);
      const segs = 64;
      const pts: ProjectedPoint[] = [];
      for (let i = 0; i <= segs; i++) {
        const a = (i / segs) * Math.PI * 2;
        pts.push(this.project(Math.cos(a) * (BOUNDARY_RX + 6), Math.sin(a) * (BOUNDARY_RY + 6), 0, w, h, engine));
      }

      ctx.fillStyle = '#0F172A';
      ctx.beginPath();
      pts.forEach((p, idx) => (idx === 0 ? ctx.moveTo(p.sx, p.sy) : ctx.lineTo(p.sx, p.sy)));
      ctx.closePath();
      ctx.fill();

      const innerPts: ProjectedPoint[] = [];
      for (let i = 0; i <= segs; i++) {
        const a = (i / segs) * Math.PI * 2;
        innerPts.push(this.project(Math.cos(a) * BOUNDARY_RX, Math.sin(a) * BOUNDARY_RY, 0, w, h, engine));
      }
      ctx.fillStyle = '#1E7440';
      ctx.beginPath();
      innerPts.forEach((p, idx) => (idx === 0 ? ctx.moveTo(p.sx, p.sy) : ctx.lineTo(p.sx, p.sy)));
      ctx.closePath();
      ctx.fill();

      // Alternating mowed grass bands
      ctx.save();
      ctx.clip();
      ctx.fillStyle = 'rgba(134, 239, 172, 0.1)';
      for (let x = -70; x <= 70; x += 11) {
        const a = this.project(x, -65, 0, w, h, engine);
        const c = this.project(x + 5.5, 65, 0, w, h, engine);
        ctx.fillRect(a.sx, c.sy, c.sx - a.sx, a.sy - c.sy);
      }
      // Subtle radial mowed ring around inner circle
      ctx.strokeStyle = 'rgba(22, 101, 52, 0.25)';
      ctx.lineWidth = 14;
      ctx.beginPath();
      for (let i = 0; i <= 48; i++) {
        const ang = (i / 48) * Math.PI * 2;
        const p = this.project(Math.cos(ang) * 20, Math.sin(ang) * 20, 0, w, h, engine);
        if (i === 0) ctx.moveTo(p.sx, p.sy);
        else ctx.lineTo(p.sx, p.sy);
      }
      // Soft 3D stadium lighting dome falloff on the lush outfield
      const ovalGrad = ctx.createRadialGradient(w * 0.5, h * 0.5, Math.min(w, h) * 0.1, w * 0.5, h * 0.52, Math.max(w, h) * 0.52);
      ovalGrad.addColorStop(0, 'rgba(134, 239, 172, 0.14)');
      ovalGrad.addColorStop(0.7, 'rgba(16, 70, 38, 0.08)');
      ovalGrad.addColorStop(1, 'rgba(4, 18, 12, 0.42)');
      ctx.fillStyle = ovalGrad;
      ctx.fill();
      ctx.restore();

      // 3D beveled LED advertising skirt & glowing boundary cushion rope
      ctx.strokeStyle = 'rgba(15, 23, 42, 0.65)';
      ctx.lineWidth = 6.5;
      ctx.beginPath();
      innerPts.forEach((p, idx) => (idx === 0 ? ctx.moveTo(p.sx, p.sy + 2.5) : ctx.lineTo(p.sx, p.sy + 2.5)));
      ctx.closePath();
      ctx.stroke();

      ctx.strokeStyle = engine.boundaryRingFlash > 0.1 ? '#FACC15' : '#F8FAFC';
      ctx.lineWidth = 3.0 + engine.boundaryRingFlash * 4;
      ctx.beginPath();
      innerPts.forEach((p, idx) => (idx === 0 ? ctx.moveTo(p.sx, p.sy) : ctx.lineTo(p.sx, p.sy)));
      ctx.closePath();
      ctx.stroke();

      ctx.restore();
    }

    // Mowed perspective checkerboard stripes in PITCH view
    if (b < 0.9) {
      ctx.save();
      ctx.globalAlpha = 1 - b;
      const stripeW = 4.2;
      for (let i = -9; i <= 9; i++) {
        if (Math.abs(i) % 2 === 1) continue;
        const pBL = this.project(i * stripeW - stripeW * 0.5, -14, 0, w, h, engine);
        const pBR = this.project(i * stripeW + stripeW * 0.5, -14, 0, w, h, engine);
        const pTR = this.project(i * stripeW + stripeW * 0.5, 42, 0, w, h, engine);
        const pTL = this.project(i * stripeW - stripeW * 0.5, 42, 0, w, h, engine);
        ctx.fillStyle = 'rgba(134, 239, 172, 0.085)';
        ctx.beginPath();
        ctx.moveTo(pBL.sx, pBL.sy);
        ctx.lineTo(pBR.sx, pBR.sy);
        ctx.lineTo(pTR.sx, pTR.sy);
        ctx.lineTo(pTL.sx, pTL.sy);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();
    }

    // 30-yard dashed inner fielding circle
    ctx.save();
    ctx.strokeStyle = `rgba(255, 255, 255, ${0.34 + b * 0.25})`;
    ctx.lineWidth = b > 0.5 ? 1.5 : 1.9;
    ctx.setLineDash([7, 7]);
    ctx.beginPath();
    for (let i = 0; i <= 48; i++) {
      const a = (i / 48) * Math.PI * 2;
      const p = this.project(
        Math.cos(a) * INNER_CIRCLE_RADIUS,
        Math.sin(a) * INNER_CIRCLE_RADIUS,
        0,
        w,
        h,
        engine
      );
      if (i === 0) ctx.moveTo(p.sx, p.sy);
      else ctx.lineTo(p.sx, p.sy);
    }
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();
  }

  private drawPitch(ctx: CanvasRenderingContext2D, w: number, h: number, engine: CricketEngine) {
    const pw = PITCH_HALF_WIDTH;
    const pl = PITCH_HALF_LENGTH + 1.5;

    const bl = this.project(-pw, -pl, 0, w, h, engine);
    const br = this.project(pw, -pl, 0, w, h, engine);
    const tr = this.project(pw, pl, 0, w, h, engine);
    const tl = this.project(-pw, pl, 0, w, h, engine);

    // Grass border fringe shadow
    ctx.fillStyle = 'rgba(10, 32, 16, 0.36)';
    ctx.beginPath();
    ctx.moveTo(bl.sx - 8, bl.sy + 4);
    ctx.lineTo(br.sx + 8, br.sy + 4);
    ctx.lineTo(tr.sx + 5, tr.sy - 2);
    ctx.lineTo(tl.sx - 5, tl.sy - 2);
    ctx.closePath();
    ctx.fill();

    // Multi-tone baked clay pitch strip tinted by match pitch condition
    const pitchGrad = ctx.createLinearGradient(0, tl.sy, 0, bl.sy);
    if (engine.matchPitch === 'GREEN') {
      pitchGrad.addColorStop(0, '#8FA16D');
      pitchGrad.addColorStop(0.45, '#B7BC88');
      pitchGrad.addColorStop(1, '#9BA574');
    } else if (engine.matchPitch === 'SPIN') {
      pitchGrad.addColorStop(0, '#B08D63');
      pitchGrad.addColorStop(0.45, '#CFA97E');
      pitchGrad.addColorStop(1, '#B48D63');
    } else if (engine.matchPitch === 'BOUNCY') {
      pitchGrad.addColorStop(0, '#C5A982');
      pitchGrad.addColorStop(0.5, '#E4CDA6');
      pitchGrad.addColorStop(1, '#CAAE86');
    } else {
      pitchGrad.addColorStop(0, '#BEA073');
      pitchGrad.addColorStop(0.28, '#D6B78A');
      pitchGrad.addColorStop(0.55, '#DFC398');
      pitchGrad.addColorStop(0.85, '#CFAF80');
      pitchGrad.addColorStop(1, '#C4A273');
    }
    ctx.fillStyle = pitchGrad;
    ctx.beginPath();
    ctx.moveTo(bl.sx, bl.sy);
    ctx.lineTo(br.sx, br.sy);
    ctx.lineTo(tr.sx, tr.sy);
    ctx.lineTo(tl.sx, tl.sy);
    ctx.closePath();
    ctx.fill();

    // 3D beveled turf shoulder rim along left & right edges of pitch strip
    const rimW = 0.22;
    const blOut = this.project(-pw - rimW, -pl, 0, w, h, engine);
    const tlOut = this.project(-pw - rimW, pl, 0, w, h, engine);
    const brOut = this.project(pw + rimW, -pl, 0, w, h, engine);
    const trOut = this.project(pw + rimW, pl, 0, w, h, engine);
    ctx.fillStyle = 'rgba(20, 68, 36, 0.42)';
    ctx.beginPath();
    ctx.moveTo(blOut.sx, blOut.sy);
    ctx.lineTo(bl.sx, bl.sy);
    ctx.lineTo(tl.sx, tl.sy);
    ctx.lineTo(tlOut.sx, tlOut.sy);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(br.sx, br.sy);
    ctx.lineTo(brOut.sx, brOut.sy);
    ctx.lineTo(trOut.sx, trOut.sy);
    ctx.lineTo(tr.sx, tr.sy);
    ctx.closePath();
    ctx.fill();

    // Subtle 3D rolled specular sheen running down the center of the clay pitch
    if (engine.camBlend < 0.78) {
      const shBL = this.project(-pw * 0.36, -pl, 0, w, h, engine);
      const shBR = this.project(pw * 0.36, -pl, 0, w, h, engine);
      const shTR = this.project(pw * 0.28, pl, 0, w, h, engine);
      const shTL = this.project(-pw * 0.28, pl, 0, w, h, engine);
      ctx.save();
      ctx.globalAlpha = (1 - engine.camBlend) * 0.16;
      ctx.fillStyle = '#FFFBEB';
      ctx.beginPath();
      ctx.moveTo(shBL.sx, shBL.sy);
      ctx.lineTo(shBR.sx, shBR.sy);
      ctx.lineTo(shTR.sx, shTR.sy);
      ctx.lineTo(shTL.sx, shTL.sy);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    // Realistic wear patches, footmarks & clay texture
    if (engine.camBlend < 0.72) {
      ctx.save();
      for (const m of this.pitchMarks) {
        const mp = this.project(m.x, m.y, 0, w, h, engine);
        ctx.fillStyle = '#7D5E38';
        ctx.globalAlpha = (1 - engine.camBlend) * m.alpha;
        ctx.beginPath();
        ctx.ellipse(mp.sx, mp.sy, m.rx * mp.scale, m.ry * mp.scale * 0.45, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    // Crisp white chalk crease markings
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.9)';
    ctx.lineWidth = engine.camBlend > 0.5 ? 1.1 : 2.2;

    const drawLine = (x1: number, y1: number, x2: number, y2: number) => {
      const a = this.project(x1, y1, 0, w, h, engine);
      const b = this.project(x2, y2, 0, w, h, engine);
      ctx.beginPath();
      ctx.moveTo(a.sx, a.sy);
      ctx.lineTo(b.sx, b.sy);
      ctx.stroke();
    };

    drawLine(-1.32, STRIKER_STUMPS_Y, 1.32, STRIKER_STUMPS_Y);
    drawLine(-1.78, STRIKER_CREASE_Y, 1.78, STRIKER_CREASE_Y);
    drawLine(-1.32, STRIKER_STUMPS_Y - 1.2, -1.32, STRIKER_CREASE_Y);
    drawLine(1.32, STRIKER_STUMPS_Y - 1.2, 1.32, STRIKER_CREASE_Y);

    ctx.strokeStyle = 'rgba(255, 255, 255, 0.55)';
    drawLine(-1.05, STRIKER_STUMPS_Y, -1.05, STRIKER_CREASE_Y);
    drawLine(1.05, STRIKER_STUMPS_Y, 1.05, STRIKER_CREASE_Y);

    ctx.strokeStyle = 'rgba(255, 255, 255, 0.88)';
    drawLine(-1.32, BOWLER_STUMPS_Y, 1.32, BOWLER_STUMPS_Y);
    drawLine(-1.78, BOWLER_CREASE_Y, 1.78, BOWLER_CREASE_Y);
    drawLine(-1.32, BOWLER_STUMPS_Y + 1.2, -1.32, BOWLER_CREASE_Y);
    drawLine(1.32, BOWLER_STUMPS_Y + 1.2, 1.32, BOWLER_CREASE_Y);
  }

  private drawPitchTarget(ctx: CanvasRenderingContext2D, w: number, h: number, engine: CricketEngine) {
    const showForBat =
      engine.role === 'BAT' &&
      (engine.phase === 'PRE_DELIVERY' || engine.phase === 'RUN_UP' || (engine.phase === 'BALL_IN_FLIGHT' && !engine.activeDelivery?.hasBounced));
    const showForBowl =
      engine.role === 'BOWL' &&
      (engine.phase === 'BOWL_AIM' || engine.phase === 'BOWL_RELEASE' || engine.phase === 'RUN_UP');

    if (!showForBat && !showForBowl) return;

    const target = engine.getAiPitchTarget();
    const p = this.project(target.x, target.y, 0.02, w, h, engine);
    const pulse = 1 + Math.sin(engine.worldTime * 8) * 0.14;
    const color = engine.role === 'BOWL' ? '#38BDF8' : engine.activeDelivery?.color ?? '#FACC15';

    ctx.save();
    const rx = Math.max(10, 0.44 * p.scale * pulse);
    const ry = rx * (engine.camBlend > 0.5 ? 0.72 : 0.34);

    // 3D pitch-width length band so batter immediately judges SHORT / HALF LENGTH / YORKER
    if (engine.role === 'BAT' && engine.activeDelivery && engine.camBlend < 0.55) {
      const bandL = this.project(-PITCH_HALF_WIDTH, target.y, 0.01, w, h, engine);
      const bandR = this.project(PITCH_HALF_WIDTH, target.y, 0.01, w, h, engine);
      ctx.save();
      ctx.strokeStyle = color;
      ctx.globalAlpha = 0.28;
      ctx.lineWidth = Math.max(2, 0.18 * p.scale);
      ctx.beginPath();
      ctx.moveTo(bandL.sx, bandL.sy);
      ctx.lineTo(bandR.sx, bandR.sy);
      ctx.stroke();
      ctx.restore();

      // Subtle dashed 3D trajectory preview curve showing air swing -> bounce -> post-bounce cut/turn
      const d = engine.activeDelivery;
      const relP = this.project(0.45, BOWLER_CREASE_Y, d.releaseZ, w, h, engine);
      const airMidX = (0.45 + target.x) * 0.5 - d.swingAccel * 0.18;
      const airMidP = this.project(airMidX, (BOWLER_CREASE_Y + target.y) * 0.5, d.releaseZ * 0.68, w, h, engine);
      ctx.save();
      ctx.strokeStyle = color;
      ctx.globalAlpha = 0.48;
      ctx.lineWidth = 2.0;
      ctx.setLineDash([5, 5]);
      ctx.beginPath();
      ctx.moveTo(relP.sx, relP.sy);
      ctx.quadraticCurveTo(airMidP.sx, airMidP.sy, p.sx, p.sy);
      ctx.stroke();
      ctx.setLineDash([]);

      // Post-bounce movement arrow (shows Off Cutter / Leg Cutter / Turn direction sharply!)
      const turnX = target.x + (d.spinTurn * 0.52 + d.swingAccel * 0.14);
      const postY = Math.max(STRIKER_CREASE_Y - 0.1, target.y - 3.6);
      const postZ = d.kind === 'BOUNCER' ? 1.45 : d.kind === 'YORKER' ? 0.22 : 0.72;
      const postP = this.project(turnX, postY, postZ, w, h, engine);
      ctx.globalAlpha = 0.85;
      ctx.lineWidth = 2.8;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(p.sx, p.sy);
      ctx.lineTo(postP.sx, postP.sy);
      ctx.stroke();

      // Arrowhead
      const ang = Math.atan2(postP.sy - p.sy, postP.sx - p.sx);
      const head = 7.5;
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.moveTo(postP.sx, postP.sy);
      ctx.lineTo(postP.sx - head * Math.cos(ang - 0.48), postP.sy - head * Math.sin(ang - 0.48));
      ctx.lineTo(postP.sx - head * Math.cos(ang + 0.48), postP.sy - head * Math.sin(ang + 0.48));
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    ctx.fillStyle = color;
    ctx.globalAlpha = engine.role === 'BOWL' && engine.phase === 'BOWL_AIM' ? 0.3 : 0.24;
    ctx.beginPath();
    ctx.ellipse(p.sx, p.sy, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.globalAlpha = 0.95;
    ctx.strokeStyle = color;
    ctx.lineWidth = engine.role === 'BOWL' ? 3 : 2.6;
    ctx.beginPath();
    ctx.ellipse(p.sx, p.sy, rx, ry, 0, 0, Math.PI * 2);
    ctx.stroke();

    // Skill-based shrinking timing ring as the ball approaches the bounce spot
    if (engine.role === 'BAT' && engine.phase === 'BALL_IN_FLIGHT' && engine.activeDelivery && !engine.activeDelivery.hasBounced) {
      const totalDist = Math.max(4, Math.abs(8.8 - target.y));
      const curDist = Math.max(0, engine.ballPos.y - target.y);
      const frac = Math.min(1, curDist / totalDist);
      const outerRx = rx * (1 + frac * 1.45);
      const outerRy = outerRx * (engine.camBlend > 0.5 ? 0.72 : 0.34);
      ctx.globalAlpha = 0.82 * (1 - frac * 0.42);
      ctx.strokeStyle = frac < 0.25 ? '#FFFFFF' : color;
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.ellipse(p.sx, p.sy, outerRx, outerRy, 0, 0, Math.PI * 2);
      ctx.stroke();
    }

    if (engine.role === 'BOWL' && engine.phase === 'BOWL_AIM') {
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.arc(p.sx, p.sy, 3.5, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  private drawStumps(
    ctx: CanvasRenderingContext2D,
    w: number,
    h: number,
    engine: CricketEngine,
    yPos: number,
    withBails: boolean,
    isStrikerEnd: boolean
  ) {
    const offsets = [-STUMP_HALF_WIDTH * 0.72, 0, STUMP_HALF_WIDTH * 0.72];
    const thickness = Math.max(1.8, (isStrikerEnd ? 0.088 : 0.068) * this.project(0, yPos, 0, w, h, engine).scale);

    ctx.save();
    ctx.strokeStyle = 'rgba(0,0,0,0.28)';
    ctx.lineWidth = thickness * 0.9;
    for (const ox of offsets) {
      const p0 = this.project(ox, yPos, 0, w, h, engine);
      const p1 = this.project(ox + 0.34, yPos - 0.16, 0, w, h, engine);
      ctx.beginPath();
      ctx.moveTo(p0.sx, p0.sy);
      ctx.lineTo(p1.sx, p1.sy);
      ctx.stroke();
    }
    ctx.restore();

    for (const ox of offsets) {
      const bot = this.project(ox, yPos, 0, w, h, engine);
      const top = this.project(ox, yPos, STUMP_HEIGHT, w, h, engine);
      ctx.strokeStyle = '#5B3714';
      ctx.lineWidth = thickness + 1.6;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(bot.sx, bot.sy);
      ctx.lineTo(top.sx, top.sy);
      ctx.stroke();

      ctx.strokeStyle = '#F7DFB0';
      ctx.lineWidth = thickness * 0.76;
      ctx.beginPath();
      ctx.moveTo(bot.sx, bot.sy);
      ctx.lineTo(top.sx, top.sy);
      ctx.stroke();
    }

    if (withBails) {
      const tl = this.project(offsets[0], yPos, STUMP_HEIGHT + 0.02, w, h, engine);
      const tr = this.project(offsets[2], yPos, STUMP_HEIGHT + 0.02, w, h, engine);
      ctx.strokeStyle = '#FDE047';
      ctx.lineWidth = Math.max(1.6, thickness * 0.68);
      ctx.beginPath();
      ctx.moveTo(tl.sx, tl.sy);
      ctx.lineTo(tr.sx, tr.sy);
      ctx.stroke();
    }
  }

  private drawFlyingStumps(ctx: CanvasRenderingContext2D, w: number, h: number, engine: CricketEngine) {
    for (const s of engine.flyingStumps) {
      const p = this.project(s.x, s.y, s.z, w, h, engine);
      const len = Math.max(6, s.length * p.scale * 0.9);
      ctx.save();
      ctx.translate(p.sx, p.sy);
      ctx.rotate(s.angle);
      ctx.strokeStyle = '#78350F';
      ctx.lineWidth = s.isBail ? 4.5 : 7;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(0, -len * 0.5);
      ctx.lineTo(0, len * 0.5);
      ctx.stroke();

      ctx.strokeStyle = s.isBail ? '#FDE047' : '#F5DEB3';
      ctx.lineWidth = s.isBail ? 2.5 : 4.5;
      ctx.beginPath();
      ctx.moveTo(0, -len * 0.5);
      ctx.lineTo(0, len * 0.5);
      ctx.stroke();
      ctx.restore();
    }
  }

  // Articulated multi-segment biomechanical athlete renderer!
  private drawArticulatedPlayer(
    ctx: CanvasRenderingContext2D,
    p: ProjectedPoint,
    jersey: string,
    secondary: string,
    accent: string,
    skin: string,
    helmetColor: string | null,
    opts: {
      isRunning?: boolean;
      runCycle?: number;
      isDiving?: boolean;
      isSliding?: boolean;
      leapPx?: number;
      bowlArmAngle?: number | null;
      jerseyNum?: number;
      pads?: boolean;
    } = {}
  ) {
    const s = Math.max(0.28, p.scale * 0.35);
    const runCycle = opts.runCycle ?? 0;
    const isRun = !!opts.isRunning;
    const leap = opts.leapPx ?? 0;

    ctx.save();
    ctx.translate(p.sx, p.sy);

    // Grounded elliptical shadow (stays on turf while athlete leaps!)
    const shadowScale = Math.max(0.55, 1 - leap / 42);
    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    ctx.beginPath();
    ctx.ellipse(0, 1.5, s * 1.25 * shadowScale, s * 0.44 * shadowScale, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.translate(0, -leap);

    if (opts.isDiving) {
      ctx.rotate(Math.PI * 0.4);
      ctx.translate(0, -s * 0.35);
    } else if (opts.isSliding) {
      ctx.rotate(-0.42);
      ctx.translate(0, s * 0.28);
    } else if (isRun) {
      ctx.rotate(Math.sin(runCycle * 0.5) * 0.06);
    }

    const legSwing = isRun ? Math.sin(runCycle) * s * 0.8 : 0;
    const kneeLift = isRun ? Math.max(0, Math.cos(runCycle)) * s * 0.45 : 0;
    const oppKnee = isRun ? Math.max(0, -Math.cos(runCycle)) * s * 0.45 : 0;

    // 2-segment Left Leg (thigh + calf + boot)
    ctx.strokeStyle = opts.pads ? '#F8FAFC' : '#F1F5F9';
    ctx.lineWidth = Math.max(1.8, (opts.pads ? s * 0.62 : s * 0.46));
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(-s * 0.32, -s * 1.65);
    ctx.lineTo(-s * 0.38 + legSwing * 0.55, -s * 0.85 - kneeLift * 0.45);
    ctx.lineTo(-s * 0.4 + legSwing, 0);
    ctx.stroke();

    // 2-segment Right Leg
    ctx.beginPath();
    ctx.moveTo(s * 0.32, -s * 1.65);
    ctx.lineTo(s * 0.38 - legSwing * 0.55, -s * 0.85 - oppKnee * 0.45);
    ctx.lineTo(s * 0.4 - legSwing, 0);
    ctx.stroke();

    // Boots
    ctx.fillStyle = '#0F172A';
    ctx.beginPath();
    ctx.ellipse(-s * 0.4 + legSwing, 0, s * 0.3, s * 0.14, 0, 0, Math.PI * 2);
    ctx.ellipse(s * 0.4 - legSwing, 0, s * 0.3, s * 0.14, 0, 0, Math.PI * 2);
    ctx.fill();

    // Athletic tapered torso jersey
    ctx.fillStyle = jersey;
    ctx.beginPath();
    ctx.moveTo(-s * 0.72, -s * 3.18);
    ctx.lineTo(s * 0.72, -s * 3.18);
    ctx.lineTo(s * 0.56, -s * 1.58);
    ctx.lineTo(-s * 0.56, -s * 1.58);
    ctx.closePath();
    ctx.fill();

    // Shoulder / chest stripe accents
    ctx.fillStyle = secondary;
    ctx.fillRect(-s * 0.68, -s * 2.55, s * 1.36, s * 0.3);
    ctx.fillStyle = accent;
    ctx.fillRect(-s * 0.68, -s * 2.25, s * 1.36, s * 0.1);

    // Optional back jersey number
    if (opts.jerseyNum !== undefined && s >= 4) {
      ctx.fillStyle = 'rgba(255,255,255,0.88)';
      ctx.font = `700 ${Math.max(7, Math.round(s * 0.66))}px "Barlow Condensed", sans-serif`;
      ctx.textAlign = 'center';
      ctx.fillText(String(opts.jerseyNum), 0, -s * 1.72);
    }

    // Left Arm (2-segment)
    const armSwing = isRun ? -legSwing * 0.95 : 0;
    ctx.strokeStyle = skin;
    ctx.lineWidth = Math.max(1.4, s * 0.36);
    ctx.beginPath();
    ctx.moveTo(-s * 0.72, -s * 2.95);
    ctx.lineTo(-s * 0.98, -s * 2.25 + armSwing * 0.4);
    ctx.lineTo(-s * 1.04, -s * 1.58 + armSwing);
    ctx.stroke();

    // Right Arm (Wheel-mill bowling arm when bowling!)
    if (opts.bowlArmAngle !== null && opts.bowlArmAngle !== undefined) {
      const a = opts.bowlArmAngle;
      const ex = s * 0.72 + Math.sin(a) * s * 0.85;
      const ey = -s * 2.95 - Math.cos(a) * s * 0.85;
      const hx = ex + Math.sin(a) * s * 0.85;
      const hy = ey - Math.cos(a) * s * 0.85;
      ctx.beginPath();
      ctx.moveTo(s * 0.72, -s * 2.95);
      ctx.lineTo(ex, ey);
      ctx.lineTo(hx, hy);
      ctx.stroke();
    } else {
      ctx.beginPath();
      ctx.moveTo(s * 0.72, -s * 2.95);
      ctx.lineTo(s * 0.98, -s * 2.25 - armSwing * 0.4);
      ctx.lineTo(s * 1.04, -s * 1.58 - armSwing);
      ctx.stroke();
    }

    // Neck + Head / Helmet
    ctx.fillStyle = skin;
    ctx.fillRect(-s * 0.16, -s * 3.38, s * 0.32, s * 0.25);

    ctx.fillStyle = helmetColor ?? skin;
    ctx.beginPath();
    ctx.arc(0, -s * 3.75, s * 0.54, 0, Math.PI * 2);
    ctx.fill();

    if (helmetColor) {
      ctx.fillStyle = 'rgba(255,255,255,0.22)';
      ctx.beginPath();
      ctx.arc(-s * 0.16, -s * 3.92, s * 0.19, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();
  }

  private drawBowler(ctx: CanvasRenderingContext2D, w: number, h: number, engine: CricketEngine) {
    const team = TEAMS[engine.bowlingTeamId];
    const bowler = engine.getActiveBowler();
    const p = this.project(engine.bowlerPos.x, engine.bowlerPos.y, 0, w, h, engine);
    const isRun = engine.phase === 'RUN_UP';
    const isFollow = engine.bowlerFollowThrough > 0 && engine.bowlerFollowThrough < 1;

    this.drawArticulatedPlayer(ctx, p, team.primary, team.secondary, team.accent, team.skin, null, {
      isRunning: isRun || isFollow,
      runCycle: engine.bowlerRunCycle,
      leapPx: engine.bowlerLeapZ * p.scale * 0.65,
      bowlArmAngle: isRun || isFollow ? engine.bowlerArmAngle : null,
      jerseyNum: bowler?.jersey,
    });
  }

  private drawNonStriker(ctx: CanvasRenderingContext2D, w: number, h: number, engine: CricketEngine) {
    const team = TEAMS[engine.battingTeamId];
    const ns = engine.getActiveNonStriker();
    const yPos = engine.runnersSwapping
      ? BOWLER_CREASE_Y + (STRIKER_CREASE_Y - BOWLER_CREASE_Y) * engine.batterRunProgress
      : BOWLER_CREASE_Y + 0.1;
    const p = this.project(-0.85, yPos, 0, w, h, engine);
    this.drawArticulatedPlayer(ctx, p, team.primary, team.secondary, team.accent, team.skin, team.helmet, {
      isRunning: engine.runnersSwapping,
      runCycle: engine.worldTime * 15,
      jerseyNum: ns?.jersey,
      pads: true,
    });
  }

  private drawWicketKeeper(ctx: CanvasRenderingContext2D, w: number, h: number, engine: CricketEngine) {
    const team = TEAMS[engine.bowlingTeamId];
    if (engine.camBlend > 0.35) return;
    const p = this.project(0.28, STRIKER_STUMPS_Y - 2.35, 0, w, h, engine);
    ctx.save();
    ctx.globalAlpha = 0.36;
    this.drawArticulatedPlayer(ctx, p, team.primary, team.secondary, team.accent, team.skin, team.helmet, {
      pads: true,
    });
    ctx.restore();
  }

  private drawUmpire(ctx: CanvasRenderingContext2D, w: number, h: number, engine: CricketEngine) {
    const p = this.project(-0.55, BOWLER_STUMPS_Y + 2.3, 0, w, h, engine);
    const s = Math.max(0.28, p.scale * 0.33);
    ctx.save();
    ctx.translate(p.sx, p.sy);

    ctx.fillStyle = 'rgba(0,0,0,0.26)';
    ctx.beginPath();
    ctx.ellipse(0, 1, s * 1.15, s * 0.38, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = '#0F172A';
    ctx.lineWidth = Math.max(1.8, s * 0.52);
    ctx.beginPath();
    ctx.moveTo(-s * 0.3, -s * 1.5);
    ctx.lineTo(-s * 0.35, 0);
    ctx.moveTo(s * 0.3, -s * 1.5);
    ctx.lineTo(s * 0.35, 0);
    ctx.stroke();

    ctx.fillStyle = '#F8FAFC';
    ctx.beginPath();
    ctx.roundRect(-s * 0.65, -s * 3.1, s * 1.3, s * 1.8, s * 0.32);
    ctx.fill();

    ctx.strokeStyle = '#F8FAFC';
    ctx.lineWidth = Math.max(1.6, s * 0.38);
    ctx.lineCap = 'round';
    const sig = engine.umpireSignal.kind;
    ctx.beginPath();
    if (sig === 'SIX') {
      ctx.moveTo(-s * 0.65, -s * 2.9);
      ctx.lineTo(-s * 0.85, -s * 4.95);
      ctx.moveTo(s * 0.65, -s * 2.9);
      ctx.lineTo(s * 0.85, -s * 4.95);
    } else if (sig === 'OUT') {
      ctx.moveTo(-s * 0.65, -s * 2.8);
      ctx.lineTo(-s * 0.9, -s * 1.8);
      ctx.moveTo(s * 0.65, -s * 2.8);
      ctx.lineTo(s * 0.72, -s * 4.98);
    } else if (sig === 'WIDE') {
      ctx.moveTo(-s * 0.65, -s * 2.8);
      ctx.lineTo(-s * 2.15, -s * 2.8);
      ctx.moveTo(s * 0.65, -s * 2.8);
      ctx.lineTo(s * 2.15, -s * 2.8);
    } else if (sig === 'FOUR') {
      const wave = Math.sin(engine.worldTime * 12) * s * 0.5;
      ctx.moveTo(-s * 0.65, -s * 2.8);
      ctx.lineTo(-s * 0.95, -s * 1.8);
      ctx.moveTo(s * 0.65, -s * 2.8);
      ctx.lineTo(s * 1.95, -s * 2.8 + wave);
    } else if (sig === 'NO_BALL') {
      ctx.moveTo(-s * 0.65, -s * 2.8);
      ctx.lineTo(-s * 1.95, -s * 2.8);
      ctx.moveTo(s * 0.65, -s * 2.8);
      ctx.lineTo(s * 0.95, -s * 1.8);
    } else {
      ctx.moveTo(-s * 0.65, -s * 2.8);
      ctx.lineTo(-s * 0.95, -s * 1.8);
      ctx.moveTo(s * 0.65, -s * 2.8);
      ctx.lineTo(s * 0.95, -s * 1.8);
    }
    ctx.stroke();

    ctx.fillStyle = '#E2E8F0';
    ctx.beginPath();
    ctx.arc(0, -s * 3.65, s * 0.52, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#1E293B';
    ctx.beginPath();
    ctx.ellipse(0, -s * 3.55, s * 0.95, s * 0.25, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  private drawFielders(ctx: CanvasRenderingContext2D, w: number, h: number, engine: CricketEngine) {
    const team = TEAMS[engine.bowlingTeamId];
    for (const f of engine.fielders as Fielder[]) {
      const p = this.project(f.x, f.y, 0, w, h, engine);
      if (engine.camBlend < 0.35 && p.sy < h * 0.26) continue;
      const isMoving = Math.hypot(f.vx, f.vy) > 0.55;
      this.drawArticulatedPlayer(ctx, p, team.primary, team.secondary, team.accent, team.skin, null, {
        isRunning: isMoving,
        runCycle: f.runCycle,
        isDiving: f.diving,
        isSliding: f.sliding,
      });
    }
  }

  private drawStriker(ctx: CanvasRenderingContext2D, w: number, h: number, engine: CricketEngine) {
    const team = TEAMS[engine.battingTeamId];
    const striker = engine.getActiveStriker();
    const isLefty = striker?.hand === 'LHB';
    const handSign = isLefty ? -1 : 1;

    const yPos = engine.runnersSwapping
      ? STRIKER_CREASE_Y + (BOWLER_CREASE_Y - STRIKER_CREASE_Y) * engine.batterRunProgress
      : STRIKER_CREASE_Y + 0.08 + engine.batterStrideY * 0.45;
    const xPos = engine.runnersSwapping ? 0.5 : handSign * 0.34 + engine.batterShiftX;

    const p = this.project(xPos, yPos, 0, w, h, engine);
    const s = Math.max(0.32, p.scale * 0.39);

    if (engine.freeHit && engine.screen === 'PLAYING') {
      ctx.save();
      ctx.strokeStyle = '#FACC15';
      ctx.lineWidth = 3;
      ctx.globalAlpha = 0.7 + Math.sin(engine.worldTime * 8) * 0.25;
      ctx.beginPath();
      ctx.ellipse(p.sx, p.sy, s * 2.15, s * 0.72, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    ctx.save();
    ctx.translate(p.sx, p.sy);
    if (engine.camBlend < 0.4) ctx.globalAlpha = 0.94;

    // Ground shadow
    ctx.fillStyle = 'rgba(0,0,0,0.34)';
    ctx.beginPath();
    ctx.ellipse(0, 2, s * 1.45, s * 0.5, 0, 0, Math.PI * 2);
    ctx.fill();

    // Mirror X cleanly for Left-Handed Batsman!
    if (isLefty && !engine.runnersSwapping) {
      ctx.scale(-1, 1);
    }

    const stride = engine.runnersSwapping
      ? Math.sin(engine.worldTime * 16) * s * 0.85
      : engine.batterStrideY * s * 0.5;

    // Realistic White Cricket Batting Pads with knee-roll seams!
    ctx.fillStyle = '#F8FAFC';
    ctx.strokeStyle = '#94A3B8';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.roundRect(-s * 0.78 + stride * 0.38, -s * 1.72, s * 0.64, s * 1.72, s * 0.22);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.roundRect(s * 0.14 - stride * 0.38, -s * 1.72, s * 0.64, s * 1.72, s * 0.22);
    ctx.fill();
    ctx.stroke();
    // Knee roll lines
    ctx.strokeStyle = '#CBD5E1';
    ctx.beginPath();
    ctx.moveTo(-s * 0.74 + stride * 0.38, -s * 1.05);
    ctx.lineTo(-s * 0.18 + stride * 0.38, -s * 1.05);
    ctx.moveTo(s * 0.18 - stride * 0.38, -s * 1.05);
    ctx.lineTo(s * 0.74 - stride * 0.38, -s * 1.05);
    ctx.stroke();

    // Athletic tapered jersey torso with subtle forward lean on swing
    const lean = engine.swingActive ? 0.12 : engine.batterBacklift * 0.05;
    ctx.save();
    ctx.rotate(lean);
    ctx.fillStyle = team.primary;
    ctx.beginPath();
    ctx.moveTo(-s * 0.86, -s * 3.45);
    ctx.lineTo(s * 0.86, -s * 3.45);
    ctx.lineTo(s * 0.68, -s * 1.55);
    ctx.lineTo(-s * 0.68, -s * 1.55);
    ctx.closePath();
    ctx.fill();

    // Secondary stripe + accent piping
    ctx.fillStyle = team.secondary;
    ctx.fillRect(-s * 0.82, -s * 2.95, s * 1.64, s * 0.36);
    ctx.fillStyle = team.accent;
    ctx.fillRect(-s * 0.82, -s * 2.6, s * 1.64, s * 0.08);

    // Real Player Jersey Number (un-mirrored for LHB!)
    ctx.save();
    if (isLefty && !engine.runnersSwapping) ctx.scale(-1, 1);
    ctx.fillStyle = 'rgba(255,255,255,0.9)';
    ctx.font = `700 ${Math.max(8, Math.round(s * 0.74))}px "Barlow Condensed", sans-serif`;
    ctx.textAlign = 'center';
    ctx.fillText(String(striker?.jersey ?? 7), 0, -s * 1.85);
    ctx.restore();

    // Helmet with protective peak & grille
    ctx.fillStyle = team.helmet;
    ctx.beginPath();
    ctx.arc(0, -s * 4.02, s * 0.68, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.24)';
    ctx.beginPath();
    ctx.arc(-s * 0.18, -s * 4.24, s * 0.24, 0, Math.PI * 2);
    ctx.fill();

    // Biomechanical Willow Cricket Bat + Two-Handed Glove Grip
    let batAngle = -0.58 - engine.batterBacklift * 0.45;
    if (engine.shotDirection === 'OFF') batAngle = -1.02 - engine.batterBacklift * 0.35;
    if (engine.shotDirection === 'LEG') batAngle = 0.48 - engine.batterBacklift * 0.2;

    if (engine.swingActive) {
      const progress = 1 - engine.swingTimer / 0.36;
      const eased = 1 - Math.pow(1 - progress, 3);
      if (engine.swingPower === 'DEFEND') {
        batAngle = -0.35 + eased * 0.52;
      } else if (engine.swingDirection === 'OFF') {
        batAngle = -0.35 - eased * 2.15;
      } else if (engine.swingDirection === 'LEG') {
        batAngle = -1.6 + eased * 3.2;
      } else {
        batAngle = -0.9 + eased * 2.48;
      }

      if (engine.swingPower !== 'DEFEND' && progress > 0.06 && progress < 0.88) {
        const ribbonColor =
          engine.lastTiming === 'PERFECT'
            ? 'rgba(250, 204, 21, 0.72)'
            : engine.lastTiming === 'GOOD'
            ? 'rgba(56, 189, 248, 0.62)'
            : engine.swingPower === 'LOFT'
            ? 'rgba(251, 146, 60, 0.55)'
            : 'rgba(255, 255, 255, 0.45)';
        ctx.save();
        ctx.lineCap = 'round';
        ctx.strokeStyle = ribbonColor;
        ctx.lineWidth = s * 0.98 * (1 - progress * 0.4);
        ctx.beginPath();
        ctx.arc(0, -s * 2.18, s * 2.48, batAngle - 1.05, batAngle);
        ctx.stroke();

        // Crisp white leading edge streak
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.82)';
        ctx.lineWidth = s * 0.22;
        ctx.beginPath();
        ctx.arc(0, -s * 2.18, s * 2.72, batAngle - 0.55, batAngle);
        ctx.stroke();
        ctx.restore();
      }
    } else {
      batAngle += Math.sin(engine.worldTime * 4) * 0.045;
    }

    ctx.save();
    ctx.translate(-s * 0.08, -s * 2.35);
    ctx.rotate(batAngle);
    // Rubberized bat handle
    ctx.fillStyle = team.secondary;
    ctx.fillRect(-s * 0.13, 0, s * 0.26, s * 0.98);
    // Batting gloves gripping handle!
    ctx.fillStyle = '#F8FAFC';
    ctx.strokeStyle = '#64748B';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(0, s * 0.28, s * 0.22, 0, Math.PI * 2);
    ctx.arc(0, s * 0.62, s * 0.22, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    // English Willow blade
    ctx.fillStyle = '#F3D29B';
    ctx.strokeStyle = '#78350F';
    ctx.lineWidth = Math.max(1.2, s * 0.1);
    ctx.beginPath();
    ctx.roundRect(-s * 0.35, s * 0.94, s * 0.7, s * 2.18, s * 0.12);
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = 'rgba(146, 64, 14, 0.45)';
    ctx.beginPath();
    ctx.moveTo(0, s * 1.0);
    ctx.lineTo(0, s * 2.96);
    ctx.stroke();
    ctx.restore();

    ctx.restore(); // end lean
    ctx.restore();
  }

  private drawBallTrail(ctx: CanvasRenderingContext2D, w: number, h: number, engine: CricketEngine) {
    if (!engine.ballVisible || engine.ballTrail.length < 2) return;
    ctx.save();
    const isHit = engine.phase === 'BALL_HIT';
    const trailHex = isHit ? '#FEF08A' : engine.activeDelivery?.color ?? '#FFFFFF';
    for (let i = 1; i < engine.ballTrail.length; i++) {
      const prev = engine.ballTrail[i - 1];
      const curr = engine.ballTrail[i];
      const p0 = this.project(prev.x, prev.y, prev.z, w, h, engine);
      const p1 = this.project(curr.x, curr.y, curr.z, w, h, engine);
      const ratio = i / engine.ballTrail.length;
      ctx.globalAlpha = ratio * (isHit ? 0.72 : 0.52);
      ctx.strokeStyle = trailHex;
      ctx.lineWidth = Math.max(1.5, ratio * (isHit ? 7.2 : 5.4));
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(p0.sx, p0.sy);
      ctx.lineTo(p1.sx, p1.sy);
      ctx.stroke();
    }
    ctx.restore();
  }

  private drawBall(ctx: CanvasRenderingContext2D, w: number, h: number, engine: CricketEngine) {
    if (!engine.ballVisible) return;

    const shadow = this.project(engine.ballPos.x, engine.ballPos.y, 0, w, h, engine);
    const ball = this.project(engine.ballPos.x, engine.ballPos.y, engine.ballPos.z, w, h, engine);

    const zFade = Math.max(0.18, 1 - engine.ballPos.z / 24);
    const sr = Math.max(2.8, 0.16 * shadow.scale * zFade + (engine.camBlend > 0.5 ? 3.2 : 0));
    ctx.save();
    ctx.fillStyle = `rgba(0, 0, 0, ${0.46 * zFade})`;
    ctx.beginPath();
    ctx.ellipse(shadow.sx, shadow.sy, sr * 1.25, sr * 0.56, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    const br = Math.max(4.8, Math.min(19, 0.145 * ball.scale + (engine.camBlend > 0.5 ? 3.6 : 1.8)));
    ctx.save();
    ctx.translate(ball.sx, ball.sy);

    if (engine.phase === 'BALL_HIT') {
      ctx.fillStyle = 'rgba(254, 240, 138, 0.36)';
      ctx.beginPath();
      ctx.arc(0, 0, br * 1.85, 0, Math.PI * 2);
      ctx.fill();
    }

    // 3D glossy leather sphere shading with warm stadium rim highlight
    const grad = ctx.createRadialGradient(-br * 0.34, -br * 0.36, br * 0.08, 0, 0, br);
    grad.addColorStop(0, '#FF9B9B');
    grad.addColorStop(0.28, '#EF4444');
    grad.addColorStop(0.72, '#B91C1C');
    grad.addColorStop(1, '#580E0E');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(0, 0, br, 0, Math.PI * 2);
    ctx.fill();

    // Subtle crisp lower bounce rim light
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.35)';
    ctx.lineWidth = Math.max(0.8, br * 0.1);
    ctx.beginPath();
    ctx.arc(0, 0, br * 0.94, 0.6, 2.3);
    ctx.stroke();

    ctx.rotate(engine.ballSpinAngle);
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.92)';
    ctx.lineWidth = Math.max(1, br * 0.16);
    ctx.setLineDash([br * 0.35, br * 0.2]);
    ctx.beginPath();
    ctx.arc(0, 0, br * 0.85, -0.8, 0.8);
    ctx.stroke();
    ctx.setLineDash([]);

    // Specular spotlight dot
    ctx.rotate(-engine.ballSpinAngle);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.68)';
    ctx.beginPath();
    ctx.ellipse(-br * 0.32, -br * 0.34, br * 0.24, br * 0.14, -0.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  private drawParticles(ctx: CanvasRenderingContext2D, w: number, h: number, engine: CricketEngine) {
    for (const p of engine.particles) {
      if (!p.active) continue;
      const proj = this.project(p.x, p.y, p.z, w, h, engine);
      const alpha = Math.max(0, p.life / p.maxLife);
      const r = Math.max(1.8, p.size * proj.scale * (0.6 + alpha * 0.7));
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(proj.sx, proj.sy, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  private drawTimingMeter(ctx: CanvasRenderingContext2D, w: number, h: number, engine: CricketEngine) {
    const contactY = STRIKER_CREASE_Y + 0.3;
    const progress = 1 - (engine.ballPos.y - contactY) / (BOWLER_CREASE_Y - contactY);
    if (progress < 0 || progress > 1.35) return;

    const barH = Math.min(180, h * 0.24);
    const barW = 14;
    const x = Math.min(w - 28, w * 0.5 + Math.min(170, w * 0.34));
    const y = h * 0.48 - barH * 0.5;

    ctx.save();
    ctx.fillStyle = 'rgba(15, 23, 42, 0.78)';
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.35)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.roundRect(x - 2, y - 2, barW + 4, barH + 4, 999);
    ctx.fill();
    ctx.stroke();

    const sweetTop = y + barH * 0.72;
    const sweetH = barH * 0.22;
    ctx.fillStyle = 'rgba(250, 204, 21, 0.94)';
    ctx.beginPath();
    ctx.roundRect(x + 1, sweetTop, barW - 2, sweetH, 4);
    ctx.fill();

    ctx.fillStyle = 'rgba(74, 222, 128, 0.65)';
    ctx.fillRect(x + 2, sweetTop - barH * 0.14, barW - 4, barH * 0.14);

    // Gear zone labels beside meter
    ctx.font = 'bold 9px sans-serif';
    ctx.textAlign = 'right';
    ctx.fillStyle = 'rgba(252, 165, 165, 0.9)';
    ctx.fillText('EARLY', x - 8, y + barH * 0.34);
    ctx.fillStyle = 'rgba(134, 239, 172, 0.95)';
    ctx.fillText('GOOD', x - 8, sweetTop - barH * 0.04);
    ctx.fillStyle = 'rgba(253, 224, 71, 0.98)';
    ctx.fillText('SWEET', x - 8, sweetTop + sweetH * 0.62);

    const clampedP = Math.max(0, Math.min(1.06, progress));
    const needleY = y + clampedP * barH * 0.84;
    ctx.fillStyle = '#FFFFFF';
    ctx.strokeStyle = '#0F172A';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.roundRect(x - 5, needleY - 4, barW + 10, 8, 4);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  private drawBowlingReleaseGauge(ctx: CanvasRenderingContext2D, w: number, h: number, engine: CricketEngine) {
    const barW = Math.min(260, w * 0.62);
    const barH = 18;
    const x = w * 0.5 - barW * 0.5;
    const y = h * 0.69;

    ctx.save();
    ctx.fillStyle = 'rgba(15, 23, 42, 0.84)';
    ctx.strokeStyle = 'rgba(255,255,255,0.45)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(x, y, barW, barH, 999);
    ctx.fill();
    ctx.stroke();

    const swCenter = x + engine.releaseSweetSpot * barW;
    ctx.fillStyle = 'rgba(74, 222, 128, 0.72)';
    ctx.fillRect(swCenter - barW * 0.14, y + 2, barW * 0.28, barH - 4);

    ctx.fillStyle = '#FACC15';
    ctx.fillRect(swCenter - barW * 0.055, y + 2, barW * 0.11, barH - 4);

    const nx = x + engine.releaseGauge * barW;
    ctx.fillStyle = '#FFFFFF';
    ctx.strokeStyle = '#0F172A';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(nx - 5, y - 5, 10, barH + 10, 5);
    ctx.fill();
    ctx.stroke();

    ctx.font = '700 12px "Barlow Condensed", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#FFFFFF';
    ctx.fillText('TAP BOWL IN THE GOLD ZONE', w * 0.5, y - 10);
    ctx.restore();
  }

  private drawCallout(ctx: CanvasRenderingContext2D, w: number, h: number, engine: CricketEngine) {
    const c = engine.callout;
    if (!c) return;
    const t = 1 - c.life / c.maxLife;
    const pop = t < 0.15 ? 0.65 + (t / 0.15) * 0.45 : t > 0.8 ? 1 - (t - 0.8) / 0.2 : 1.0;
    const alpha = t < 0.1 ? t / 0.1 : t > 0.78 ? Math.max(0, (1 - t) / 0.22) : 1;

    ctx.save();
    ctx.translate(w * 0.5, h * 0.27);
    ctx.scale(pop, pop);
    ctx.globalAlpha = alpha;
    ctx.textAlign = 'center';

    const mainSize = Math.min(58, Math.max(38, w * 0.085));
    ctx.font = `800 ${mainSize}px "Barlow Condensed", sans-serif`;
    ctx.lineJoin = 'round';
    ctx.lineWidth = 8;
    ctx.strokeStyle = 'rgba(15, 23, 42, 0.88)';
    ctx.strokeText(c.text, 0, 0);
    ctx.fillStyle = c.color;
    ctx.fillText(c.text, 0, 0);

    if (c.subText) {
      ctx.font = `700 ${Math.max(13, mainSize * 0.29)}px "DM Sans", sans-serif`;
      ctx.lineWidth = 5;
      ctx.strokeStyle = 'rgba(15, 23, 42, 0.82)';
      ctx.strokeText(c.subText, 0, 26);
      ctx.fillStyle = '#F8FAFC';
      ctx.fillText(c.subText, 0, 26);
    }

    ctx.restore();
  }
}
