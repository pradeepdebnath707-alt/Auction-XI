import React, { createContext, useContext } from 'react';
import { LiveMatchSnapshot, SimulationMatchPhase, SimulationMode } from '../engine/types';
import { SaveSlotsArray } from './saveSlots';

export interface SaveSystemContextValue {
  slots: SaveSlotsArray;
  canSaveCurrentGame: boolean;
  saveLoadModalOpen: boolean;
  saveLoadMode: 'SAVE' | 'LOAD';
  openSaveLoadModal: (mode?: 'SAVE' | 'LOAD') => void;
  closeSaveLoadModal: () => void;
  saveToSlot: (slotNumber: 1 | 2 | 3 | 4 | 5 | 6) => void;
  loadFromSlot: (slotNumber: 1 | 2 | 3 | 4 | 5 | 6) => void;
  deleteSlot: (slotNumber: 1 | 2 | 3 | 4 | 5 | 6) => void;
  registerLiveMatchProvider: (
    provider: (() => LiveMatchSnapshot) | null,
  ) => void;
  returnToMainMenu: () => void;
  devModeUnlocked?: boolean;
  devModeEnabled?: boolean;
  unlockDevMode?: (code: string) => boolean;
  toggleDevMode?: () => void;
  simulationMode?: SimulationMode;
  simulationPhase?: SimulationMatchPhase;
  onToggleSimulationMode?: (nextMode: SimulationMode) => boolean;
}

const noop = () => {};

const DEFAULT_CONTEXT: SaveSystemContextValue = {
  slots: [null, null, null, null, null, null],
  canSaveCurrentGame: false,
  saveLoadModalOpen: false,
  saveLoadMode: 'LOAD',
  openSaveLoadModal: noop,
  closeSaveLoadModal: noop,
  saveToSlot: noop,
  loadFromSlot: noop,
  deleteSlot: noop,
  registerLiveMatchProvider: noop,
  returnToMainMenu: noop,
  devModeUnlocked: false,
  devModeEnabled: false,
  unlockDevMode: () => false,
  toggleDevMode: noop,
  simulationMode: 'unreal',
  simulationPhase: 'IDLE',
  onToggleSimulationMode: () => false,
};

export const SaveSystemContext =
  createContext<SaveSystemContextValue>(DEFAULT_CONTEXT);

export function useSaveSystem(): SaveSystemContextValue {
  return useContext(SaveSystemContext);
}
