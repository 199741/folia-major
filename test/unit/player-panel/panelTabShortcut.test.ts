import { describe, expect, it } from 'vitest';
import { resolveCycledPanelTab } from '../../../src/hooks/usePlayerPanelTabShortcut';

// Covers forward, reverse, wraparound, and stale-tab recovery for the six library destinations.
const tabs = ['local', 'search', 'liked', 'playlists', 'history', 'queue'] as const;

describe('player panel tab shortcut', () => {
    it('cycles forward and wraps to the first tab', () => {
        expect(resolveCycledPanelTab('search', [...tabs], 1)).toBe('liked');
        expect(resolveCycledPanelTab('queue', [...tabs], 1)).toBe('local');
    });

    it('cycles backward and wraps to the last tab', () => {
        expect(resolveCycledPanelTab('liked', [...tabs], -1)).toBe('search');
        expect(resolveCycledPanelTab('local', [...tabs], -1)).toBe('queue');
    });

    it('recovers when the current tab is no longer available', () => {
        expect(resolveCycledPanelTab('cover' as never, [...tabs], 1)).toBe('local');
        expect(resolveCycledPanelTab('cover' as never, [...tabs], -1)).toBe('queue');
    });

    it('returns null when there are no available tabs', () => {
        expect(resolveCycledPanelTab('local', [], 1)).toBeNull();
    });
});
