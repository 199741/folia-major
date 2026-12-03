import React, { useEffect, useState } from 'react';
import { Row, Status, Toggle, Value } from '../../kit';

// The Windows Spout2 sender is a separate process: a failure there never takes down the player.
type SpoutStatus = {
    enabled: boolean;
    running: boolean;
    senderName: string;
    width: number;
    height: number;
    fps: number;
    frames: number;
    error: string | null;
};

const Spout2Rows: React.FC = () => {
    const [enabled, setEnabled] = useState(false);
    const [status, setStatus] = useState<SpoutStatus | null>(null);
    const [busy, setBusy] = useState(false);

    useEffect(() => {
        let active = true;
        const refresh = async () => {
            try {
                const next = await window.electron?.getSpout2Status?.();
                if (!active || !next) return;
                setStatus(next);
                setEnabled(next.enabled);
            } catch (error) {
                if (!active) return;
                setStatus(previous => ({
                    enabled: false,
                    running: false,
                    senderName: 'VJ Lyric Animation',
                    width: 1920,
                    height: 1080,
                    fps: 60,
                    frames: previous?.frames ?? 0,
                    error: error instanceof Error ? error.message : String(error),
                }));
            }
        };
        void refresh();
        const timer = window.setInterval(() => { void refresh(); }, 1000);
        return () => {
            active = false;
            window.clearInterval(timer);
        };
    }, []);

    const toggle = async (nextEnabled: boolean) => {
        if (busy || !window.electron) return;
        setBusy(true);
        try {
            const next = nextEnabled
                ? await window.electron.startSpout2()
                : await window.electron.stopSpout2();
            setStatus(next);
            setEnabled(next.enabled);
        } catch (error) {
            setEnabled(false);
            setStatus(previous => ({
                enabled: false,
                running: false,
                senderName: 'VJ Lyric Animation',
                width: 1920,
                height: 1080,
                fps: 60,
                frames: previous?.frames ?? 0,
                error: error instanceof Error ? error.message : String(error),
            }));
        } finally {
            setBusy(false);
        }
    };

    const supported = window.electron?.platform === 'win32';

    return (
        <>
            <Row
                label="Spout2 实时画面输出"
                hint={supported
                    ? '使用独立的 1920 × 1080 渲染窗口输出歌词画面，不再捕获主界面。开启后可在 Resolume Arena 等软件中选择 VJ Lyric Animation。'
                    : 'Spout2 原生输出目前仅支持 Windows 桌面版。'}
                disabled={!supported || busy}
            >
                {status?.error
                    ? <Status tone="error">输出异常</Status>
                    : <Status tone={status?.running ? 'ok' : undefined}>{status?.running ? '发送进程运行中' : '已停止'}</Status>}
                <Toggle checked={enabled} onChange={toggle} disabled={!supported || busy} />
            </Row>
            {enabled && status && (
                <>
                    <Row sub label="Spout 信号源">
                        <Value>{status.senderName}</Value>
                    </Row>
                    <Row sub label="输出规格">
                        <Value>{status.width} × {status.height} · {status.fps} FPS</Value>
                    </Row>
                    <Row sub label="已发送帧数">
                        <Value>{status.frames.toLocaleString()}</Value>
                    </Row>
                    {status.error && <Row sub label={<Status tone="error">{status.error}</Status>} />}
                </>
            )}
        </>
    );
};

export default Spout2Rows;
