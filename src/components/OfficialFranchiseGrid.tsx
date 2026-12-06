import React from 'react';
import { Check, Lock } from 'lucide-react';
import {
  OFFICIAL_IPL_FRANCHISES,
  OfficialFranchise,
} from '../engine/types';

interface OfficialFranchiseGridProps {
  selectedName: string;
  takenNames?: string[];
  botAssignedNames?: string[];
  onSelect: (franchise: OfficialFranchise) => void;
}

export const OfficialFranchiseGrid: React.FC<OfficialFranchiseGridProps> = ({
  selectedName,
  takenNames = [],
  botAssignedNames = [],
  onSelect,
}) => {
  const takenSet = new Set(takenNames.map((n) => n.toLowerCase()));
  const botSet = new Set(botAssignedNames.map((n) => n.toLowerCase()));

  const activeTeams = OFFICIAL_IPL_FRANCHISES.filter(
    (f) => f.status === 'ACTIVE',
  );
  const historicTeams = OFFICIAL_IPL_FRANCHISES.filter(
    (f) => f.status === 'HISTORIC',
  );

  const renderTile = (team: OfficialFranchise) => {
    const isSelected =
      team.name.toLowerCase() === selectedName.trim().toLowerCase() ||
      team.shortCode.toLowerCase() === selectedName.trim().toLowerCase();
    const isTaken = !isSelected && takenSet.has(team.name.toLowerCase());
    const isBotSlot = !isSelected && !isTaken && botSet.has(team.name.toLowerCase());

    return (
      <button
        key={team.id}
        type="button"
        disabled={isTaken}
        aria-pressed={isSelected}
        onClick={() => onSelect(team)}
        className={`flex items-center justify-between gap-2.5 rounded-lg border px-3 py-2.5 text-left transition-colors ${
          isSelected
            ? 'border-[#00E5FF] bg-[#16203D]'
            : isTaken
              ? 'border-white/5 bg-[#0B1021]/50 opacity-50 cursor-not-allowed'
              : 'border-white/10 bg-[#0B1021] hover:border-white/30'
        }`}
      >
        <div className="flex items-center gap-2.5 min-w-0">
          <div
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md font-display text-xs font-extrabold text-white shadow-sm"
            style={{
              backgroundColor: team.primaryHex,
              border: `2px solid ${team.secondaryHex}`,
            }}
          >
            {team.shortCode}
          </div>
          <div className="min-w-0">
            <div className="truncate text-xs font-bold text-white">
              {team.name}
            </div>
            <div className="text-[11px] text-slate-400">
              {isSelected
                ? 'Selected'
                : isTaken
                  ? 'Taken'
                  : isBotSlot
                    ? 'AI Bot · Click to Swap'
                    : 'Available'}
            </div>
          </div>
        </div>

        {isSelected && (
          <Check className="h-4 w-4 shrink-0 text-[#00E5FF]" />
        )}
        {isTaken && <Lock className="h-3.5 w-3.5 shrink-0 text-slate-500" />}
      </button>
    );
  };

  return (
    <div className="space-y-4">
      <div>
        <div className="mb-2 flex items-center justify-between">
          <span className="text-xs font-semibold uppercase tracking-wider text-[#00E5FF]">
            Active IPL Franchises (10)
          </span>
          <span className="text-[11px] text-slate-400">
            Unclaimed slots are randomly assigned to AI Bots
          </span>
        </div>
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-5">
          {activeTeams.map(renderTile)}
        </div>
      </div>

      <div>
        <div className="mb-2">
          <span className="text-xs font-semibold uppercase tracking-wider text-[#D4AF37]">
            Historic / Defunct IPL Franchises (5)
          </span>
        </div>
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-5">
          {historicTeams.map(renderTile)}
        </div>
      </div>
    </div>
  );
};
