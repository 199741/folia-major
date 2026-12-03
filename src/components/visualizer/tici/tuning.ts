import { DEFAULT_TICI_TUNING, type TiciTuning } from '../../../types';
import { defineVisualizerTuning, modNumber, type StoredTuningFields } from '../tuningDefinition';

declare module '../tuningDefinition' {
    interface VisualizerTuningSettings extends StoredTuningFields<'ticiTuning', 'handleSetTiciTuning', 'handleResetTiciTuning', TiciTuning> {}
}

const normalize = (value: Partial<TiciTuning> | undefined): TiciTuning => ({
    rowCount: Math.round(Math.min(15, Math.max(3, Number.isFinite(value?.rowCount) ? value!.rowCount! : DEFAULT_TICI_TUNING.rowCount))),
    fontSize: Math.min(100, Math.max(16, Number.isFinite(value?.fontSize) ? value!.fontSize! : DEFAULT_TICI_TUNING.fontSize)),
    lineSpacing: Math.min(180, Math.max(32, Number.isFinite(value?.lineSpacing) ? value!.lineSpacing! : DEFAULT_TICI_TUNING.lineSpacing)),
    inactiveScale: Math.min(100, Math.max(40, Number.isFinite(value?.inactiveScale) ? value!.inactiveScale! : DEFAULT_TICI_TUNING.inactiveScale)),
    scrollDuration: Math.min(1.2, Math.max(0.12, Number.isFinite(value?.scrollDuration) ? value!.scrollDuration! : DEFAULT_TICI_TUNING.scrollDuration)),
    highlightMode: value?.highlightMode === 'all' ? 'all' : 'current',
    colorMode: value?.colorMode === 'uniform' ? 'uniform' : 'split',
    sungColor: typeof value?.sungColor === 'string' ? value.sungColor : DEFAULT_TICI_TUNING.sungColor,
    unsungColor: typeof value?.unsungColor === 'string' ? value.unsungColor : DEFAULT_TICI_TUNING.unsungColor,
    overallColor: typeof value?.overallColor === 'string' ? value.overallColor : DEFAULT_TICI_TUNING.overallColor,
});

export default defineVisualizerTuning<TiciTuning>({
    mode: 'tici',
    defaults: DEFAULT_TICI_TUNING,
    modKeys: {
        rowCount: modNumber(3, 15, 1),
        fontSize: modNumber(16, 100, 1),
        lineSpacing: modNumber(32, 180, 1),
        inactiveScale: modNumber(40, 100, 1),
        scrollDuration: modNumber(0.12, 1.2),
    },
    settingsKey: 'ticiTuning',
    settingsSetterKey: 'handleSetTiciTuning',
    settingsResetterKey: 'handleResetTiciTuning',
    storage: {
        key: 'tici_tuning',
        read: normalize,
        merge: (held, patch) => normalize({ ...held, ...patch }),
    },
    // The renderer consumes a named prop; without this adapter the saved tuning
    // reaches the settings panel but never reaches VisualizerTici.
    apply: (props, tuning) => ({ ...props, ticiTuning: tuning }),
});
