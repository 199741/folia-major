import React from 'react';
import { AlignCenter } from 'lucide-react';
import { DEFAULT_TICI_TUNING, type TiciTuning } from '../../../types';
import { defineVisualizer, type VisualizerQuickControlsProps } from '../definition';
import { QuickControlChip } from '../../shared/QuickControlChip';
import TiciSettingsPanel from './TiciSettingsPanel';

const VisualizerTici = React.lazy(() => import('./VisualizerTici'));

export default defineVisualizer({
    mode: 'tici',
    order: 95,
    labelKey: 'ui.visualizerTici',
    labelFallback: '题词',
    previewSeed: 'tici',
    previewStartOffset: 0,
    glyph: (
        <>
            <path d="M4 5h16M4 19h16" opacity="0.45" />
            <path d="M3 12h18" />
            <path d="M7 8.5h10M7 15.5h10" opacity="0.55" />
        </>
    ),
    command: {
        title: 'Visualizer: 题词',
        description: 'Switch to the centered smooth-scrolling lyric style',
        keywords: ['tici', '题词', '提词器', '平滑滚动', 'centered lyrics'],
    },
    render: props => <VisualizerTici {...props} ticiTuning={props.ticiTuning ?? DEFAULT_TICI_TUNING} />,
    renderSettingsPanel: props => <TiciSettingsPanel {...props} />,
    renderQuickControls: ({ tuning, onTuningChange, t }: VisualizerQuickControlsProps<TiciTuning>) => (
        <QuickControlChip label={`${t('options.ticiRows')}: ${tuning.rowCount}`} onClick={() => onTuningChange({ rowCount: tuning.rowCount >= 15 ? 3 : tuning.rowCount + 2 })}>
            <AlignCenter size={14} />
        </QuickControlChip>
    ),
});
