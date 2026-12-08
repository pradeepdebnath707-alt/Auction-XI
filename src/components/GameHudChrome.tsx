import React, { useEffect, useState } from 'react';
import {
  Award,
  BarChart3,
  Gauge,
  Gavel,
  Music,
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
import { AudioSettings, SimSpeedPref, soundEngine } from '../utils/soundEngine';
import { HistoryDrawer } from './HistoryDrawer';

export type DockTabId = 'AUCTION' | 'SQUAD' | 'MATCHES' | 'STANDINGS' | 'AWARDS';

interface TopHudBarProps {
  roomBadge: string;
  purseRemainingCr?: number;
  squadCount?: number;
  maxSquadSize?: number;
  franchiseShortCode?: string;
  franchiseAccentHex?: string;
  rightActions?: React.ReactNode;
}

export const TopHudBar: React.FC<TopHudBarProps> = ({
  roomBadge,
  purseRemainingCr,
  squadCount,
  maxSquadSize,
  franchiseShortCode,
  franchiseAccentHex,
  rightActions,
}) => {
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [confirmWipe, setConfirmWipe] = useState(false);
  const [seasons, setSeasons] = useState<SavedLeagueSeason[]>(() =>
    loadLeagueHistory(),
  );
  const [audioSettings, setAudioSettings] = useState<AudioSettings>(() =>
    soundEngine.getSettings(),
  );
  const [isMuted, setIsMuted] = useState<boolean>(soundEngine.muted);

  useEffect(() => {
    return soundEngine.subscribe((next) => {
      setAudioSettings(next);
      setIsMuted(soundEngine.muted);
    });
  }, []);

  useEffect(() => {
    return subscribeLeagueHistory((updated) => {
      setSeasons(updated);
    });
  }, []);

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
  };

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
    setSettingsOpen(false);
  };

  return (
    <>
      <header
        aria-label="Broadcast Resource Bar"
        className="shrink-0 z-30 border-b border-white/[0.07] bg-[#0A0F1E]/90 backdrop-blur-md px-3 py-2 sm:px-6"
      >
        <div className="mx-auto flex max-w-[1340px] flex-wrap items-center justify-between gap-2">
          {/* Left: Minimal Mode / Franchise Pill */}
          <div className="flex items-center gap-2 min-w-0">
            <div className="neu-pill inline-flex items-center gap-2 px-3 py-1.5 text-xs">
              {franchiseShortCode && (
                <span
                  className="inline-flex h-5 items-center justify-center rounded-full px-1.5 font-display text-[11px] font-extrabold text-white"
                  style={{
                    backgroundColor: franchiseAccentHex ?? '#1D4ED8',
                  }}
                >
                  {franchiseShortCode}
                </span>
              )}
              <span className="font-display text-sm font-extrabold tracking-wide gold-metallic-text whitespace-nowrap">
                AUCTION XI
              </span>
              <span className="text-slate-600" aria-hidden="true">
                ·
              </span>
              <span className="truncate max-w-[155px] sm:max-w-xs font-semibold text-slate-200">
                {roomBadge}
              </span>
            </div>
          </div>

          {/* Right: Purse + Squad + Optional Actions + History Trophy + Mute + Settings Gear */}
          <div className="flex items-center gap-1.5 sm:gap-2 flex-wrap">
            {purseRemainingCr !== undefined && (
              <div
                aria-label="Purse Balance"
                className="neu-pill inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 text-xs"
              >
                <span className="text-[11px] font-medium text-slate-400 hidden xs:inline">
                  Purse
                </span>
                <span className="font-mono-num font-bold text-[#F5B82E] tabular-nums">
                  {formatCr(purseRemainingCr)}
                </span>
              </div>
            )}

            {squadCount !== undefined && maxSquadSize !== undefined && (
              <div
                aria-label="Squad Count"
                className="neu-pill inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 text-xs"
              >
                <span className="text-[11px] font-medium text-slate-400 hidden xs:inline">
                  Squad
                </span>
                <span className="font-mono-num font-bold text-[#00E5FF] tabular-nums">
                  {squadCount}/{maxSquadSize}
                </span>
              </div>
            )}

            {rightActions}

            <button
              type="button"
              onClick={handleOpenHistory}
              aria-label="Open League History"
              title="League History"
              className="relative neu-pill neu-press inline-flex h-9 w-9 items-center justify-center text-[#F5B82E] hover:border-[#F5B82E]/60"
            >
              <Trophy className="h-4 w-4" />
              {seasons.length > 0 && (
                <span className="absolute -top-1 -right-1 inline-flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[#F5B82E] px-1 font-mono-num text-[9px] font-extrabold text-[#090D1A]">
                  {seasons.length}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={toggleQuickMute}
              aria-label={isMuted ? 'Unmute audio [M]' : 'Mute audio [M]'}
              title={isMuted ? 'Unmute [M]' : 'Mute [M]'}
              className="neu-pill neu-press inline-flex h-9 w-9 items-center justify-center text-slate-200 hover:border-[#00E5FF]/50"
            >
              {isMuted ? (
                <VolumeX className="h-4 w-4 text-rose-400" />
              ) : (
                <Volume2 className="h-4 w-4 text-[#00E5FF]" />
              )}
            </button>

            <button
              type="button"
              onClick={() => {
                soundEngine.playButtonTouch();
                setConfirmWipe(false);
                setSettingsOpen(true);
              }}
              aria-label="Open Arcade Settings"
              title="Settings"
              className="neu-pill neu-press inline-flex h-9 w-9 items-center justify-center text-slate-200 hover:border-[#F5B82E]/60 hover:text-[#F5B82E]"
            >
              <Settings className="h-4 w-4" />
            </button>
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
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Arcade Settings"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4"
        >
          <div className="neu-card w-full max-w-md p-5 sm:p-6 space-y-4">
            <div className="flex items-center justify-between border-b border-white/[0.08] pb-3">
              <h2 className="font-display text-2xl font-bold text-white">
                Arcade Settings
              </h2>
              <button
                type="button"
                onClick={() => {
                  soundEngine.playButtonTouch();
                  setConfirmWipe(false);
                  setSettingsOpen(false);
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
                  <div className="flex items-center gap-2">
                    <Music className="h-4 w-4 text-[#00E5FF]" />
                    <span className="text-xs font-bold uppercase tracking-wider text-white">
                      Music Volume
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
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                <div className="neu-inset p-3 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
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
                    className={`neu-press min-w-[52px] rounded-full px-2.5 py-1 text-[11px] font-bold ${
                      audioSettings.screenShakeEnabled
                        ? 'bg-emerald-400 text-[#090D1A]'
                        : 'bg-[#12192E] text-slate-400 border border-white/10'
                    }`}
                  >
                    {audioSettings.screenShakeEnabled ? 'ON' : 'OFF'}
                  </button>
                </div>

                <div className="neu-inset p-3 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Gauge className="h-4 w-4 text-[#00E5FF] shrink-0" />
                    <span className="text-xs font-bold text-white whitespace-nowrap">
                      Sim Speed
                    </span>
                  </div>
                  <div className="flex items-center gap-1 rounded-full bg-[#090D1A] p-0.5 border border-white/10">
                    {(['NORMAL', 'FAST'] as const).map((sp) => (
                      <button
                        key={sp}
                        type="button"
                        aria-pressed={audioSettings.simSpeed === sp}
                        onClick={() => handleSpeedChange(sp)}
                        className={`rounded-full px-2.5 py-0.5 text-[10px] font-extrabold ${
                          audioSettings.simSpeed === sp
                            ? sp === 'FAST'
                              ? 'bg-[#F5B82E] text-[#090D1A]'
                              : 'bg-[#00E5FF] text-[#090D1A]'
                            : 'text-slate-400 hover:text-white'
                        }`}
                      >
                        {sp === 'NORMAL' ? 'Normal' : 'Fast'}
                      </button>
                    ))}
                  </div>
                </div>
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
            </div>

            <div className="flex items-center justify-between pt-1">
              <button
                type="button"
                onClick={() => soundEngine.playSoldHammer()}
                className="neu-inset neu-press px-4 py-2 text-xs font-semibold text-[#F5B82E] hover:border-[#F5B82E]/50"
              >
                Test SFX
              </button>
              <button
                type="button"
                onClick={() => {
                  soundEngine.playButtonTouch();
                  setConfirmWipe(false);
                  setSettingsOpen(false);
                }}
                className="gold-metallic-btn neu-press rounded-xl px-6 py-2 text-xs font-bold"
              >
                Done
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};

interface BottomNavDockProps {
  activeTab: DockTabId;
  onSelectTab: (tab: DockTabId) => void;
  disabledTabs?: DockTabId[];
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

export const BottomNavDock: React.FC<BottomNavDockProps> = ({
  activeTab,
  onSelectTab,
  disabledTabs = [],
}) => {
  return (
    <nav
      aria-label="Primary Game Navigation Dock"
      className="shrink-0 z-30 px-3 pb-2.5 pt-1.5 flex justify-center bg-gradient-to-t from-[#0A0F1E] via-[#0A0F1E]/95 to-transparent"
    >
      <div className="neu-pill flex items-center gap-1 sm:gap-2 px-2 py-1.5 bg-[#0E1528]/95 backdrop-blur-md">
        {DOCK_ITEMS.map(({ id, label, Icon }) => {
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
              className={`relative neu-press flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[11px] font-bold tracking-wider whitespace-nowrap shrink-0 transition-all ${
                isDisabled
                  ? 'text-slate-600 cursor-not-allowed'
                  : isActive
                    ? 'bg-[#16213E] text-[#00E5FF] shadow-[inset_2px_2px_6px_#060913]'
                    : 'text-slate-400 hover:text-slate-100'
              }`}
            >
              <Icon className="h-3.5 w-3.5 shrink-0" />
              <span className="hidden xs:inline sm:inline">{label}</span>
              {isActive && (
                <span
                  aria-hidden="true"
                  className="absolute bottom-0.5 left-1/2 -translate-x-1/2 h-[2.5px] w-7 rounded-full bg-[#00E5FF] shadow-[0_0_8px_#00E5FF]"
                />
              )}
            </button>
          );
        })}
      </div>
    </nav>
  );
};
