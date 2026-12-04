import React, { useCallback, useEffect, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { createPortal } from 'react-dom';
import { Check, ChevronDown, RadioTower } from 'lucide-react';
import { VISUALIZER_REGISTRY } from '../visualizer/registry';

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

/** Compact Spout2 switch and frame-rate selector anchored to the workspace panel footer. */
const Spout2PanelControl: React.FC = () => {
    const [status, setStatus] = useState<SpoutStatus | null>(null);
    const [busy, setBusy] = useState(false);
    const [fpsBusy, setFpsBusy] = useState(false);
    const [settingsOpen, setSettingsOpen] = useState(false);
    const [displays, setDisplays] = useState<Array<{
        id: number; index: number; label: string;
        bounds: { x: number; y: number; width: number; height: number };
        primary: boolean; scaleFactor: number;
    }>>([]);
    const [selectedDisplayId, setSelectedDisplayId] = useState<number | null>(null);
    const [outputWindows, setOutputWindows] = useState<Array<{ id: string; displayId: number; displayIndex: number | null; displayLabel: string; visible: boolean; visualizerMode: string | null }>>([]);
    const [outputBusy, setOutputBusy] = useState(false);
    const settingsRef = useRef<HTMLDivElement>(null);
    const popupRef = useRef<HTMLDivElement>(null);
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
                fps: previous?.fps ?? 60,
                frames: previous?.frames ?? 0,
                error: error instanceof Error ? error.message : String(error),
            }));
        }
    }, []);

    useEffect(() => {
        if (!settingsOpen) return;
        const closeOnOutside = (event: PointerEvent) => {
            if (event.target instanceof Node && !settingsRef.current?.contains(event.target) && !popupRef.current?.contains(event.target)) {
                setSettingsOpen(false);
            }
        };
        const closeOnEscape = (event: KeyboardEvent) => {
            if (event.key === 'Escape') setSettingsOpen(false);
        };
        document.addEventListener('pointerdown', closeOnOutside);
        document.addEventListener('keydown', closeOnEscape);
        return () => {
            document.removeEventListener('pointerdown', closeOnOutside);
            document.removeEventListener('keydown', closeOnEscape);
        };
    }, [settingsOpen]);

    useEffect(() => {
        void refresh();
        const timer = window.setInterval(() => { void refresh(); }, 1000);
        return () => window.clearInterval(timer);
    }, [refresh]);

    useEffect(() => {
        let cancelled = false;
        const readDisplays = async () => {
            if (!window.electron?.getMultiDisplayList) return;
            try {
                const next = await window.electron.getMultiDisplayList();
                if (cancelled) return;
                setDisplays(next);
                setSelectedDisplayId(previous => (
                    previous !== null && next.some(display => display.id === previous)
                        ? previous
                        : (next.find(display => display.primary)?.id ?? next[0]?.id ?? null)
                ));
            } catch {
                if (!cancelled) setDisplays([]);
            }
        };
        void readDisplays();
        const timer = window.setInterval(() => { void readDisplays(); }, 3000);
        return () => { cancelled = true; window.clearInterval(timer); };
    }, []);

    const refreshOutputWindows = useCallback(async () => {
        if (!window.electron?.getVisualOutputWindows) return;
        try { setOutputWindows(await window.electron.getVisualOutputWindows()); } catch { /* next poll retries */ }
    }, []);

    useEffect(() => {
        void refreshOutputWindows();
        const timer = window.setInterval(() => { void refreshOutputWindows(); }, 1500);
        return () => window.clearInterval(timer);
    }, [refreshOutputWindows]);

    const openVisualOutput = async () => {
        if (selectedDisplayId === null || outputBusy || !window.electron?.openVisualOutputWindow) return;
        setOutputBusy(true);
        try { setOutputWindows(await window.electron.openVisualOutputWindow(selectedDisplayId)); }
        catch (error) { setStatus(previous => previous ? { ...previous, error: error instanceof Error ? error.message : String(error) } : null); }
        finally { setOutputBusy(false); }
    };

    const changeVisualOutputMode = async (id: string, mode: string) => {
        if (!window.electron?.setVisualOutputWindowMode) return;
        try {
            setOutputWindows(await window.electron.setVisualOutputWindowMode(id, mode === '__follow_main__' ? null : mode));
        } catch (error) {
            setStatus(previous => previous ? { ...previous, error: error instanceof Error ? error.message : String(error) } : null);
        }
    };
    const closeVisualOutput = async (id: string) => {
        if (!window.electron?.closeVisualOutputWindow) return;
        try { await window.electron.closeVisualOutputWindow(id); await refreshOutputWindows(); } catch { /* next poll retries */ }
    };
    const toggle = async () => {
        if (busy || fpsBusy || !supported || !window.electron) return;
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
                fps: previous?.fps ?? 60,
                frames: previous?.frames ?? 0,
                error: error instanceof Error ? error.message : String(error),
            }));
        } finally {
            setBusy(false);
        }
    };

    const changeFps = async (value: string) => {
        const nextFps = Number(value);
        if ((nextFps !== 30 && nextFps !== 60) || fpsBusy || busy || !window.electron) return;
        setFpsBusy(true);
        try {
            const next = await window.electron.setSpout2Fps(nextFps);
            setStatus(next);
            setSettingsOpen(false);
        } catch (error) {
            setStatus(previous => previous ? {
                ...previous,
                error: error instanceof Error ? error.message : String(error),
            } : null);
        } finally {
            setFpsBusy(false);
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
        <div ref={settingsRef} className="relative w-full">
            <button
                type="button"
                onClick={() => setSettingsOpen(open => !open)}
                aria-expanded={settingsOpen}
                aria-haspopup="dialog"
                className={`flex w-full items-center gap-2.5 rounded-xl border px-3 py-2.5 text-left transition-colors ${enabled ? 'border-emerald-400/25 bg-emerald-400/[0.09] text-emerald-100 hover:bg-emerald-400/[0.14]' : 'border-white/[0.09] bg-white/[0.035] text-white/75 hover:bg-white/[0.07]'}`}
            >
                <span className={`grid h-8 w-8 shrink-0 place-items-center rounded-lg ${enabled ? 'bg-emerald-400/15 text-emerald-300' : 'bg-white/[0.06] text-white/55'}`}>
                    <RadioTower size={17} />
                </span>
                <span className="min-w-0 flex-1">
                    <span className="block text-xs font-semibold">输出信号与屏幕</span>
                    <span className={`mt-0.5 block truncate text-[10px] ${enabled ? 'text-emerald-200/70' : 'text-white/40'}`}>
                        {enabled ? 'Spout2 正在发送' : '选择屏幕 · 配置 Spout2 输出'}
                    </span>
                </span>
                <span className="flex shrink-0 flex-col items-end gap-0.5">
                    <span className="text-[10px] text-white/45">{selectedDisplayId === null ? '未识别屏幕' : `屏幕 ${displays.find(display => display.id === selectedDisplayId)?.index ?? '—'}`}</span>
                    <span className="flex items-center gap-1 text-[10px] text-white/55">{status?.fps ?? 60} FPS <ChevronDown size={13} className={`transition-transform ${settingsOpen ? 'rotate-180' : ''}`} /></span>
                </span>
            </button>

            {settingsOpen && createPortal(
                    <motion.div
                        ref={popupRef}
                        role="dialog"
                        aria-label="输出信号与屏幕设置"
                        initial={{ opacity: 0, y: 7, scale: 0.98 }}
                        animate={{ opacity: 1, y: 0, scale: 1 }}
                        exit={{ opacity: 0, y: 5, scale: 0.98 }}
                        transition={{ duration: 0.16, ease: 'easeOut' }}
                        className="fixed bottom-[88px] left-3 z-[9999] max-h-[min(72vh,620px)] w-[min(340px,calc(100vw-24px))] overflow-y-auto overscroll-contain rounded-xl border border-white/[0.12] bg-[#202226] p-3 shadow-[0_12px_36px_rgba(0,0,0,0.58)]"
                    >
                        <div className="mb-3 flex items-center justify-between">
                            <span className="text-xs font-semibold text-white">输出设置</span>
                            <span className="text-[10px] text-white/40">{displays.length} 台显示器已识别</span>
                        </div>

                        <section className="mb-3">
                            <div className="mb-2 flex items-center justify-between">
                                <span className="text-[11px] font-medium text-white/75">目标显示器</span>
                                <span className="text-[9px] text-white/35">选择独立输出目标</span>
                            </div>
                            {displays.length === 0 ? (
                                <div className="rounded-lg bg-white/[0.04] px-3 py-3 text-[11px] text-white/45">暂未读取到显示器信息</div>
                            ) : (
                                <div className="grid grid-cols-1 gap-1.5">
                                    {displays.map(display => {
                                        const selected = selectedDisplayId === display.id;
                                        return (
                                            <button
                                                key={display.id}
                                                type="button"
                                                aria-pressed={selected}
                                                onClick={() => setSelectedDisplayId(display.id)}
                                                className={`flex items-center justify-between gap-2 rounded-lg border px-2.5 py-2 text-left transition-colors ${selected ? 'border-emerald-400/30 bg-emerald-400/[0.09] text-white' : 'border-white/[0.07] bg-white/[0.025] text-white/65 hover:bg-white/[0.06]'}`}
                                            >
                                                <span className="min-w-0">
                                                    <span className="block truncate text-[11px] font-semibold">屏幕 {display.index} · {display.label || '显示器'}{display.primary ? '（主屏）' : ''}</span>
                                                    <span className="mt-0.5 block text-[10px] text-white/40">{display.bounds.width} × {display.bounds.height}</span>
                                                </span>
                                                {selected && <Check size={14} className="shrink-0 text-emerald-300" />}
                                            </button>
                                        );
                                    })}
                                </div>
                            )}
                            <button type="button" onClick={() => { void openVisualOutput(); }} disabled={selectedDisplayId === null || outputBusy || displays.length === 0} className="mt-2 flex w-full items-center justify-center rounded-lg border border-emerald-400/25 bg-emerald-400/[0.10] px-3 py-2 text-[11px] font-semibold text-emerald-100 transition-colors hover:bg-emerald-400/[0.16] disabled:cursor-not-allowed disabled:opacity-40">
                                {outputBusy ? '正在创建输出窗口…' : '在所选屏幕打开独立视觉窗口'}
                            </button>
                            {outputWindows.length > 0 && (
                                <div className="mt-2 space-y-1.5">
                                    <div className="text-[10px] font-medium text-white/55">已打开的独立输出 · {outputWindows.length}</div>
                                    {outputWindows.map(output => (
                                        <div key={output.id} className="flex items-center gap-2 rounded-lg border border-white/[0.07] bg-white/[0.035] px-2.5 py-2">
                                            <span className="min-w-0 flex-1 truncate text-[10px] text-white/75">屏幕 {output.displayIndex ?? "—"} · {output.displayLabel}</span>
                                            <select
                                                aria-label={"屏幕 " + (output.displayIndex ?? "—") + " 的视觉样式"}
                                                value={output.visualizerMode ?? "__follow_main__"}
                                                onChange={event => { void changeVisualOutputMode(output.id, event.target.value); }}
                                                className="max-w-[118px] rounded-md border border-white/[0.10] bg-[#292c31] px-2 py-1 text-[10px] text-white/80 outline-none"
                                            >
                                                <option value="__follow_main__">跟随主界面</option>
                                                {VISUALIZER_REGISTRY.map(entry => (
                                                    <option key={entry.mode} value={entry.mode}>{entry.labelFallback}</option>
                                                ))}
                                            </select>
                                            <button type="button" onClick={() => { void closeVisualOutput(output.id); }} className="shrink-0 rounded-md px-2 py-1 text-[10px] text-white/55 hover:bg-white/[0.08] hover:text-white">关闭</button>
                                        </div>
                                    ))}
                                </div>
                            )}
                            <p className="mt-1.5 text-[9px] leading-relaxed text-white/35">每个窗口可独立选择视觉样式；歌曲、歌词与播放时钟保持同步。</p>
                        </section>

                        <div className="my-3 border-t border-white/[0.08]" />

                        <section className="mb-3 flex items-center justify-between gap-3">
                            <span className="min-w-0">
                                <span className="block text-[11px] font-medium text-white/80">Spout2 信号输出</span>
                                <span className="mt-0.5 block truncate text-[10px] text-white/40">{busy ? '正在切换…' : status?.error || label}</span>
                            </span>
                            <button
                                type="button"
                                onClick={() => { void toggle(); }}
                                disabled={!supported || busy || fpsBusy}
                                aria-label={enabled ? '关闭 Spout2 信号输出' : '开启 Spout2 信号输出'}
                                aria-pressed={enabled}
                                className={`relative h-[22px] w-[40px] shrink-0 rounded-full transition-colors disabled:opacity-45 ${enabled ? 'bg-emerald-500' : 'bg-white/20'}`}
                            >
                                <span className={`absolute left-[3px] top-[4px] h-[14px] w-[14px] rounded-full bg-white shadow-sm transition-transform duration-200 ease-out ${enabled ? 'translate-x-[20px]' : 'translate-x-0'}`} />
                            </button>
                        </section>

                        <div className="my-3 border-t border-white/[0.08]" />

                        <section>
                            <div className="mb-2 flex items-center justify-between">
                                <span className="text-[11px] font-medium text-white/75">Spout2 输出帧率</span>
                                <span className="text-[10px] tabular-nums text-white/45">{fpsBusy ? '正在应用…' : `${status?.fps ?? 60} FPS`}</span>
                            </div>
                            <div className="grid grid-cols-2 gap-2">
                                {[30, 60].map(option => {
                                    const selected = (status?.fps ?? 60) === option;
                                    return (
                                        <button
                                            key={option}
                                            type="button"
                                            aria-pressed={selected}
                                            disabled={fpsBusy || busy || !supported}
                                            onClick={() => { void changeFps(String(option)); }}
                                            className={`rounded-lg border px-3 py-2 text-xs font-semibold transition-colors disabled:opacity-45 ${selected ? 'border-white/20 bg-white/[0.12] text-white' : 'border-white/[0.07] bg-white/[0.025] text-white/55 hover:bg-white/[0.06]'}`}
                                        >
                                            {option} FPS
                                        </button>
                                    );
                                })}
                            </div>
                        </section>
                    </motion.div>,
                    document.body
                )}
        </div>
    );
};

export default Spout2PanelControl;
