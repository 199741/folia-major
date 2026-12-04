import React from 'react';
import type { VerticalLyricsEchoTuning } from '../../../types';
import { Group, type SettingsGroupDef } from '../../modal/settings/kit';
import type { VisualizerSettingsPanelProps } from '../definition';
import { SliderRow } from '../panelRows';
import { DEFAULT_VERTICAL_LYRICS_ECHO_TUNING } from './tuning';

const SETTINGS_GROUP: SettingsGroupDef = {
    id: 'vis-vertical-lyrics-echo',
    titleKey: 'options.verticalLyricsEchoSettings',
};

const pixels = (value: number) => `${Math.round(value)} px`;
const opacity = (value: number) => value.toFixed(2);
const blur = (value: number) => `${value.toFixed(1)} px`;

const VerticalLyricsEchoSettingsPanel: React.FC<VisualizerSettingsPanelProps<VerticalLyricsEchoTuning>> = ({
    t,
    tuning = DEFAULT_VERTICAL_LYRICS_ECHO_TUNING,
    onTuningChange,
    onSliderPointerDown,
    onSliderCommit,
}) => {
    const drag = { onDragStart: onSliderPointerDown, onDragEnd: onSliderCommit };

    return (
        <Group def={SETTINGS_GROUP}>
            <SliderRow {...drag} label={t('options.verticalLyricsGhostOffset')} value={tuning.ghostOffset}
                min={0} max={80} step={1} format={pixels}
                onChange={ghostOffset => onTuningChange({ ghostOffset })} />
            <SliderRow {...drag} label={t('options.verticalLyricsGhostOpacity')} value={tuning.ghostOpacity}
                min={0.05} max={0.4} step={0.01} format={opacity}
                onChange={ghostOpacity => onTuningChange({ ghostOpacity })} />
            <SliderRow {...drag} label={t('options.verticalLyricsGhostBlur')} value={tuning.ghostBlur}
                min={0} max={16} step={0.5} format={blur}
                onChange={ghostBlur => onTuningChange({ ghostBlur })} />
        </Group>
    );
};

export default VerticalLyricsEchoSettingsPanel;
