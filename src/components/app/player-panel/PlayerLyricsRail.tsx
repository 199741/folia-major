import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Search } from 'lucide-react';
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
    const [query, setQuery] = useState('');
    const activeRef = useRef<HTMLButtonElement>(null);
    const visibleLines = useMemo(() => {
        const needle = query.trim().toLocaleLowerCase();
        if (!needle) return lines.map((line, originalIndex) => ({ line, originalIndex }));
        return lines
            .map((line, originalIndex) => ({ line, originalIndex }))
            .filter(({ line }) => `${line.fullText} ${line.translation ?? ''}`.toLocaleLowerCase().includes(needle));
    }, [lines, query]);

    useEffect(() => {
        if (!query) activeRef.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    }, [currentLineIndex, query]);

    return (
        <aside
            aria-label="歌词"
            data-testid="player-lyrics-rail"
            className={`fixed right-0 top-0 z-[35] flex h-full w-[clamp(240px,21vw,334px)] max-[900px]:hidden flex-col border-l ${isDaylight ? "border-black/[0.08] bg-zinc-50 text-zinc-900" : "border-white/[0.08] bg-[#0b0c0f] text-zinc-100"}`}
        >
            <header className={`flex h-[72px] shrink-0 items-center justify-between border-b px-5 ${isDaylight ? "border-black/[0.08]" : "border-white/[0.07]"}`}>
                <h2 className="text-[15px] font-semibold tracking-wide">歌词</h2>
                <span className="text-xs text-zinc-500">{lines.length} 行</span>
            </header>
            <div className={`shrink-0 border-b p-3 ${isDaylight ? "border-black/[0.07]" : "border-white/[0.06]"}`}>
                <label className={`flex h-9 items-center gap-2 rounded-lg border px-3 ${isDaylight ? "border-black/[0.08] bg-black/[0.035] text-zinc-500" : "border-white/[0.08] bg-white/[0.035] text-zinc-500"}`}>
                    <Search size={14} />
                    <input
                        value={query}
                        onChange={event => setQuery(event.target.value)}
                        placeholder="搜索歌词"
                        aria-label="搜索歌词"
                        className={`min-w-0 flex-1 bg-transparent text-xs outline-none placeholder:text-zinc-500 ${isDaylight ? "text-zinc-800" : "text-zinc-200"}`}
                    />
                </label>
            </div>
            <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-2 py-3">
                {visibleLines.length ? visibleLines.map(({ line, originalIndex }) => {
                    const active = originalIndex === currentLineIndex;
                    return (
                        <button
                            key={line.id ?? `${line.startTime}-${originalIndex}`}
                            ref={active ? activeRef : undefined}
                            type="button"
                            onClick={() => onSeek?.(line.startTime)}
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
                    <div className="px-4 py-10 text-center text-xs text-zinc-600">{query ? '没有匹配的歌词' : '暂无歌词'}</div>
                )}
            </div>
        </aside>
    );
};

export default PlayerLyricsRail;
