import React, { useState } from 'react';
import { Clock3, Heart, ListMusic, Music2, Search } from 'lucide-react';
import type { SongResult } from '../../types';
import PanelLibraryTab from '../panelTab/PanelLibraryTab';
import { getProviderSongMetadata } from '../../services/onlineMusic/songMetadata';
import { useOnlineProviderAccountStore } from '../../stores/useOnlineProviderAccountStore';

type LibraryPage = 'local' | 'search' | 'liked' | 'playlists' | 'history' | 'queue';

type PlayerLibrarySidebarProps = {
    currentSong: SongResult | null;
    coverUrl: string | null;
    playQueue: SongResult[];
    onPlaySong: (song: SongResult, queue: SongResult[]) => void;
    onRemoveQueueSong: (index: number) => void;
    onClearQueue: () => void;
    onOpenLocalLibrary: () => void;
    isDaylight: boolean;
};

const tabs: { id: LibraryPage; label: string; icon: React.ComponentType<{ size?: number }> }[] = [
    { id: 'local', label: '本地', icon: Music2 },
    { id: 'search', label: '搜索', icon: Search },
    { id: 'liked', label: '我喜欢', icon: Heart },
    { id: 'playlists', label: '歌单', icon: ListMusic },
    { id: 'history', label: '历史', icon: Clock3 },
    { id: 'queue', label: '队列', icon: ListMusic },
];

/** The screenshot-driven library column. It is deliberately independent of UnifiedPanel and the floating transport controls. */
const PlayerLibrarySidebar: React.FC<PlayerLibrarySidebarProps> = ({
    currentSong,
    coverUrl,
    playQueue,
    onPlaySong,
    onRemoveQueueSong,
    onClearQueue,
    onOpenLocalLibrary,
    isDaylight,
}) => {
    const [page, setPage] = useState<LibraryPage>('local');
    const activeProviderId = useOnlineProviderAccountStore(state => state.activeProviderId);
    const accounts = useOnlineProviderAccountStore(state => state.accounts);
    const connected = Boolean(activeProviderId && accounts[activeProviderId]?.status === 'authenticated');
    const artists = currentSong ? getProviderSongMetadata(currentSong).artists.map(artist => artist.name).join(' / ') : '';
    const Icon = tabs.find(tab => tab.id === page)?.icon ?? Music2;

    return (
        <aside
            aria-label="音乐资料面板"
            data-testid="player-library-sidebar"
            className={`fixed left-0 top-0 z-[45] flex h-dvh w-[clamp(240px,21vw,334px)] flex-col overflow-hidden border-r ${isDaylight ? 'border-black/10 bg-[#fafafa] text-zinc-900' : 'border-white/[0.08] bg-[#0b0c0f] text-zinc-100'}`}
        >
            <header className="shrink-0 px-3 pb-3 pt-5">
                <div className="flex min-w-0 items-center gap-3">
                    <div className="h-12 w-12 shrink-0 overflow-hidden rounded-xl bg-white/[0.06]">
                        {coverUrl ? <img src={coverUrl} alt="" className="h-full w-full object-cover" /> : <div className="grid h-full w-full place-items-center"><Music2 size={20} className="text-white/35" /></div>}
                    </div>
                    <div className="min-w-0 flex-1">
                        <div className="truncate text-[15px] font-semibold">{currentSong?.name ?? 'Folia 音乐'}</div>
                        <div className="mt-0.5 truncate text-[11px] text-white/45">{artists || '音乐资料库'} · 队列 {playQueue.length} 首</div>
                    </div>
                    <span className={`shrink-0 rounded-full px-2 py-1 text-[10px] ${connected ? 'bg-emerald-500/15 text-emerald-400' : 'bg-white/[0.06] text-white/40'}`}>{connected ? '已连接' : '未连接'}</span>
                </div>
                <div className="mt-3 flex items-center justify-between gap-2 text-[11px] text-white/40">
                    <span className="truncate">{currentSong ? '正在播放' : '当前没有播放歌曲'}</span>
                    <span className="flex shrink-0 items-center gap-1.5"><Icon size={12} /> {tabs.find(tab => tab.id === page)?.label}</span>
                </div>
            </header>

            <nav aria-label="音乐资料分类" className={`mx-2 mb-3 grid shrink-0 grid-cols-6 rounded-xl p-1 ${isDaylight ? 'bg-black/[0.05]' : 'bg-white/[0.055]'}`}>
                {tabs.map(tab => {
                    const TabIcon = tab.icon;
                    const active = page === tab.id;
                    return (
                        <button
                            key={tab.id}
                            type="button"
                            onClick={() => setPage(tab.id)}
                            aria-current={active ? 'page' : undefined}
                            aria-label={tab.label}
                            title={tab.label}
                            className={`flex min-w-0 flex-col items-center justify-center gap-1 rounded-lg px-0.5 py-2 text-[10px] transition-colors ${active ? (isDaylight ? 'bg-white text-zinc-900 shadow-sm' : 'bg-white/[0.12] text-white') : 'text-white/45 hover:bg-white/[0.06] hover:text-white/80'}`}
                        >
                            <TabIcon size={15} />
                            <span className="truncate">{tab.label}</span>
                        </button>
                    );
                })}
            </nav>

            <div className="min-h-0 flex-1 overflow-y-auto px-2 pb-3">
                <PanelLibraryTab
                    isOpen
                    page={page}
                    currentSong={currentSong}
                    playQueue={playQueue}
                    onPlaySong={onPlaySong}
                    onRemoveQueueSong={onRemoveQueueSong}
                    onClearQueue={onClearQueue}
                    onOpenLocalLibrary={onOpenLocalLibrary}
                />
            </div>
        </aside>
    );
};

export default PlayerLibrarySidebar;
