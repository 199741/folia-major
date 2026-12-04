import type { VerticalLyricsEchoTuning } from '../../../types';
import { defineVisualizerTuning, numberWithin, type StoredTuningFields } from '../tuningDefinition';

export const DEFAULT_VERTICAL_LYRICS_ECHO_TUNING: VerticalLyricsEchoTuning = {
    ghostOffset: 36,
    ghostOpacity: 0.14,
    ghostBlur: 8,
};

export const normalizeVerticalLyricsEchoTuning = (value: unknown): VerticalLyricsEchoTuning => {
    const stored = value && typeof value === 'object' ? value as Partial<VerticalLyricsEchoTuning> : {};
    return {
        ghostOffset: numberWithin(stored.ghostOffset, DEFAULT_VERTICAL_LYRICS_ECHO_TUNING.ghostOffset, 0, 80),
        ghostOpacity: numberWithin(stored.ghostOpacity, DEFAULT_VERTICAL_LYRICS_ECHO_TUNING.ghostOpacity, 0.05, 0.4),
        ghostBlur: numberWithin(stored.ghostBlur, DEFAULT_VERTICAL_LYRICS_ECHO_TUNING.ghostBlur, 0, 16),
    };
};

declare module '../tuningDefinition' {
    interface VisualizerTuningSettings extends StoredTuningFields<
        'verticalLyricsEchoTuning',
        'handleSetVerticalLyricsEchoTuning',
        'handleResetVerticalLyricsEchoTuning',
        VerticalLyricsEchoTuning
    > {}
}

const verticalLyricsEchoTuning = defineVisualizerTuning<VerticalLyricsEchoTuning>({
    mode: 'vertical-lyrics-echo',
    defaults: DEFAULT_VERTICAL_LYRICS_ECHO_TUNING,
    settingsKey: 'verticalLyricsEchoTuning',
    settingsSetterKey: 'handleSetVerticalLyricsEchoTuning',
    settingsResetterKey: 'handleResetVerticalLyricsEchoTuning',
    storage: {
        key: 'vertical_lyrics_echo_tuning',
        read: normalizeVerticalLyricsEchoTuning,
        merge: (held, patch) => normalizeVerticalLyricsEchoTuning({ ...held, ...patch }),
        resetNotice: 'notifications.verticalLyricsEchoReset',
    },
});

export default verticalLyricsEchoTuning;
