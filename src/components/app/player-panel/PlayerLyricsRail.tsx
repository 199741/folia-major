import React, { useEffect, useRef, useState } from 'react';
import type { Line, Theme, LyricData } from '../../../types';
import type { LyricLineRule } from '../../../utils/lyrics/lyricLineRules';
import type { LyricStaffAbsorbMode, LyricStaffPolicy } from '../../../utils/lyrics/staffCreditsPolicy';
import LyricFilterSettingsModal, { type LyricFilterDraft } from '../../modal/LyricFilterSettingsModal';

type PlayerLyricsRailProps = {
    lines: Line[];
    currentLineIndex: number;
    onSeek?: (timeSeconds: number) => void;
    theme: Theme;
    isDaylight: boolean;
    controls?: React.ReactNode;
    currentSongTitle?: string | null;
    initialRules: LyricLineRule[];
    initialStaffPolicy: LyricStaffPolicy;
    initialStaffMinDwellSeconds: number;
    initialStaffAbsorbMode: LyricStaffAbsorbMode;
    initialStaffPattern: string;
    loadPreviewLyrics: () => Promise<LyricData | null>;
    onSaveLyricFilter: (draft: LyricFilterDraft) => Promise<void> | void;
};

const formatTime = (seconds: number) => {
    const safe = Math.max(0, Math.floor(seconds || 0));
    return `${Math.floor(safe / 60)}:${String(safe % 60).padStart(2, '0')}`;
};

/** Fixed lyric column for the reference player workspace. It reads the same timed lines as the visualizer. */
const PlayerLyricsRail: React.FC<PlayerLyricsRailProps> = ({
    lines, currentLineIndex, onSeek, theme, isDaylight, controls,
    currentSongTitle, initialRules, initialStaffPolicy, initialStaffMinDwellSeconds,
    initialStaffAbsorbMode, initialStaffPattern, loadPreviewLyrics, onSaveLyricFilter,
}) => {
    const visibleLines = lines.map((line, originalIndex) => ({ line, originalIndex }));
    const scrollContainerRef = useRef<HTMLDivElement>(null);
    const activeLineRef = useRef<HTMLButtonElement>(null);
    const [isManualBrowsing, setIsManualBrowsing] = useState(false);
    const [activeView, setActiveView] = useState<'lyrics' | 'controls' | 'filter'>('lyrics');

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
        if (activeView !== 'lyrics' || isManualBrowsing) return;
        scrollToActiveLine();
    }, [currentLineIndex, lines, isManualBrowsing, activeView]);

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
            <header className={`flex h-[72px] shrink-0 items-center justify-between gap-3 border-b px-3 ${isDaylight ? "border-black/[0.08]" : "border-white/[0.07]"}`}>
                <div className="min-w-0">
                    <h2 className="text-[15px] font-semibold tracking-wide">{activeView === 'lyrics' ? '歌词' : activeView === 'controls' ? '播放器' : '歌词过滤'}</h2>
                    <span className="text-[10px] text-zinc-500">{activeView === 'lyrics' ? (isManualBrowsing ? '浏览中' : `${lines.length} 行`) : activeView === 'controls' ? '播放控制与设置' : '过滤规则与预览'}</span>
                </div>
                <div className={`flex shrink-0 rounded-lg p-1 ${isDaylight ? 'bg-black/[0.05]' : 'bg-white/[0.06]'}`}>
                    <button type="button" disabled={activeView === 'filter'} onClick={() => setActiveView('lyrics')}
                        className={`rounded-md px-3 py-1.5 text-xs transition-colors ${activeView === 'lyrics' ? (isDaylight ? 'bg-white text-zinc-900 shadow-sm' : 'bg-white/[0.14] text-white') : 'text-zinc-500 hover:text-zinc-200'}`}>歌词</button>
                    <button type="button" disabled={activeView === 'filter'} onClick={() => setActiveView('controls')}
                        className={`rounded-md px-3 py-1.5 text-xs transition-colors ${activeView === 'controls' ? (isDaylight ? 'bg-white text-zinc-900 shadow-sm' : 'bg-white/[0.14] text-white') : 'text-zinc-500 hover:text-zinc-200'}`}>控制</button>
                    <button type="button" onClick={() => setActiveView('filter')}
                        className={`rounded-md px-3 py-1.5 text-xs transition-colors ${activeView === 'filter' ? (isDaylight ? 'bg-white text-zinc-900 shadow-sm' : 'bg-white/[0.14] text-white') : 'text-zinc-500 hover:text-zinc-200'}`}>过滤</button>
                </div>
            </header>
            {activeView === 'controls' ? (
                <div className="flex min-h-0 flex-1 flex-col overflow-hidden" data-testid="player-embedded-controls">
                    {controls ?? <div className="p-4 text-xs text-zinc-500">播放器控制暂不可用</div>}
                </div>
            ) : activeView === 'filter' ? (
                <LyricFilterSettingsModal
                    isOpen
                    isDaylight={isDaylight}
                    currentSongTitle={currentSongTitle}
                    initialRules={initialRules}
                    initialStaffPolicy={initialStaffPolicy}
                    initialStaffMinDwellSeconds={initialStaffMinDwellSeconds}
                    initialStaffAbsorbMode={initialStaffAbsorbMode}
                    initialStaffPattern={initialStaffPattern}
                    loadPreviewLyrics={loadPreviewLyrics}
                    onClose={() => setActiveView('lyrics')}
                    onSave={onSaveLyricFilter}
                    presentation="inline"
                />
            ) : (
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
            )}
        </aside>
    );
};

export default PlayerLyricsRail;
