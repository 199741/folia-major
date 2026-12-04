import React, { useLayoutEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import type { VerticalLyricsEchoTuning } from '../../../types';
import { getLineRenderEndTime } from '../../../utils/lyrics/renderHints';
import { resolveThemeFontStack, resolveThemeFontWeight } from '../../../utils/fontStacks';
import { useVisualizerRuntime } from '../runtime';
import type { VisualizerSharedProps } from '../definition';
import VisualizerShell from '../VisualizerShell';
import VisualizerSubtitleOverlay from '../VisualizerSubtitleOverlay';
import { resolveSubtitleFontSizes } from '../subtitleFontSizes';
import { DEFAULT_VERTICAL_LYRICS_ECHO_TUNING, normalizeVerticalLyricsEchoTuning } from './tuning';

type VisualizerProps = VisualizerSharedProps & { verticalLyricsEchoTuning?: VerticalLyricsEchoTuning };
type StageSize = { width: number; height: number };

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));
const graphemeSegmenter = typeof Intl !== 'undefined' && 'Segmenter' in Intl
    ? new Intl.Segmenter(undefined, { granularity: 'grapheme' })
    : null;
const countGraphemes = (value: string) => (
    graphemeSegmenter ? Array.from(graphemeSegmenter.segment(value)).length : Array.from(value).length
);

const VisualizerVerticalLyricsEcho: React.FC<VisualizerProps> = props => {
    const {
        currentTime, currentLineIndex, lines, theme, subtitleTheme, audioPower, audioBands,
        showText = true, lyricsFontScale = 1, subtitleFontScale = 1, subtitleOverlayOpacity,
        subtitleOverlayBackground, subtitleUpcomingLyricsBlur, isPlayerChromeHidden = false,
        hideTranslationSubtitle = false, subtitleOverlayLayout,
        verticalLyricsEchoTuning = DEFAULT_VERTICAL_LYRICS_ECHO_TUNING,
    } = props;
    const tuning = useMemo(
        () => normalizeVerticalLyricsEchoTuning(verticalLyricsEchoTuning),
        [verticalLyricsEchoTuning],
    );
    const { activeLine, recentCompletedLine, nextLines } = useVisualizerRuntime({
        currentTime, currentLineIndex, lines, getLineEndTime: getLineRenderEndTime,
    });
    const stageRef = useRef<HTMLDivElement>(null);
    const [stageSize, setStageSize] = useState<StageSize>({ width: 0, height: 0 });

    useLayoutEffect(() => {
        const node = stageRef.current;
        if (!node) return undefined;
        const measure = () => {
            const next = { width: node.clientWidth, height: node.clientHeight };
            setStageSize(previous => previous.width === next.width && previous.height === next.height ? previous : next);
        };
        measure();
        if (typeof ResizeObserver !== 'undefined') {
            const observer = new ResizeObserver(measure);
            observer.observe(node);
            return () => observer.disconnect();
        }
        if (typeof window !== 'undefined') {
            window.addEventListener('resize', measure);
            return () => window.removeEventListener('resize', measure);
        }
        return undefined;
    }, []);

    const text = activeLine?.fullText ?? '';
    const graphemeCount = Math.max(1, countGraphemes(text));
    const safeFontScale = Number.isFinite(lyricsFontScale) && lyricsFontScale > 0 ? lyricsFontScale : 1;
    const fontSize = stageSize.width > 0 && stageSize.height > 0
        ? Math.max(1, Math.min(stageSize.height * 0.078 * safeFontScale,
            (stageSize.height * 0.8) / graphemeCount, stageSize.width * 0.9))
        : 1;
    const ghostFontSize = stageSize.width > 0 && stageSize.height > 0
        ? Math.max(1, Math.min(fontSize * 1.08, (stageSize.height * 0.95) / graphemeCount, stageSize.width * 0.9))
        : 1;
    const direction = currentLineIndex % 2 === 0 ? 1 : -1;
    const maxGhostX = Math.max(0, stageSize.width / 2 - ghostFontSize / 2 - stageSize.width * 0.08);
    const maxGhostY = Math.max(0, stageSize.height / 2 - (ghostFontSize * graphemeCount) / 2 - stageSize.height * 0.08);
    const ghostX = clamp(direction * tuning.ghostOffset, -maxGhostX, maxGhostX);
    const ghostY = clamp(-direction * tuning.ghostOffset * 0.35, -maxGhostY, maxGhostY);
    const fontFamily = resolveThemeFontStack(theme);
    const fontWeight = resolveThemeFontWeight(theme, 700);
    const { translationFontSize, upcomingFontSize } = resolveSubtitleFontSizes(lyricsFontScale);
    const lineKey = String(activeLine?.id ?? activeLine?.startTime ?? currentLineIndex);
    const lyricStyle: React.CSSProperties = {
        display: 'inline-block', writingMode: 'vertical-rl', textOrientation: 'upright',
        whiteSpace: 'pre', lineHeight: 1.08, fontFamily, fontWeight, color: theme.primaryColor,
    };

    return (
        <VisualizerShell theme={theme} audioPower={audioPower} audioBands={audioBands}
            sharedProps={props} renderBackground={false} className="visualizer-vertical-lyrics">
            <div ref={stageRef} className="absolute inset-0 z-10 overflow-hidden">
                {showText && activeLine && stageSize.width > 0 && stageSize.height > 0 && (
                    <AnimatePresence initial={false} mode="wait">
                        <motion.div key={lineKey}
                            initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
                            transition={{ duration: 0.45, ease: 'easeInOut' }}
                            style={{ position: 'absolute', left: '50%', top: '50%', transform: 'translate(-50%, -50%)' }}>
                            <div aria-hidden="true" style={{
                                ...lyricStyle, position: 'absolute', left: '50%', top: '50%',
                                transform: 'translate(-50%, -50%) translate(' + ghostX + 'px, ' + ghostY + 'px)',
                                fontSize: ghostFontSize, opacity: tuning.ghostOpacity,
                                filter: 'blur(' + tuning.ghostBlur + 'px)', textShadow: 'none',
                            }}>{text}</div>
                            <div aria-label={text} style={{ ...lyricStyle, position: 'relative', fontSize }}>{text}</div>
                        </motion.div>
                    </AnimatePresence>
                )}
            </div>
            <VisualizerSubtitleOverlay showText={showText} activeLine={activeLine}
                recentCompletedLine={recentCompletedLine} nextLines={nextLines} theme={theme}
                subtitleTheme={subtitleTheme} translationFontSize={translationFontSize}
                upcomingFontSize={upcomingFontSize} subtitleOverlayOpacity={subtitleOverlayOpacity}
                subtitleOverlayBackground={subtitleOverlayBackground}
                subtitleUpcomingLyricsBlur={subtitleUpcomingLyricsBlur} subtitleFontScale={subtitleFontScale}
                isPlayerChromeHidden={isPlayerChromeHidden} hideTranslationSubtitle={hideTranslationSubtitle}
                subtitleOverlayLayout={subtitleOverlayLayout} />
        </VisualizerShell>
    );
};

export default VisualizerVerticalLyricsEcho;
