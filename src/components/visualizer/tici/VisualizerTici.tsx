import React, { useMemo, useRef } from 'react';
import { motion } from 'framer-motion';
import { DEFAULT_TICI_TUNING } from '../../../types';
import type { TiciTuning } from '../../../types';
import type { VisualizerSharedProps } from '../definition';
import VisualizerShell from '../VisualizerShell';
import { resolveThemeFontStack, resolveThemeFontWeight } from '../../../utils/fontStacks';

// 题词：以播放中的歌词为固定锚点，其他歌词按相对行偏移做 transform 动画。
const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));
const resolveTuning = (value?: TiciTuning): TiciTuning => ({
    rowCount: Math.round(clamp(value?.rowCount ?? DEFAULT_TICI_TUNING.rowCount, 3, 15)),
    fontSize: clamp(value?.fontSize ?? DEFAULT_TICI_TUNING.fontSize, 16, 100),
    lineSpacing: clamp(value?.lineSpacing ?? DEFAULT_TICI_TUNING.lineSpacing, 32, 180),
    inactiveScale: clamp(value?.inactiveScale ?? DEFAULT_TICI_TUNING.inactiveScale, 40, 100),
    scrollDuration: clamp(value?.scrollDuration ?? DEFAULT_TICI_TUNING.scrollDuration, 0.12, 1.2),
    highlightMode: value?.highlightMode === 'all' ? 'all' : 'current',
    colorMode: value?.colorMode === 'uniform' ? 'uniform' : 'split',
    sungColor: value?.sungColor ?? DEFAULT_TICI_TUNING.sungColor,
    unsungColor: value?.unsungColor ?? DEFAULT_TICI_TUNING.unsungColor,
    overallColor: value?.overallColor ?? DEFAULT_TICI_TUNING.overallColor,
});

const VisualizerTici: React.FC<VisualizerSharedProps> = props => {
    const {
        lines, currentLineIndex, theme, audioPower, audioBands,
        showText = true, lyricsFontScale = 1, ticiTuning,
    } = props;
    const tuning = useMemo(() => resolveTuning(ticiTuning), [ticiTuning]);
    const fontStack = resolveThemeFontStack(theme);
    const fontWeight = resolveThemeFontWeight(theme, 600);
    // During instrumental gaps the lyric clock may report -1 between timed lines.
    // Keep the last valid anchor so the prompt does not jump back to line zero.
    // Reset the held anchor when a different song's lyric list is loaded.
    const songKey = lines.length > 0
        ? `${lines[0].startTime}-${lines[0].fullText}-${lines.length}`
        : '';
    const heldAnchor = useRef<{ songKey: string; lineIndex: number }>({ songKey, lineIndex: -1 });
    if (heldAnchor.current.songKey !== songKey) {
        heldAnchor.current = { songKey, lineIndex: -1 };
    }
    if (lines.length > 0 && currentLineIndex >= 0) {
        heldAnchor.current.lineIndex = clamp(currentLineIndex, 0, lines.length - 1);
    }
    const safeCurrent = lines.length > 0
        ? clamp(heldAnchor.current.lineIndex, 0, lines.length - 1)
        : -1;
    const firstOffset = -Math.floor((tuning.rowCount - 1) / 2);
    const visible = Array.from({ length: tuning.rowCount }, (_, slot) => {
        const offset = firstOffset + slot;
        const index = safeCurrent + offset;
        return { offset, index, line: index >= 0 && index < lines.length ? lines[index] : null };
    });

    return (
        <VisualizerShell theme={theme} audioPower={audioPower} audioBands={audioBands} sharedProps={props} className="overflow-hidden">
            <div className="absolute inset-0 flex items-center justify-center overflow-hidden px-8" data-testid="tici-visualizer">
                {!showText || safeCurrent < 0 ? (
                    <div className="text-center text-[color:var(--visualizer-text-color)] opacity-60" style={{ fontFamily: fontStack }}>
                        {lines.length === 0 ? '等待歌词' : ''}
                    </div>
                ) : (
                    <div className="relative h-full w-full max-w-[1500px] overflow-hidden">
                        {visible.map(({ offset, index, line }) => {
                            const isActive = offset === 0;
                            const isSung = index <= safeCurrent;
                            const isHighlighted = tuning.highlightMode === 'all' || isActive;
                            const distance = Math.abs(offset);
                            const fontPx = tuning.fontSize * lyricsFontScale * (isActive ? 1 : tuning.inactiveScale / 100);
                            const lyricColor = tuning.colorMode === 'uniform'
                                ? tuning.overallColor
                                : (isSung ? tuning.sungColor : tuning.unsungColor);
                            return (
                                <motion.div
                                    key={line ? `${index}-${line.startTime}-${line.fullText}` : `empty-${offset}`}
                                    initial={false}
                                    animate={{ y: offset * tuning.lineSpacing, opacity: line ? (isActive ? 1 : Math.max(0.2, 0.72 - distance * 0.13)) : 0 }}
                                    transition={{ y: { duration: tuning.scrollDuration, ease: [0.22, 1, 0.36, 1] }, opacity: { duration: 0.22 } }}
                                    className="absolute left-0 top-1/2 flex w-full -translate-y-1/2 items-center justify-center px-3 text-center"
                                    style={{
                                        color: lyricColor,
                                        fontFamily: fontStack,
                                        fontWeight: isActive ? fontWeight : Math.min(fontWeight, 500),
                                        fontSize: `${fontPx}px`,
                                        lineHeight: 1.18,
                                        whiteSpace: 'pre-wrap',
                                        overflowWrap: 'anywhere',
                                        textShadow: isHighlighted ? `0 0 24px ${lyricColor}66` : 'none',
                                        pointerEvents: 'none',
                                    }}
                                    data-tici-line={index}
                                    data-tici-active={isActive ? 'true' : 'false'}
                                >
                                    {line?.fullText ?? ''}
                                </motion.div>
                            );
                        })}
                    </div>
                )}
            </div>
        </VisualizerShell>
    );
};

export default VisualizerTici;
