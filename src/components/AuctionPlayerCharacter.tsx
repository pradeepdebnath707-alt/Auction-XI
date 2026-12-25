import React from 'react';
import {
  resolveAthleteKit,
  ResolvedAthleteKit,
  PlayerSkinTone,
  PlayerBodyBuild,
} from '../engine/athleteRig';
import { CricketAthleteRig, CricketAthleteRigProps } from './CricketAthleteRig';

export type { PlayerSkinTone, PlayerBodyBuild, ResolvedAthleteKit as ResolvedKitColors };

/** Backward-compatible kit resolver wrapper backed by the unified athleteRig engine. */
export function resolvePlayerKitColors(previousTeam?: string | null): ResolvedAthleteKit {
  return resolveAthleteKit({ previousTeam, isMemePlayer: false });
}

export type AuctionPlayerCharacterProps = Omit<CricketAthleteRigProps, 'pose'>;

/** Backward-compatible Auction Stage wrapper rendering the unified CricketAthleteRig in auction_idle pose. */
export const AuctionPlayerCharacter: React.FC<AuctionPlayerCharacterProps> = (props) => (
  <CricketAthleteRig {...props} pose="auction_idle" />
);
