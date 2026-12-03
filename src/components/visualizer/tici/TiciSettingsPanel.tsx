import React from 'react';
import { DEFAULT_TICI_TUNING, type TiciTuning } from '../../../types';
import { Group, type SettingsGroupDef } from '../../modal/settings/kit';
import type { VisualizerSettingsPanelProps } from '../definition';
import { SliderRow, times } from '../panelRows';

const GROUP: SettingsGroupDef = { id: 'vis-tici-layout', titleKey: 'options.ticiSettings' };

const TiciSettingsPanel: React.FC<VisualizerSettingsPanelProps<TiciTuning>> = ({
    t,
    tuning = DEFAULT_TICI_TUNING,
    onTuningChange,
    onSliderPointerDown,
    onSliderCommit,
}) => {
    const drag = { onDragStart: onSliderPointerDown, onDragEnd: onSliderCommit };
    return (
        <Group def={GROUP}>
            <SliderRow {...drag} label={t('options.ticiRows')} value={tuning.rowCount} min={3} max={15} step={1} format={value => `${Math.round(value)}`} onChange={rowCount => onTuningChange({ rowCount: Math.round(rowCount) })} />
            <SliderRow {...drag} label={t('options.ticiFontSize')} value={tuning.fontSize} min={16} max={100} step={1} format={times} onChange={fontSize => onTuningChange({ fontSize })} />
            <SliderRow {...drag} label={t('options.ticiLineSpacing')} value={tuning.lineSpacing} min={32} max={180} step={1} format={times} onChange={lineSpacing => onTuningChange({ lineSpacing })} />
            <SliderRow {...drag} label={t('options.ticiInactiveScale')} value={tuning.inactiveScale} min={40} max={100} step={1} format={value => `${Math.round(value)}%`} onChange={inactiveScale => onTuningChange({ inactiveScale })} />
            <SliderRow {...drag} label={t('options.ticiScrollDuration')} value={tuning.scrollDuration} min={0.12} max={1.2} step={0.04} format={value => `${value.toFixed(2)}s`} onChange={scrollDuration => onTuningChange({ scrollDuration })} />
        </Group>
    );
};

export default TiciSettingsPanel;
