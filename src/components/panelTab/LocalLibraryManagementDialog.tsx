import React, { useEffect, useMemo, useState } from 'react';
import { AlertCircle, FolderPlus, Loader2, Music2, RefreshCw, X } from 'lucide-react';
import type { LocalSong } from '../../types';
import { getLocalSongs } from '../../services/db';
import {
    importFolder,
    LOCAL_MUSIC_SCAN_PROGRESS_EVENT,
    LOCAL_MUSIC_UPDATED_EVENT,
    resyncAllFolders,
} from '../../services/localMusicService';

type ScanProgress = {
    active: boolean;
    folderName: string;
    totalSongs: number;
    completedSongs: number;
};

type Props = {
    open: boolean;
    onClose: () => void;
};

const LocalLibraryManagementDialog: React.FC<Props> = ({ open, onClose }) => {
    const [songs, setSongs] = useState<LocalSong[]>([]);
    const [busy, setBusy] = useState<'import' | 'refresh' | null>(null);
    const [scan, setScan] = useState<ScanProgress | null>(null);
    const [error, setError] = useState<string | null>(null);

    const reloadSongs = async () => {
        try {
            setSongs(await getLocalSongs());
        } catch (loadError) {
            console.warn('[LocalLibraryManagement] Failed to load local songs:', loadError);
        }
    };

    useEffect(() => {
        if (!open) return undefined;
        let alive = true;
        const refresh = () => {
            void getLocalSongs().then(nextSongs => {
                if (alive) setSongs(nextSongs);
            }).catch(loadError => {
                console.warn('[LocalLibraryManagement] Failed to refresh local songs:', loadError);
            });
        };
        const handleUpdated = () => refresh();
        const handleProgress = (event: Event) => {
            const progress = (event as CustomEvent<ScanProgress>).detail;
            if (alive) setScan(progress?.active ? progress : null);
        };
        const handleKeyDown = (event: KeyboardEvent) => {
            if (event.key === 'Escape' && !busy) onClose();
        };
        refresh();
        window.addEventListener(LOCAL_MUSIC_UPDATED_EVENT, handleUpdated);
        window.addEventListener(LOCAL_MUSIC_SCAN_PROGRESS_EVENT, handleProgress);
        window.addEventListener('keydown', handleKeyDown);
        return () => {
            alive = false;
            window.removeEventListener(LOCAL_MUSIC_UPDATED_EVENT, handleUpdated);
            window.removeEventListener(LOCAL_MUSIC_SCAN_PROGRESS_EVENT, handleProgress);
            window.removeEventListener('keydown', handleKeyDown);
        };
    }, [open, busy, onClose]);

    const folders = useMemo(() => {
        const counts = new Map<string, number>();
        for (const song of songs) {
            const sourcePath = song.folderName || song.filePath || '';
            const rootName = sourcePath.split(/[\\/]/)[0]?.trim() || '未命名文件夹';
            counts.set(rootName, (counts.get(rootName) ?? 0) + 1);
        }
        return Array.from(counts, ([name, count]) => ({ name, count }))
            .sort((left, right) => left.name.localeCompare(right.name, 'zh-CN'));
    }, [songs]);

    const handleImportFolder = async () => {
        if (busy) return;
        setBusy('import');
        setError(null);
        try {
            await importFolder();
            await reloadSongs();
        } catch (importError) {
            setError(importError instanceof Error ? importError.message : '导入文件夹失败，请重试。');
        } finally {
            setBusy(null);
        }
    };

    const handleRefreshFolders = async () => {
        if (busy) return;
        setBusy('refresh');
        setError(null);
        try {
            await resyncAllFolders();
            await reloadSongs();
        } catch (refreshError) {
            setError(refreshError instanceof Error ? refreshError.message : '刷新本地曲库失败，请重试。');
        } finally {
            setBusy(null);
        }
    };

    if (!open) return null;

    const progressPercent = scan && scan.totalSongs > 0
        ? Math.min(100, Math.round(scan.completedSongs / scan.totalSongs * 100))
        : 0;

    return (
        <div
            className="fixed inset-0 z-[240] flex items-center justify-center bg-black/65 p-4 backdrop-blur-sm"
            role="presentation"
            onMouseDown={event => {
                if (event.target === event.currentTarget && !busy) onClose();
            }}
        >
            <section
                role="dialog"
                aria-modal="true"
                aria-labelledby="local-library-management-title"
                className="flex max-h-[min(720px,88vh)] w-full max-w-[620px] flex-col overflow-hidden rounded-2xl border border-white/10 bg-[#17191f] text-white shadow-2xl"
            >
                <header className="flex shrink-0 items-center justify-between border-b border-white/[0.08] px-5 py-4">
                    <div className="min-w-0">
                        <h2 id="local-library-management-title" className="text-[15px] font-semibold">本地音乐管理</h2>
                        <p className="mt-1 text-[11px] text-white/40">管理已导入的音乐文件夹，播放工作区不会离开</p>
                    </div>
                    <button type="button" onClick={onClose} disabled={Boolean(busy)} aria-label="关闭本地音乐管理" className="grid h-8 w-8 shrink-0 place-items-center rounded-lg text-white/45 transition-colors hover:bg-white/10 hover:text-white disabled:opacity-30">
                        <X size={17} />
                    </button>
                </header>

                <div className="flex shrink-0 flex-wrap gap-2 border-b border-white/[0.08] px-5 py-4">
                    <button type="button" onClick={() => void handleImportFolder()} disabled={Boolean(busy)} className="inline-flex h-9 items-center gap-2 rounded-xl bg-white px-3.5 text-[12px] font-semibold text-black transition-opacity hover:opacity-85 disabled:cursor-wait disabled:opacity-50">
                        {busy === 'import' ? <Loader2 size={15} className="animate-spin" /> : <FolderPlus size={15} />}
                        {busy === 'import' ? '正在导入…' : '导入音乐文件夹'}
                    </button>
                    <button type="button" onClick={() => void handleRefreshFolders()} disabled={Boolean(busy) || folders.length === 0} className="inline-flex h-9 items-center gap-2 rounded-xl border border-white/10 bg-white/[0.06] px-3.5 text-[12px] font-medium text-white/80 transition-colors hover:bg-white/10 disabled:cursor-not-allowed disabled:opacity-35">
                        {busy === 'refresh' ? <Loader2 size={15} className="animate-spin" /> : <RefreshCw size={14} />}
                        {busy === 'refresh' ? '正在扫描…' : '刷新全部文件夹'}
                    </button>
                </div>

                {scan && (
                    <div className="shrink-0 border-b border-white/[0.08] px-5 py-3">
                        <div className="flex items-center justify-between gap-3 text-[11px] text-white/60">
                            <span className="truncate">正在扫描：{scan.folderName}</span>
                            <span className="shrink-0 tabular-nums">{scan.completedSongs}/{scan.totalSongs}</span>
                        </div>
                        <div className="mt-2 h-1 overflow-hidden rounded-full bg-white/10">
                            <div className="h-full rounded-full bg-sky-400 transition-[width]" style={{ width: `${progressPercent}%` }} />
                        </div>
                    </div>
                )}

                {error && (
                    <div className="mx-5 mt-4 flex items-start gap-2 rounded-xl border border-red-400/20 bg-red-400/[0.08] px-3 py-2.5 text-[11px] leading-relaxed text-red-200">
                        <AlertCircle size={15} className="mt-0.5 shrink-0" />
                        <span>{error}</span>
                    </div>
                )}

                <div className="min-h-0 flex-1 overflow-y-auto px-5 py-4">
                    <div className="mb-3 flex items-center justify-between text-[11px] text-white/45">
                        <span>已导入文件夹</span>
                        <span className="tabular-nums">{folders.length} 个文件夹 · {songs.length} 首歌曲</span>
                    </div>
                    {folders.length > 0 ? (
                        <div className="space-y-2">
                            {folders.map(folder => (
                                <div key={folder.name} className="flex min-w-0 items-center gap-3 rounded-xl border border-white/[0.07] bg-white/[0.025] px-3 py-3">
                                    <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-white/[0.06] text-white/55"><Music2 size={17} /></span>
                                    <span className="min-w-0 flex-1 truncate text-[12px] font-medium text-white/85">{folder.name}</span>
                                    <span className="shrink-0 text-[11px] tabular-nums text-white/40">{folder.count} 首</span>
                                </div>
                            ))}
                        </div>
                    ) : (
                        <div className="flex min-h-[190px] flex-col items-center justify-center rounded-xl border border-dashed border-white/10 px-5 text-center">
                            <span className="grid h-12 w-12 place-items-center rounded-2xl bg-white/[0.05] text-white/35"><Music2 size={21} /></span>
                            <p className="mt-3 text-[12px] font-medium text-white/75">还没有导入本地音乐</p>
                            <p className="mt-1 max-w-[300px] text-[11px] leading-relaxed text-white/35">点击上方「导入音乐文件夹」，选择电脑中的音乐目录即可添加到曲库。</p>
                        </div>
                    )}
                </div>

                <footer className="shrink-0 border-t border-white/[0.08] px-5 py-3 text-[10px] leading-relaxed text-white/30">
                    导入或扫描完成后，曲库会自动同步到播放工作区的「本地」列表。
                </footer>
            </section>
        </div>
    );
};

export default LocalLibraryManagementDialog;
