import React, { useCallback, useEffect, useState } from 'react';
import { RadioTower } from 'lucide-react';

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

/** Compact Spout2 switch anchored to the bottom of the player's left workspace panel. */
const Spout2PanelControl: React.FC = () => {
    const [status, setStatus] = useState<SpoutStatus | null>(null);
    const [busy, setBusy] = useState(false);
    const supported = window.electron?.platform === 'win32';

    const refresh = useCallback(async () => {
        if (!window.electron?.getSpout2Status) return;
        try {
            const next = await window.electron.getSpout2Status();
            setStatus(next);
        } catch (error) {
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
    }, []);

    useEffect(() => {
        void refresh();
        const timer = window.setInterval(() => { void refresh(); }, 1000);
        return () => window.clearInterval(timer);
    }, [refresh]);

    const toggle = async () => {
        if (busy || !supported || !window.electron) return;
        setBusy(true);
        try {
            const next = status?.enabled
                ? await window.electron.stopSpout2()
                : await window.electron.startSpout2();
            setStatus(next);
        } catch (error) {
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

    const enabled = Boolean(status?.enabled);
    const label = !supported
        ? '仅支持 Windows 桌面版'
        : status?.error
            ? '信号输出异常'
            : enabled
                ? '正在发送 · VJ Lyric Animation'
                : '发送到 Resolume';

    return (
        <button
            type="button"
            onClick={() => { void toggle(); }}
            disabled={!supported || busy}
            aria-label={enabled ? '关闭 Spout2 信号输出' : '开启 Spout2 信号输出'}
            aria-pressed={enabled}
            title={status?.error || (enabled ? '点击停止 Spout2 输出' : '点击启动 Spout2 输出')}
            className={`flex w-full items-center gap-2.5 rounded-xl border px-3 py-2.5 text-left transition-colors disabled:cursor-not-allowed disabled:opacity-45 ${enabled
                ? 'border-emerald-400/25 bg-emerald-400/[0.09] text-emerald-100 hover:bg-emerald-400/[0.14]'
                : 'border-white/[0.09] bg-white/[0.035] text-white/75 hover:bg-white/[0.07]'}`}
        >
            <span className={`grid h-8 w-8 shrink-0 place-items-center rounded-lg ${enabled ? 'bg-emerald-400/15 text-emerald-300' : 'bg-white/[0.06] text-white/55'}`}>
                <RadioTower size={17} />
            </span>
            <span className="min-w-0 flex-1">
                <span className="block text-xs font-semibold">Spout2 信号输出</span>
                <span className={`mt-0.5 block truncate text-[10px] ${enabled ? 'text-emerald-200/70' : 'text-white/40'}`}>
                    {busy ? '正在切换…' : label}
                </span>
            </span>
            <span className={`relative h-[19px] w-[34px] shrink-0 rounded-full transition-colors ${enabled ? 'bg-emerald-500' : 'bg-white/20'}`}>
                <span className={`absolute top-[3px] h-[13px] w-[13px] rounded-full bg-white shadow-sm transition-transform ${enabled ? 'translate-x-[18px]' : 'translate-x-[3px]'}`} />
            </span>
        </button>
    );
};

export default Spout2PanelControl;
