import React from 'react';
import { defineVisualizer } from '../definition';
import VerticalLyricsEchoSettingsPanel from './VerticalLyricsEchoSettingsPanel';
import verticalLyricsEchoTuning from './tuning';

const Visualizer = React.lazy(() => import('./VisualizerVerticalLyricsEcho'));

export default defineVisualizer({
    mode: 'vertical-lyrics-echo',
    order: 126,
    labelKey: 'ui.visualizerVerticalLyricsEcho',
    labelFallback: '竖版·回响',
    previewSeed: 'vertical-lyrics-echo',
    previewStartOffset: 0,
    glyph: (
        <>
            <path d="M10 4.5v14" opacity="0.4" />
            <path d="M14 5.5v14" />
        </>
    ),
    command: {
        title: 'Visualizer: Vertical Echo',
        description: 'Switch to the echoed vertical lyrics visualizer',
        keywords: ['vertical', 'vertical-lyrics', 'echo', 'ghost', '竖版', '回响', '虚影'],
    },
    background: false,
    render: props => (
        <Visualizer {...props} verticalLyricsEchoTuning={verticalLyricsEchoTuning.read(props.visualizerTunings)} />
    ),
    renderSettingsPanel: props => <VerticalLyricsEchoSettingsPanel {...props} />,
});
