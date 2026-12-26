import React, { useEffect, useRef } from 'react';
import {
  BallPlayPhysicsPlan,
  BowlerSide,
  FieldPresetId,
  FielderPlacement,
  getFieldPlacements,
  RunningBetweenWicketsState,
  ShotPowerMode,
} from '../engine/interactiveMatchEngine';
import {
  AthletePose,
  AthleteVisualInput,
  drawCricketAthleteOnCanvas,
  resolveAthleteKit,
} from '../engine/athleteRig';
import { BallOutcomeEvent, DeliveryType, PitchProfile, ShotIntent } from '../engine/types';

export type InteractiveCanvasPhase = 'AIMING' | 'DELIVERING' | 'BALL_IN_PLAY';

export interface ActiveDeliveryAnimation {
  key: number;
  isInteractive: boolean;
  phaseStartedAt: number;
  deliveryDurationMs: number;
  bowlerSide: BowlerSide;
  targetX: number; // -1..1
  targetY01: number; // 0..1
  swingDirDeg: number;
  deliveryType: DeliveryType | null;
  powerMode: ShotPowerMode;
  shotAngleDeg: number;
  isSuperHit: boolean;
  isWicket: boolean;
  isFour: boolean;
  isSix: boolean;
  runs: number;
  plan: BallPlayPhysicsPlan;
}

export interface MatchPitchCanvasProps {
  pitch: PitchProfile;
  latestEvent: BallOutcomeEvent | null;
  ballSequenceKey: number;
  lastShotIntent?: ShotIntent | null;
  lastSuperHit?: boolean;
  battingTeamColor: string;
  bowlingTeamColor: string;
  userSide: 'BATTING' | 'BOWLING' | null;
  interactivePhase: InteractiveCanvasPhase;
  fieldPresetId: FieldPresetId;
  bowlerSide: BowlerSide;
  creaseOffset: number; // -1..1
  bowlTargetX: number; // -1..1
  bowlTargetY01: number; // 0..1
  shotAngleDeg: number;
  activeDelivery: ActiveDeliveryAnimation | null;
  runningStateRef?: React.MutableRefObject<RunningBetweenWicketsState | null>;
  dynamicPlacements?: FielderPlacement[] | null;
  botTargetPreview?: { targetX: number; targetY01: number; label?: string } | null;
  /** Unified athlete visual identity props (same renderer as Auction Stage) */
  battingTeamShortCode?: string | null;
  bowlingTeamShortCode?: string | null;
  strikerPlayer?: Partial<AthleteVisualInput> | null;
  nonStrikerPlayer?: Partial<AthleteVisualInput> | null;
  bowlerPlayer?: Partial<AthleteVisualInput> | null;
  wicketKeeperPlayer?: Partial<AthleteVisualInput> | null;
  fieldingPlayers?: Array<Partial<AthleteVisualInput> | null>;
}

interface DustParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  size: number;
  color?: string;
}

export const MatchPitchCanvas: React.FC<MatchPitchCanvasProps> = ({
  pitch,
  latestEvent,
  ballSequenceKey,
  lastShotIntent = null,
  lastSuperHit = false,
  battingTeamColor,
  bowlingTeamColor,
  userSide,
  interactivePhase,
  fieldPresetId,
  bowlerSide,
  creaseOffset,
  bowlTargetX,
  bowlTargetY01,
  shotAngleDeg,
  activeDelivery,
  runningStateRef,
  dynamicPlacements = null,
  botTargetPreview = null,
  battingTeamShortCode = null,
  bowlingTeamShortCode = null,
  strikerPlayer = null,
  nonStrikerPlayer = null,
  bowlerPlayer = null,
  wicketKeeperPlayer = null,
  fieldingPlayers = [],
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const stateRef = useRef({
    pitch,
    battingTeamColor,
    bowlingTeamColor,
    battingTeamShortCode,
    bowlingTeamShortCode,
    strikerPlayer,
    nonStrikerPlayer,
    bowlerPlayer,
    wicketKeeperPlayer,
    fieldingPlayers,
    userSide,
    interactivePhase,
    fieldPresetId,
    bowlerSide,
    creaseOffset,
    bowlTargetX,
    bowlTargetY01,
    shotAngleDeg,
    activeDelivery,
    dynamicPlacements,
    botTargetPreview,
    lastKey: -1,
    legacyPulse: null as {
      startTime: number;
      durationMs: number;
      isWicket: boolean;
      isFour: boolean;
      isSix: boolean;
      isSuperHit: boolean;
      runs: number;
      seed: number;
    } | null,
    camZoom: 1.42,
    camFocusY: 0.48,
    touchKey: 0,
    dust: [] as DustParticle[],
    bounceEmittedKey: -1,
    sixSparkEmittedKey: -1,
  });
  const redrawRef = useRef<(() => void) | null>(null);

  stateRef.current.pitch = pitch;
  stateRef.current.battingTeamColor = battingTeamColor;
  stateRef.current.bowlingTeamColor = bowlingTeamColor;
  stateRef.current.battingTeamShortCode = battingTeamShortCode;
  stateRef.current.bowlingTeamShortCode = bowlingTeamShortCode;
  stateRef.current.strikerPlayer = strikerPlayer;
  stateRef.current.nonStrikerPlayer = nonStrikerPlayer;
  stateRef.current.bowlerPlayer = bowlerPlayer;
  stateRef.current.wicketKeeperPlayer = wicketKeeperPlayer;
  stateRef.current.fieldingPlayers = fieldingPlayers;
  stateRef.current.userSide = userSide;
  stateRef.current.interactivePhase = interactivePhase;
  stateRef.current.fieldPresetId = fieldPresetId;
  stateRef.current.bowlerSide = bowlerSide;
  stateRef.current.creaseOffset = creaseOffset;
  stateRef.current.bowlTargetX = bowlTargetX;
  stateRef.current.bowlTargetY01 = bowlTargetY01;
  stateRef.current.shotAngleDeg = shotAngleDeg;
  stateRef.current.activeDelivery = activeDelivery;
  stateRef.current.dynamicPlacements = dynamicPlacements;
  stateRef.current.botTargetPreview = botTargetPreview;

  // Fallback pulse when auto-sim 1x/5x steps without activeDelivery
  if (ballSequenceKey !== stateRef.current.lastKey) {
    stateRef.current.lastKey = ballSequenceKey;
    if (latestEvent && !activeDelivery) {
      stateRef.current.legacyPulse = {
        startTime: performance.now(),
        durationMs: latestEvent.isBoundarySix
          ? 1100
          : latestEvent.isWicket
            ? 1050
            : latestEvent.isBoundaryFour
              ? 920
              : 740,
        isWicket: latestEvent.isWicket,
        isFour: latestEvent.isBoundaryFour,
        isSix: latestEvent.isBoundarySix,
        isSuperHit: Boolean(lastSuperHit),
        runs: latestEvent.runs,
        seed: (ballSequenceKey * 9301 + 49297) % 233280,
      };
    }
  }
  void lastShotIntent;

  useEffect(() => {
    redrawRef.current?.();
  }, [
    pitch,
    battingTeamColor,
    bowlingTeamColor,
    userSide,
    interactivePhase,
    fieldPresetId,
    bowlerSide,
    creaseOffset,
    bowlTargetX,
    bowlTargetY01,
    shotAngleDeg,
    activeDelivery,
    dynamicPlacements,
    botTargetPreview,
    battingTeamShortCode,
    bowlingTeamShortCode,
    strikerPlayer,
    nonStrikerPlayer,
    bowlerPlayer,
    wicketKeeperPlayer,
    fieldingPlayers,
    ballSequenceKey,
  ]);

  useEffect(() => {
    const canvas = canvasRef.current;
    const container = containerRef.current;
    if (!canvas || !container) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let dpr = Math.min(1.5, window.devicePixelRatio || 1);
    let width = container.clientWidth || 900;
    let height = container.clientHeight || 480;
    let rafId = 0;
    let timerId = 0;
    let disposed = false;
    let prevTime = performance.now();

    const resize = () => {
      dpr = Math.min(1.5, window.devicePixelRatio || 1);
      width = Math.max(320, container.clientWidth || 900);
      height = Math.max(180, container.clientHeight || 480);
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      scheduleDraw();
    };

    const scheduleDraw = () => {
      if (disposed || rafId !== 0) return;
      rafId = window.requestAnimationFrame(renderFrame);
    };
    redrawRef.current = scheduleDraw;

    // All stadium athletes render via the shared drawCricketAthleteOnCanvas engine
    // (same 7.5-head proportions, shading gradients, skinTone, bodyBuild, team jersey & Meme Lords kit).

    const drawStumps3D = (
      x: number,
      y: number,
      scale: number,
      shattered: boolean,
      flyProgress: number,
    ) => {
      ctx.save();
      ctx.translate(x, y);
      const stumpH = 21 * scale;
      const spacing = 4.8 * scale;

      // Ground shadow under stumps
      ctx.fillStyle = 'rgba(0,0,0,0.35)';
      ctx.beginPath();
      ctx.ellipse(0, 1.5 * scale, spacing * 1.9, 2.5 * scale, 0, 0, Math.PI * 2);
      ctx.fill();

      if (!shattered) {
        for (let i = -1; i <= 1; i++) {
          const sx = i * spacing;
          const grad = ctx.createLinearGradient(sx - 1.5, 0, sx + 1.5, 0);
          grad.addColorStop(0, '#F59E0B');
          grad.addColorStop(0.55, '#FEF08A');
          grad.addColorStop(1, '#B45309');
          ctx.strokeStyle = grad;
          ctx.lineWidth = Math.max(2, 2.6 * scale);
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(sx, 0);
          ctx.lineTo(sx, -stumpH);
          ctx.stroke();
        }
        // 2 resting bails
        ctx.strokeStyle = '#FDE047';
        ctx.lineWidth = Math.max(1.6, 2.2 * scale);
        ctx.beginPath();
        ctx.moveTo(-spacing - 0.8, -stumpH - 1.2);
        ctx.lineTo(-0.5, -stumpH - 1.5);
        ctx.moveTo(0.5, -stumpH - 1.5);
        ctx.lineTo(spacing + 0.8, -stumpH - 1.2);
        ctx.stroke();
      } else {
        const fly = Math.min(1, Math.max(0, flyProgress));
        const angles = [-1.05 * fly, 0.35 * fly, 1.12 * fly];
        const offsets = [-17 * fly, 5 * fly, 19 * fly];
        ctx.strokeStyle = '#FDE68A';
        ctx.lineWidth = Math.max(1.8, 2.4 * scale);
        ctx.lineCap = 'round';
        for (let i = -1; i <= 1; i++) {
          ctx.save();
          ctx.translate(i * spacing + offsets[i + 1], -fly * 11);
          ctx.rotate(angles[i + 1]);
          ctx.beginPath();
          ctx.moveTo(0, 0);
          ctx.lineTo(0, -stumpH);
          ctx.stroke();
          ctx.restore();
        }
        // Airborne glowing LED bails
        ctx.fillStyle = `rgba(244, 63, 94, ${Math.max(0.2, 1 - fly * 0.65)})`;
        ctx.beginPath();
        ctx.ellipse(-11 * fly, -stumpH - 15 * fly, 3.2 * scale, 1.4 * scale, fly * 3, 0, Math.PI * 2);
        ctx.ellipse(12 * fly, -stumpH - 19 * fly, 3.2 * scale, 1.4 * scale, -fly * 4, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    };

    const renderFrame = (now: number) => {
      const dt = Math.min((now - prevTime) / 1000, 0.05);
      prevTime = now;

      const s = stateRef.current;
      const ad = s.activeDelivery;
      const lp = s.legacyPulse;

      // Determine camera mode: Bowler's-end zoomed vs Wide Aerial View
      let targetZoom = 1.42;
      let targetFocusY = 0.51;
      let animPhase: 'IDLE' | 'DELIVERY' | 'PLAY' = 'IDLE';
      let delT = 0;
      let playT = 0;

      if (ad) {
        const elapsed = now - ad.phaseStartedAt;
        if (s.interactivePhase === 'DELIVERING' || elapsed < ad.deliveryDurationMs) {
          animPhase = 'DELIVERY';
          delT = Math.max(0, Math.min(1, elapsed / Math.max(1, ad.deliveryDurationMs)));
          targetZoom = 1.46 - delT * 0.14;
          targetFocusY = 0.52;
        } else {
          animPhase = 'PLAY';
          const playElapsed = elapsed - ad.deliveryDurationMs;
          const totalPlayMs = Math.max(950, ad.plan.chaseDurationMs + ad.plan.throwTimeMs);
          playT = Math.max(0, Math.min(1, playElapsed / totalPlayMs));
          targetZoom = ad.plan.kind === 'WICKET_STUMPS' ? 1.45 : 0.98;
          targetFocusY = ad.plan.kind === 'WICKET_STUMPS' ? 0.54 : 0.50;
        }
      } else if (lp) {
        const elapsed = now - lp.startTime;
        if (elapsed <= lp.durationMs) {
          const u = elapsed / lp.durationMs;
          if (u < 0.42) {
            animPhase = 'DELIVERY';
            delT = u / 0.42;
            targetZoom = 1.38;
          } else {
            animPhase = 'PLAY';
            playT = (u - 0.42) / 0.58;
            targetZoom = lp.isWicket ? 1.38 : 1.0;
          }
        } else {
          s.legacyPulse = null;
        }
      }

      const camLerp = 1 - Math.exp(-6.5 * dt);
      s.camZoom += (targetZoom - s.camZoom) * camLerp;
      s.camFocusY += (targetFocusY - s.camFocusY) * camLerp;

      ctx.save();
      ctx.scale(dpr, dpr);
      ctx.clearRect(0, 0, width, height);

      // Apply camera transform centered on stadium
      const cx = width * 0.5;
      const cy = height * s.camFocusY;
      ctx.save();
      ctx.translate(width * 0.5, height * 0.52);
      ctx.scale(s.camZoom, s.camZoom);
      ctx.translate(-cx, -cy);

      const rx = Math.min(width * 0.43, height * 0.88);
      const ry = height * 0.40;

      // 0. Floodlit Night Stadium Atmosphere (Towers, Halo Flares & Soft Volumetric Beams)
      const towerCoords = [
        { x: cx - rx * 0.88, y: cy - ry * 0.92 },
        { x: cx + rx * 0.88, y: cy - ry * 0.92 },
        { x: cx - rx * 1.06, y: cy - ry * 0.25 },
        { x: cx + rx * 1.06, y: cy - ry * 0.25 },
      ];
      for (const tc of towerCoords) {
        // Subtle volumetric light cone toward center wicket
        ctx.save();
        const beamGrad = ctx.createRadialGradient(tc.x, tc.y, 4, tc.x, tc.y, rx * 0.65);
        beamGrad.addColorStop(0, 'rgba(224, 242, 254, 0.22)');
        beamGrad.addColorStop(0.28, 'rgba(255, 247, 214, 0.08)');
        beamGrad.addColorStop(1, 'rgba(255, 255, 255, 0)');
        ctx.fillStyle = beamGrad;
        ctx.beginPath();
        ctx.arc(tc.x, tc.y, rx * 0.65, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // 1. Checkered Alternating Turf Stadium Outfield
      ctx.save();
      ctx.beginPath();
      ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
      ctx.clip();

      const grassBase = ctx.createRadialGradient(
        cx,
        cy,
        ry * 0.08,
        cx,
        cy,
        Math.max(rx, ry),
      );
      grassBase.addColorStop(0, 'rgba(26, 128, 66, 0.90)');
      grassBase.addColorStop(0.55, 'rgba(16, 86, 46, 0.92)');
      grassBase.addColorStop(1, 'rgba(8, 42, 26, 0.95)');
      ctx.fillStyle = grassBase;
      ctx.fillRect(cx - rx, cy - ry, rx * 2, ry * 2);

      // Horizontal & vertical mowing check pattern
      const stripeCount = 12;
      const stripeH = (ry * 2) / stripeCount;
      for (let i = 0; i < stripeCount; i++) {
        if (i % 2 === 0) {
          ctx.fillStyle = 'rgba(134, 239, 172, 0.085)';
          ctx.fillRect(cx - rx, cy - ry + i * stripeH, rx * 2, stripeH);
        }
      }
      const colCount = 14;
      const colW = (rx * 2) / colCount;
      for (let j = 0; j < colCount; j++) {
        if (j % 2 === 1) {
          ctx.fillStyle = 'rgba(2, 44, 34, 0.16)';
          ctx.fillRect(cx - rx + j * colW, cy - ry, colW, ry * 2);
        }
      }

      // Floodlight night sheen centered on turf
      const gleam = ctx.createRadialGradient(cx, cy - ry * 0.18, 10, cx, cy, rx * 0.92);
      gleam.addColorStop(0, 'rgba(255, 250, 224, 0.12)');
      gleam.addColorStop(0.55, 'rgba(56, 189, 248, 0.04)');
      gleam.addColorStop(1, 'rgba(0, 0, 0, 0.24)');
      ctx.fillStyle = gleam;
      ctx.fillRect(cx - rx, cy - ry, rx * 2, ry * 2);
      ctx.restore();

      // 30-yard inner fielding circle
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.28)';
      ctx.lineWidth = 1.25;
      ctx.setLineDash([5, 5]);
      ctx.beginPath();
      ctx.ellipse(cx, cy, rx * 0.52, ry * 0.52, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);

      // Illuminated Stadium Boundary LED Rope (deep gold + subtle outer halo)
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.20)';
      ctx.lineWidth = 4.6;
      ctx.beginPath();
      ctx.ellipse(cx, cy, rx + 1.5, ry + 1.2, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(253, 224, 71, 0.58)';
      ctx.lineWidth = 1.7;
      ctx.beginPath();
      ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
      ctx.stroke();

      // 2. 2.5D Trapezoid Pitch Strip (Bowler top -> Striker bottom)
      const pitchTopY = cy - ry * 0.27;
      const pitchBotY = cy + ry * 0.29;
      const topHalfW = Math.max(16, rx * 0.072);
      const botHalfW = Math.max(28, rx * 0.135);

      const isDryTurner = s.pitch.spinTurn >= 70;
      const isGreenSeam = s.pitch.paceBounce >= 78 && s.pitch.battingFlatness < 65;
      const stripGrad = ctx.createLinearGradient(cx, pitchTopY, cx, pitchBotY);
      if (isDryTurner) {
        stripGrad.addColorStop(0, 'rgba(184, 146, 98, 0.94)');
        stripGrad.addColorStop(1, 'rgba(150, 114, 72, 0.96)');
      } else if (isGreenSeam) {
        stripGrad.addColorStop(0, 'rgba(130, 152, 102, 0.92)');
        stripGrad.addColorStop(1, 'rgba(108, 130, 84, 0.95)');
      } else {
        stripGrad.addColorStop(0, 'rgba(208, 178, 130, 0.94)');
        stripGrad.addColorStop(1, 'rgba(176, 146, 100, 0.96)');
      }

      // Sponsor Mat behind Bowler's Crease
      ctx.fillStyle = 'rgba(7, 11, 24, 0.85)';
      ctx.strokeStyle = 'rgba(245, 184, 46, 0.5)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.roundRect(cx - topHalfW * 1.45, pitchTopY - 19, topHalfW * 2.9, 13, 3);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#FDE047';
      ctx.font = '800 5.5px "Barlow Condensed", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('MY AUCTION SQUAD', cx, pitchTopY - 10.5);

      // Pitch Strip Surface
      ctx.fillStyle = stripGrad;
      ctx.beginPath();
      ctx.moveTo(cx - topHalfW, pitchTopY);
      ctx.lineTo(cx + topHalfW, pitchTopY);
      ctx.lineTo(cx + botHalfW, pitchBotY);
      ctx.lineTo(cx - botHalfW, pitchBotY);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.35)';
      ctx.lineWidth = 1;
      ctx.stroke();

      // Crease Markings
      const topCreaseY = pitchTopY + (pitchBotY - pitchTopY) * 0.12;
      const botCreaseY = pitchBotY - (pitchBotY - pitchTopY) * 0.14;
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.82)';
      ctx.lineWidth = 1.25;
      ctx.beginPath();
      // Top bowling & popping crease
      ctx.moveTo(cx - topHalfW * 1.35, pitchTopY + 1);
      ctx.lineTo(cx + topHalfW * 1.35, pitchTopY + 1);
      ctx.moveTo(cx - topHalfW * 1.4, topCreaseY);
      ctx.lineTo(cx + topHalfW * 1.4, topCreaseY);
      // Bottom popping crease & return creases
      ctx.moveTo(cx - botHalfW * 1.45, botCreaseY);
      ctx.lineTo(cx + botHalfW * 1.45, botCreaseY);
      ctx.moveTo(cx - botHalfW * 1.05, botCreaseY - 4);
      ctx.lineTo(cx - botHalfW * 1.12, pitchBotY + 3);
      ctx.moveTo(cx + botHalfW * 1.05, botCreaseY - 4);
      ctx.lineTo(cx + botHalfW * 1.12, pitchBotY + 3);
      ctx.stroke();

      // Interactive Pitch Target Crosshair (◎) when Bowling or Bot AI Target Spot Preview when Batting
      const activeTargetX =
        s.userSide === 'BOWLING'
          ? s.bowlTargetX
          : s.botTargetPreview
            ? s.botTargetPreview.targetX
            : null;
      const activeTargetY01 =
        s.userSide === 'BOWLING'
          ? s.bowlTargetY01
          : s.botTargetPreview
            ? s.botTargetPreview.targetY01
            : null;
      if (activeTargetX !== null && activeTargetY01 !== null && s.interactivePhase === 'AIMING') {
        const isBotMarker = s.userSide !== 'BOWLING';
        const pitchRatioY = 0.86 - activeTargetY01 * 0.64; // 0 = near batter yorker, 1 = short
        const halfAtY = topHalfW + (botHalfW - topHalfW) * pitchRatioY;
        const tx = cx + activeTargetX * halfAtY * 0.82;
        const ty = pitchTopY + (botCreaseY - pitchTopY) * pitchRatioY;

        ctx.save();
        ctx.strokeStyle = isBotMarker ? 'rgba(56, 189, 248, 0.85)' : '#F43F5E';
        ctx.lineWidth = isBotMarker ? 1.4 : 1.6;
        if (isBotMarker) ctx.setLineDash([3, 2]);
        ctx.beginPath();
        ctx.ellipse(tx, ty, 7.5, 3.8, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.fillStyle = isBotMarker ? 'rgba(56, 189, 248, 0.22)' : 'rgba(244, 63, 94, 0.32)';
        ctx.fill();
        ctx.fillStyle = isBotMarker ? '#38BDF8' : '#FDE047';
        ctx.beginPath();
        ctx.arc(tx, ty, 1.8, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // Helper converting normalized oval (-1..1) into canvas coordinates
      const ovalToCanvas = (ox: number, oy: number) => ({
        x: cx + ox * rx,
        y: cy + oy * ry,
      });

      // 3. Draw 9 Dynamic Outfielders (Sprint & Dive on ball-in-play)
      const placements = getFieldPlacements(
        s.fieldPresetId,
        s.bowlerSide,
        s.dynamicPlacements,
      );
      const outfielders = placements.filter((f) => f.role === 'OUTFIELDER');
      const interceptIdx =
        animPhase === 'PLAY' && ad ? ad.plan.interceptFielderIdx : -1;

      outfielders.forEach((f, idx) => {
        let fx = f.x;
        let fy = f.y;
        let stride = 0;
        let diving = false;

        if (animPhase === 'PLAY' && ad && idx === interceptIdx) {
          const chaseFrac = Math.min(1, playT / 0.72);
          fx = f.x + (ad.plan.interceptX - f.x) * chaseFrac;
          fy = f.y + (ad.plan.interceptY - f.y) * chaseFrac;
          stride = chaseFrac < 0.96 ? now * 0.025 : 0;
          diving = ad.plan.fielderDive && chaseFrac > 0.78 && chaseFrac < 0.96;
        }

        const pt = ovalToCanvas(fx, fy);
        const fPlayer =
          s.fieldingPlayers.length > 0
            ? s.fieldingPlayers[idx % s.fieldingPlayers.length]
            : null;
        const fPose: AthletePose =
          animPhase === 'PLAY' && ad && idx === interceptIdx
            ? 'field_sprint'
            : 'field_ready';
        drawCricketAthleteOnCanvas(ctx, pt.x, pt.y, 0.72, {
          player: fPlayer,
          teamCode: s.bowlingTeamShortCode,
          fallbackColor: s.bowlingTeamColor || '#3B82F6',
          pose: fPose,
          stridePhase: stride,
          diving,
        });
      });

      // 4. Umpire behind bowler's stumps
      const umpireSignal =
        animPhase === 'PLAY' && (ad?.isWicket || lp?.isWicket)
          ? 'OUT'
          : animPhase === 'PLAY' && (ad?.isFour || ad?.isSix || lp?.isFour || lp?.isSix)
            ? 'BOUNDARY'
            : 'NONE';
      drawCricketAthleteOnCanvas(ctx, cx + topHalfW * 0.98, pitchTopY - 11, 0.76, {
        pose: 'field_ready',
        isUmpire: true,
        umpireSignal,
      });

      // 5. Bowler Run-up & Arm Windmill Rotation (Back/Three-Quarter View)
      const activeSide = ad ? ad.bowlerSide : s.bowlerSide;
      const sideSign = activeSide === 'OVER' ? -1 : 1;
      const runUpFrac =
        animPhase === 'DELIVERY' ? Math.min(1, delT / 0.42) : 1;
      const bowlerStartY = pitchTopY - 36;
      const bowlerReleaseY = pitchTopY - 2;
      const curBowlerY =
        animPhase === 'DELIVERY'
          ? bowlerStartY + (bowlerReleaseY - bowlerStartY) * runUpFrac
          : animPhase === 'IDLE' && s.interactivePhase === 'AIMING'
            ? bowlerStartY
            : bowlerReleaseY + 5;
      const bowlerX = cx + sideSign * topHalfW * 0.65;
      const bowlerArmAngle =
        animPhase === 'DELIVERY' && delT < 0.48
          ? -Math.PI + delT * 12
          : undefined;
      const bowlerPose: AthletePose =
        animPhase === 'DELIVERY' && delT >= 0.34
          ? 'bowl_release'
          : 'bowl_runup';
      drawCricketAthleteOnCanvas(ctx, bowlerX, curBowlerY, 0.84, {
        player: s.bowlerPlayer,
        teamCode: s.bowlingTeamShortCode,
        fallbackColor: s.bowlingTeamColor || '#3B82F6',
        pose: bowlerPose,
        view: 'BACK',
        stridePhase: animPhase === 'DELIVERY' && delT < 0.42 ? now * 0.032 : 0,
        armAngle: bowlerArmAngle,
      });

      // 6. Far-end Stumps + Near-end Stumps (Fly & shatter on wicket!)
      const isBowledOrRunOutImpact =
        animPhase === 'PLAY' &&
        ((ad?.isWicket && ad.plan.kind === 'WICKET_STUMPS') || Boolean(lp?.isWicket));
      drawStumps3D(cx, pitchTopY + 2, 0.64, false, 0);

      // 7. Wicketkeeper crouching behind striker stumps (with pads, gloves & helmet)
      drawCricketAthleteOnCanvas(ctx, cx, pitchBotY + 20, 0.96, {
        player: s.wicketKeeperPlayer,
        teamCode: s.bowlingTeamShortCode,
        fallbackColor: s.bowlingTeamColor || '#3B82F6',
        pose: 'wk_crouch',
        wearsHelmet: true,
      });

      // 8. Striker & Non-Striker (with Crease Offset + Shot Swing + Running Between Wickets!)
      const runState = runningStateRef?.current ?? null;
      let strikerPosX = cx + botHalfW * 0.48 + s.creaseOffset * (botHalfW * 0.42);
      let strikerPosY = botCreaseY - 2;
      let nonStrikerPosX = cx - topHalfW * 0.78;
      let nonStrikerPosY = topCreaseY + 2;
      let strikerStride = 0;
      let nonStrikerStride = 0;

      if (runState && (runState.direction !== 0 || runState.runsCompleted > 0)) {
        const oddRuns = runState.runsCompleted % 2 === 1;
        const p = oddRuns ? 1 - runState.shuttleProgress : runState.shuttleProgress;
        strikerPosY = botCreaseY - (botCreaseY - topCreaseY) * p;
        strikerPosX = cx + botHalfW * 0.55 * (1 - p * 0.35);
        nonStrikerPosY = topCreaseY + (botCreaseY - topCreaseY) * p;
        nonStrikerPosX = cx - topHalfW * 0.78 - p * 5;
        if (runState.direction !== 0) {
          strikerStride = now * 0.035;
          nonStrikerStride = now * 0.035;
        }
      } else if (animPhase === 'PLAY' && !ad?.isWicket && ad && ad.runs > 0 && !runState) {
        // Auto-sim visual sprint
        const sprintP = Math.min(1, playT * 1.4);
        strikerPosY = botCreaseY - (botCreaseY - topCreaseY) * sprintP * 0.85;
        nonStrikerPosY = topCreaseY + (botCreaseY - topCreaseY) * sprintP * 0.85;
        strikerStride = now * 0.03;
        nonStrikerStride = now * 0.03;
      }

      // Draw Non-Striker
      drawCricketAthleteOnCanvas(ctx, nonStrikerPosX, nonStrikerPosY, 0.84, {
        player: s.nonStrikerPlayer,
        teamCode: s.battingTeamShortCode,
        fallbackColor: s.battingTeamColor || '#F5B82E',
        pose: 'bat_stance',
        batAngle: -0.25,
        stridePhase: nonStrikerStride,
        wearsHelmet: true,
      });

      // Draw Near-End Stumps
      drawStumps3D(
        cx,
        pitchBotY - 1,
        0.96,
        isBowledOrRunOutImpact,
        isBowledOrRunOutImpact ? Math.min(1, playT * 2.1) : 0,
      );

      // Draw Striker + Dynamic Bat Swing Pose (bat_stance / bat_drive / bat_loft)
      let batAngle = -0.55;
      let strikerPose: AthletePose = 'bat_stance';
      if (animPhase === 'DELIVERY' && delT > 0.82) {
        const swingU = (delT - 0.82) / 0.18;
        batAngle = -0.55 + swingU * 1.45;
        strikerPose =
          ad?.powerMode === 'LOFT' || ad?.isSuperHit ? 'bat_loft' : 'bat_drive';
      } else if (animPhase === 'PLAY' && playT < 0.25) {
        const swingFinish = 1 - playT / 0.25;
        const isLoft = ad?.powerMode === 'LOFT' || ad?.isSuperHit || ad?.isSix;
        const powerArc = isLoft ? 1.55 : ad?.powerMode === 'DEFENSIVE' ? 0.55 : 1.1;
        batAngle = -0.55 + swingFinish * powerArc;
        strikerPose = isLoft ? 'bat_loft' : 'bat_drive';
      }

      drawCricketAthleteOnCanvas(ctx, strikerPosX, strikerPosY, 1.08, {
        player: s.strikerPlayer,
        teamCode: s.battingTeamShortCode,
        fallbackColor: s.battingTeamColor || '#F5B82E',
        pose: strikerPose,
        batAngle,
        stridePhase: strikerStride,
        wearsHelmet: true,
      });

      // 9. Delivery Ball Flight + Pitch Bounce Dust + Post-Contact Ball Physics
      if (animPhase === 'DELIVERY') {
        const flightT = Math.max(0, (delT - 0.34) / 0.66);
        if (delT >= 0.34) {
          const bounceT = 0.62;
          const targetYRatio = ad ? 0.86 - ad.targetY01 * 0.64 : 0.65;
          const halfAtBounce = topHalfW + (botHalfW - topHalfW) * targetYRatio;
          const bounceX = cx + (ad ? ad.targetX * halfAtBounce * 0.78 : 0);
          const bounceY = pitchTopY + (botCreaseY - pitchTopY) * targetYRatio;

          const startX = bowlerX;
          const startY = bowlerReleaseY - 10;
          const endX = strikerPosX - 6;
          const endY = botCreaseY - 6;

          let bx = startX;
          let by = startY;
          let arcHeight = 0;

          if (flightT < bounceT) {
            const u = flightT / bounceT;
            const swingBend =
              Math.sin(u * Math.PI) *
              (ad ? Math.sin((ad.swingDirDeg * Math.PI) / 180) * 14 : 6);
            bx = startX + (bounceX - startX) * u + swingBend;
            by = startY + (bounceY - startY) * u;
            arcHeight = Math.sin(u * Math.PI) * 16;
          } else {
            const u = (flightT - bounceT) / (1 - bounceT);
            bx = bounceX + (endX - bounceX) * u;
            by = bounceY + (endY - bounceY) * u;
            arcHeight = Math.sin(u * Math.PI) * (s.pitch.paceBounce > 72 ? 12 : 8);

            // Spawn dust puff particles once on pitch bounce
            if (ad && s.bounceEmittedKey !== ad.key) {
              s.bounceEmittedKey = ad.key;
              for (let pIdx = 0; pIdx < 7; pIdx++) {
                const ang = (pIdx / 7) * Math.PI * 2;
                s.dust.push({
                  x: bounceX,
                  y: bounceY,
                  vx: Math.cos(ang) * (12 + (pIdx % 3) * 6),
                  vy: Math.sin(ang) * 5 - 8,
                  life: 0,
                  maxLife: 0.38,
                  size: 2.2 + (pIdx % 2) * 1.1,
                });
              }
            }
          }

          // Ball ground shadow
          ctx.fillStyle = 'rgba(0,0,0,0.32)';
          ctx.beginPath();
          ctx.ellipse(bx, by + 2, 3.6, 1.8, 0, 0, Math.PI * 2);
          ctx.fill();

          // Ball + lightweight glow halo
          ctx.fillStyle = 'rgba(244, 63, 94, 0.28)';
          ctx.beginPath();
          ctx.arc(bx, by - arcHeight, 6.4, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#F8FAFC';
          ctx.beginPath();
          ctx.arc(bx, by - arcHeight, 3.8, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = '#E11D48';
          ctx.lineWidth = 1.4;
          ctx.stroke();
        }
      } else if (animPhase === 'PLAY') {
        if (ad) {
          const plan = ad.plan;
          if (plan.kind === 'WICKET_STUMPS') {
            const wAlpha = Math.max(0, 1 - playT * 1.4);
            ctx.fillStyle = `rgba(244, 63, 94, ${wAlpha * 0.42})`;
            ctx.beginPath();
            ctx.arc(cx, pitchBotY - 12, 28 * (0.6 + playT * 0.6), 0, Math.PI * 2);
            ctx.fill();
          } else {
            const startPt = { x: strikerPosX - 4, y: strikerPosY - 4 };
            const landPt = ovalToCanvas(plan.landingX, plan.landingY);
            const splitT = plan.throwTimeMs > 0 ? 0.72 : 1.0;

            let bx = landPt.x;
            let by = landPt.y;
            let heightZ = 0;

            if (playT <= splitT) {
              const u = playT / splitT;
              // Grass deceleration ease-out
              const easeU = plan.kind === 'SIX' ? u : 1 - Math.pow(1 - u, 2.1);
              bx = startPt.x + (landPt.x - startPt.x) * easeU;
              by = startPt.y + (landPt.y - startPt.y) * easeU;
              heightZ = Math.sin(u * Math.PI) * plan.peakHeight;

              // Glowing Metallic-Gold Comet Trail (SIX / SUPER HIT) or Cyan Streak (FOUR)
              const midX = (startPt.x + bx) * 0.5;
              const midY = (startPt.y + by) * 0.5 - heightZ * 0.72;
              if (ad.isSix || ad.isSuperHit) {
                // Wide warm outer glow ribbon
                ctx.strokeStyle = 'rgba(251, 191, 36, 0.34)';
                ctx.lineWidth = ad.isSuperHit ? 10 : 8;
                ctx.lineCap = 'round';
                ctx.beginPath();
                ctx.moveTo(startPt.x, startPt.y);
                ctx.quadraticCurveTo(midX, midY, bx, by - heightZ);
                ctx.stroke();

                // Core metallic gold comet trail
                const trailGrad = ctx.createLinearGradient(
                  startPt.x,
                  startPt.y,
                  bx,
                  by - heightZ,
                );
                trailGrad.addColorStop(0, 'rgba(251, 191, 36, 0.1)');
                trailGrad.addColorStop(0.55, 'rgba(253, 224, 71, 0.85)');
                trailGrad.addColorStop(1, 'rgba(255, 255, 255, 0.98)');
                ctx.strokeStyle = trailGrad;
                ctx.lineWidth = ad.isSuperHit ? 4.2 : 3.4;
                ctx.beginPath();
                ctx.moveTo(startPt.x, startPt.y);
                ctx.quadraticCurveTo(midX, midY, bx, by - heightZ);
                ctx.stroke();

                // Spawn golden sparks once per SIX impact
                if (s.sixSparkEmittedKey !== ad.key) {
                  s.sixSparkEmittedKey = ad.key;
                  for (let k = 0; k < 14; k++) {
                    const ang = (k / 14) * Math.PI * 2;
                    const spd = 28 + (k % 4) * 14;
                    s.dust.push({
                      x: startPt.x,
                      y: startPt.y - 6,
                      vx: Math.cos(ang) * spd,
                      vy: Math.sin(ang) * spd - 18,
                      life: 0,
                      maxLife: 0.58 + (k % 3) * 0.12,
                      size: 1.8 + (k % 3) * 0.8,
                      color: k % 2 === 0 ? 'rgba(253, 224, 71, ' : 'rgba(255, 255, 255, ',
                    });
                  }
                }
                // Trailing micro-sparks while airborne
                if (Math.random() < 0.55 && s.dust.length < 48) {
                  s.dust.push({
                    x: bx + (Math.random() - 0.5) * 4,
                    y: by - heightZ + (Math.random() - 0.5) * 4,
                    vx: (Math.random() - 0.5) * 18,
                    vy: (Math.random() - 0.5) * 12 + 8,
                    life: 0,
                    maxLife: 0.34,
                    size: 1.6,
                    color: 'rgba(254, 240, 138, ',
                  });
                }
              } else if (ad.isFour) {
                ctx.strokeStyle = 'rgba(0, 229, 255, 0.28)';
                ctx.lineWidth = 6;
                ctx.lineCap = 'round';
                ctx.beginPath();
                ctx.moveTo(startPt.x, startPt.y);
                ctx.quadraticCurveTo(midX, midY, bx, by - heightZ);
                ctx.stroke();

                ctx.strokeStyle = 'rgba(224, 252, 255, 0.92)';
                ctx.lineWidth = 2.4;
                ctx.beginPath();
                ctx.moveTo(startPt.x, startPt.y);
                ctx.quadraticCurveTo(midX, midY, bx, by - heightZ);
                ctx.stroke();
              } else {
                ctx.strokeStyle = 'rgba(255, 255, 255, 0.65)';
                ctx.lineWidth = 1.6;
                ctx.beginPath();
                ctx.moveTo(startPt.x, startPt.y);
                ctx.quadraticCurveTo(midX, midY, bx, by - heightZ);
                ctx.stroke();
              }
            } else {
              // Outfielder overarm throw back to keeper stumps!
              const u = (playT - splitT) / (1 - splitT);
              const throwStart = ovalToCanvas(plan.interceptX, plan.interceptY);
              bx = throwStart.x + (cx - throwStart.x) * u;
              by = throwStart.y + (pitchBotY - 8 - throwStart.y) * u;
              heightZ = Math.sin(u * Math.PI) * 26;

              ctx.strokeStyle = 'rgba(248, 113, 113, 0.55)';
              ctx.lineWidth = 1.4;
              ctx.setLineDash([4, 3]);
              ctx.beginPath();
              ctx.moveTo(throwStart.x, throwStart.y);
              ctx.lineTo(bx, by - heightZ);
              ctx.stroke();
              ctx.setLineDash([]);
            }

            // Ball Ground Shadow
            ctx.fillStyle = 'rgba(0, 0, 0, 0.34)';
            ctx.beginPath();
            ctx.ellipse(bx, by + 2, 4, 2, 0, 0, Math.PI * 2);
            ctx.fill();

            // White Cricket Ball + crisp golden/cyan halo
            ctx.fillStyle = ad.isSix || ad.isSuperHit
              ? 'rgba(253, 224, 71, 0.45)'
              : 'rgba(0, 229, 255, 0.32)';
            ctx.beginPath();
            ctx.arc(bx, by - heightZ, ad.isSix ? 9.5 : 6.6, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = ad.isSuperHit || ad.isSix ? '#FEF08A' : '#FFFFFF';
            ctx.beginPath();
            ctx.arc(bx, by - heightZ, ad.isSix ? 4.8 : 4.0, 0, Math.PI * 2);
            ctx.fill();
          }
        } else if (lp) {
          // Legacy auto-sim ball arc
          if (lp.isWicket) {
            const wAlpha = Math.max(0, 1 - playT);
            ctx.fillStyle = `rgba(244, 63, 94, ${wAlpha * 0.42})`;
            ctx.beginPath();
            ctx.arc(cx, pitchBotY - 10, 24, 0, Math.PI * 2);
            ctx.fill();
          } else if (lp.runs > 0) {
            const dirAngle =
              ((lp.seed % 140) - 70) * (Math.PI / 180) - Math.PI * 0.5;
            const reach = lp.isSix ? 1.05 : lp.isFour ? 0.98 : 0.48;
            const endPt = ovalToCanvas(Math.cos(dirAngle) * reach, Math.sin(dirAngle) * reach);
            const curX = strikerPosX + (endPt.x - strikerPosX) * playT;
            const lift = lp.isSix ? Math.sin(playT * Math.PI) * 72 : Math.sin(playT * Math.PI) * 14;
            const curY = strikerPosY + (endPt.y - strikerPosY) * playT - lift;
            ctx.fillStyle = lp.isSix ? '#FDE047' : '#FFFFFF';
            ctx.beginPath();
            ctx.arc(curX, curY, 4.2, 0, Math.PI * 2);
            ctx.fill();
          }
        }
      }

      // 10. Update & Draw Dust Puff Particles
      for (let i = s.dust.length - 1; i >= 0; i--) {
        const p = s.dust[i];
        p.life += dt;
        if (p.life >= p.maxLife) {
          s.dust.splice(i, 1);
          continue;
        }
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        const alpha = 1 - p.life / p.maxLife;
        ctx.fillStyle = `${p.color ?? 'rgba(229, 204, 165, '}${(alpha * (p.color ? 0.9 : 0.55)).toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.color ? p.size * (1 - p.life * 0.6) : p.size * (1 + p.life * 2), 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.restore(); // camera transform
      ctx.restore(); // DPR scale

      rafId = 0;
      const cameraMoving =
        Math.abs(targetZoom - s.camZoom) > 0.002 ||
        Math.abs(targetFocusY - s.camFocusY) > 0.002;
      const needsContinuousAnim =
        animPhase !== 'IDLE' ||
        s.dust.length > 0 ||
        cameraMoving ||
        Boolean(runningStateRef?.current && runningStateRef.current.direction !== 0);

      if (needsContinuousAnim) {
        timerId = window.setTimeout(() => {
          scheduleDraw();
        }, 16);
      }
    };

    const ro = new ResizeObserver(resize);
    ro.observe(container);
    resize();

    return () => {
      disposed = true;
      redrawRef.current = null;
      if (timerId !== 0) window.clearTimeout(timerId);
      if (rafId !== 0) window.cancelAnimationFrame(rafId);
      ro.disconnect();
    };
  }, []);

  const strikerKit = resolveAthleteKit(strikerPlayer, battingTeamShortCode);
  const bowlerKit = resolveAthleteKit(bowlerPlayer, bowlingTeamShortCode);

  return (
    <div
      ref={containerRef}
      data-testid="match-pitch-canvas"
      data-striker-kit={strikerKit.isMemeKit ? 'MEME_LORDS' : strikerKit.code}
      data-bowler-kit={bowlerKit.isMemeKit ? 'MEME_LORDS' : bowlerKit.code}
      data-striker-meme={strikerKit.isMemeKit ? 'true' : 'false'}
      data-bowler-meme={bowlerKit.isMemeKit ? 'true' : 'false'}
      data-striker-helmet={strikerKit.helmetShell}
      data-bowler-helmet={bowlerKit.helmetShell}
      data-striker-tribute={strikerKit.isCustomTribute ? strikerKit.tributeBadge ?? '' : ''}
      data-bowler-tribute={bowlerKit.isCustomTribute ? bowlerKit.tributeBadge ?? '' : ''}
      aria-label="2.5D Live Pitch & Ball Trajectory Canvas"
      className="relative w-full h-full min-h-[180px] flex items-center justify-center pointer-events-none"
    >
      <canvas ref={canvasRef} className="block w-full h-full" />
    </div>
  );
};
