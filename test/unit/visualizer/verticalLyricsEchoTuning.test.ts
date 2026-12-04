import { describe, expect, it } from 'vitest';
import {
    DEFAULT_VERTICAL_LYRICS_ECHO_TUNING,
    normalizeVerticalLyricsEchoTuning,
} from '@/components/visualizer/vertical-lyrics-echo/tuning';

describe('vertical lyrics echo tuning', () => {
    it('uses the Yinovo reference defaults', () => {
        expect(DEFAULT_VERTICAL_LYRICS_ECHO_TUNING).toEqual({
            ghostOffset: 36, ghostOpacity: 0.14, ghostBlur: 8,
        });
        expect(normalizeVerticalLyricsEchoTuning(undefined)).toEqual(DEFAULT_VERTICAL_LYRICS_ECHO_TUNING);
    });

    it('clamps stored values to the declared control ranges', () => {
        expect(normalizeVerticalLyricsEchoTuning({
            ghostOffset: -10, ghostOpacity: 0.9, ghostBlur: 24,
        })).toEqual({ ghostOffset: 0, ghostOpacity: 0.4, ghostBlur: 16 });
    });

    it('replaces non-finite values with defaults', () => {
        expect(normalizeVerticalLyricsEchoTuning({
            ghostOffset: Number.NaN,
            ghostOpacity: Number.POSITIVE_INFINITY,
            ghostBlur: Number.NEGATIVE_INFINITY,
        })).toEqual(DEFAULT_VERTICAL_LYRICS_ECHO_TUNING);
    });
});
