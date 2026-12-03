import React, { useRef, useState } from 'react';
import { Heart, SlidersHorizontal, X } from 'lucide-react';
import type { PlayerPanelViewModel } from './buildPlayerPanelModel';
import ControlsTab from '../../panelTab/ControlsTab';
import { Popover } from '../../modal/settings/kit';

type FloatingControlsPanelProps = {
    panel: PlayerPanelViewModel['panelProps'];
};

/**
 * The player controls live in their own floating window, separate from the fixed lyrics rail.
 * The small floating switch is only an entry point; opening the controls never changes either
 * side panel's layout or contents.
 */
const FloatingControlsPanel: React.FC<FloatingControlsPanelProps> = ({ panel }) => {
    const anchorRef = useRef<HTMLButtonElement>(null);
    const [open, setOpen] = useState(false);
    const { playback, account } = panel;
    const song = playback.currentSong;

    return (
        <>
            <div className="st-window fixed right-[calc(clamp(256px,22vw,340px)_+_16px)] top-4 z-[70] max-[900px]:right-4">
                <button
                    ref={anchorRef}
                    type="button"
                    aria-label="打开悬浮控制面板"
                    aria-haspopup="dialog"
                    aria-expanded={open}
                    onClick={() => setOpen(value => !value)}
                    className={`grid h-10 w-10 place-items-center rounded-full border shadow-lg backdrop-blur-xl transition-colors ${open
                        ? (account.isDaylight ? 'border-black/10 bg-white text-zinc-900' : 'border-white/15 bg-zinc-800 text-white')
                        : (account.isDaylight ? 'border-black/10 bg-white/90 text-zinc-600 hover:bg-white' : 'border-white/10 bg-[#17181d]/90 text-zinc-300 hover:bg-[#24252b]')}`}
                    title="控制面板"
                >
                    <SlidersHorizontal size={18} />
                </button>
            </div>

            <Popover
                anchorRef={anchorRef}
                open={open}
                onClose={() => setOpen(false)}
                detached
                role="dialog"
                aria-label="悬浮控制面板"
                className="w-[min(420px,calc(100vw-32px))] max-h-[min(760px,calc(100vh-32px))] rounded-2xl p-4"
            >
                <div className="mb-4 flex min-w-0 items-center gap-3">
                    <div className="h-12 w-12 shrink-0 overflow-hidden rounded-xl bg-white/[0.08]">
                        {playback.coverUrl ? (
                            <img src={playback.coverUrl} alt="" className="h-full w-full object-cover" />
                        ) : <div className="grid h-full w-full place-items-center text-zinc-500">♫</div>}
                    </div>
                    <div className="min-w-0 flex-1">
                        <div className="truncate text-sm font-semibold">{song?.name || '暂无正在播放的歌曲'}</div>
                        <div className="mt-1 truncate text-xs text-[color:var(--st-t2)]">
                            {song?.artists?.map(artist => artist.name).join(' / ') || '播放器控制'}
                        </div>
                    </div>
                    <button
                        type="button"
                        aria-label={playback.isLiked ? '取消喜欢' : '喜欢'}
                        onClick={playback.onLike}
                        className={`grid h-9 w-9 shrink-0 place-items-center rounded-lg ${playback.isLiked ? 'text-pink-400' : 'text-[color:var(--st-t2)] hover:bg-white/[0.06]'}`}
                    >
                        <Heart size={18} fill={playback.isLiked ? 'currentColor' : 'none'} />
                    </button>
                    <button
                        type="button"
                        aria-label="关闭控制面板"
                        onClick={() => setOpen(false)}
                        className="grid h-9 w-9 shrink-0 place-items-center rounded-lg text-[color:var(--st-t2)] hover:bg-white/[0.06]"
                    >
                        <X size={17} />
                    </button>
                </div>

                <div className="max-h-[min(620px,calc(100vh-120px))] overflow-y-auto overscroll-contain pr-1">
                    <ControlsTab
                        loopMode={playback.loopMode}
                        onToggleLoop={playback.onToggleLoop}
                        onGenerateAITheme={playback.onGenerateAITheme}
                        isGeneratingTheme={playback.isGeneratingTheme}
                        canGenerateAITheme={playback.canGenerateAITheme}
                        theme={playback.theme}
                        onThemeChange={playback.onThemeChange}
                        onBgModeChange={playback.onBgModeChange}
                        hasCustomTheme={playback.hasCustomTheme}
                        themeSourceModel={playback.themeSourceModel}
                        defaultTheme={playback.defaultTheme}
                        daylightTheme={playback.daylightTheme}
                        visualizerMode={playback.visualizerMode}
                        onVisualizerModeChange={playback.onVisualizerModeChange}
                        useCoverColorBg={account.useCoverColorBg}
                        onToggleCoverColorBg={account.onToggleCoverColorBg}
                        transparentPlayerBackground={playback.transparentPlayerBackground}
                        onToggleTransparentPlayerBackground={playback.onToggleTransparentPlayerBackground}
                        isDaylight={account.isDaylight}
                        onToggleDaylight={account.onToggleDaylight}
                        volume={playback.volume}
                        isMuted={playback.isMuted}
                        onVolumePreview={playback.onVolumePreview}
                        onVolumeChange={playback.onVolumeChange}
                        onToggleMute={playback.onToggleMute}
                        loopToggleDisabled={playback.playbackControlsDisabled}
                    />
                </div>
            </Popover>
        </>
    );
};

export default FloatingControlsPanel;
