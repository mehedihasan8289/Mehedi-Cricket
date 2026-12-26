/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useEffect, useRef, useState } from 'react';
import { BatterStatsCard } from './components/BatterStatsCard';
import { CareerModal } from './components/CareerModal';
import { GameHUD } from './components/GameHUD';
import { InningsBreakModal, PauseModal } from './components/Modals';
import { RosterModal } from './components/RosterModal';
import { ScorecardModal } from './components/ScorecardModal';
import { TitleScreen } from './components/TitleScreen';
import { TouchControls } from './components/TouchControls';
import { CricketEngine } from './game/engine';
import { CricketRenderer3D } from './game/renderer3d';
import type { ShotDirection, UISnapshot } from './game/types';

export default function App() {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<CricketEngine | null>(null);
  const rendererRef = useRef<CricketRenderer3D | null>(null);
  const [snap, setSnap] = useState<UISnapshot | null>(null);
  const [showCareer, setShowCareer] = useState(false);
  const [careerWizardOpen, setCareerWizardOpen] = useState(false);
  const [showRoster, setShowRoster] = useState(false);
  const [showScorecard, setShowScorecard] = useState(false);

  const gestureRef = useRef<{
    active: boolean;
    pointerId: number;
    startX: number;
    startY: number;
    startTime: number;
    isBowlDragging: boolean;
  }>({
    active: false,
    pointerId: -1,
    startX: 0,
    startY: 0,
    startTime: 0,
    isBowlDragging: false,
  });

  useEffect(() => {
    const mount = mountRef.current;
    if (!mount) return;

    const renderer = new CricketRenderer3D(mount);
    const engine = new CricketEngine((nextSnap) => {
      setSnap(nextSnap);
    });
    rendererRef.current = renderer;
    engineRef.current = engine;

    const resize = () => {
      const rect = mount.getBoundingClientRect();
      renderer.resize(rect.width, rect.height);
    };
    resize();
    window.addEventListener('resize', resize);

    let disposed = false;
    let cancelNext = () => {};
    let lastTime = performance.now();

    const frame = () => {
      if (disposed) return;
      const now = performance.now();
      const rawDt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;
      engine.step(rawDt);
      renderer.render(engine, rawDt);
      cancelNext = renderer.afterDraw(frame);
    };
    cancelNext = renderer.afterDraw(frame);

    const handleKeyDown = (e: KeyboardEvent) => {
      if (
        document.activeElement instanceof HTMLInputElement ||
        document.activeElement instanceof HTMLSelectElement
      ) {
        return;
      }

      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space', ' '].includes(e.key)) {
        e.preventDefault();
      }
      if (e.repeat) return;

      const key = e.key.toLowerCase();

      if (key === 'm') {
        engine.toggleMute();
        return;
      }
      if (key === 'c') {
        engine.cycleCameraMode();
        return;
      }

      if (engine.screen === 'TITLE') {
        if (key === 'enter' || e.code === 'Space') {
          engine.startMatch();
        }
        return;
      }

      if (engine.screen === 'INNINGS_BREAK') {
        if (key === 'enter' || e.code === 'Space') {
          engine.startSecondInnings();
        }
        return;
      }

      if (engine.screen === 'MATCH_OVER') {
        if (key === 'enter' || e.code === 'Space') {
          engine.startMatch();
        }
        return;
      }

      if (key === 'escape' || key === 'p') {
        engine.togglePause();
        return;
      }

      if (engine.screen !== 'PLAYING') return;

      if (engine.batterCard) {
        if (e.code === 'Space' || key === 'enter') {
          engine.dismissBatterCard();
        }
        return;
      }

      if (engine.simOverlay?.active) {
        if (e.code === 'Space' || key === 'enter') {
          engine.skipSimOverlay();
        }
        return;
      }

      if (engine.role === 'BOWL') {
        const moveStep = 0.25;
        if (key === 'a' || key === 'arrowleft') engine.setBowlAim(engine.bowlAimX - moveStep, engine.bowlAimY);
        if (key === 'd' || key === 'arrowright') engine.setBowlAim(engine.bowlAimX + moveStep, engine.bowlAimY);
        if (key === 'w' || key === 'arrowup') engine.setBowlAim(engine.bowlAimX, engine.bowlAimY + 0.55);
        if (key === 's' || key === 'arrowdown') engine.setBowlAim(engine.bowlAimX, engine.bowlAimY - 0.55);
        if (e.code === 'Space' || key === 'enter') engine.triggerBowlAction();
        return;
      }

      if (engine.phase === 'PRE_DELIVERY' && !engine.aimConfirmed && (e.code === 'Space' || key === 'enter')) {
        engine.confirmAim();
        return;
      }

      if (key === 'a' || key === 'arrowleft') engine.setShotDirection('OFF');
      else if (key === 'w' || key === 'arrowup') engine.setShotDirection('STRAIGHT');
      else if (key === 'd' || key === 'arrowright') engine.setShotDirection('LEG');
      else if (e.code === 'Space' || key === 'j') engine.requestSwing('DRIVE');
      else if (key === 'shift' || key === 'k') engine.requestSwing('LOFT');
      else if (key === 's' || key === 'arrowdown') engine.requestSwing('DEFEND');
    };

    const handleBlur = () => {
      engine.clearTransientInputs();
      gestureRef.current.active = false;
    };

    window.addEventListener('keydown', handleKeyDown, { passive: false });
    window.addEventListener('blur', handleBlur);

    return () => {
      disposed = true;
      cancelNext();
      window.removeEventListener('resize', resize);
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('blur', handleBlur);
      renderer.dispose();
    };
  }, []);

  const handleViewportPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    const engine = engineRef.current;
    const renderer = rendererRef.current;
    const mount = mountRef.current;
    if (!engine || !renderer || !mount || engine.screen !== 'PLAYING') return;
    if (showCareer || showRoster || showScorecard || engine.batterCard || engine.simOverlay?.active) return;

    const rect = mount.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;

    if (engine.role === 'BOWL' && engine.phase === 'BOWL_AIM') {
      const world = renderer.screenToPitchWorld(e.clientX, e.clientY, rect.width, rect.height, engine);
      engine.setBowlAim(world.x, world.y);
      gestureRef.current = {
        active: true,
        pointerId: e.pointerId,
        startX: x,
        startY: y,
        startTime: performance.now(),
        isBowlDragging: true,
      };
      return;
    }

    if (engine.role === 'BOWL' && engine.phase === 'BOWL_RELEASE') {
      engine.triggerBowlAction();
      return;
    }

    if (engine.role === 'BAT') {
      gestureRef.current = {
        active: true,
        pointerId: e.pointerId,
        startX: x,
        startY: y,
        startTime: performance.now(),
        isBowlDragging: false,
      };
    }
  };

  const handleViewportPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const g = gestureRef.current;
    if (!g.active || g.pointerId !== e.pointerId || !g.isBowlDragging) return;
    const engine = engineRef.current;
    const renderer = rendererRef.current;
    const mount = mountRef.current;
    if (!engine || !renderer || !mount) return;
    const rect = mount.getBoundingClientRect();
    const world = renderer.screenToPitchWorld(e.clientX, e.clientY, rect.width, rect.height, engine);
    engine.setBowlAim(world.x, world.y);
  };

  const handleViewportPointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    const g = gestureRef.current;
    if (!g.active || g.pointerId !== e.pointerId) return;
    gestureRef.current.active = false;
    if (g.isBowlDragging) return;

    const engine = engineRef.current;
    const mount = mountRef.current;
    if (!engine || !mount || engine.screen !== 'PLAYING' || engine.role !== 'BAT') return;

    const rect = mount.getBoundingClientRect();
    const dx = e.clientX - rect.left - g.startX;
    const dy = e.clientY - rect.top - g.startY;
    const dist = Math.hypot(dx, dy);

    if (dist < 18) {
      engine.requestSwing('DRIVE');
      return;
    }

    let dir: ShotDirection = engine.shotDirection;
    if (dy > 45 && Math.abs(dx) < Math.abs(dy) * 0.85) {
      engine.requestSwing('DEFEND', dir);
      return;
    }

    if (dx < -22) dir = 'OFF';
    else if (dx > 22) dir = 'LEG';
    else dir = 'STRAIGHT';

    const elapsed = Math.max(40, performance.now() - g.startTime);
    const velocity = dist / elapsed;
    const power = dist > 78 || (dy < -55 && velocity > 0.45) ? 'LOFT' : 'DRIVE';
    engine.requestSwing(power, dir);
  };

  const engine = engineRef.current;

  const openScorecard = () => {
    if (engine && engine.screen === 'PLAYING') {
      engine.togglePause();
    }
    setShowScorecard(true);
  };

  const openRosterInGame = () => {
    if (engine && engine.screen === 'PLAYING') {
      engine.togglePause();
    }
    setShowRoster(true);
  };

  return (
    <main className="relative w-screen h-[100dvh] overflow-hidden bg-[#0a2314]">
      {/* Isolated empty 3D WebGL mount container */}
      <div
        ref={mountRef}
        onPointerDown={handleViewportPointerDown}
        onPointerMove={handleViewportPointerMove}
        onPointerUp={handleViewportPointerUp}
        onPointerCancel={() => {
          gestureRef.current.active = false;
        }}
        className="w-full h-full touch-canvas cursor-pointer"
      />

      {snap && snap.screen === 'TITLE' && engine && (
        <TitleScreen
          mode={snap.mode}
          playerTeam={snap.playerTeam.id}
          opponentTeam={snap.opponentTeam.id}
          career={snap.career}
          careerProfile={snap.careerProfile}
          muted={snap.muted}
          onSelectMode={(m) => engine.setMode(m)}
          onSelectPlayerTeam={(t) => engine.setPlayerTeam(t)}
          onSelectOpponentTeam={(t) => engine.setOpponentTeam(t)}
          onOpenCareer={() => {
            setCareerWizardOpen(false);
            setShowCareer(true);
          }}
          onStartCareer={() => {
            if (!snap.careerProfile.careerStarted) {
              setCareerWizardOpen(true);
              setShowCareer(true);
            } else {
              setCareerWizardOpen(false);
              setShowCareer(true);
            }
          }}
          onNewCareer={() => {
            setCareerWizardOpen(true);
            setShowCareer(true);
          }}
          onOpenRoster={() => setShowRoster(true)}
          onStart={() => engine.startMatch()}
          onToggleMute={() => engine.toggleMute()}
        />
      )}

      {snap && (snap.screen === 'PLAYING' || snap.screen === 'PAUSED') && engine && (
        <>
          <GameHUD
            snap={snap}
            onPause={() => engine.togglePause()}
            onToggleMute={() => engine.toggleMute()}
            onOpenScorecard={openScorecard}
            onOpenRoster={openRosterInGame}
            onSelectCamera={(m) => engine.setCameraMode(m)}
          />
          {snap.screen === 'PLAYING' &&
            snap.phase !== 'CAREER_SIM' &&
            snap.phase !== 'BATTER_INTRO' &&
            snap.phase !== 'BATTER_OUT' &&
            !showScorecard &&
            !showRoster && (
              <TouchControls
                snap={snap}
                onSetDirection={(d) => engine.setShotDirection(d)}
                onSetAimAngle={(rad) => engine.setAimAngle(rad)}
                onConfirmAim={() => engine.confirmAim()}
                onSwing={(p, d) => engine.requestSwing(p, d)}
                onSelectBowlKind={(k) => engine.setBowlKind(k)}
                onBowlAction={() => engine.triggerBowlAction()}
                onSetFieldingPreset={(p) => engine.setFieldingPreset(p)}
              />
            )}
          {snap.screen === 'PLAYING' && snap.batterCard && !showScorecard && !showRoster && (
            <BatterStatsCard
              card={snap.batterCard}
              onDismiss={() => engine.dismissBatterCard()}
            />
          )}
        </>
      )}

      {snap && snap.screen === 'PAUSED' && !showScorecard && !showRoster && engine && (
        <PauseModal
          isCareerMatch={snap.isCareerMatch}
          onResume={() => engine.togglePause()}
          onRestart={() => engine.startMatch()}
          onSimulateMatch={() => engine.simulateMatchNow()}
          onOpenScorecard={() => setShowScorecard(true)}
          onOpenRoster={() => setShowRoster(true)}
          onTitle={() => engine.goToTitle()}
        />
      )}

      {snap && snap.screen === 'INNINGS_BREAK' && snap.firstInningsSummary && !showScorecard && engine && (
        <InningsBreakModal
          summary={snap.firstInningsSummary}
          onStartBowling={() => engine.startSecondInnings()}
          onOpenScorecard={() => setShowScorecard(true)}
        />
      )}

      {/* Live Scorecard & Match Analysis Modal */}
      {snap && showScorecard && engine && snap.screen !== 'MATCH_OVER' && (
        <ScorecardModal
          title="MATCH CENTER"
          subtitle={`${snap.battingTeam.name} vs ${snap.bowlingTeam.name}`}
          first={snap.firstInningsSummary ?? snap.liveSummary}
          second={snap.inningsNumber === 2 ? snap.liveSummary : null}
          target={snap.target}
          onClose={() => setShowScorecard(false)}
        />
      )}

      {/* Post-Match Full Scorecard, Analysis & Career Rewards */}
      {snap && snap.screen === 'MATCH_OVER' && !showCareer && (snap.firstInningsSummary ?? snap.liveSummary) && engine && (
        <ScorecardModal
          title={snap.resultHeadline}
          subtitle={snap.resultDetail}
          first={snap.firstInningsSummary ?? snap.liveSummary}
          second={snap.secondInningsSummary}
          target={snap.target}
          rewardReport={snap.rewardReport}
          simHighlights={snap.simHighlights}
          isMatchOver
          isCareerMatch={snap.isCareerMatch}
          isPlayerVictory={snap.isPlayerVictory}
          isNewBest={snap.isNewBest}
          onClose={() => {}}
          onPlayAgain={() => engine.startMatch()}
          onNextCareerMatch={() => engine.playNextCareerMatch()}
          onOpenCareerHub={() => {
            setCareerWizardOpen(false);
            setShowCareer(true);
          }}
          onMenu={() => engine.goToTitle()}
        />
      )}

      {/* Playing XI Roster & Bowler Picker Modal */}
      {snap && showRoster && engine && (
        <RosterModal
          playerTeam={snap.playerTeam}
          opponentTeam={snap.opponentTeam}
          playerOrder={snap.activePlayerOrder}
          activeBowlerIndex={snap.activeBowlerIndex}
          isBowlingTurn={snap.role === 'BOWL' && snap.screen !== 'TITLE'}
          onMoveOrder={(from, to) => engine.swapPlayerOrder(from, to)}
          onSelectBowler={(idx) => engine.selectActiveBowler(idx)}
          onClose={() => setShowRoster(false)}
        />
      )}

      {/* Cricket Player Career Hub & Create New Career Wizard */}
      {snap && showCareer && engine && (
        <CareerModal
          profile={snap.careerProfile}
          onUpdateProfile={(patch) => engine.updateCareerProfile(patch)}
          onUpgrade={(key) => engine.upgradeCareerAttribute(key)}
          onStartCupMatch={() => {
            setShowCareer(false);
            setCareerWizardOpen(false);
            engine.startCupSeries();
          }}
          onBeginCareer={() => {
            setShowCareer(false);
            setCareerWizardOpen(false);
            engine.beginCareer();
          }}
          onCreateNewCareer={(opts) => {
            setShowCareer(false);
            setCareerWizardOpen(false);
            engine.createNewCareer(opts);
          }}
          isNewCareerSetup={careerWizardOpen}
          onClose={() => {
            setShowCareer(false);
            setCareerWizardOpen(false);
          }}
        />
      )}
    </main>
  );
}
