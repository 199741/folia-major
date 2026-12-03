import React, { useEffect, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import type { Line, Theme } from '../../../types';

type PlayerLyricsRailProps = {
    lines: Line[];
    currentLineIndex: number;
    onSeek?: (timeSeconds: number) => void;
    theme: Theme;
    isDaylight: boolean;
};

const formatTime = (seconds: number) => {
    const safe = Math.max(0, Math.floor(seconds || 0));
    return `${Math.floor(safe / 60)}:${String(safe % 60).padStart(2, '0')}`;
};

/** Fixed lyric column for the reference player workspace. It reads the same timed lines as the visualizer. */
const PlayerLyricsRail: React.FC<PlayerLyricsRailProps> = ({ lines, currentLineIndex, onSeek, theme, isDaylight }) => {
    const visibleLines = lines.map((line, originalIndex) => ({ line, originalIndex }));
    const scrollContainerRef = useRef<HTMLDivElement>(null);
    const activeLineRef = useRef<HTMLButtonElement>(null);
    const [isManualBrowsing, setIsManualBrowsing] = useState(false);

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
                <h2 className="text-[15px] font-semibold tracking-wide">歌词</h2>
                {isManualBrowsing ? (
                    <button
                        type="button"
                        onClick={() => {
                            setIsManualBrowsing(false);
                            scrollToActiveLine();
                        }}
                        className={`shrink-0 rounded-lg px-2.5 py-1.5 text-[11px] font-medium transition-colors ${isDaylight ? 'bg-black/[0.05] text-zinc-700 hover:bg-black/[0.09]' : 'bg-white/[0.08] text-zinc-200 hover:bg-white/[0.13]'}`}
                    >回到当前播放</button>
                ) : <span className="shrink-0 text-xs text-zinc-500">{lines.length} 行</span>}
            </header>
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
        </aside>
    );
};

export default PlayerLyricsRail;
