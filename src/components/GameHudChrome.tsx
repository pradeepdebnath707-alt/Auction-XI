import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowLeftRight,
  Award,
  BarChart3,
  Database,
  Gauge,
  Gavel,
  Home,
  KeyRound,
  MoreVertical,
  Music,
  Save,
  Settings,
  Swords,
  Trash2,
  Trophy,
  Users,
  Vibrate,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { formatCr } from '../engine/auctionEngine';
import {
  loadLeagueHistory,
  SavedLeagueSeason,
  subscribeLeagueHistory,
  triggerWipeAllSaveData,
} from '../utils/leagueHistory';
import { useSaveSystem } from '../utils/SaveSlotsContext';
import { AudioSettings, SimSpeedPref, soundEngine } from '../utils/soundEngine';
import { BrandLogo } from './BrandLogo';
import { HistoryDrawer } from './HistoryDrawer';

export type DockTabId = 'AUCTION' | 'SQUAD' | 'MATCHES' | 'STANDINGS' | 'AWARDS' | 'TRADES';

interface TopHudBarProps {
  roomBadge: string;
  purseRemainingCr?: number;
  squadCount?: number;
  maxSquadSize?: number;
  franchiseShortCode?: string;
  franchiseAccentHex?: string;
  rightActions?: React.ReactNode;
  compact?: boolean;
  theme?: 'default' | 'vintage';
}

export const TopHudBar: React.FC<TopHudBarProps> = ({
  roomBadge,
  purseRemainingCr,
  squadCount,
  maxSquadSize,
  franchiseShortCode,
  franchiseAccentHex,
  rightActions,
  compact = false,
  theme = 'default',
}) => {
  const isVintage = theme === 'vintage';
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const menuContainerRef = useRef<HTMLDivElement | null>(null);
  const [seasons, setSeasons] = useState<SavedLeagueSeason[]>(() =>
    loadLeagueHistory(),
  );
  const [isMuted, setIsMuted] = useState<boolean>(soundEngine.muted);
  const {
    canSaveCurrentGame,
    openSaveLoadModal,
    returnToMainMenu,
    devModeEnabled,
  } = useSaveSystem();

  useEffect(() => {
    return soundEngine.subscribe(() => {
      setIsMuted(soundEngine.muted);
    });
  }, []);

  useEffect(() => {
    return subscribeLeagueHistory((updated) => {
      setSeasons(updated);
    });
  }, []);

  useEffect(() => {
    if (!menuOpen) return;
    const handlePointerDown = (e: PointerEvent) => {
      if (
        menuContainerRef.current &&
        !menuContainerRef.current.contains(e.target as Node)
      ) {
        setMenuOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMenuOpen(false);
    };
    document.addEventListener('pointerdown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [menuOpen]);

  const toggleQuickMute = () => {
    const nextMuted = !soundEngine.muted;
    soundEngine.muted = nextMuted;
    setIsMuted(nextMuted);
    if (!nextMuted) soundEngine.playButtonTouch();
  };

  const handleOpenHistory = () => {
    soundEngine.playButtonTouch();
    setSeasons(loadLeagueHistory());
    setHistoryOpen(true);
    setMenuOpen(false);
  };

  return (
    <>
      <header
        aria-label="Broadcast Resource Bar"
        className={`shrink-0 z-30 backdrop-blur-md flex items-center ${
          isVintage
            ? 'border-b border-[#9C7A3C]/55 bg-[#0E1014]/92 shadow-[0_4px_18px_rgba(0,0,0,0.55)]'
            : 'border-b border-blue-400/15 bg-[#090817]/92'
        } ${
          compact ? 'h-[40px] px-2.5 sm:px-3' : 'h-[44px] px-2.5 sm:px-5'
        }`}
      >
        <div
          className={`mx-auto flex w-full flex-nowrap items-center justify-between gap-2 min-w-0 ${
            compact ? 'max-w-none' : 'max-w-[1280px]'
          }`}
        >
          {/* Left: Crest + Brand + Active Save / Career Pill */}
          <div className="flex flex-nowrap items-center gap-1.5 sm:gap-2 min-w-0 overflow-hidden">
            <div
              className={`${isVintage ? 'vintage-bronze-pill' : 'neu-pill'} inline-flex items-center gap-1.5 sm:gap-2 text-xs min-w-0 max-w-full overflow-hidden ${
                compact ? 'h-[28px] px-2' : 'h-[30px] px-2 sm:px-3'
              }`}
            >
              <BrandLogo
                className={`h-4 w-4 sm:h-5 sm:w-5 rounded-md object-cover shrink-0 border ${
                  isVintage ? 'border-[#D4AF37]/65' : 'border-[#F5B82E]/45'
                }`}
                alt="My Auction Squad"
              />
              {franchiseShortCode && (
                <span
                  className="inline-flex h-4 sm:h-5 items-center justify-center rounded-full px-1.5 font-display text-[10px] font-extrabold text-white shrink-0"
                  style={{
                    backgroundColor: franchiseAccentHex ?? '#1D4ED8',
                  }}
                >
                  {franchiseShortCode}
                </span>
              )}
              <span
                className={`font-display font-extrabold tracking-wide whitespace-nowrap shrink-0 hidden sm:inline ${
                  isVintage ? 'vintage-gold-text' : 'gold-metallic-text'
                } ${
                  compact ? 'text-xs' : 'text-sm'
                }`}
              >
                MY AUCTION SQUAD
              </span>
              <span
                className={`font-display text-[11px] font-extrabold tracking-wide whitespace-nowrap shrink-0 sm:hidden ${
                  isVintage ? 'vintage-gold-text' : 'gold-metallic-text'
                }`}
              >
                MAS
              </span>
              {!compact && (
                <>
                  <span className="text-slate-600 shrink-0 hidden md:inline" aria-hidden="true">
                    ·
                  </span>
                  <span className="truncate hidden md:inline md:max-w-xs font-mono-num text-[11px] font-semibold text-sky-200">
                    {roomBadge}
                  </span>
                </>
              )}
            </div>
          </div>

          {/* Right: DEV badge + Purse + Squad + Optional Actions + Achievements Trophy + Mute + Settings + Menu */}
          <div className="flex flex-nowrap items-center gap-1.5 shrink-0">
            {devModeEnabled && (
              <span
                data-top-dev-badge="true"
                className="rounded border border-[#E85D3F]/60 bg-[#E85D3F]/20 px-1.5 py-0.5 font-mono-num text-[9px] font-extrabold uppercase tracking-wider text-[#F5B041] whitespace-nowrap shrink-0"
              >
                DEV
              </span>
            )}
            {purseRemainingCr !== undefined && (
              <div
                aria-label="Purse Balance"
                className={`${isVintage ? 'vintage-bronze-pill' : 'neu-pill'} inline-flex items-center gap-1 px-2 sm:px-2.5 text-[11px] whitespace-nowrap shrink-0 ${
                  compact ? 'h-[28px]' : 'h-[30px]'
                }`}
              >
                <span className="text-[10px] font-medium text-slate-400 hidden md:inline">
                  Purse
                </span>
                <span
                  className={`font-mono-num font-bold tabular-nums ${
                    isVintage ? 'text-[#FBE497]' : 'text-[#F5B82E]'
                  }`}
                >
                  {formatCr(purseRemainingCr)}
                </span>
              </div>
            )}

            {squadCount !== undefined && maxSquadSize !== undefined && (
              <div
                aria-label="Squad Count"
                className={`${isVintage ? 'vintage-bronze-pill' : 'neu-pill'} inline-flex items-center gap-1 px-2 sm:px-2.5 text-[11px] whitespace-nowrap shrink-0 ${
                  compact ? 'h-[28px]' : 'h-[30px]'
                }`}
              >
                <span className="text-[10px] font-medium text-slate-400 hidden md:inline">
                  Squad
                </span>
                <span
                  className={`font-mono-num font-bold tabular-nums ${
                    isVintage ? 'text-[#F1F5F9]' : 'text-[#00E5FF]'
                  }`}
                >
                  {squadCount}/{maxSquadSize}
                </span>
              </div>
            )}

            {rightActions && (
              <div className="hidden sm:flex items-center gap-1.5 shrink-0">
                {rightActions}
              </div>
            )}

            <button
              type="button"
              onClick={handleOpenHistory}
              aria-label="Open League History and Achievements"
              title="Achievements & League History"
              className={`relative ${isVintage ? 'vintage-bronze-pill text-[#D4AF37] hover:border-[#D4AF37]' : 'neu-pill text-[#F5B82E] hover:border-[#F5B82E]/60'} neu-press inline-flex items-center justify-center shrink-0 ${
                compact ? 'h-7 w-7' : 'h-8 w-8'
              }`}
            >
              <Trophy className="h-3.5 w-3.5" />
              <span
                className={`absolute -top-1 -right-1 inline-flex h-3.5 min-w-[14px] items-center justify-center rounded-full px-0.5 font-mono-num text-[8px] font-extrabold text-[#0E1014] ${
                  isVintage ? 'bg-[#D4AF37]' : 'bg-[#F5B82E]'
                }`}
              >
                {seasons.length}
              </span>
            </button>

            <button
              type="button"
              onClick={toggleQuickMute}
              aria-label={isMuted ? 'Unmute audio [M]' : 'Mute audio [M]'}
              title={isMuted ? 'Unmute [M]' : 'Mute [M]'}
              className={`${isVintage ? 'vintage-bronze-pill hover:border-[#D4AF37]' : 'neu-pill hover:border-[#00E5FF]/50'} neu-press inline-flex items-center justify-center text-slate-200 shrink-0 ${
                compact ? 'h-7 w-7' : 'h-8 w-8'
              }`}
            >
              {isMuted ? (
                <VolumeX className="h-3.5 w-3.5 text-rose-400" />
              ) : (
                <Volume2 className={`h-3.5 w-3.5 ${isVintage ? 'text-[#D4AF37]' : 'text-[#00E5FF]'}`} />
              )}
            </button>

            <button
              type="button"
              onClick={() => {
                soundEngine.playButtonTouch();
                setMenuOpen(false);
                setSettingsOpen(true);
              }}
              aria-label="Open Arcade Settings"
              title="Settings"
              className={`${isVintage ? 'vintage-bronze-pill hover:border-[#D4AF37] hover:text-[#FBE497]' : 'neu-pill hover:border-[#F5B82E]/60 hover:text-[#F5B82E]'} neu-press inline-flex items-center justify-center text-slate-200 shrink-0 ${
                compact ? 'h-7 w-7' : 'h-8 w-8'
              }`}
            >
              <Settings className="h-3.5 w-3.5" />
            </button>

            <div ref={menuContainerRef} className="relative shrink-0">
              <button
                type="button"
                aria-label="Open Game Menu"
                aria-expanded={menuOpen}
                title="Save & Game Menu"
                onClick={() => {
                  soundEngine.playButtonTouch();
                  setMenuOpen((v) => !v);
                }}
                className={`${isVintage ? 'vintage-bronze-pill hover:border-[#D4AF37] hover:text-[#FBE497]' : 'neu-pill hover:border-[#00E5FF]/60 hover:text-[#00E5FF]'} neu-press inline-flex items-center justify-center text-slate-200 ${
                  compact ? 'h-7 w-7' : 'h-8 w-8'
                }`}
              >
                <MoreVertical className="h-3.5 w-3.5" />
              </button>

              {menuOpen && (
                <div
                  role="menu"
                  aria-label="Game Menu Options"
                  className="neu-card-highlight absolute right-0 mt-2 w-52 p-1.5 space-y-1 z-50 shadow-2xl"
                >
                  {canSaveCurrentGame && (
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        soundEngine.playButtonTouch();
                        setMenuOpen(false);
                        openSaveLoadModal('SAVE');
                      }}
                      className="w-full flex items-center gap-2.5 rounded-xl px-3 py-2 text-left text-xs font-extrabold text-[#F5B82E] hover:bg-white/[0.06]"
                    >
                      <Save className="h-3.5 w-3.5 shrink-0" />
                      <span>Save Game</span>
                    </button>
                  )}
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      soundEngine.playButtonTouch();
                      setMenuOpen(false);
                      openSaveLoadModal(canSaveCurrentGame ? 'SAVE' : 'LOAD');
                    }}
                    className="w-full flex items-center gap-2.5 rounded-xl px-3 py-2 text-left text-xs font-bold text-[#00E5FF] hover:bg-white/[0.06]"
                  >
                    <Database className="h-3.5 w-3.5 shrink-0" />
                    <span>Data / Save &amp; Load</span>
                  </button>
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      soundEngine.playButtonTouch();
                      setMenuOpen(false);
                      setSettingsOpen(true);
                    }}
                    className="w-full flex items-center gap-2.5 rounded-xl px-3 py-2 text-left text-xs font-semibold text-slate-200 hover:bg-white/[0.06]"
                  >
                    <Settings className="h-3.5 w-3.5 shrink-0" />
                    <span>Audio &amp; Sim Settings</span>
                  </button>
                  {canSaveCurrentGame && (
                    <button
                      type="button"
                      role="menuitem"
                      data-menu-main-menu="true"
                      onClick={() => {
                        soundEngine.playButtonTouch();
                        setMenuOpen(false);
                        returnToMainMenu();
                      }}
                      className="w-full flex items-center gap-2.5 rounded-xl border-t border-white/10 mt-1 pt-2 px-3 py-2 text-left text-xs font-extrabold text-amber-200 hover:bg-white/[0.06]"
                    >
                      <Home className="h-3.5 w-3.5 shrink-0 text-[#F5B82E]" />
                      <span>MAIN MENU</span>
                    </button>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      </header>

      {historyOpen && (
        <HistoryDrawer
          seasons={seasons}
          onClose={() => setHistoryOpen(false)}
        />
      )}

      {settingsOpen && (
        <ArcadeSettingsModal onClose={() => setSettingsOpen(false)} />
      )}
    </>
  );
};

interface ArcadeSettingsModalProps {
  onClose: () => void;
}

export const ArcadeSettingsModal: React.FC<ArcadeSettingsModalProps> = ({
  onClose,
}) => {
  const [confirmWipe, setConfirmWipe] = useState(false);
  const [devCodeInput, setDevCodeInput] = useState('');
  const [devCodeMsg, setDevCodeMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [pendingSimMode, setPendingSimMode] = useState<'real' | 'unreal' | null>(null);
  const [simToast, setSimToast] = useState<string | null>(null);
  const [audioSettings, setAudioSettings] = useState<AudioSettings>(() =>
    soundEngine.getSettings(),
  );
  const {
    canSaveCurrentGame,
    openSaveLoadModal,
    devModeUnlocked,
    devModeEnabled,
    unlockDevMode,
    toggleDevMode,
    simulationMode = 'unreal',
    simulationPhase = 'IDLE',
    onToggleSimulationMode,
  } = useSaveSystem();

  const simToggleUnlocked =
    simulationPhase === 'IDLE' || simulationPhase === 'POST_MATCH';

  useEffect(() => {
    return soundEngine.subscribe((next) => {
      setAudioSettings(next);
    });
  }, []);

  const handleSpeedChange = (simSpeed: SimSpeedPref) => {
    soundEngine.playButtonTouch();
    soundEngine.updateSettings({ simSpeed });
  };

  const handleWipeSaveData = () => {
    if (!confirmWipe) {
      soundEngine.playButtonTouch();
      setConfirmWipe(true);
      return;
    }
    soundEngine.playButtonTouch();
    soundEngine.resetSettings();
    triggerWipeAllSaveData();
    setConfirmWipe(false);
    onClose();
  };

  return (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Arcade Settings"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-3 sm:p-4"
        >
          <div className="neu-card w-full max-w-md max-h-[90dvh] overflow-y-auto neu-scroll p-4 sm:p-6 space-y-4">
            <div className="flex items-center justify-between border-b border-white/[0.08] pb-3">
              <h2 className="font-display text-2xl font-bold text-white">
                Arcade Settings
              </h2>
              <button
                type="button"
                onClick={() => {
                  soundEngine.playButtonTouch();
                  setConfirmWipe(false);
                  onClose();
                }}
                aria-label="Close Settings"
                className="neu-inset neu-press inline-flex h-9 w-9 items-center justify-center text-slate-300 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="space-y-3">
              {/* MUSIC Toggle & Slider */}
              <div className="neu-inset p-3.5 space-y-2.5">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2 min-w-0">
                    <Music className="h-4 w-4 text-[#00E5FF] shrink-0" />
                    <span className="text-xs font-bold uppercase tracking-wider text-white truncate">
                      T20 Anthem Music
                    </span>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={audioSettings.musicEnabled}
                    aria-label="Toggle Stadium Music"
                    onClick={() => {
                      soundEngine.updateSettings({
                        musicEnabled: !audioSettings.musicEnabled,
                      });
                      soundEngine.playButtonTouch();
                    }}
                    className={`neu-press min-w-[58px] rounded-full px-3 py-1 text-xs font-bold ${
                      audioSettings.musicEnabled
                        ? 'bg-[#00E5FF] text-[#090D1A]'
                        : 'bg-[#12192E] text-slate-400 border border-white/10'
                    }`}
                  >
                    {audioSettings.musicEnabled ? 'ON' : 'OFF'}
                  </button>
                </div>
                <div className="flex items-center gap-3">
                  <span className="text-[11px] font-mono-num text-slate-400 w-10 tabular-nums">
                    {Math.round(audioSettings.musicVolume * 100)}%
                  </span>
                  <input
                    type="range"
                    aria-label="Music Volume"
                    min={0}
                    max={100}
                    value={Math.round(audioSettings.musicVolume * 100)}
                    onChange={(e) =>
                      soundEngine.updateSettings({
                        musicVolume: Number(e.target.value) / 100,
                      })
                    }
                    className="flex-1 accent-[#00E5FF] cursor-pointer"
                  />
                </div>
              </div>

              {/* SFX Toggle & Slider */}
              <div className="neu-inset p-3.5 space-y-2.5">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Volume2 className="h-4 w-4 text-[#F5B82E]" />
                    <span className="text-xs font-bold uppercase tracking-wider text-white">
                      SFX Volume
                    </span>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={audioSettings.sfxEnabled}
                    aria-label="Toggle Sound Effects"
                    onClick={() => {
                      const next = !audioSettings.sfxEnabled;
                      soundEngine.updateSettings({ sfxEnabled: next });
                      if (next) soundEngine.playButtonTouch();
                    }}
                    className={`neu-press min-w-[58px] rounded-full px-3 py-1 text-xs font-bold ${
                      audioSettings.sfxEnabled
                        ? 'bg-[#F5B82E] text-[#090D1A]'
                        : 'bg-[#12192E] text-slate-400 border border-white/10'
                    }`}
                  >
                    {audioSettings.sfxEnabled ? 'ON' : 'OFF'}
                  </button>
                </div>
                <div className="flex items-center gap-3">
                  <span className="text-[11px] font-mono-num text-slate-400 w-10 tabular-nums">
                    {Math.round(audioSettings.sfxVolume * 100)}%
                  </span>
                  <input
                    type="range"
                    aria-label="SFX Volume"
                    min={0}
                    max={100}
                    value={Math.round(audioSettings.sfxVolume * 100)}
                    onChange={(e) =>
                      soundEngine.updateSettings({
                        sfxVolume: Number(e.target.value) / 100,
                      })
                    }
                    className="flex-1 accent-[#F5B82E] cursor-pointer"
                  />
                </div>
              </div>

              {/* SCREEN SHAKE & SIM SPEED */}
              <div className="grid grid-cols-1 gap-2.5">
                <div className="neu-inset p-3.5 flex items-center justify-between gap-3 min-w-0">
                  <div className="flex items-center gap-2 min-w-0">
                    <Vibrate className="h-4 w-4 text-emerald-400 shrink-0" />
                    <span className="text-xs font-bold text-white whitespace-nowrap">
                      Screen Shake
                    </span>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={audioSettings.screenShakeEnabled}
                    aria-label="Toggle Screen Shake"
                    onClick={() => {
                      soundEngine.updateSettings({
                        screenShakeEnabled: !audioSettings.screenShakeEnabled,
                      });
                      soundEngine.playButtonTouch();
                    }}
                    className={`neu-press min-w-[52px] shrink-0 rounded-full px-2.5 py-1 text-[11px] font-bold ${
                      audioSettings.screenShakeEnabled
                        ? 'bg-emerald-400 text-[#090D1A]'
                        : 'bg-[#12192E] text-slate-400 border border-white/10'
                    }`}
                  >
                    {audioSettings.screenShakeEnabled ? 'ON' : 'OFF'}
                  </button>
                </div>

                <div className="neu-inset p-3.5 flex items-center justify-between gap-3 min-w-0">
                  <div className="flex items-center gap-2 min-w-0">
                    <Gauge className="h-4 w-4 text-[#00E5FF] shrink-0" />
                    <span className="text-xs font-bold text-white whitespace-nowrap">
                      Sim Speed
                    </span>
                  </div>
                  <div className="flex items-center gap-1 shrink-0 rounded-full bg-[#090D1A] p-0.5 border border-white/10">
                    {(['0.50X', '0.75X'] as const).map((sp) => (
                      <button
                        key={sp}
                        type="button"
                        aria-pressed={audioSettings.simSpeed === sp}
                        onClick={() => handleSpeedChange(sp)}
                        className={`rounded-full font-mono-num tabular-nums px-2.5 py-0.5 text-[10px] font-extrabold whitespace-nowrap ${
                          audioSettings.simSpeed === sp
                            ? sp === '0.75X'
                              ? 'bg-[#F5B82E] text-[#090D1A]'
                              : 'bg-[#00E5FF] text-[#090D1A]'
                            : 'text-slate-400 hover:text-white'
                        }`}
                      >
                        {sp === '0.50X' ? '0.50x' : '0.75x'}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* Data / 6-Slot Save & Load */}
              <div className="neu-inset p-3.5 flex items-center justify-between gap-3">
                <div className="flex items-center gap-2 min-w-0">
                  <Database className="h-4 w-4 text-[#00E5FF] shrink-0" />
                  <span className="text-xs font-bold text-white truncate">
                    Data / Save &amp; Load (6 Slots)
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    soundEngine.playButtonTouch();
                    onClose();
                    openSaveLoadModal(canSaveCurrentGame ? 'SAVE' : 'LOAD');
                  }}
                  className="neu-press rounded-lg border border-[#00E5FF]/50 bg-[#00E5FF]/15 px-3 py-1.5 text-[11px] font-extrabold text-[#00E5FF] hover:bg-[#00E5FF] hover:text-[#090D1A] whitespace-nowrap shrink-0"
                >
                  Open Slots
                </button>
              </div>

              {/* Wipe All Save Data (2-Step Safe Confirm) */}
              <div className="neu-inset border-rose-500/25 p-3.5 flex items-center justify-between gap-3">
                <div className="flex items-center gap-2 min-w-0">
                  <Trash2 className="h-4 w-4 text-rose-400 shrink-0" />
                  <span className="text-xs font-bold text-rose-200 truncate">
                    {confirmWipe
                      ? 'Confirm erasing all saved seasons?'
                      : 'Wipe All Save Data'}
                  </span>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  {confirmWipe && (
                    <button
                      type="button"
                      onClick={() => {
                        soundEngine.playButtonTouch();
                        setConfirmWipe(false);
                      }}
                      className="rounded-lg border border-white/15 px-2.5 py-1.5 text-[11px] font-semibold text-slate-300 hover:text-white"
                    >
                      Cancel
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={handleWipeSaveData}
                    className={`neu-press rounded-lg px-3 py-1.5 text-[11px] font-extrabold whitespace-nowrap ${
                      confirmWipe
                        ? 'bg-rose-600 text-white hover:bg-rose-500'
                        : 'border border-rose-500/50 bg-rose-950/50 text-rose-300 hover:bg-rose-600 hover:text-white'
                    }`}
                  >
                    {confirmWipe ? 'Confirm Wipe' : 'Wipe Save'}
                  </button>
                </div>
              </div>

              {/* Developer Mode / Debug Code */}
              <div className="neu-inset border-[#F5B041]/25 p-3.5 space-y-2.5">
                <div className="flex items-center justify-between gap-2 min-w-0">
                  <div className="flex items-center gap-2 min-w-0">
                    <KeyRound className="h-4 w-4 text-[#F5B041] shrink-0" />
                    <span className="text-xs font-bold text-[#F8F6F0] truncate">
                      Developer Tools (Code: 2006)
                    </span>
                  </div>
                  {devModeUnlocked && (
                    <button
                      type="button"
                      data-dev-mode-badge="true"
                      onClick={() => {
                        soundEngine.playButtonTouch();
                        toggleDevMode?.();
                      }}
                      className={`neu-press min-h-[40px] rounded-full px-3 py-1 font-mono-num text-[10.5px] font-extrabold whitespace-nowrap shrink-0 border ${
                        devModeEnabled
                          ? 'border-[#F5B041]/70 bg-[#F5B041]/20 text-[#F5B041]'
                          : 'border-white/15 bg-[#141418] text-[#A3A097]'
                      }`}
                    >
                      {devModeEnabled ? 'DEV MODE: ON' : 'DEV MODE: OFF'}
                    </button>
                  )}
                </div>

                {!devModeUnlocked ? (
                  <div className="flex items-center gap-2">
                    <input
                      type="password"
                      inputMode="numeric"
                      maxLength={8}
                      value={devCodeInput}
                      onChange={(e) => {
                        setDevCodeInput(e.target.value.replace(/\D/g, ''));
                        setDevCodeMsg(null);
                      }}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          const ok = unlockDevMode?.(devCodeInput) ?? false;
                          if (ok) {
                            soundEngine.playSoldHammer();
                            setDevCodeMsg({
                              ok: true,
                              text: 'DEV MODE ON — toggle OFF anytime to restore exact original Purse & Treasury.',
                            });
                            setDevCodeInput('');
                          } else {
                            soundEngine.playButtonTouch();
                            setDevCodeMsg({ ok: false, text: 'Invalid code.' });
                          }
                        }
                      }}
                      aria-label="Developer Mode debug passcode"
                      data-dev-code-input="true"
                      placeholder="Enter 4-digit code..."
                      className="flex-1 min-w-0 min-h-[44px] rounded-lg border border-[#2B2B33] bg-[#0B0B0D] px-3 py-2 font-mono-num text-xs text-[#F8F6F0] placeholder:text-[#A3A097]/60 focus:border-[#F5B041] focus:outline-none"
                    />
                    <button
                      type="button"
                      data-dev-code-unlock="true"
                      onClick={() => {
                        const ok = unlockDevMode?.(devCodeInput) ?? false;
                        if (ok) {
                          soundEngine.playSoldHammer();
                          setDevCodeMsg({
                            ok: true,
                            text: 'DEV MODE ON — toggle OFF anytime to restore exact original Purse & Treasury.',
                          });
                          setDevCodeInput('');
                        } else {
                          soundEngine.playButtonTouch();
                          setDevCodeMsg({ ok: false, text: 'Invalid code.' });
                        }
                      }}
                      className="neu-press min-h-[44px] rounded-lg border border-[#F5B041]/55 bg-[#F5B041]/15 px-3.5 py-2 text-xs font-extrabold text-[#F5B041] hover:bg-[#F5B041] hover:text-[#0B0B0D] whitespace-nowrap shrink-0"
                    >
                      Unlock
                    </button>
                  </div>
                ) : (
                  <p className="text-[11px] leading-relaxed text-[#A3A097]">
                    {devModeEnabled
                      ? 'Active: unlimited INR ₹ test funds & jersey previews enabled. Toggle OFF to restore your exact original Auction Purse and Club Treasury.'
                      : 'Paused: exact original Auction Purse and Club Treasury balances have been restored.'}
                  </p>
                )}

                {devCodeMsg && (
                  <p
                    className={`text-[11px] font-semibold ${
                      devCodeMsg.ok ? 'text-[#22C55E]' : 'text-[#E85D3F]'
                    }`}
                  >
                    {devCodeMsg.text}
                  </p>
                )}
              </div>
              {/* Real vs. Unreal Global Simulation Mode Toggle (strictly below Developer Tools) */}
              <div
                data-settings-sim-mode="true"
                className="neu-inset border-[#38BDF8]/30 p-3.5 space-y-2.5"
              >
                <div className="flex items-center justify-between gap-2 min-w-0">
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span className="text-xs font-bold text-[#F8F6F0]">
                        Real vs. Unreal Mode
                      </span>
                      {!simToggleUnlocked && (
                        <span className="text-[10px] font-bold uppercase text-[#F5B041]">
                          Locked
                        </span>
                      )}
                    </div>
                    <p className="mt-0.5 text-[10.5px] leading-snug text-[#A3A097]">
                      {simulationMode === 'real'
                        ? 'ON (Real): Full animated playable match view & celebrations.'
                        : 'OFF (Unreal · Default): Classic pitch markers & text-only sim.'}
                    </p>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={simulationMode === 'real'}
                    aria-label="Toggle Real vs. Unreal Mode"
                    data-settings-sim-toggle="true"
                    disabled={!simToggleUnlocked}
                    onClick={() => {
                      if (!simToggleUnlocked) return;
                      soundEngine.playButtonTouch();
                      const nextMode = simulationMode === 'real' ? 'unreal' : 'real';
                      setPendingSimMode(nextMode);
                    }}
                    className={`neu-press min-h-[44px] min-w-[78px] shrink-0 rounded-full px-3 py-1.5 text-[11px] font-extrabold border whitespace-nowrap transition ${
                      !simToggleUnlocked
                        ? 'border-white/10 bg-[#141418] text-slate-500 cursor-not-allowed opacity-60'
                        : simulationMode === 'real'
                          ? 'border-[#10B981]/70 bg-[#10B981]/20 text-[#6EE7B7]'
                          : 'border-[#F5B041]/60 bg-[#F5B041]/15 text-[#F5B041]'
                    }`}
                  >
                    {!simToggleUnlocked
                      ? 'LOCKED'
                      : simulationMode === 'real'
                        ? 'REAL: ON'
                        : 'UNREAL'}
                  </button>
                </div>

                {!simToggleUnlocked && (
                  <p className="text-[10.5px] text-[#F5B041]/90">
                    Post-match only: finish the active match before switching modes.
                  </p>
                )}

                {pendingSimMode && (
                  <div
                    role="alertdialog"
                    aria-label="Save Data Warning Before Switching Mode"
                    data-sim-mode-warning="true"
                    className="rounded-xl border border-[#F5B041]/55 bg-[#0B0B0D] p-3 space-y-2.5"
                  >
                    <p className="text-[11px] font-bold text-[#F5B041]">
                      Save your data first before switching to{' '}
                      {pendingSimMode === 'real' ? 'Real Mode (ON)' : 'Unreal Mode (OFF)'}
                    </p>
                    <p className="text-[10.5px] leading-relaxed text-[#A3A097]">
                      Switching protects past stats, overs, NRR, purses, and Legacy Vault records. Save first to guard against crashes or lost progress; changes apply only to future matches.
                    </p>
                    <div className="flex flex-wrap items-center gap-1.5">
                      {canSaveCurrentGame && (
                        <button
                          type="button"
                          onClick={() => {
                            soundEngine.playButtonTouch();
                            const target = pendingSimMode;
                            setPendingSimMode(null);
                            openSaveLoadModal('SAVE');
                            onToggleSimulationMode?.(target);
                            setSimToast(
                              target === 'real'
                                ? 'DEV NOTICE: Real Mode enabled — animated match controls active for future fixtures.'
                                : 'Unreal Mode enabled — classic marker text simulation active for future fixtures.',
                            );
                          }}
                          className="neu-press min-h-[40px] flex-1 rounded-lg bg-[#F5B041] px-2.5 text-[10.5px] font-extrabold text-[#0B0B0D] whitespace-nowrap"
                        >
                          Save &amp; Switch
                        </button>
                      )}
                      <button
                        type="button"
                        data-confirm-sim-switch="true"
                        onClick={() => {
                          soundEngine.playSoldHammer();
                          const target = pendingSimMode;
                          setPendingSimMode(null);
                          onToggleSimulationMode?.(target);
                          setSimToast(
                            target === 'real'
                              ? 'DEV NOTICE: Real Mode ON — animated rigs & batting/bowling HUD active for future matches.'
                              : 'Unreal Mode OFF (Default) — classic pitch markers & text-only sim active for future matches.',
                          );
                        }}
                        className="neu-press min-h-[40px] flex-1 rounded-lg border border-[#38BDF8]/55 bg-[#38BDF8]/15 px-2.5 text-[10.5px] font-extrabold text-[#BAE6FD] whitespace-nowrap"
                      >
                        Switch Now
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          soundEngine.playButtonTouch();
                          setPendingSimMode(null);
                        }}
                        className="min-h-[40px] rounded-lg border border-white/15 px-3 text-[10.5px] font-semibold text-slate-300 hover:text-white whitespace-nowrap"
                      >
                        Cancel
                      </button>
                    </div>
                  </div>
                )}

                {simToast && (
                  <div
                    role="status"
                    data-sim-mode-toast="true"
                    className="rounded-lg border border-[#10B981]/45 bg-[#10B981]/10 px-2.5 py-1.5 font-mono-num text-[10.5px] font-semibold text-[#6EE7B7]"
                  >
                    {simToast}
                  </div>
                )}
              </div>
            </div>

            <div className="flex items-center justify-end pt-1">
              <button
                type="button"
                onClick={() => {
                  soundEngine.playButtonTouch();
                  setConfirmWipe(false);
                  setPendingSimMode(null);
                  onClose();
                }}
                className="gold-metallic-btn neu-press min-h-[44px] rounded-xl px-6 py-2 text-xs font-bold"
              >
                Done
              </button>
            </div>
          </div>
        </div>
  );
};

interface BottomNavDockProps {
  activeTab: DockTabId;
  onSelectTab: (tab: DockTabId) => void;
  disabledTabs?: DockTabId[];
  compact?: boolean;
  theme?: 'default' | 'vintage';
  showTradesTab?: boolean;
}

const DOCK_ITEMS: Array<{
  id: DockTabId;
  label: string;
  Icon: React.FC<{ className?: string }>;
}> = [
  { id: 'AUCTION', label: 'AUCTION', Icon: Gavel },
  { id: 'SQUAD', label: 'SQUAD', Icon: Users },
  { id: 'MATCHES', label: 'MATCHES', Icon: Swords },
  { id: 'STANDINGS', label: 'STANDINGS', Icon: BarChart3 },
  { id: 'AWARDS', label: 'AWARDS', Icon: Award },
];

const TRADES_DOCK_ITEM: {
  id: DockTabId;
  label: string;
  Icon: React.FC<{ className?: string }>;
} = { id: 'TRADES', label: 'TRADES', Icon: ArrowLeftRight };

export const BottomNavDock: React.FC<BottomNavDockProps> = ({
  activeTab,
  onSelectTab,
  disabledTabs = [],
  compact = false,
  theme = 'default',
  showTradesTab = false,
}) => {
  const isVintage = theme === 'vintage';
  const visibleItems = showTradesTab ? [...DOCK_ITEMS, TRADES_DOCK_ITEM] : DOCK_ITEMS;
  return (
    <nav
      aria-label="Primary Game Navigation Dock"
      className={`shrink-0 z-30 flex justify-center items-center ${
        isVintage
          ? 'bg-gradient-to-t from-[#090A0D] via-[#0E1014]/94 to-transparent'
          : 'bg-gradient-to-t from-[#070812] via-[#070812]/95 to-transparent'
      } ${
        compact
          ? isVintage
            ? 'h-[38px] px-3 py-0.5 border-t border-[#9C7A3C]/40'
            : 'h-[38px] px-3 py-0.5 border-t border-blue-400/10'
          : 'px-2 pb-2 pt-1.5 safe-area-pb'
      }`}
    >
      <div
        className={`${
          isVintage
            ? 'vintage-bronze-pill bg-[#0E1014]/94'
            : 'neu-pill bg-[#120D24]/95'
        } flex items-center max-w-full overflow-x-auto neu-scroll backdrop-blur-md ${
          compact
            ? 'h-[30px] w-full max-w-[780px] justify-center gap-1 px-1.5 py-0.5'
            : 'gap-0.5 sm:gap-2 px-1.5 py-1'
        }`}
      >
        {visibleItems.map(({ id, label, Icon }) => {
          const isActive = activeTab === id;
          const isDisabled = disabledTabs.includes(id);
          return (
            <button
              key={id}
              type="button"
              disabled={isDisabled}
              aria-current={isActive ? 'page' : undefined}
              onClick={() => {
                if (isDisabled) return;
                soundEngine.playCardSlide();
                onSelectTab(id);
              }}
              title={
                isDisabled
                  ? `${label} unlocks after the Auction concludes`
                  : label
              }
              className={`relative neu-press flex items-center justify-center gap-1.5 rounded-full font-display font-bold tracking-wider whitespace-nowrap transition-all ${
                compact
                  ? 'flex-1 max-w-[146px] px-2 py-1 text-[10px]'
                  : 'shrink-0 px-3 py-1.5 text-[11px]'
              } ${
                isDisabled
                  ? isVintage
                    ? 'text-slate-500/75 cursor-not-allowed'
                    : 'text-slate-600 cursor-not-allowed'
                  : isActive
                    ? isVintage
                      ? 'bg-gradient-to-b from-[#2B2314] to-[#16130D] text-[#FBE497] border border-[#D4AF37]/55 shadow-[inset_0_1px_0_rgba(251,228,151,0.3)]'
                      : 'bg-[#221542] text-[#F5B82E] shadow-[inset_2px_2px_6px_#05040D]'
                    : 'text-slate-400 hover:text-slate-100'
              }`}
            >
              <Icon className="h-3 w-3 sm:h-3.5 sm:w-3.5 shrink-0" />
              <span className="hidden xs:inline sm:inline">{label}</span>
              {isActive && (
                <span
                  aria-hidden="true"
                  className={`absolute bottom-0.5 left-1/2 -translate-x-1/2 rounded-full ${
                    isVintage
                      ? 'bg-[#D4AF37] shadow-[0_0_8px_#D4AF37]'
                      : 'bg-[#F5B82E] shadow-[0_0_8px_#F5B82E]'
                  } ${
                    compact ? 'h-[2px] w-6' : 'h-[2.5px] w-7'
                  }`}
                />
              )}
            </button>
          );
        })}
      </div>
    </nav>
  );
};
