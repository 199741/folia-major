import React from 'react';
import { DEFAULT_TICI_TUNING, type TiciTuning } from '../../../types';
import { ColorField, Group, Row, Segmented, type SettingsGroupDef } from '../../modal/settings/kit';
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
            <Row label={t('options.ticiHighlightMode')}>
                <Segmented
                    value={tuning.highlightMode}
                    onChange={highlightMode => onTuningChange({ highlightMode })}
                    options={[
                        { value: 'current', label: t('options.ticiHighlightCurrent') },
                        { value: 'all', label: t('options.ticiHighlightAll') },
                    ]}
                />
            </Row>
            <Row label={t('options.ticiColorMode')}>
                <Segmented
                    value={tuning.colorMode}
                    onChange={colorMode => onTuningChange({ colorMode })}
                    options={[
                        { value: 'split', label: t('options.ticiColorSplit') },
                        { value: 'uniform', label: t('options.ticiColorUniform') },
                    ]}
                />
            </Row>
            {tuning.colorMode === 'split' ? (
                <>
                    <Row label={t('options.ticiSungColor')}>
                        <ColorField value={tuning.sungColor} label={t('options.ticiSungColor')} onChange={sungColor => onTuningChange({ sungColor })} />
                    </Row>
                    <Row label={t('options.ticiUnsungColor')}>
                        <ColorField value={tuning.unsungColor} label={t('options.ticiUnsungColor')} onChange={unsungColor => onTuningChange({ unsungColor })} />
                    </Row>
                </>
            ) : (
                <Row label={t('options.ticiOverallColor')}>
                    <ColorField value={tuning.overallColor} label={t('options.ticiOverallColor')} onChange={overallColor => onTuningChange({ overallColor })} />
                </Row>
            )}
        </Group>
    );
};

export default TiciSettingsPanel;
