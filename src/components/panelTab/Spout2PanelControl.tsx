import React, { useCallback, useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Check, ChevronDown, RadioTower } from 'lucide-react';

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
    const [fpsMenuOpen, setFpsMenuOpen] = useState(false);
    const [displayMenuOpen, setDisplayMenuOpen] = useState(false);
    const [displays, setDisplays] = useState<Array<{
        id: number; index: number; label: string;
        bounds: { x: number; y: number; width: number; height: number };
        primary: boolean; scaleFactor: number;
    }>>([]);
    const [selectedDisplayId, setSelectedDisplayId] = useState<number | null>(null);
    const fpsMenuRef = useRef<HTMLDivElement>(null);
    const displayMenuRef = useRef<HTMLDivElement>(null);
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
        if (!fpsMenuOpen) return;
        const closeOnOutside = (event: PointerEvent) => {
            if (event.target instanceof Node && !fpsMenuRef.current?.contains(event.target)) {
                setFpsMenuOpen(false);
            }
        };
        const closeOnEscape = (event: KeyboardEvent) => {
            if (event.key === 'Escape') setFpsMenuOpen(false);
        };
        document.addEventListener('pointerdown', closeOnOutside);
        document.addEventListener('keydown', closeOnEscape);
        return () => {
            document.removeEventListener('pointerdown', closeOnOutside);
            document.removeEventListener('keydown', closeOnEscape);
        };
    }, [fpsMenuOpen]);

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

    useEffect(() => {
        if (!displayMenuOpen) return;
        const closeOnOutside = (event: PointerEvent) => {
            if (event.target instanceof Node && !displayMenuRef.current?.contains(event.target)) {
                setDisplayMenuOpen(false);
            }
        };
        const closeOnEscape = (event: KeyboardEvent) => {
            if (event.key === 'Escape') setDisplayMenuOpen(false);
        };
        document.addEventListener('pointerdown', closeOnOutside);
        document.addEventListener('keydown', closeOnEscape);
        return () => {
            document.removeEventListener('pointerdown', closeOnOutside);
            document.removeEventListener('keydown', closeOnEscape);
        };
    }, [displayMenuOpen]);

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
            setFpsMenuOpen(false);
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
        <div className="flex w-full items-stretch gap-2">
            <div ref={displayMenuRef} className="relative flex shrink-0 items-center">
                <button
                    type="button"
                    aria-label="查看并选择输出显示器"
                    aria-haspopup="menu"
                    aria-expanded={displayMenuOpen}
                    onClick={() => setDisplayMenuOpen(open => !open)}
                    disabled={!supported}
                    className={`flex h-full min-w-[78px] items-center justify-center gap-1.5 rounded-xl border px-2.5 transition-colors disabled:cursor-not-allowed disabled:opacity-45 ${displayMenuOpen ? 'border-white/20 bg-white/[0.10] text-white' : 'border-white/[0.09] bg-white/[0.035] text-white/75 hover:bg-white/[0.07]'}`}
                    title="识别到的显示器；当前阶段用于检查屏幕信息"
                >
                    <span className="flex flex-col items-start gap-0.5">
                        <span className="text-[9px] leading-none text-white/40">显示器</span>
                        <span className="text-xs font-semibold tabular-nums">{selectedDisplayId === null ? '未识别' : `屏幕 ${displays.find(display => display.id === selectedDisplayId)?.index ?? '—'}`}</span>
                    </span>
                    <ChevronDown size={13} className="text-white/45" />
                </button>
                <AnimatePresence>
                    {displayMenuOpen && (
                        <motion.div
                            role="menu"
                            aria-label="已连接显示器"
                            initial={{ opacity: 0, y: 6, scale: 0.96 }}
                            animate={{ opacity: 1, y: 0, scale: 1 }}
                            exit={{ opacity: 0, y: 5, scale: 0.97 }}
                            transition={{ duration: 0.16, ease: 'easeOut' }}
                            className="absolute bottom-full right-0 z-[80] mb-2 w-[230px] overflow-hidden rounded-xl border border-white/[0.12] bg-[#202226] p-1.5 shadow-[0_10px_32px_rgba(0,0,0,0.45)]"
                        >
                            <div className="px-2 pb-1.5 pt-1 text-[9px] text-white/40">已识别的物理显示器</div>
                            {displays.length === 0 ? (
                                <div className="px-2 py-3 text-xs text-white/45">暂未读取到显示器信息</div>
                            ) : displays.map(display => {
                                const selected = selectedDisplayId === display.id;
                                return (
                                    <button
                                        key={display.id}
                                        type="button"
                                        role="menuitemradio"
                                        aria-checked={selected}
                                        onClick={() => { setSelectedDisplayId(display.id); setDisplayMenuOpen(false); }}
                                        className={`flex w-full items-center justify-between gap-2 rounded-lg px-2 py-2 text-left transition-colors ${selected ? 'bg-white/[0.10] text-white' : 'text-white/65 hover:bg-white/[0.06] hover:text-white'}`}
                                    >
                                        <span className="min-w-0">
                                            <span className="block truncate text-xs font-semibold">屏幕 {display.index} · {display.label || '显示器'}</span>
                                            <span className="mt-0.5 block text-[10px] text-white/40">{display.bounds.width} × {display.bounds.height}{display.primary ? ' · 主显示器' : ''}</span>
                                        </span>
                                        {selected && <Check size={13} className="shrink-0 text-emerald-300" />}
                                    </button>
                                );
                            })}
                            <div className="mt-1 border-t border-white/[0.08] px-2 py-1.5 text-[9px] leading-relaxed text-white/35">当前为显示器识别与选择预览；独立窗口输出将在下一步接入。</div>
                        </motion.div>
                    )}
                </AnimatePresence>
            </div>
            <button
                type="button"
                onClick={() => { void toggle(); }}
                disabled={!supported || busy || fpsBusy}
                aria-label={enabled ? '关闭 Spout2 信号输出' : '开启 Spout2 信号输出'}
                aria-pressed={enabled}
                title={status?.error || (enabled ? '点击停止 Spout2 输出' : '点击启动 Spout2 输出')}
                className={`flex min-w-0 flex-1 items-center gap-2.5 rounded-xl border px-3 py-2.5 text-left transition-colors disabled:cursor-not-allowed disabled:opacity-45 ${enabled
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

            <div ref={fpsMenuRef} className="relative flex shrink-0 items-center">
                <button
                    type="button"
                    aria-label="展开输出帧率选项"
                    aria-haspopup="menu"
                    aria-expanded={fpsMenuOpen}
                    onClick={() => setFpsMenuOpen(open => !open)}
                    disabled={!supported || fpsBusy || busy}
                    className={`flex h-full min-w-[76px] items-center justify-center gap-1.5 rounded-xl border px-2.5 transition-colors disabled:cursor-not-allowed disabled:opacity-45 ${fpsMenuOpen
                        ? 'border-white/20 bg-white/[0.10] text-white'
                        : 'border-white/[0.09] bg-white/[0.035] text-white/75 hover:bg-white/[0.07]'}`}
                    title="选择 Spout2 输出帧率"
                >
                    <span className="flex flex-col items-start gap-0.5">
                        <span className="text-[9px] leading-none text-white/40">输出帧率</span>
                        <span className="text-xs font-semibold tabular-nums">{fpsBusy ? '…' : `${status?.fps ?? 60} FPS`}</span>
                    </span>
                    <ChevronDown size={13} className={`text-white/45 transition-transform duration-200 ${fpsMenuOpen ? 'rotate-180' : ''}`} />
                </button>

                <AnimatePresence>
                    {fpsMenuOpen && (
                        <motion.div
                            role="menu"
                            aria-label="输出帧率"
                            initial={{ opacity: 0, y: 6, scale: 0.96 }}
                            animate={{ opacity: 1, y: 0, scale: 1 }}
                            exit={{ opacity: 0, y: 5, scale: 0.97 }}
                            transition={{ duration: 0.16, ease: 'easeOut' }}
                            className="absolute bottom-full right-0 z-[80] mb-2 w-[112px] overflow-hidden rounded-xl border border-white/[0.12] bg-[#202226] p-1.5 shadow-[0_10px_32px_rgba(0,0,0,0.45)]"
                        >
                            <div className="px-2 pb-1.5 pt-1 text-[9px] text-white/40">选择输出帧率</div>
                            {[30, 60].map(option => {
                                const selected = (status?.fps ?? 60) === option;
                                return (
                                    <button
                                        key={option}
                                        type="button"
                                        role="menuitemradio"
                                        aria-checked={selected}
                                        disabled={fpsBusy || busy}
                                        onClick={() => { void changeFps(String(option)); }}
                                        className={`flex w-full items-center justify-between rounded-lg px-2 py-2 text-left text-xs transition-colors disabled:opacity-50 ${selected
                                            ? 'bg-white/[0.10] font-semibold text-white'
                                            : 'text-white/65 hover:bg-white/[0.06] hover:text-white'}`}
                                    >
                                        <span>{option} FPS</span>
                                        {selected && <Check size={13} className="text-emerald-300" />}
                                    </button>
                                );
                            })}
                        </motion.div>
                    )}
                </AnimatePresence>
            </div>
        </div>
    );
};

export default Spout2PanelControl;
