import React, { useId } from 'react';
import {
  applyJerseyKitConfigToResolvedKit,
  AthletePose,
  AthleteVisualInput,
  PlayerBodyBuild,
  PlayerSkinTone,
  resolveAthleteKit,
  SKIN_PALETTES,
} from '../engine/athleteRig';
import { resolveCharacterProfile } from '../engine/characterProfileEngine';
import { JERSEY_FONTS } from '../engine/jerseyStudioEngine';
import {
  CustomFranchiseConfig,
  INDIAN_ARMY_NAVY_TRIBUTE_BADGE,
  JerseyKitConfig,
} from '../engine/types';

export type { AthletePose, PlayerSkinTone, PlayerBodyBuild };

export interface CricketAthleteRigProps {
  player: AthleteVisualInput;
  pose?: AthletePose;
  /** Buying/live franchise override (applies to ALL players, including Meme Lords — keeping helmet in team colors). */
  teamCode?: string | null;
  /** Optional custom tribute franchise definition for instant live preview or custom team override. */
  customFranchise?: CustomFranchiseConfig | null;
  /** v1.3 Career Dynasty Mode ONLY: custom kit studio override */
  customJerseyKit?: JerseyKitConfig | null;
  /** Front or Back view (Back renders jersey number + name in custom studio font) */
  view?: 'FRONT' | 'BACK';
  /** Highlight rim lighting for Marquee / S-Rank Auction players. */
  isRankS?: boolean;
  /** Force helmet on real players (always forced true for all 77 Meme Lords players). */
  wearsHelmet?: boolean;
  className?: string;
}

/**
 * Unified 7.5-head realistic athletic cricket character rig shared across Auction Stage & Squad cards.
 * Uses multi-stop directional lighting gradients (top-left overhead spotlight + warm rim light),
 * sculpted jersey folds, collarbone shading, tapered muscular forearms, and grounded spiked boots.
 * Automatically recolors bought Meme Lords in their purchasing team colors (keeping their helmet),
 * and renders large custom team name + "INDIAN ARMY • NAVY" badge for tribute franchises.
 */
export const CricketAthleteRig: React.FC<CricketAthleteRigProps> = ({
  player,
  pose = 'auction_idle',
  teamCode = null,
  customFranchise = null,
  customJerseyKit = null,
  view = 'FRONT',
  isRankS = false,
  wearsHelmet = false,
  className = '',
}) => {
  const uid = useId().replace(/:/g, '');
  const baseKit = resolveAthleteKit(player, teamCode, customFranchise);
  const kit = applyJerseyKitConfigToResolvedKit(baseKit, customJerseyKit);
  const activeFont =
    JERSEY_FONTS.find((f) => f.id === customJerseyKit?.fontId) ?? JERSEY_FONTS[0];
  const profile = resolveCharacterProfile(player);
  const skinKey: PlayerSkinTone = profile.skinTone;
  const buildKey: PlayerBodyBuild = player.bodyBuild ?? 'athletic';
  const skin = SKIN_PALETTES[skinKey] ?? SKIN_PALETTES.medium_tan;
  const m = profile.metrics;
  const face = profile.face;
  const jerseyNumberLabel = profile.jerseyNumberLabel;
  const appearance = player.appearance;

  const showHelmet =
    view === 'FRONT' &&
    (kit.hasMandatoryHelmet ||
      wearsHelmet ||
      pose === 'bat_stance' ||
      pose === 'bat_drive' ||
      pose === 'bat_loft' ||
      pose === 'wk_crouch');

  const isBatting =
    pose === 'bat_stance' || pose === 'bat_drive' || pose === 'bat_loft';
  const isBowling = pose === 'bowl_runup' || pose === 'bowl_release';
  const isCrouch = pose === 'wk_crouch';
  const isSprint = pose === 'field_sprint';

  const hairStyleId = profile.hairStyle;
  const beardStyleId = profile.beardStyle;
  const specsStyleId = profile.specsStyle;
  const hasBeard = beardStyleId !== 'clean';
  const hairColor = profile.hairColor;
  const jawW = m.headHalfW * face.jawWidthRatio;
  const jawSq = face.jawSquareness;

  // Authentic ~7.5-head human landmark coordinates (total crown→cleat ~304px, head ~40.5px)
  const cx = 110;
  const crouchDrop = isCrouch ? 30 : pose === 'bat_drive' ? 8 : 0;
  const headY = 44 + crouchDrop;
  const neckTop = 64 + crouchDrop;
  const shoulderY = 82 + crouchDrop * 0.9;
  const pecY = 108 + crouchDrop * 0.88;
  const waistY = 158 + crouchDrop * 0.72;
  const hipY = 176 + crouchDrop * 0.68;
  const kneeY = 248 + crouchDrop * 0.3;
  const ankleY = 307;
  const soleY = 326;

  const sL = cx - m.shoulderHalf;
  const sR = cx + m.shoulderHalf;
  const cL = cx - m.chestHalf;
  const cR = cx + m.chestHalf;
  const wL = cx - m.waistHalf;
  const wR = cx + m.waistHalf;
  const hL = cx - m.hipHalf;
  const hR = cx + m.hipHalf;

  const armY = 132 + crouchDrop * 0.82;
  const lElbowX = sL - m.bicepR * 0.22;
  const rElbowX = sR + m.bicepR * 0.22;

  const rimColor = kit.isMemeKit
    ? '#F5D26A'
    : isRankS
      ? '#FBE497'
      : kit.secondary;

  // Dynamic leg stance offsets per pose
  const strideOffset = isSprint ? 13 : isBowling ? 10 : isBatting ? 7 : 0;
  const lKneeX = cx - m.hipHalf * 0.62 - (isCrouch ? 12 : strideOffset * 0.35);
  const rKneeX = cx + m.hipHalf * 0.62 + (isCrouch ? 12 : strideOffset * 0.35);
  const lFootX = cx - m.hipHalf * 0.68 - strideOffset * 0.75;
  const rFootX = cx + m.hipHalf * 0.68 + strideOffset * 0.75;

  const batRotate =
    pose === 'bat_loft' ? -38 : pose === 'bat_drive' ? -18 : 16;

  return (
    <svg
      data-testid="auction-player-character"
      data-rig="cricket-athlete-rig"
      data-pose={pose}
      data-kit-code={kit.isMemeKit ? 'MEME_LORDS' : kit.isWhiteKit ? 'WHITE' : kit.code}
      data-meme-kit={kit.isMemeKit ? 'true' : 'false'}
      data-tribute-kit={kit.isCustomTribute ? 'true' : 'false'}
      data-tribute-badge={kit.tributeBadge ?? ''}
      data-has-helmet={showHelmet ? 'true' : 'false'}
      data-helmet-color={kit.helmetShell}
      data-skin-tone={skinKey}
      data-body-build={buildKey}
      data-body-archetype={profile.archetype}
      data-cape-style={profile.cape.style}
      data-hair-style={hairStyleId}
      data-beard-style={beardStyleId}
      data-jersey-style={customJerseyKit?.styleId ?? 'default'}
      data-jersey-number={jerseyNumberLabel}
      viewBox="0 0 220 340"
      preserveAspectRatio="xMidYMax meet"
      role="img"
      aria-label={`${player.name} in ${
        kit.isMemeKit
          ? 'MEME LORDS black kit and helmet'
          : kit.isCustomTribute
            ? `${kit.customTeamName ?? kit.code} ${kit.tributeBadge ?? INDIAN_ARMY_NAVY_TRIBUTE_BADGE} tribute kit`
            : kit.isWhiteKit
              ? 'white cricket kit'
              : `${kit.code} kit`
      }`}
      className={`select-none overflow-visible drop-shadow-[0_4px_10px_rgba(0,0,0,0.48)] ${className}`}
    >
      <defs>
        {/* Multi-stop directional jersey shading (top-left overhead spotlight) */}
        <linearGradient id={`jrs-${uid}`} x1="12%" y1="4%" x2="88%" y2="96%">
          <stop offset="0%" stopColor={kit.primaryLight} />
          <stop offset="28%" stopColor={kit.primaryMid} />
          <stop offset="68%" stopColor={kit.primary} />
          <stop offset="100%" stopColor={kit.primaryDark} />
        </linearGradient>

        {/* Warm right-shoulder & torso rim light */}
        <linearGradient id={`rim-${uid}`} x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.18" />
          <stop offset="24%" stopColor="#FFFFFF" stopOpacity="0" />
          <stop offset="76%" stopColor={rimColor} stopOpacity="0" />
          <stop offset="100%" stopColor={rimColor} stopOpacity={kit.isMemeKit ? '0.42' : '0.32'} />
        </linearGradient>

        {/* Chest radial highlight modeling pectoral volume */}
        <radialGradient id={`pec-${uid}`} cx="38%" cy="28%" r="58%">
          <stop offset="0%" stopColor="#FFFFFF" stopOpacity={kit.isMemeKit ? '0.16' : '0.22'} />
          <stop offset="55%" stopColor="#FFFFFF" stopOpacity="0" />
          <stop offset="100%" stopColor="#000000" stopOpacity="0.28" />
        </radialGradient>

        {/* Trouser cylindrical volume gradient (left & right legs) */}
        <linearGradient id={`trL-${uid}`} x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" stopColor={kit.trouserDark} />
          <stop offset="32%" stopColor={kit.trouserLight} />
          <stop offset="70%" stopColor={kit.trouser} />
          <stop offset="100%" stopColor={kit.trouserDark} />
        </linearGradient>
        <linearGradient id={`trR-${uid}`} x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" stopColor={kit.trouserDark} />
          <stop offset="38%" stopColor={kit.trouser} />
          <stop offset="72%" stopColor={kit.trouserLight} />
          <stop offset="100%" stopColor={kit.trouserDark} />
        </linearGradient>

        {/* Sculpted side stripe metallic accent */}
        <linearGradient id={`str-${uid}`} x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor={kit.secondary} />
          <stop offset="50%" stopColor={kit.isMemeKit ? '#FBE497' : kit.secondary} />
          <stop offset="100%" stopColor={kit.trim} />
        </linearGradient>

        {/* Realistic skin radial face gradient */}
        <radialGradient id={`face-${uid}`} cx="36%" cy="32%" r="65%">
          <stop offset="0%" stopColor={skin.highlight} />
          <stop offset="34%" stopColor={skin.lit} />
          <stop offset="68%" stopColor={skin.mid} />
          <stop offset="100%" stopColor={skin.shadow} />
        </radialGradient>

        {/* Subsurface scattering warm hemoglobin bloom under floodlights */}
        <radialGradient id={`sss-${uid}`} cx="30%" cy="54%" r="58%">
          <stop offset="0%" stopColor="#DC6C5C" stopOpacity="0.22" />
          <stop offset="55%" stopColor="#DC6C5C" stopOpacity="0.06" />
          <stop offset="100%" stopColor="#DC6C5C" stopOpacity="0" />
        </radialGradient>

        {/* Cylindrical muscular forearm & bicep shading */}
        <linearGradient id={`arm-${uid}`} x1="10%" y1="0%" x2="90%" y2="100%">
          <stop offset="0%" stopColor={skin.highlight} />
          <stop offset="28%" stopColor={skin.lit} />
          <stop offset="66%" stopColor={skin.mid} />
          <stop offset="100%" stopColor={skin.shadow} />
        </linearGradient>

        {/* Sleek Matte-Black / Franchise Helmet Dome Gradient */}
        <radialGradient id={`helm-${uid}`} cx="32%" cy="24%" r="72%">
          <stop offset="0%" stopColor={kit.helmetLight} />
          <stop offset="34%" stopColor={kit.helmetShell} />
          <stop offset="82%" stopColor={kit.isMemeKit ? '#0A0C10' : kit.helmetVisor} />
          <stop offset="100%" stopColor="#040507" />
        </radialGradient>

        {/* Metallic steel helmet grille gradient */}
        <linearGradient id={`grl-${uid}`} x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" stopColor="#6B7280" />
          <stop offset="48%" stopColor="#E5E7EB" />
          <stop offset="100%" stopColor="#6B7280" />
        </linearGradient>

        {/* Boot upper volume shading */}
        <linearGradient id={`shoe-${uid}`} x1="18%" y1="0%" x2="82%" y2="100%">
          <stop offset="0%" stopColor={kit.shoeHighlight} />
          <stop offset="48%" stopColor={kit.shoeBody} />
          <stop offset="100%" stopColor={kit.isMemeKit ? '#050608' : '#94A3B8'} />
        </linearGradient>

        {/* Willow bat face shading */}
        <linearGradient id={`bat-${uid}`} x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" stopColor="#B88B51" />
          <stop offset="46%" stopColor="#F8E2B9" />
          <stop offset="56%" stopColor="#E7C48B" />
          <stop offset="100%" stopColor="#9B6E38" />
        </linearGradient>

        {/* Obsidian Venom Emerald-to-Electric-Jade chevron gradient */}
        <linearGradient id={`venom-${uid}`} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#047857" />
          <stop offset="52%" stopColor="#10B981" />
          <stop offset="100%" stopColor="#047857" />
        </linearGradient>

        {/* Floodlight micro-mesh sheen for athletic finishes */}
        <linearGradient id={`sheen-${uid}`} x1="15%" y1="0%" x2="85%" y2="100%">
          <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.16" />
          <stop offset="35%" stopColor="#10B981" stopOpacity="0.06" />
          <stop offset="70%" stopColor="#FFFFFF" stopOpacity="0" />
          <stop offset="100%" stopColor="#D4AF37" stopOpacity="0.08" />
        </linearGradient>
      </defs>

      {/* ==================== GROUNDED CONTACT SHADOW ==================== */}
      <ellipse
        cx={cx + 2}
        cy={soleY + 2}
        rx={m.hipHalf + 30}
        ry={7.5}
        fill="rgba(0,0,0,0.68)"
      />
      <ellipse
        cx={cx}
        cy={soleY + 1}
        rx={m.hipHalf + 20}
        ry={4.2}
        fill="rgba(0,0,0,0.48)"
      />

      {/* Soft Aura Backdrop behind S-Rank / Meme Lords shoulders */}
      {(isRankS || kit.isMemeKit || profile.cape.style !== 'none') && (
        <ellipse
          cx={cx}
          cy={138 + crouchDrop * 0.6}
          rx={m.shoulderHalf + 24}
          ry={98}
          fill={
            kit.isMemeKit
              ? '#F5D26A'
              : profile.cape.style !== 'none'
                ? profile.cape.trimHex
                : rimColor
          }
          opacity={kit.isMemeKit ? 0.08 : 0.075}
        />
      )}

      {/* ==================== SIGNATURE MARQUEE CAPE (BEHIND TORSO & LEGS) ==================== */}
      {profile.cape.style !== 'none' && (
        <g data-testid="athlete-signature-cape" data-cape-source={profile.cape.source}>
          <path
            d={`M ${cx - m.shoulderHalf * 0.92} ${shoulderY + 2}
                Q ${cx - m.shoulderHalf - 16} ${shoulderY + 95 * profile.cape.lengthRatio},
                  ${cx - m.shoulderHalf - 22} ${shoulderY + 188 * profile.cape.lengthRatio}
                Q ${cx} ${shoulderY + 198 * profile.cape.lengthRatio},
                  ${cx + m.shoulderHalf + 22} ${shoulderY + 188 * profile.cape.lengthRatio}
                Q ${cx + m.shoulderHalf + 16} ${shoulderY + 95 * profile.cape.lengthRatio},
                  ${cx + m.shoulderHalf * 0.92} ${shoulderY + 2} Z`}
            fill={profile.cape.primaryHex}
            stroke={profile.cape.trimHex}
            strokeWidth="2.8"
            strokeLinejoin="round"
          />
          <path
            d={`M ${cx - m.shoulderHalf * 0.72} ${shoulderY + 8}
                Q ${cx - m.shoulderHalf - 10} ${shoulderY + 92 * profile.cape.lengthRatio},
                  ${cx - m.shoulderHalf - 14} ${shoulderY + 182 * profile.cape.lengthRatio}`}
            fill="none"
            stroke="#FFFFFF"
            strokeOpacity="0.14"
            strokeWidth="3.5"
            strokeLinecap="round"
          />
        </g>
      )}

      {/* Back layer for Long Hair silhouette */}
      {!showHelmet && hairStyleId === 'long_hair' && (
        <rect
          x={cx - m.headHalfW - 4.5}
          y={headY - 8}
          width={(m.headHalfW + 4.5) * 2}
          height="50"
          rx="10"
          fill={hairColor}
        />
      )}

      {/* ==================== ATHLETIC LEGS & TROUSERS ==================== */}
      <g>
        {/* Left Leg */}
        <path
          d={`M ${hL + 1} ${hipY - 3}
              L ${cx - 2} ${hipY + 11}
              L ${cx - 6} ${kneeY}
              L ${lFootX + m.calfHalf * 0.92} ${ankleY}
              L ${lFootX - m.calfHalf * 1.15} ${ankleY}
              L ${lKneeX - m.thighHalf * 0.85} ${kneeY}
              Z`}
          fill={`url(#trL-${uid})`}
          stroke={rimColor}
          strokeOpacity={kit.isMemeKit ? '0.28' : '0.16'}
          strokeWidth="0.7"
        />
        {/* Right Leg */}
        <path
          d={`M ${cx + 2} ${hipY + 11}
              L ${hR - 1} ${hipY - 3}
              L ${rKneeX + m.thighHalf * 0.85} ${kneeY}
              L ${rFootX + m.calfHalf * 1.15} ${ankleY}
              L ${rFootX - m.calfHalf * 0.92} ${ankleY}
              L ${cx + 6} ${kneeY}
              Z`}
          fill={`url(#trR-${uid})`}
          stroke={rimColor}
          strokeOpacity={kit.isMemeKit ? '0.28' : '0.16'}
          strokeWidth="0.7"
        />

        {/* Side Team Stripes */}
        <path
          d={`M ${hL + 3} ${hipY + 4} L ${lKneeX - m.thighHalf * 0.65} ${kneeY} L ${lFootX - m.calfHalf * 0.95} ${ankleY - 5}`}
          fill="none"
          stroke={`url(#str-${uid})`}
          strokeWidth={kit.isMemeKit ? '2.4' : '3.0'}
          strokeLinecap="round"
        />
        <path
          d={`M ${hR - 3} ${hipY + 4} L ${rKneeX + m.thighHalf * 0.65} ${kneeY} L ${rFootX + m.calfHalf * 0.95} ${ankleY - 5}`}
          fill="none"
          stroke={`url(#str-${uid})`}
          strokeWidth={kit.isMemeKit ? '2.4' : '3.0'}
          strokeLinecap="round"
        />

        {/* Realistic Fabric Knee & Inner-Thigh Crease Shadows */}
        <path
          d={`M ${lKneeX - m.thighHalf * 0.55} ${kneeY - 3} Q ${lKneeX} ${kneeY + 3} ${cx - 10} ${kneeY - 2}`}
          fill="none"
          stroke="rgba(0,0,0,0.34)"
          strokeWidth="1.6"
          strokeLinecap="round"
        />
        <path
          d={`M ${lKneeX - m.thighHalf * 0.45} ${kneeY + 3} Q ${lKneeX + 2} ${kneeY + 7} ${cx - 11} ${kneeY + 2}`}
          fill="none"
          stroke="rgba(255,255,255,0.12)"
          strokeWidth="1.2"
          strokeLinecap="round"
        />
        <path
          d={`M ${cx + 10} ${kneeY - 2} Q ${rKneeX} ${kneeY + 3} ${rKneeX + m.thighHalf * 0.55} ${kneeY - 3}`}
          fill="none"
          stroke="rgba(0,0,0,0.34)"
          strokeWidth="1.6"
          strokeLinecap="round"
        />
        <path
          d={`M ${cx + 11} ${kneeY + 2} Q ${rKneeX - 2} ${kneeY + 7} ${rKneeX + m.thighHalf * 0.45} ${kneeY + 3}`}
          fill="none"
          stroke="rgba(255,255,255,0.12)"
          strokeWidth="1.2"
          strokeLinecap="round"
        />

        {/* Protective Batting / Wicketkeeper Leg Pads */}
        {(isBatting || isCrouch) && (
          <g>
            {[
              { kx: lKneeX, fx: lFootX, side: -1 },
              { kx: rKneeX, fx: rFootX, side: 1 },
            ].map((leg, i) => (
              <g key={i}>
                <path
                  d={`M ${leg.kx - 13} ${kneeY - 14}
                      Q ${leg.kx} ${kneeY - 21} ${leg.kx + 13} ${kneeY - 14}
                      L ${leg.fx + 11} ${ankleY - 1}
                      Q ${leg.fx} ${ankleY + 3} ${leg.fx - 11} ${ankleY - 1} Z`}
                  fill={kit.padColor}
                  stroke={kit.padTrim}
                  strokeWidth="1.2"
                />
                {/* Sculpted Knee Rolls */}
                <path
                  d={`M ${leg.kx - 11} ${kneeY - 2} Q ${leg.kx} ${kneeY + 2} ${leg.kx + 11} ${kneeY - 2}
                      M ${leg.kx - 11} ${kneeY + 9} Q ${leg.kx} ${kneeY + 13} ${leg.kx + 11} ${kneeY + 9}`}
                  fill="none"
                  stroke="rgba(255,255,255,0.22)"
                  strokeWidth="1.3"
                />
                <path
                  d={`M ${leg.kx - 11} ${kneeY + 3} L ${leg.kx + 11} ${kneeY + 3}`}
                  stroke="rgba(0,0,0,0.32)"
                  strokeWidth="1.1"
                />
              </g>
            ))}
          </g>
        )}

        {/* Trouser Cuffs */}
        <rect
          x={lFootX - m.calfHalf * 1.15}
          y={ankleY - 4}
          width={m.calfHalf * 2.1}
          height={6}
          rx={2}
          fill={kit.trouserDark}
        />
        <rect
          x={rFootX - m.calfHalf * 0.95}
          y={ankleY - 4}
          width={m.calfHalf * 2.1}
          height={6}
          rx={2}
          fill={kit.trouserDark}
        />
      </g>

      {/* ==================== GROUNDED SPIKED CRICKET BOOTS ==================== */}
      <g>
        {[
          { tx: lFootX - 3, flip: 1 },
          { tx: rFootX + 3, flip: -1 },
        ].map((boot, idx) => (
          <g
            key={idx}
            transform={`translate(${boot.tx}, ${ankleY - 1}) scale(${boot.flip}, 1)`}
          >
            <rect x="-8" y="0" width="16" height="4.5" fill="#181C24" rx="1" />
            <path
              d="M -6 3.5 L 11 3.5 L 14 11 C 14 15.5 6 17.5 -10 18 L -22 18 C -27 17.5 -28 13.5 -24 10 L -11 6 Z"
              fill={`url(#shoe-${uid})`}
              stroke={kit.isMemeKit ? '#3A414E' : '#8594A8'}
              strokeWidth="0.85"
            />
            <path
              d="M -18 14 Q -4 11 9 12"
              fill="none"
              stroke={kit.shoeAccent}
              strokeWidth="2.4"
              strokeLinecap="round"
            />
            <path
              d="M -13 8 L -8 10 M -9 6.5 L -4 8.5"
              stroke={kit.isMemeKit ? '#D4AF37' : '#334155'}
              strokeWidth="1.1"
              strokeLinecap="round"
            />
            <path d="M -27 17 L 14 17 L 13 20 L -26 20 Z" fill={kit.shoeSole} />
            {/* Metallic Cleat Spikes */}
            <path
              d="M -23 20 L -21 22.3 L -19 20 M -15 20 L -13 22.3 L -11 20 M -7 20 L -5 22.3 L -3 20 M 3 20 L 5 22.3 L 7 20 M 9 20 L 10.5 22.3 L 12 20"
              fill={kit.isMemeKit ? '#D4AF37' : '#94A3B8'}
            />
          </g>
        ))}
      </g>

      {/* ==================== SCULPTED NECK, TORSO & JERSEY ==================== */}
      <g>
        {/* Neck with Collarbone Trapezoid & Chin Shadow */}
        <path
          d={`M ${cx - m.neckHalf} ${neckTop - 2}
              L ${cx + m.neckHalf} ${neckTop - 2}
              L ${cx + m.neckHalf + 5.5} ${shoulderY + 2}
              L ${cx - m.neckHalf - 5.5} ${shoulderY + 2} Z`}
          fill={`url(#arm-${uid})`}
        />
        {/* Chin Cast Shadow & Sternocleidomastoid Muscle Contours */}
        <ellipse
          cx={cx}
          cy={neckTop + 4}
          rx={m.neckHalf * 0.92}
          ry={4.5}
          fill={skin.deep}
          opacity="0.48"
        />
        <path
          d={`M ${cx - m.neckHalf * 0.6} ${neckTop + 5} L ${cx - 2.5} ${shoulderY - 1}
              M ${cx + m.neckHalf * 0.6} ${neckTop + 5} L ${cx + 2.5} ${shoulderY - 1}`}
          stroke={skin.shadow}
          strokeWidth="1.2"
          strokeOpacity="0.45"
          strokeLinecap="round"
        />
        {/* Subtle Collarbone Hollow Highlight */}
        <path
          d={`M ${cx - m.neckHalf - 1} ${shoulderY - 1} Q ${cx} ${shoulderY + 3.5} ${cx + m.neckHalf + 1} ${shoulderY - 1}`}
          fill="none"
          stroke={skin.highlight}
          strokeWidth="1.1"
          strokeOpacity="0.38"
        />

        {/* Athletic Torso Silhouette (7.5-head V-taper) */}
        <path
          d={`M ${cx - m.neckHalf - 4} ${shoulderY - 8}
              Q ${cx - m.shoulderHalf * 0.56} ${shoulderY - 4} ${sL} ${shoulderY + 6}
              Q ${cL - 2} ${pecY} ${wL} ${waistY}
              L ${hL} ${hipY}
              Q ${cx} ${hipY + 7} ${hR} ${hipY}
              L ${wR} ${waistY}
              Q ${cR + 2} ${pecY} ${sR} ${shoulderY + 6}
              Q ${cx + m.shoulderHalf * 0.56} ${shoulderY - 4} ${cx + m.neckHalf + 4} ${shoulderY - 8}
              Q ${cx} ${shoulderY + 13} ${cx - m.neckHalf - 4} ${shoulderY - 8} Z`}
          fill={`url(#jrs-${uid})`}
          stroke={rimColor}
          strokeOpacity={kit.isMemeKit ? '0.52' : '0.32'}
          strokeWidth="0.95"
        />

        {/* Volumetric Pectoral & Rim Overlays */}
        <path
          d={`M ${cx - m.neckHalf - 4} ${shoulderY - 8}
              Q ${cx - m.shoulderHalf * 0.56} ${shoulderY - 4} ${sL} ${shoulderY + 6}
              Q ${cL - 2} ${pecY} ${wL} ${waistY}
              L ${hL} ${hipY}
              Q ${cx} ${hipY + 7} ${hR} ${hipY}
              L ${wR} ${waistY}
              Q ${cR + 2} ${pecY} ${sR} ${shoulderY + 6}
              Q ${cx + m.shoulderHalf * 0.56} ${shoulderY - 4} ${cx + m.neckHalf + 4} ${shoulderY - 8}
              Q ${cx} ${shoulderY + 13} ${cx - m.neckHalf - 4} ${shoulderY - 8} Z`}
          fill={`url(#pec-${uid})`}
        />
        <path
          d={`M ${cx - m.neckHalf - 4} ${shoulderY - 8}
              Q ${cx - m.shoulderHalf * 0.56} ${shoulderY - 4} ${sL} ${shoulderY + 6}
              Q ${cL - 2} ${pecY} ${wL} ${waistY}
              L ${hL} ${hipY}
              Q ${cx} ${hipY + 7} ${hR} ${hipY}
              L ${wR} ${waistY}
              Q ${cR + 2} ${pecY} ${sR} ${shoulderY + 6}
              Q ${cx + m.shoulderHalf * 0.56} ${shoulderY - 4} ${cx + m.neckHalf + 4} ${shoulderY - 8}
              Q ${cx} ${shoulderY + 13} ${cx - m.neckHalf - 4} ${shoulderY - 8} Z`}
          fill={`url(#rim-${uid})`}
        />

        {/* Side Athletic Contour Panels */}
        <path
          d={`M ${sL + 3} ${shoulderY + 12} L ${wL + 8} ${waistY - 2} L ${wL} ${waistY} L ${sL + 1} ${shoulderY + 8} Z`}
          fill={kit.isMemeKit ? '#1E232D' : `url(#str-${uid})`}
          opacity="0.92"
        />
        <path
          d={`M ${sR - 3} ${shoulderY + 12} L ${wR - 8} ${waistY - 2} L ${wR} ${waistY} L ${sR - 1} ${shoulderY + 8} Z`}
          fill={kit.isMemeKit ? '#1E232D' : `url(#str-${uid})`}
          opacity="0.92"
        />

        {/* Subtle Sculpted Jersey Folds & Chest Piping (front chevron skipped on BACK) */}
        {view !== 'BACK' && (
          <path
            d={`M ${sL + 9} ${pecY + 5} L ${cx} ${pecY + 18} L ${sR - 9} ${pecY + 5}`}
            fill="none"
            stroke={`url(#str-${uid})`}
            strokeWidth={kit.isMemeKit ? '1.8' : kit.isWhiteKit ? '1.5' : '2.3'}
            strokeOpacity={kit.isWhiteKit ? '0.62' : '0.88'}
          />
        )}
        <path
          d={`M ${wL + 6} ${waistY - 12} Q ${cx - 8} ${waistY - 8} ${cx - 4} ${hipY - 8}
              M ${wR - 6} ${waistY - 12} Q ${cx + 8} ${waistY - 8} ${cx + 4} ${hipY - 8}`}
          fill="none"
          stroke="rgba(0,0,0,0.28)"
          strokeWidth="1.2"
          strokeLinecap="round"
        />

        {/* Crisp Collar (High Crew Arc on BACK, V-Neck on FRONT) */}
        {view === 'BACK' ? (
          <path
            d={`M ${cx - m.neckHalf - 4.5} ${shoulderY - 8}
                Q ${cx} ${shoulderY - 1} ${cx + m.neckHalf + 4.5} ${shoulderY - 8}
                L ${cx + m.neckHalf + 1.5} ${shoulderY - 12}
                Q ${cx} ${shoulderY - 7} ${cx - m.neckHalf - 1.5} ${shoulderY - 12} Z`}
            fill={kit.collar}
            stroke={kit.isMemeKit ? '#F5D26A' : 'rgba(255,255,255,0.22)'}
            strokeWidth={kit.isMemeKit ? '0.65' : '0.4'}
          />
        ) : (
          <path
            d={`M ${cx - m.neckHalf - 4.5} ${shoulderY - 8}
                L ${cx} ${shoulderY + 13}
                L ${cx + m.neckHalf + 4.5} ${shoulderY - 8}
                L ${cx + m.neckHalf} ${shoulderY - 12}
                L ${cx} ${shoulderY + 6}
                L ${cx - m.neckHalf} ${shoulderY - 12} Z`}
            fill={kit.collar}
            stroke={kit.isMemeKit ? '#F5D26A' : kit.trim === '#D4AF37' ? '#D4AF37' : 'rgba(255,255,255,0.22)'}
            strokeWidth={kit.isMemeKit || kit.trim === '#D4AF37' ? '0.9' : '0.4'}
          />
        )}

        {/* v1.3.00+ Career Dynasty Jersey Studio Pattern Overlays (15 distinct styles) */}
        {customJerseyKit && customJerseyKit.styleId !== 'classic_collar' && (
          <g opacity="0.92">
            {customJerseyKit.styleId === 'pinstripe' && (
              <g stroke={customJerseyKit.secondaryHex} strokeWidth="0.9" opacity="0.58">
                {[-22, -14, -6, 2, 10, 18, 26].map((dx) => (
                  <line key={dx} x1={cx + dx} y1={shoulderY + 2} x2={cx + dx} y2={hipY - 2} />
                ))}
              </g>
            )}
            {customJerseyKit.styleId === 'diagonal_sash' && (
              <polygon points={`${sL + 4},${shoulderY + 8} ${sL + 20},${shoulderY + 2} ${hR - 2},${hipY - 6} ${hR - 18},${hipY - 2}`} fill={customJerseyKit.secondaryHex} opacity="0.56" />
            )}
            {customJerseyKit.styleId === 'color_block_split' && (
              <rect x={cx} y={shoulderY - 4} width={m.shoulderHalf + 4} height={hipY - shoulderY + 6} fill={customJerseyKit.secondaryHex} opacity="0.38" />
            )}
            {customJerseyKit.styleId === 'solar_gradient' && (
              <g>
                <rect x={sL} y={pecY} width={m.shoulderHalf * 2} height={hipY - pecY} fill={customJerseyKit.accentHex} opacity="0.22" />
                <rect x={sL} y={waistY - 12} width={m.shoulderHalf * 2} height={hipY - waistY + 12} fill={customJerseyKit.secondaryHex} opacity="0.26" />
              </g>
            )}
            {customJerseyKit.styleId === 'apex_chevron' && (
              <g fill="none" strokeLinecap="round" strokeLinejoin="round">
                <path
                  d={`M ${sL + 6} ${pecY + 4} L ${cx} ${pecY + 20} L ${sR - 6} ${pecY + 4}`}
                  stroke={customJerseyKit.paletteId === 'obsidian_venom' ? `url(#venom-${uid})` : customJerseyKit.secondaryHex}
                  strokeWidth="3.8"
                  opacity="0.92"
                />
                <path
                  d={`M ${sL + 8} ${pecY + 18} L ${cx} ${pecY + 34} L ${sR - 8} ${pecY + 18}`}
                  stroke={customJerseyKit.paletteId === 'obsidian_venom' ? '#10B981' : customJerseyKit.secondaryHex}
                  strokeWidth="2.8"
                  opacity="0.82"
                />
                <path
                  d={`M ${sL + 10} ${pecY + 32} L ${cx} ${pecY + 48} L ${sR - 10} ${pecY + 32}`}
                  stroke={customJerseyKit.paletteId === 'obsidian_venom' ? '#047857' : customJerseyKit.secondaryHex}
                  strokeWidth="2.2"
                  opacity="0.72"
                />
                {customJerseyKit.paletteId === 'obsidian_venom' && (
                  <path
                    d={`M ${sL + 6} ${pecY + 4} L ${cx} ${pecY + 20} L ${sR - 6} ${pecY + 4}`}
                    stroke="#D4AF37"
                    strokeWidth="0.75"
                    opacity="0.85"
                  />
                )}
              </g>
            )}
            {customJerseyKit.styleId === 'hex_mesh' && (
              <g fill="none" stroke={customJerseyKit.accentHex} strokeWidth="0.9" opacity="0.46">
                {[-18, 0, 18].map((dx) => (
                  <polygon
                    key={`hex1-${dx}`}
                    points={`${cx + dx},${pecY + 8} ${cx + dx + 8},${pecY + 13} ${cx + dx + 8},${pecY + 22} ${cx + dx},${pecY + 27} ${cx + dx - 8},${pecY + 22} ${cx + dx - 8},${pecY + 13}`}
                  />
                ))}
                {[-9, 9].map((dx) => (
                  <polygon
                    key={`hex2-${dx}`}
                    points={`${cx + dx},${pecY + 24} ${cx + dx + 8},${pecY + 29} ${cx + dx + 8},${pecY + 38} ${cx + dx},${pecY + 43} ${cx + dx - 8},${pecY + 38} ${cx + dx - 8},${pecY + 29}`}
                  />
                ))}
              </g>
            )}
            {customJerseyKit.styleId === 'asymmetric_blaze' && (
              <g>
                <polygon points={`${sR - 16},${shoulderY + 2} ${sR + 2},${shoulderY + 12} ${hR - 4},${hipY - 4} ${cx + 4},${waistY + 10}`} fill={customJerseyKit.secondaryHex} opacity="0.58" />
                <path d={`M ${sR - 20} ${shoulderY + 8} L ${cx - 2} ${waistY + 14}`} stroke={customJerseyKit.accentHex} strokeWidth="2" opacity="0.8" />
              </g>
            )}
            {customJerseyKit.styleId === 'tribal_armor' && (
              <g fill={customJerseyKit.secondaryHex} opacity="0.42">
                <polygon points={`${sL + 4},${shoulderY + 12} ${cx},${pecY + 12} ${sR - 4},${shoulderY + 12} ${cx},${pecY + 22}`} />
                <polygon points={`${sL + 9},${pecY + 16} ${cx},${waistY + 2} ${sR - 9},${pecY + 16} ${cx},${waistY + 10}`} />
              </g>
            )}
            {customJerseyKit.styleId === 'horizon_sunrise' && (
              <g>
                <rect x={sL + 2} y={waistY - 12} width={m.shoulderHalf * 2 - 4} height="5" fill="#F5B041" opacity="0.92" />
                <rect x={sL + 4} y={waistY - 5} width={m.shoulderHalf * 2 - 8} height="3" fill="#D9822B" opacity="0.82" />
                <path d={`M ${cx - 20} ${waistY - 12} A 20 14 0 0 1 ${cx + 20} ${waistY - 12}`} fill="#F5B041" opacity="0.45" />
              </g>
            )}
            {customJerseyKit.styleId === 'dragon' && (
              <g data-jersey-pattern="dragon">
                <path
                  d={`M ${sL + 6} ${hipY - 6} C ${sL + 18} ${waistY - 4}, ${cx - 16} ${pecY + 18}, ${cx + 8} ${pecY + 8} C ${sR - 14} ${pecY - 2}, ${sR - 8} ${shoulderY + 14}, ${cx + 2} ${shoulderY + 8}`}
                  fill="none"
                  stroke="#E85D3F"
                  strokeWidth="4.2"
                  strokeLinecap="round"
                  opacity="0.72"
                />
                <path
                  d={`M ${sL + 10} ${hipY - 8} C ${sL + 20} ${waistY - 2}, ${cx - 12} ${pecY + 20}, ${cx + 10} ${pecY + 10}`}
                  fill="none"
                  stroke="#F5B041"
                  strokeWidth="1.6"
                  strokeDasharray="4 3"
                  opacity="0.9"
                />
                <polygon
                  points={`${cx - 2},${shoulderY + 6} ${cx + 11},${shoulderY + 4} ${cx + 6},${shoulderY + 15}`}
                  fill="#F5B041"
                  opacity="0.88"
                />
              </g>
            )}
            {customJerseyKit.styleId === 'elemental_ember' && (
              <g fill="none" stroke="#E85D3F" strokeWidth="2.4" opacity="0.82">
                <path d={`M ${cx - 24} ${hipY - 4} Q ${cx - 8} ${waistY - 16} ${cx - 2} ${pecY + 18}`} />
                <path d={`M ${cx + 24} ${hipY - 4} Q ${cx + 8} ${waistY - 16} ${cx + 2} ${pecY + 18}`} />
              </g>
            )}
            {customJerseyKit.styleId === 'storm_vortex' && (
              <ellipse cx={cx} cy={pecY + 24} rx="22" ry="14" fill="none" stroke="#8B5CF6" strokeWidth="3.2" strokeDasharray="8 4" opacity="0.8" />
            )}
            {customJerseyKit.styleId === 'champion_gold_trim' && (
              <g fill="none" stroke="#F5B041" strokeWidth="2.4" opacity="0.92">
                <line x1={sL + 5} y1={shoulderY + 6} x2={hL + 4} y2={hipY - 4} />
                <line x1={sR - 5} y1={shoulderY + 6} x2={hR - 4} y2={hipY - 4} />
                <path d={`M ${cx - 18} ${pecY + 12} Q ${cx} ${pecY + 22} ${cx + 18} ${pecY + 12}`} strokeWidth="1.8" />
              </g>
            )}
            {customJerseyKit.styleId === 'dynasty_legend' && (
              <g>
                <path d={`M ${sL + 4} ${shoulderY + 8} L ${cx} ${waistY + 12} L ${sR - 4} ${shoulderY + 8}`} fill="none" stroke="#F5B041" strokeWidth="3" opacity="0.92" />
                <polygon points={`${cx - 10},${shoulderY + 16} ${cx},${shoulderY + 8} ${cx + 10},${shoulderY + 16}`} fill="#F5B041" />
              </g>
            )}
          </g>
        )}

        {/* 7 Material Finish Overlays */}
        {customJerseyKit?.materialId === 'micro_perforated' && (
          <g>
            <rect x={sL} y={shoulderY - 2} width={m.shoulderHalf * 2} height={hipY - shoulderY} fill={`url(#sheen-${uid})`} opacity="0.7" />
            <g fill="#FFFFFF" opacity="0.16">
              {[-22, -13, -4, 5, 14, 23].map((dx) =>
                [0, 11, 22, 33].map((dy) => (
                  <circle key={`perf-${dx}-${dy}`} cx={cx + dx} cy={pecY + 6 + dy} r="0.75" />
                )),
              )}
            </g>
          </g>
        )}
        {customJerseyKit?.materialId === 'satin_sheen' && (
          <path d={`M ${sL + 4} ${shoulderY + 6} L ${cx - 4} ${hipY - 6} L ${cx + 8} ${hipY - 6} L ${sL + 24} ${shoulderY + 2} Z`} fill="#FFFFFF" opacity="0.18" />
        )}
        {customJerseyKit?.materialId === 'jacquard_weave' && (
          <g fill="none" stroke="#FFFFFF" strokeWidth="0.7" opacity="0.14">
            <path d={`M ${cx - 22} ${pecY + 8} L ${cx} ${pecY + 26} L ${cx + 22} ${pecY + 8}`} />
            <path d={`M ${cx - 22} ${pecY + 26} L ${cx} ${pecY + 44} L ${cx + 22} ${pecY + 26}`} />
          </g>
        )}
        {customJerseyKit?.materialId === 'ribbed' && (
          <g stroke="#FFFFFF" strokeWidth="0.65" opacity="0.12">
            {[-24, -18, -12, -6, 0, 6, 12, 18, 24].map((dx) => (
              <line key={`rib-${dx}`} x1={cx + dx} y1={shoulderY + 4} x2={cx + dx} y2={hipY - 4} />
            ))}
          </g>
        )}
        {customJerseyKit?.materialId === 'carbon_weave' && (
          <g stroke="#F8F6F0" strokeWidth="0.7" opacity="0.12">
            {[-20, -8, 4, 16].map((dx) => (
              <line key={`cw1-${dx}`} x1={cx + dx} y1={shoulderY + 4} x2={cx + dx + 18} y2={hipY - 4} />
            ))}
            {[-8, 4, 16, 28].map((dx) => (
              <line key={`cw2-${dx}`} x1={cx + dx} y1={shoulderY + 4} x2={cx + dx - 18} y2={hipY - 4} />
            ))}
          </g>
        )}
        {customJerseyKit?.materialId === 'metallic_gold_foil' && (
          <path d={`M ${sL + 4} ${shoulderY + 6} L ${cx + 12} ${hipY - 6} L ${cx + 26} ${hipY - 6} L ${sL + 22} ${shoulderY + 2} Z`} fill="#F5B041" opacity="0.28" />
        )}

        {/* Sleeve Trim / Collar Style Overrides */}
        {customJerseyKit && customJerseyKit.collarId !== 'crew_neck' && (
          <rect
            x={cx - m.neckHalf - 4}
            y={shoulderY - 10}
            width={(m.neckHalf + 4) * 2}
            height={customJerseyKit.collarId === 'folded_polo' ? 10 : 6}
            rx={customJerseyKit.collarId === 'mandarin_band' ? 3 : 1}
            fill={customJerseyKit.accentHex}
            stroke={customJerseyKit.prestigeGoldFoil ? '#F5B041' : 'rgba(255,255,255,0.22)'}
            strokeWidth="0.7"
          />
        )}

        {/* Cape Shoulder Clasps & Signature Gold Chain (Front View) */}
        {view !== 'BACK' && (
          <>
            {profile.cape.style !== 'none' && (
              <g data-testid="athlete-cape-clasps">
                <circle cx={cx - m.shoulderHalf * 0.56} cy={shoulderY + 4} r="3.4" fill={profile.cape.claspHex} stroke="#0B0B0D" strokeWidth="0.6" />
                <circle cx={cx + m.shoulderHalf * 0.56} cy={shoulderY + 4} r="3.4" fill={profile.cape.claspHex} stroke="#0B0B0D" strokeWidth="0.6" />
              </g>
            )}
            {profile.hasGoldChain && (
              <g data-testid="athlete-gold-chain">
                <path
                  d={`M ${cx - m.neckHalf - 1} ${shoulderY - 5} Q ${cx} ${shoulderY + 20} ${cx + m.neckHalf + 1} ${shoulderY - 5}`}
                  fill="none"
                  stroke="#F5B041"
                  strokeWidth="1.8"
                  strokeLinecap="round"
                />
                <circle cx={cx} cy={shoulderY + 9.5} r="2.2" fill="#FBE497" stroke="#92400E" strokeWidth="0.4" />
              </g>
            )}
          </>
        )}

        {/* Chest Wordmark (FRONT) or Custom Name & Jersey Number (BACK) */}
        {view === 'BACK' ? (
          <g data-testid="jersey-back-view" style={{ filter: 'drop-shadow(0 1px 2px rgba(0,0,0,0.9))' }}>
            <text
              x={cx}
              y={pecY - 8}
              textAnchor="middle"
              fontFamily={activeFont.cssFamily}
              fontStyle={activeFont.italic ? 'italic' : 'normal'}
              fontWeight="800"
              fontSize="7.8"
              letterSpacing={activeFont.letterSpacing}
              fill={customJerseyKit?.prestigeGoldFoil ? '#F5B041' : '#FFFFFF'}
              stroke="#0B0B0D"
              strokeWidth="0.35"
            >
              {(player.appearance?.nickname || player.name.split(' ').pop() || player.name).toUpperCase().slice(0, 12)}
            </text>
            <text
              x={cx}
              y={pecY + 31}
              textAnchor="middle"
              fontFamily={activeFont.cssFamily}
              fontStyle={activeFont.italic ? 'italic' : 'normal'}
              fontWeight="900"
              fontSize="33"
              letterSpacing="0.02em"
              fill={customJerseyKit?.prestigeGoldFoil ? '#F5B041' : kit.chestText}
              stroke={customJerseyKit?.prestigeGoldFoil ? '#D9822B' : '#0B0B0D'}
              strokeWidth={customJerseyKit?.prestigeGoldFoil ? '1.3' : '1.0'}
            >
              {jerseyNumberLabel}
            </text>
          </g>
        ) : kit.isCustomTribute ? (
          <g data-testid="tribute-chest-branding">
            <text
              x={cx}
              y={pecY - 4.4}
              textAnchor="middle"
              fontFamily="Space Grotesk, sans-serif"
              fontWeight="900"
              fontSize={
                (kit.customTeamName?.length ?? 0) > 15
                  ? '5.0'
                  : (kit.customTeamName?.length ?? 0) > 11
                    ? '5.9'
                    : '7.0'
              }
              letterSpacing="0.2"
              fill="#FFFFFF"
              opacity="0.98"
            >
              {(kit.customTeamName || kit.chestLabel).toUpperCase().slice(0, 18)}
            </text>
            <rect
              x={cx - 22.5}
              y={pecY - 1.6}
              width="45"
              height="5.6"
              rx="1.6"
              fill="#071324"
              fillOpacity="0.92"
              stroke="#F5D26A"
              strokeWidth="0.5"
            />
            <text
              x={cx}
              y={pecY + 2.35}
              textAnchor="middle"
              fontFamily="JetBrains Mono, monospace"
              fontWeight="800"
              fontSize="2.8"
              letterSpacing="0.22"
              fill="#FBE497"
            >
              {kit.tributeBadge || INDIAN_ARMY_NAVY_TRIBUTE_BADGE}
            </text>
          </g>
        ) : (
          <>
            <text
              x={cx}
              y={kit.isMemeKit ? pecY - 5 : pecY - 2}
              textAnchor="middle"
              fontFamily={customJerseyKit ? activeFont.cssFamily : 'Space Grotesk, sans-serif'}
              fontWeight="900"
              fontSize={kit.isMemeKit ? '7.2' : '11.2'}
              letterSpacing={kit.isMemeKit ? '0.45' : '1.4'}
              fill={customJerseyKit?.prestigeGoldFoil ? '#F5B041' : kit.chestText}
              opacity={kit.isWhiteKit ? 0.56 : 0.96}
            >
              {kit.chestLabel}
            </text>
            {kit.isMemeKit && (
              <line
                x1={cx - 18}
                y1={pecY - 1.5}
                x2={cx + 18}
                y2={pecY - 1.5}
                stroke="#F5D26A"
                strokeWidth="0.65"
                strokeOpacity="0.72"
              />
            )}
          </>
        )}

        {/* Waist Belt & Metallic Buckle (buckle hidden on BACK view) */}
        <rect
          x={hL + 1}
          y={hipY - 5}
          width={hR - hL - 2}
          height={6}
          rx="1.5"
          fill={kit.isMemeKit ? '#1A1E26' : '#0E1118'}
        />
        {view !== 'BACK' && (
          <rect
            x={cx - 6}
            y={hipY - 6}
            width="12"
            height="8"
            rx="1.4"
            fill={kit.isMemeKit ? '#F5D26A' : '#D4AF37'}
            stroke="#7A5D26"
            strokeWidth="0.75"
          />
        )}
      </g>

      {/* ==================== POSE-DRIVEN ARMS & PROPS ==================== */}
      {pose === 'auction_idle' && view === 'BACK' && (
        <g data-testid="jersey-back-arms">
          {/* Relaxed rear sleeves & arms so back name + number stay 100% unobstructed */}
          <path
            d={`M ${sL + 3} ${shoulderY + 3}
                Q ${sL - m.bicepR * 0.65} ${shoulderY + 12} ${sL - m.bicepR * 0.8} ${shoulderY + 36}
                L ${sL + m.bicepR * 0.35} ${shoulderY + 34}
                L ${sL + 9} ${shoulderY + 18} Z`}
            fill={`url(#jrs-${uid})`}
            stroke={rimColor}
            strokeOpacity="0.28"
            strokeWidth="0.8"
          />
          <path
            d={`M ${sR - 3} ${shoulderY + 3}
                Q ${sR + m.bicepR * 0.65} ${shoulderY + 12} ${sR + m.bicepR * 0.8} ${shoulderY + 36}
                L ${sR - m.bicepR * 0.35} ${shoulderY + 34}
                L ${sR - 9} ${shoulderY + 18} Z`}
            fill={`url(#jrs-${uid})`}
            stroke={rimColor}
            strokeOpacity="0.28"
            strokeWidth="0.8"
          />
          <path
            d={`M ${sL - m.bicepR * 0.72} ${shoulderY + 35}
                L ${sL - m.bicepR * 0.55} ${hipY + 6}
                L ${sL + m.bicepR * 0.15} ${hipY + 5}
                L ${sL + m.bicepR * 0.28} ${shoulderY + 34} Z`}
            fill={`url(#arm-${uid})`}
          />
          <path
            d={`M ${sR + m.bicepR * 0.72} ${shoulderY + 35}
                L ${sR + m.bicepR * 0.55} ${hipY + 6}
                L ${sR - m.bicepR * 0.15} ${hipY + 5}
                L ${sR - m.bicepR * 0.28} ${shoulderY + 34} Z`}
            fill={`url(#arm-${uid})`}
          />
        </g>
      )}
      {pose === 'auction_idle' && view !== 'BACK' && (
        <g>
          {/* Left & Right Sculpted Sleeves */}
          <path
            d={`M ${sL + 3} ${shoulderY + 3}
                Q ${sL - m.bicepR * 0.58} ${shoulderY + 12} ${lElbowX - m.bicepR * 0.55} ${shoulderY + 36}
                L ${lElbowX + m.bicepR * 0.78} ${shoulderY + 33}
                L ${sL + 10} ${shoulderY + 16} Z`}
            fill={`url(#jrs-${uid})`}
            stroke={rimColor}
            strokeOpacity={kit.isMemeKit ? '0.45' : '0.28'}
            strokeWidth="0.8"
          />
          <path
            d={`M ${lElbowX - m.bicepR * 0.56} ${shoulderY + 35} L ${lElbowX + m.bicepR * 0.78} ${shoulderY + 32}`}
            stroke={kit.trim === '#D4AF37' ? '#D4AF37' : kit.secondary}
            strokeWidth="2.6"
            strokeLinecap="round"
          />
          <path
            d={`M ${sR - 3} ${shoulderY + 3}
                Q ${sR + m.bicepR * 0.58} ${shoulderY + 12} ${rElbowX + m.bicepR * 0.55} ${shoulderY + 36}
                L ${rElbowX - m.bicepR * 0.78} ${shoulderY + 33}
                L ${sR - 10} ${shoulderY + 16} Z`}
            fill={`url(#jrs-${uid})`}
            stroke={rimColor}
            strokeOpacity={kit.isMemeKit ? '0.45' : '0.28'}
            strokeWidth="0.8"
          />
          <path
            d={`M ${rElbowX + m.bicepR * 0.56} ${shoulderY + 35} L ${rElbowX - m.bicepR * 0.78} ${shoulderY + 32}`}
            stroke={kit.trim === '#D4AF37' ? '#D4AF37' : kit.secondary}
            strokeWidth="2.6"
            strokeLinecap="round"
          />

          {/* Tapered Muscular Upper Arms descending to elbows */}
          <path
            d={`M ${lElbowX - m.bicepR * 0.5} ${shoulderY + 34}
                L ${lElbowX - m.bicepR * 0.36} ${armY + 4}
                Q ${lElbowX + m.bicepR * 0.25} ${armY + 14} ${lElbowX + m.bicepR * 0.85} ${armY + 9}
                L ${lElbowX + m.bicepR * 0.72} ${shoulderY + 33} Z`}
            fill={`url(#arm-${uid})`}
          />
          <path
            d={`M ${rElbowX + m.bicepR * 0.5} ${shoulderY + 34}
                L ${rElbowX + m.bicepR * 0.36} ${armY + 4}
                Q ${rElbowX - m.bicepR * 0.25} ${armY + 14} ${rElbowX - m.bicepR * 0.85} ${armY + 9}
                L ${rElbowX - m.bicepR * 0.72} ${shoulderY + 33} Z`}
            fill={`url(#arm-${uid})`}
          />

          {/* Back Crossed Forearm (shaded under front) */}
          <path
            d={`M ${rElbowX + m.bicepR * 0.36} ${armY + 2}
                C ${rElbowX - 6} ${armY + 17}, ${cx - 4} ${armY + 14}, ${lElbowX + m.bicepR * 0.75} ${armY + 7}
                L ${lElbowX + m.bicepR * 0.55} ${armY - m.forearmR * 1.15}
                C ${cx - 2} ${armY - m.forearmR * 1.1}, ${rElbowX - 10} ${armY - m.forearmR * 0.85}, ${rElbowX - m.bicepR * 0.42} ${armY - 4}
                Z`}
            fill={skin.shadow}
          />

          {/* Front Crossed Muscular Forearm */}
          <path
            d={`M ${lElbowX - m.bicepR * 0.34} ${armY - 2}
                C ${lElbowX - 2} ${armY + 17}, ${cx + 5} ${armY + 18}, ${rElbowX - m.bicepR * 0.28} ${armY + 9}
                L ${rElbowX - m.bicepR * 0.2} ${armY - m.forearmR * 1.1}
                C ${cx + 8} ${armY - m.forearmR * 1.25}, ${lElbowX + 4} ${armY - m.forearmR * 1.35}, ${lElbowX + m.bicepR * 0.44} ${armY - 8}
                Z`}
            fill={`url(#arm-${uid})`}
            stroke={skin.line}
            strokeWidth="0.65"
            strokeOpacity="0.45"
          />

          {/* Cast Shadow Beneath Crossed Forearm */}
          <path
            d={`M ${cx - 20} ${armY + 14} Q ${cx + 6} ${armY + 20} ${rElbowX - 15} ${armY + 12}`}
            fill="none"
            stroke="rgba(0,0,0,0.34)"
            strokeWidth="3.2"
            strokeLinecap="round"
          />

          {/* Metallic Luxury Wristwatch / Band */}
          <rect
            x={rElbowX - m.bicepR * 0.65 - 12}
            y={armY - m.forearmR * 0.9}
            width="5.2"
            height={m.forearmR * 1.35 + 2}
            rx="1.8"
            fill={kit.isMemeKit ? '#F5D26A' : kit.secondary}
            stroke="#111318"
            strokeWidth="0.5"
            transform={`rotate(-10 ${rElbowX - m.bicepR * 0.65 - 9} ${armY})`}
          />

          {/* Properly Scaled Hands Clasping Opposite Forearms */}
          <path
            d={`M ${lElbowX + m.bicepR * 0.16} ${armY - m.forearmR * 1.15}
                Q ${lElbowX + m.bicepR * 0.85} ${armY - m.forearmR * 1.45} ${lElbowX + m.bicepR * 0.96} ${armY - 3}
                Q ${lElbowX + m.bicepR * 0.68} ${armY + 4} ${lElbowX + m.bicepR * 0.16} ${armY - 1} Z`}
            fill={`url(#face-${uid})`}
            stroke={skin.line}
            strokeWidth="0.55"
            strokeOpacity="0.52"
          />
          <path
            d={`M ${rElbowX - m.bicepR * 0.54} ${armY - m.forearmR * 0.95}
                Q ${rElbowX + 1} ${armY - 2} ${rElbowX - 2} ${armY + 8}
                Q ${rElbowX - m.bicepR * 0.72} ${armY + 10} ${rElbowX - m.bicepR * 0.7} ${armY + 2} Z`}
            fill={`url(#face-${uid})`}
            stroke={skin.line}
            strokeWidth="0.55"
            strokeOpacity="0.52"
          />
        </g>
      )}

      {isBatting && (
        <g>
          {/* Batting Arms */}
          <line
            x1={sL + 4}
            y1={shoulderY + 10}
            x2={cx - 8}
            y2={armY + 6}
            stroke={`url(#jrs-${uid})`}
            strokeWidth={m.bicepR * 1.35}
            strokeLinecap="round"
          />
          <line
            x1={sR - 4}
            y1={shoulderY + 10}
            x2={cx + 10}
            y2={armY + 4}
            stroke={`url(#jrs-${uid})`}
            strokeWidth={m.bicepR * 1.35}
            strokeLinecap="round"
          />
          {/* English Willow Bat + Protective Gloves */}
          <g transform={`translate(${cx + 8}, ${armY + 6}) rotate(${batRotate})`}>
            <rect x="-3.2" y="-26" width="6.4" height="32" rx="2.5" fill="#1E293B" />
            <rect
              x="-10"
              y="4"
              width="20"
              height="84"
              rx="4"
              fill={`url(#bat-${uid})`}
              stroke="#7A5222"
              strokeWidth="1.2"
            />
            <rect x="-9.5" y="18" width="19" height="8" fill={kit.secondary} opacity="0.88" />
            <circle cx="-4" cy="-6" r="8.5" fill={kit.gloveColor} stroke={kit.padTrim} strokeWidth="1.1" />
            <circle cx="5" cy="0" r="8" fill={kit.gloveColor} stroke={kit.padTrim} strokeWidth="1.1" />
          </g>
        </g>
      )}

      {isBowling && (
        <g>
          <line
            x1={sL + 3}
            y1={shoulderY + 10}
            x2={sL - 14}
            y2={shoulderY + 54}
            stroke={`url(#arm-${uid})`}
            strokeWidth={m.bicepR * 1.2}
            strokeLinecap="round"
          />
          <g
            transform={`translate(${sR - 2}, ${shoulderY + 10}) rotate(${
              pose === 'bowl_release' ? -15 : -132
            })`}
          >
            <line
              x1="0"
              y1="0"
              x2="0"
              y2="-66"
              stroke={`url(#arm-${uid})`}
              strokeWidth={m.bicepR * 1.25}
              strokeLinecap="round"
            />
            <circle cx="0" cy="-70" r="7.5" fill={skin.mid} />
            <circle cx="0" cy="-74" r="4.2" fill="#F1F5F9" stroke="#E11D48" strokeWidth="1.1" />
          </g>
        </g>
      )}

      {(pose === 'field_ready' || isSprint || isCrouch) && (
        <g>
          <line
            x1={sL + 3}
            y1={shoulderY + 10}
            x2={sL - (isCrouch ? 12 : 10)}
            y2={armY + (isSprint ? -8 : 10)}
            stroke={`url(#arm-${uid})`}
            strokeWidth={m.bicepR * 1.2}
            strokeLinecap="round"
          />
          <line
            x1={sR - 3}
            y1={shoulderY + 10}
            x2={sR + (isCrouch ? 12 : 10)}
            y2={armY + (isSprint ? 18 : 10)}
            stroke={`url(#arm-${uid})`}
            strokeWidth={m.bicepR * 1.2}
            strokeLinecap="round"
          />
          {isCrouch && (
            <>
              <circle cx={sL - 12} cy={armY + 12} r="9.5" fill={kit.gloveColor} stroke={kit.padTrim} strokeWidth="1.3" />
              <circle cx={sR + 12} cy={armY + 12} r="9.5" fill={kit.gloveColor} stroke={kit.padTrim} strokeWidth="1.3" />
            </>
          )}
        </g>
      )}

      {/* ==================== HEAD: MANDATORY MEME HELMET OR REALISTIC PORTRAIT ==================== */}
      <g>
        {view === 'BACK' ? (
          <g data-testid="head-back-view">
            {/* Ears peeking from rear */}
            <ellipse cx={cx - m.headHalfW - 1} cy={headY + 3} rx="2.8" ry="4.5" fill={skin.shadow} />
            <ellipse cx={cx + m.headHalfW + 1} cy={headY + 3} rx="2.8" ry="4.5" fill={skin.shadow} />
            {/* Rear neck/head base */}
            <path
              d={`M ${cx - m.headHalfW + 1} ${headY + 6}
                  L ${cx + m.headHalfW - 1} ${headY + 6}
                  L ${cx + m.headHalfW - 3} ${headY + 21}
                  Q ${cx} ${headY + 24} ${cx - m.headHalfW + 3} ${headY + 21} Z`}
              fill={skin.shadow}
            />
            {/* Clean rear hair or helmet dome */}
            <path
              d={`M ${cx - m.headHalfW - 0.8} ${headY + 11}
                  C ${cx - m.headHalfW - 2.5} ${headY - m.headHalfH - 5}, ${cx + m.headHalfW + 2.5} ${headY - m.headHalfH - 5}, ${cx + m.headHalfW + 0.8} ${headY + 11}
                  Q ${cx} ${headY + 17} ${cx - m.headHalfW - 0.8} ${headY + 11} Z`}
              fill={showHelmet ? `url(#helm-${uid})` : hairColor}
              stroke={showHelmet ? 'rgba(255,255,255,0.22)' : 'none'}
              strokeWidth={showHelmet ? '0.9' : '0'}
            />
          </g>
        ) : showHelmet ? (
          <g data-testid="helmet-3d-shell">
            {/* Neck base visible beneath helmet chin guard */}
            <path
              d={`M ${cx - m.headHalfW + 1} ${headY + 5}
                  L ${cx + m.headHalfW - 1} ${headY + 5}
                  L ${cx + m.headHalfW - 2.5} ${headY + 19}
                  Q ${cx} ${headY + 25.5} ${cx - m.headHalfW + 2.5} ${headY + 19} Z`}
              fill={skin.shadow}
            />
            {/* Contoured 3D Ear Guards */}
            <path
              d={`M ${cx - m.headHalfW - 4.2} ${headY + 2} Q ${cx - m.headHalfW - 5.5} ${headY + 10} ${cx - m.headHalfW - 1.5} ${headY + 16.5} L ${cx - m.headHalfW + 1} ${headY + 11} Z`}
              fill={`url(#helm-${uid})`}
              stroke="rgba(255,255,255,0.22)"
              strokeWidth="0.7"
            />
            <path
              d={`M ${cx + m.headHalfW + 4.2} ${headY + 2} Q ${cx + m.headHalfW + 5.5} ${headY + 10} ${cx + m.headHalfW + 1.5} ${headY + 16.5} L ${cx + m.headHalfW - 1} ${headY + 11} Z`}
              fill={`url(#helm-${uid})`}
              stroke="rgba(255,255,255,0.22)"
              strokeWidth="0.7"
            />
            {/* Sculpted Protective Helmet Dome with Ambient Rim */}
            <path
              d={`M ${cx - m.headHalfW - 3.8} ${headY + 5}
                  C ${cx - m.headHalfW - 5.8} ${headY - m.headHalfH - 9}, ${cx + m.headHalfW + 5.8} ${headY - m.headHalfH - 9}, ${cx + m.headHalfW + 3.8} ${headY + 5}
                  L ${cx + m.headHalfW + 1.4} ${headY + 15.5}
                  L ${cx + m.headHalfW - 1} ${headY + 10}
                  Q ${cx} ${headY - 2.5} ${cx - m.headHalfW + 1} ${headY + 10}
                  L ${cx - m.headHalfW - 1.4} ${headY + 15.5} Z`}
              fill={`url(#helm-${uid})`}
              stroke={kit.isMemeKit ? 'rgba(245,210,106,0.58)' : 'rgba(255,255,255,0.34)'}
              strokeWidth="0.95"
            />
            {/* Stadium-Light Dual Specular Reflection Arcs */}
            <path
              d={`M ${cx - 11} ${headY - m.headHalfH + 1.5} Q ${cx - 2} ${headY - m.headHalfH - 4.2} ${cx + 9} ${headY - m.headHalfH + 1.8}`}
              fill="none"
              stroke="rgba(255,255,255,0.52)"
              strokeWidth="2.3"
              strokeLinecap="round"
            />
            <path
              d={`M ${cx - 7} ${headY - m.headHalfH + 5} Q ${cx} ${headY - m.headHalfH + 2.2} ${cx + 5} ${headY - m.headHalfH + 5}`}
              fill="none"
              stroke="rgba(255,255,255,0.22)"
              strokeWidth="1.2"
              strokeLinecap="round"
            />
            {/* Helmet Crest Emblem (Gold V-piping for Meme Lords) */}
            {kit.isMemeKit && (
              <path
                d={`M ${cx - 4.5} ${headY - 12.5} L ${cx} ${headY - 6.8} L ${cx + 4.5} ${headY - 12.5}`}
                fill="none"
                stroke="#F5D26A"
                strokeWidth="1.35"
                strokeLinecap="round"
              />
            )}
            {/* Tinted Protective Visor Peak with Cast Shadow */}
            <path
              d={`M ${cx - m.headHalfW - 4.6} ${headY + 2.2} Q ${cx} ${headY + 6.2} ${cx + m.headHalfW + 4.6} ${headY + 2.2}`}
              fill="none"
              stroke="rgba(0,0,0,0.45)"
              strokeWidth="2.2"
            />
            <path
              d={`M ${cx - m.headHalfW - 5.4} ${headY + 0.4}
                  Q ${cx} ${headY - 5.8} ${cx + m.headHalfW + 5.4} ${headY + 0.4}
                  Q ${cx} ${headY + 4.8} ${cx - m.headHalfW - 5.4} ${headY + 0.4} Z`}
              fill={kit.helmetVisor}
              stroke={kit.isMemeKit ? '#F5D26A' : '#64748B'}
              strokeWidth="0.65"
              strokeOpacity="0.72"
            />
            {/* Subtle Eyes & Brow Shadow inside Visor Opening */}
            <ellipse cx={cx - 5.2} cy={headY + 6.4} rx="1.8" ry="1.05" fill="#0F0B0B" opacity="0.86" />
            <ellipse cx={cx + 5.2} cy={headY + 6.4} rx="1.8" ry="1.05" fill="#0F0B0B" opacity="0.86" />
            <circle cx={cx - 4.8} cy={headY + 6.1} r="0.38" fill="rgba(255,255,255,0.6)" />
            <circle cx={cx + 5.6} cy={headY + 6.1} r="0.38" fill="rgba(255,255,255,0.6)" />
            {/* Multi-Bar Metallic Face Grille Cage */}
            <g stroke={`url(#grl-${uid})`} strokeWidth="1.35" strokeLinecap="round" fill="none">
              <path d={`M ${cx - m.headHalfW - 2} ${headY + 8.5} Q ${cx} ${headY + 11.8} ${cx + m.headHalfW + 2} ${headY + 8.5}`} />
              <path d={`M ${cx - m.headHalfW - 0.5} ${headY + 12.8} Q ${cx} ${headY + 16.5} ${cx + m.headHalfW + 0.5} ${headY + 12.8}`} />
              <path d={`M ${cx - m.headHalfW + 2} ${headY + 16.8} Q ${cx} ${headY + 20.8} ${cx + m.headHalfW - 2} ${headY + 16.8}`} />
              <path d={`M ${cx - m.headHalfW + 4.5} ${headY + 20.2} Q ${cx} ${headY + 24} ${cx + m.headHalfW - 4.5} ${headY + 20.2}`} />
              <line x1={cx - 9.5} y1={headY + 3.2} x2={cx - 7.5} y2={headY + 20} />
              <line x1={cx - 4.5} y1={headY + 3.8} x2={cx - 3.2} y2={headY + 22} />
              <line x1={cx} y1={headY + 4} x2={cx} y2={headY + 23} />
              <line x1={cx + 4.5} y1={headY + 3.8} x2={cx + 3.2} y2={headY + 22} />
              <line x1={cx + 9.5} y1={headY + 3.2} x2={cx + 7.5} y2={headY + 20} />
            </g>
            {/* Contoured Chin Cup & Strap */}
            <path
              d={`M ${cx - m.headHalfW + 0.5} ${headY + 12} L ${cx - 5} ${headY + 23.5}
                  M ${cx + m.headHalfW - 0.5} ${headY + 12} L ${cx + 5} ${headY + 23.5}`}
              stroke="#1A1E26"
              strokeWidth="1.5"
              strokeLinecap="round"
            />
            <ellipse cx={cx} cy={headY + 23.5} rx="4.2" ry="1.8" fill="#18181B" stroke="rgba(255,255,255,0.22)" strokeWidth="0.5" />
          </g>
        ) : (
          <g data-testid="portrait-sculpted-face">
            {/* Ears with Inner Shadow */}
            <ellipse cx={cx - m.headHalfW - 1} cy={headY + 3} rx="2.8" ry="4.8" fill={skin.mid} />
            <ellipse cx={cx - m.headHalfW - 0.8} cy={headY + 3.4} rx="1.2" ry="2.6" fill={skin.shadow} opacity="0.6" />
            <ellipse cx={cx + m.headHalfW + 1} cy={headY + 3} rx="2.8" ry="4.8" fill={skin.shadow} />

            {/* Sculpted Parametric Jaw & Cranium (unique jawline width & squareness per player) */}
            <path
              d={`M ${cx - m.headHalfW} ${headY - 6}
                  C ${cx - m.headHalfW} ${headY - m.headHalfH - 4}, ${cx + m.headHalfW} ${headY - m.headHalfH - 4}, ${cx + m.headHalfW} ${headY - 6}
                  L ${cx + jawW} ${headY + 7.2}
                  C ${cx + jawW} ${headY + 14.5 + jawSq * 5.2}, ${cx + jawW * (0.35 + jawSq * 0.34)} ${headY + 22.8}, ${cx} ${headY + 23.8}
                  C ${cx - jawW * (0.35 + jawSq * 0.34)} ${headY + 22.8}, ${cx - jawW} ${headY + 14.5 + jawSq * 5.2}, ${cx - jawW} ${headY + 7.2}
                  Z`}
              fill={`url(#face-${uid})`}
            />
            {/* Warm subsurface scattering cheek/jaw glow (eliminates flat plastic look) */}
            <path
              d={`M ${cx - m.headHalfW} ${headY - 6}
                  C ${cx - m.headHalfW} ${headY - m.headHalfH - 4}, ${cx + m.headHalfW} ${headY - m.headHalfH - 4}, ${cx + m.headHalfW} ${headY - 6}
                  L ${cx + jawW} ${headY + 7.2}
                  C ${cx + jawW} ${headY + 14.5 + jawSq * 5.2}, ${cx + jawW * (0.35 + jawSq * 0.34)} ${headY + 22.8}, ${cx} ${headY + 23.8}
                  C ${cx - jawW * (0.35 + jawSq * 0.34)} ${headY + 22.8}, ${cx - jawW} ${headY + 14.5 + jawSq * 5.2}, ${cx - jawW} ${headY + 7.2}
                  Z`}
              fill={`url(#sss-${uid})`}
            />

            {/* Sculpted Cheekbone & Jaw Contour Shadow Planes */}
            <path
              d={`M ${cx - jawW + 1} ${headY + 6} Q ${cx - jawW + 5.5} ${headY + 11.5} ${cx - 4.5} ${headY + 19.5}`}
              fill="none"
              stroke={skin.shadow}
              strokeWidth={1.8 + face.cheekboneProminence * 1.1}
              strokeLinecap="round"
              opacity={0.18 + face.cheekboneProminence * 0.22}
            />
            <path
              d={`M ${cx + jawW - 1} ${headY + 6} Q ${cx + jawW - 5.5} ${headY + 11.5} ${cx + 4.5} ${headY + 19.5}`}
              fill="none"
              stroke={skin.shadow}
              strokeWidth={1.6 + face.cheekboneProminence * 1.1}
              strokeLinecap="round"
              opacity={0.16 + face.cheekboneProminence * 0.2}
            />
            {/* Cheekbone & Forehead Overhead Light Highlights */}
            <ellipse cx={cx - 6.8} cy={headY + 7} rx="2.6" ry="1.3" fill="#FFFFFF" opacity={0.08 + face.cheekboneProminence * 0.14} />
            <ellipse cx={cx + 6.8} cy={headY + 7} rx="2.4" ry="1.2" fill="#FFFFFF" opacity={0.06 + face.cheekboneProminence * 0.12} />
            <ellipse cx={cx} cy={headY - 8.5} rx="5.5" ry="2.2" fill="#FFFFFF" opacity="0.12" />

            {/* Right Jaw Rim Highlight */}
            <path
              d={`M ${cx + jawW - 0.8} ${headY + 5} Q ${cx + jawW - 2.6} ${headY + 16} ${cx + 3} ${headY + 22.8}`}
              fill="none"
              stroke={rimColor}
              strokeWidth="1.0"
              strokeOpacity="0.42"
            />

            {/* 5 Distinct Athletic Beard Styles */}
            {hasBeard && beardStyleId === 'goatee' && (
              <ellipse cx={cx} cy={headY + 17.5} rx="4.8" ry="5.6" fill={hairColor} opacity="0.72" />
            )}
            {hasBeard && beardStyleId === 'imperial' && (
              <path
                d={`M ${cx - jawW + 2} ${headY + 8}
                    Q ${cx - 8.5} ${headY + 22.5} ${cx} ${headY + 25.2}
                    Q ${cx + 8.5} ${headY + 22.5} ${cx + jawW - 2} ${headY + 8}
                    L ${cx + jawW - 4.2} ${headY + 9.5}
                    Q ${cx + 7.5} ${headY + 15.8} ${cx} ${headY + 16.8}
                    Q ${cx - 7.5} ${headY + 15.8} ${cx - jawW + 4.2} ${headY + 9.5} Z`}
                fill={hairColor}
                opacity="0.78"
              />
            )}
            {hasBeard && (beardStyleId === 'stubble' || beardStyleId === 'full_beard') && (
              <path
                d={`M ${cx - jawW + 1.4} ${headY + 8}
                    Q ${cx - 10} ${headY + (beardStyleId === 'full_beard' ? 24.5 : 21.5)} ${cx} ${headY + (beardStyleId === 'full_beard' ? 25.8 : 23.2)}
                    Q ${cx + 10} ${headY + (beardStyleId === 'full_beard' ? 24.5 : 21.5)} ${cx + jawW - 1.4} ${headY + 8}
                    L ${cx + jawW - 3.6} ${headY + 9}
                    Q ${cx + 8} ${headY + 15.5} ${cx} ${headY + 16.5}
                    Q ${cx - 8} ${headY + 15.5} ${cx - jawW + 3.6} ${headY + 9} Z`}
                fill={hairColor}
                opacity={beardStyleId === 'stubble' ? 0.32 : 0.72}
              />
            )}

            {/* 7 Distinct Athletic Hairstyles */}
            {hairStyleId === 'short_crop' && (
              <path
                d={`M ${cx - m.headHalfW - 0.8} ${headY - 1}
                    C ${cx - m.headHalfW - 2.5} ${headY - 17}, ${cx - 5} ${headY - 25}, ${cx + 4} ${headY - 24}
                    C ${cx + 14} ${headY - 23}, ${cx + m.headHalfW + 3} ${headY - 12}, ${cx + m.headHalfW + 0.8} ${headY - 1}
                    L ${cx + m.headHalfW - 1.5} ${headY - 9}
                    C ${cx + 6} ${headY - 14.5}, ${cx - 6} ${headY - 15}, ${cx - m.headHalfW + 1.5} ${headY - 9} Z`}
                fill={hairColor}
              />
            )}
            {hairStyleId === 'fade_pomp' && (
              <path
                d={`M ${cx - m.headHalfW - 0.5} ${headY - 2}
                    C ${cx - m.headHalfW - 2} ${headY - 20}, ${cx - 6} ${headY - 29}, ${cx + 2} ${headY - 28}
                    C ${cx + 11} ${headY - 27}, ${cx + m.headHalfW + 3} ${headY - 18}, ${cx + m.headHalfW + 0.5} ${headY - 2}
                    L ${cx + m.headHalfW - 1.8} ${headY - 10}
                    Q ${cx} ${headY - 17} ${cx - m.headHalfW + 1.8} ${headY - 10} Z`}
                fill={hairColor}
              />
            )}
            {hairStyleId === 'slick_back' && (
              <path
                d={`M ${cx - m.headHalfW - 0.6} ${headY - 2}
                    C ${cx - m.headHalfW - 1.5} ${headY - 19}, ${cx - 6} ${headY - 24}, ${cx} ${headY - 24}
                    C ${cx + 6} ${headY - 24}, ${cx + m.headHalfW + 1.5} ${headY - 19}, ${cx + m.headHalfW + 0.6} ${headY - 2}
                    L ${cx + m.headHalfW - 1.6} ${headY - 10.5}
                    Q ${cx} ${headY - 15} ${cx - m.headHalfW + 1.6} ${headY - 10.5} Z`}
                fill={hairColor}
              />
            )}
            {hairStyleId === 'curly_volume' && (
              <g fill={hairColor}>
                {[-10, -5, 0, 5, 10].map((dx, idx) => (
                  <circle key={`curl-${idx}`} cx={cx + dx} cy={headY - 16 - (2 - Math.abs(idx - 2)) * 2.5} r={idx === 2 ? 7.2 : 6.0} />
                ))}
                <ellipse cx={cx} cy={headY - 12} rx={m.headHalfW + 1.2} ry="8" />
              </g>
            )}
            {hairStyleId === 'buzz' && (
              <path
                d={`M ${cx - m.headHalfW - 0.5} ${headY - 2}
                    C ${cx - m.headHalfW - 1.2} ${headY - 15}, ${cx - 5} ${headY - 21}, ${cx} ${headY - 21}
                    C ${cx + 5} ${headY - 21}, ${cx + m.headHalfW + 1.2} ${headY - 15}, ${cx + m.headHalfW + 0.5} ${headY - 2}
                    L ${cx + m.headHalfW - 1.8} ${headY - 10}
                    Q ${cx} ${headY - 12.5} ${cx - m.headHalfW + 1.8} ${headY - 10} Z`}
                fill={hairColor}
                opacity="0.92"
              />
            )}
            {hairStyleId === 'long_hair' && (
              <path
                d={`M ${cx - m.headHalfW - 2.2} ${headY + 6}
                    C ${cx - m.headHalfW - 3.5} ${headY - 18}, ${cx - 6} ${headY - 25}, ${cx} ${headY - 25}
                    C ${cx + 6} ${headY - 25}, ${cx + m.headHalfW + 3.5} ${headY - 18}, ${cx + m.headHalfW + 2.2} ${headY + 6}
                    L ${cx + m.headHalfW - 1} ${headY - 9}
                    Q ${cx} ${headY - 15} ${cx - m.headHalfW + 1} ${headY - 9} Z`}
                fill={hairColor}
              />
            )}
            {hairStyleId === 'man_bun' && (
              <g fill={hairColor}>
                <path
                  d={`M ${cx - m.headHalfW - 0.4} ${headY - 2}
                      C ${cx - m.headHalfW - 1.5} ${headY - 17}, ${cx - 5} ${headY - 22}, ${cx} ${headY - 22}
                      C ${cx + 5} ${headY - 22}, ${cx + m.headHalfW + 1.5} ${headY - 17}, ${cx + m.headHalfW + 0.4} ${headY - 2}
                      L ${cx + m.headHalfW - 1.6} ${headY - 10}
                      Q ${cx} ${headY - 14} ${cx - m.headHalfW + 1.6} ${headY - 10} Z`}
                />
                <circle cx={cx} cy={headY - 23.5} r="6.2" />
                <circle cx={cx} cy={headY - 23.5} r="6.2" fill="none" stroke="rgba(255,255,255,0.2)" strokeWidth="0.7" />
              </g>
            )}

            {/* Sculpted Brow Ridge Shadow & Defined Brows */}
            <path d={`M ${cx - face.eyeSpacing - 3.8} ${headY + 0.4} Q ${cx - face.eyeSpacing} ${headY - 1.6} ${cx - 1.6} ${headY + 0.2}`} fill="none" stroke={skin.shadow} strokeWidth={1.6 + face.browRidgeWeight * 1.1} opacity="0.36" />
            <path d={`M ${cx + 1.6} ${headY + 0.2} Q ${cx + face.eyeSpacing} ${headY - 1.6} ${cx + face.eyeSpacing + 3.8} ${headY + 0.4}`} fill="none" stroke={skin.shadow} strokeWidth={1.6 + face.browRidgeWeight * 1.1} opacity="0.36" />
            <path
              d={`M ${cx - face.eyeSpacing - 3.4} ${headY - 1.6} Q ${cx - face.eyeSpacing} ${headY - 3.3} ${cx - 2.1} ${headY - 1.6}`}
              fill="none"
              stroke={hairColor}
              strokeWidth={1.2 + face.browRidgeWeight * 0.85}
              strokeLinecap="round"
            />
            <path
              d={`M ${cx + 2.1} ${headY - 1.6} Q ${cx + face.eyeSpacing} ${headY - 3.3} ${cx + face.eyeSpacing + 3.4} ${headY - 1.6}`}
              fill="none"
              stroke={hairColor}
              strokeWidth={1.2 + face.browRidgeWeight * 0.85}
              strokeLinecap="round"
            />
            {/* Crisp Eyes with Specular Catchlight */}
            <ellipse cx={cx - face.eyeSpacing} cy={headY + 2.2} rx={1.9 * face.eyeScale} ry={1.15 * face.eyeScale} fill="#F8F6F0" opacity="0.72" />
            <ellipse cx={cx + face.eyeSpacing} cy={headY + 2.2} rx={1.9 * face.eyeScale} ry={1.15 * face.eyeScale} fill="#F8F6F0" opacity="0.72" />
            <ellipse cx={cx - face.eyeSpacing} cy={headY + 2.2} rx={1.35 * face.eyeScale} ry={1.1 * face.eyeScale} fill="#171212" />
            <ellipse cx={cx + face.eyeSpacing} cy={headY + 2.2} rx={1.35 * face.eyeScale} ry={1.1 * face.eyeScale} fill="#171212" />
            <circle cx={cx - face.eyeSpacing + 0.5} cy={headY + 1.8} r="0.46" fill="rgba(255,255,255,0.88)" />
            <circle cx={cx + face.eyeSpacing + 0.5} cy={headY + 1.8} r="0.46" fill="rgba(255,255,255,0.88)" />
            {/* Sculpted Nose Bridge Highlight & Tip Contour */}
            <line x1={cx + 0.4} y1={headY + 2.6} x2={cx + 0.1} y2={headY + 8.2} stroke="#FFFFFF" strokeWidth="0.9" strokeLinecap="round" opacity="0.28" />
            <path
              d={`M ${cx} ${headY + 2.8} L ${cx - 0.9 * face.noseWidth} ${headY + 8.8} Q ${cx + 0.5} ${headY + 10.1} ${cx + 2.0 * face.noseWidth} ${headY + 8.8}`}
              fill="none"
              stroke={skin.line}
              strokeWidth="1.1"
              strokeLinecap="round"
              opacity="0.62"
            />
            {/* Natural Lip Volume & Chin Shadow */}
            <path
              d={`M ${cx - 4.2 * face.lipFullness} ${headY + 13.7} Q ${cx + 0.1} ${headY + 15.9} ${cx + 4.3 * face.lipFullness} ${headY + 13.4}`}
              fill="none"
              stroke={skin.line}
              strokeWidth={1.15 * face.lipFullness}
              strokeLinecap="round"
              opacity="0.76"
            />
            <ellipse cx={cx + 0.1} cy={headY + 15.5} rx="2.6" ry="0.7" fill="#FFFFFF" opacity="0.16" />
            {/* Signature / Styling Salon Eyewear */}
            {specsStyleId === 'aviator_shades' && (
              <g fill="#0B0B0D" stroke="#F5B041" strokeWidth="0.9">
                <ellipse cx={cx - face.eyeSpacing} cy={headY + 2.2} rx="4.4" ry="2.9" />
                <ellipse cx={cx + face.eyeSpacing} cy={headY + 2.2} rx="4.4" ry="2.9" />
                <line x1={cx - face.eyeSpacing + 4.2} y1={headY + 1.5} x2={cx + face.eyeSpacing - 4.2} y2={headY + 1.5} />
              </g>
            )}
            {specsStyleId === 'sport_visor' && (
              <rect x={cx - 10.5} y={headY - 0.5} width="21" height="4.8" rx="2" fill="#38BDF8" fillOpacity="0.8" stroke="#0F172A" strokeWidth="0.8" />
            )}
            {specsStyleId === 'classic_frames' && (
              <g fill="none" stroke="#F8F6F0" strokeWidth="0.9">
                <rect x={cx - face.eyeSpacing - 3.6} y={headY - 0.2} width="7.2" height="4.6" rx="1" />
                <rect x={cx + face.eyeSpacing - 3.6} y={headY - 0.2} width="7.2" height="4.6" rx="1" />
                <line x1={cx - face.eyeSpacing + 3.6} y1={headY + 1.8} x2={cx + face.eyeSpacing - 3.6} y2={headY + 1.8} />
              </g>
            )}
          </g>
        )}
      </g>
    </svg>
  );
};
