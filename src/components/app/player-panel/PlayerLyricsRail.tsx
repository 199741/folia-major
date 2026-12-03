import React, { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Heart, Music2, SlidersHorizontal } from 'lucide-react';
import type { Line, Theme } from '../../../types';
import type { PlayerPanelViewModel } from './buildPlayerPanelModel';
import ControlsTab from '../../panelTab/ControlsTab';

type PlayerLyricsRailProps = {
    lines: Line[];
    currentLineIndex: number;
    onSeek?: (timeSeconds: number) => void;
    theme: Theme;
    isDaylight: boolean;
    controls: PlayerPanelViewModel['panelProps'];
};

const formatTime = (seconds: number) => {
    const safe = Math.max(0, Math.floor(seconds || 0));
    return `${Math.floor(safe / 60)}:${String(safe % 60).padStart(2, '0')}`;
};

/** Fixed lyric column for the reference player workspace. It reads the same timed lines as the visualizer. */
const PlayerLyricsRail: React.FC<PlayerLyricsRailProps> = ({ lines, currentLineIndex, onSeek, theme, isDaylight, controls }) => {
    const visibleLines = lines.map((line, originalIndex) => ({ line, originalIndex }));
    const scrollContainerRef = useRef<HTMLDivElement>(null);
    const activeLineRef = useRef<HTMLButtonElement>(null);
    const [isManualBrowsing, setIsManualBrowsing] = useState(false);
    const [activeView, setActiveView] = useState<'lyrics' | 'controls'>('lyrics');
    const playback = controls.playback;
    const account = controls.account;

    const scrollToActiveLine = (behavior: ScrollBehavior = 'smooth') => {
        const container = scrollContainerRef.current;
        const activeLine = activeLineRef.current;
        if (!container || !activeLine) return;
        const containerRect = container.getBoundingClientRect();
        const lineRect = activeLine.getBoundingClientRect();
        const targetTop = container.scrollTop + lineRect.top - containerRect.top
            - (container.clientHeight - lineRect.height) / 2;
        container.scrollTo({ top: Math.max(0, targetTop), behavior });
    };

    // Follow playback unless the listener has deliberately started browsing the lyrics.
    useEffect(() => {
        if (isManualBrowsing) return;
        scrollToActiveLine();
    }, [currentLineIndex, lines, isManualBrowsing]);

    const handleLyricSeek = (timeSeconds: number) => {
        setIsManualBrowsing(false);
        onSeek?.(timeSeconds);
        // Also handle tapping the line that is already active (the index may not change).
        scrollToActiveLine();
    };

    return (
        <aside
            aria-label="歌词"
            data-testid="player-lyrics-rail"
            className={`st-window fixed right-0 top-0 z-[35] flex h-full w-[clamp(256px,22vw,340px)] max-[900px]:hidden flex-col border-l ${isDaylight ? "border-black/[0.08] bg-zinc-50 text-zinc-900" : "border-white/[0.08] bg-[#0b0c0f] text-zinc-100"}`}
        >
            <header className={`flex h-[72px] shrink-0 items-center justify-between gap-3 border-b px-4 ${isDaylight ? "border-black/[0.08]" : "border-white/[0.07]"}`}>
                <div className={`flex min-w-0 items-center rounded-xl p-1 ${isDaylight ? 'bg-black/[0.045]' : 'bg-white/[0.055]'}`} role="tablist" aria-label="右侧面板">
                    <button
                        type="button"
                        role="tab"
                        aria-selected={activeView === 'lyrics'}
                        onClick={() => setActiveView('lyrics')}
                        className={`flex h-9 items-center gap-2 rounded-lg px-3 text-sm font-semibold transition-colors ${activeView === 'lyrics' ? (isDaylight ? 'bg-white text-zinc-900 shadow-sm' : 'bg-white/[0.12] text-white') : (isDaylight ? 'text-zinc-500 hover:text-zinc-900' : 'text-zinc-400 hover:text-white')}`}
                    >
                        <Music2 size={15} /> 歌词
                    </button>
                    <button
                        type="button"
                        role="tab"
                        aria-selected={activeView === 'controls'}
                        onClick={() => setActiveView('controls')}
                        className={`flex h-9 items-center gap-2 rounded-lg px-3 text-sm font-semibold transition-colors ${activeView === 'controls' ? (isDaylight ? 'bg-white text-zinc-900 shadow-sm' : 'bg-white/[0.12] text-white') : (isDaylight ? 'text-zinc-500 hover:text-zinc-900' : 'text-zinc-400 hover:text-white')}`}
                    >
                        <SlidersHorizontal size={15} /> 控制
                    </button>
                </div>
                {activeView === 'lyrics' ? (
                    isManualBrowsing ? (
                        <button
                            type="button"
                            onClick={() => {
                                setIsManualBrowsing(false);
                                scrollToActiveLine();
                            }}
                            className={`shrink-0 rounded-lg px-2.5 py-1.5 text-[11px] font-medium transition-colors ${isDaylight ? 'bg-black/[0.05] text-zinc-700 hover:bg-black/[0.09]' : 'bg-white/[0.08] text-zinc-200 hover:bg-white/[0.13]'}`}
                        >回到当前播放</button>
                    ) : <span className="shrink-0 text-xs text-zinc-500">{lines.length} 行</span>
                ) : <span className="shrink-0 text-xs text-zinc-500">播放设置</span>}
            </header>
            <div className="relative min-h-0 flex-1 overflow-hidden">
                <AnimatePresence mode="wait" initial={false}>
                    {activeView === 'lyrics' ? (
                        <motion.div
                            key="lyrics"
                            initial={{ opacity: 0, x: 12 }}
                            animate={{ opacity: 1, x: 0 }}
                            exit={{ opacity: 0, x: -8 }}
                            transition={{ duration: 0.16 }}
                            className="absolute inset-0 flex min-h-0 flex-col"
                        >
                            <div
                                ref={scrollContainerRef}
                                onWheel={() => setIsManualBrowsing(true)}
                                onTouchStart={() => setIsManualBrowsing(true)}
                                onPointerDown={event => {
                                    if (event.pointerType === 'mouse') setIsManualBrowsing(true);
                                }}
                                onKeyDown={event => {
                                    if (['ArrowUp', 'ArrowDown', 'PageUp', 'PageDown', 'Home', 'End', ' '].includes(event.key)) {
                                        setIsManualBrowsing(true);
                                    }
                                }}
                                className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-2 py-3"
                            >
                                {visibleLines.length ? visibleLines.map(({ line, originalIndex }) => {
                                    const active = originalIndex === currentLineIndex;
                                    return (
                                        <button
                                            key={line.id ?? `${line.startTime}-${originalIndex}`}
                                            ref={active ? activeLineRef : undefined}
                                            type="button"
                                            onClick={() => handleLyricSeek(line.startTime)}
                                            className={`mb-1 block w-full rounded-xl px-3 py-3 text-left transition-colors ${active
                                                ? (isDaylight ? 'text-zinc-900' : 'bg-white/[0.10] text-white')
                                                : (isDaylight ? 'text-zinc-600 hover:bg-black/[0.04] hover:text-zinc-900' : 'text-zinc-400 hover:bg-white/[0.045] hover:text-zinc-200')}`}
                                            style={active ? { backgroundColor: `color-mix(in srgb, ${theme.accentColor} 14%, transparent)` } : undefined}
                                            aria-current={active ? 'true' : undefined}
                                        >
                                            <span className="mb-1 block text-[10px] tabular-nums text-zinc-600">{formatTime(line.startTime)}</span>
                                            <span className={`block text-[13px] leading-[1.65] ${active ? 'font-semibold' : ''}`}
                                                style={active ? { color: theme.accentColor } : undefined}>{line.fullText}</span>
                                            {line.translation && <span className="mt-1 block text-[11px] leading-relaxed text-zinc-500">{line.translation}</span>}
                                        </button>
                                    );
                                }) : (
                                    <div className="px-4 py-10 text-center text-xs text-zinc-600">暂无歌词</div>
                                )}
                            </div>
                        </motion.div>
                    ) : (
                        <motion.div
                            key="controls"
                            initial={{ opacity: 0, x: 12 }}
                            animate={{ opacity: 1, x: 0 }}
                            exit={{ opacity: 0, x: -8 }}
                            transition={{ duration: 0.16 }}
                            className="absolute inset-0 overflow-y-auto overscroll-contain px-3 py-3"
                        >
                            <div className={`mb-3 flex min-w-0 items-center gap-3 rounded-xl border p-3 ${isDaylight ? 'border-black/[0.08] bg-black/[0.025]' : 'border-white/[0.07] bg-white/[0.035]'}`}>
                                <div className={`h-11 w-11 shrink-0 overflow-hidden rounded-lg ${isDaylight ? 'bg-black/[0.06]' : 'bg-white/[0.07]'}`}>
                                    {playback.coverUrl ? <img src={playback.coverUrl} alt="" className="h-full w-full object-cover" /> : <div className="grid h-full w-full place-items-center text-white/35"><Music2 size={18} /></div>}
                                </div>
                                <div className="min-w-0 flex-1">
                                    <div className="truncate text-[13px] font-semibold">{playback.currentSong?.name || '暂无正在播放的歌曲'}</div>
                                    <div className={`mt-1 truncate text-[11px] ${isDaylight ? 'text-zinc-500' : 'text-white/45'}`}>
                                        {playback.currentSong?.artists.map(artist => artist.name).join(' / ') || '播放器控制'}
                                    </div>
                                </div>
                                <button
                                    type="button"
                                    aria-label={playback.isLiked ? '取消喜欢' : '喜欢'}
                                    title={playback.isLiked ? '取消喜欢' : '喜欢'}
                                    onClick={playback.onLike}
                                    className={`grid h-9 w-9 shrink-0 place-items-center rounded-lg transition-colors ${playback.isLiked ? 'text-pink-400' : (isDaylight ? 'text-zinc-400 hover:bg-black/[0.05]' : 'text-white/40 hover:bg-white/[0.08]')}`}
                                >
                                    <Heart size={18} fill={playback.isLiked ? 'currentColor' : 'none'} />
                                </button>
                            </div>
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
                        </motion.div>
                    )}
                </AnimatePresence>
            </div>
        </aside>
    );
};

export default PlayerLyricsRail;
