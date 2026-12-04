import React, { useEffect, useMemo, useRef, useState } from 'react';
import { List, useListRef } from 'react-window';
import { useTranslation } from 'react-i18next';
import { Search, RefreshCw, Plus, Trash2, Music2, ListMusic, Folder, ChevronLeft, History, ArrowUp, ArrowDown, GripVertical } from 'lucide-react';
import type { SongResult, LocalSong } from '../../types';
import { getLocalSongs } from '../../services/db';
import { LOCAL_MUSIC_UPDATED_EVENT } from '../../services/localMusicService';
import { buildLocalQueue, LIST_ROW_COVER_SIZE } from '../../services/playbackAdapters';
import { getProviderSongMetadata } from '../../services/onlineMusic/songMetadata';
import { getSizedCoverUrl } from '../../utils/coverUrl';
import { useFoliaPlaylistsStore, useFavoriteFoliaPlaylist, useFoliaPlaylistContent } from '../../stores/useFoliaPlaylistsStore';
import { setFoliaSongFavorite } from '../../services/foliaPlaylist/foliaPlaylistService';
import { useOnlineProviderAccountStore } from '../../stores/useOnlineProviderAccountStore';
import { usePlaybackStore } from '../../stores/usePlaybackStore';
import { useSearchNavigationStore } from '../../stores/useSearchNavigationStore';
import { useSearchSources } from '../app/search/searchSources';
import { useSearchSourceLabel } from '../app/search/SearchTabs';
import { recentPlayRecordsOf, watchRecentPlays, navidromePlayAccount, forgetPlays, type PlayScope } from '../app/home/explore/recentPlays';
import { getPlaybackSourceRef, getPlaybackSongKey } from '../../utils/appPlaybackGuards';
import { getNavidromeConfig } from '../../services/navidromeService';
import { omni } from '../../services/onlineMusic/omni';
import type { OmniCollection } from '../../types/onlineMusic';
import type { SearchSource } from '../../stores/useSearchNavigationStore';
import type { FoliaPlaylistSummary } from '../../types/foliaPlaylist';

type PanelPage = 'local' | 'search' | 'liked' | 'playlists' | 'history' | 'queue';

// Zustand selectors must return the same snapshot reference while the store is unchanged.
const EMPTY_SEARCH_RESULTS: SongResult[] = [];

// Keep list position and resolved liked tracks outside the tab component so tab switches and
// playback-driven renders do not throw away the user's place or repeat provider detail requests.
const trackListScrollPositions = new Map<string, number>();
const providerLikedSongsCache = new Map<string, { signature: string; songs: SongResult[] }>();

type Props = {
    isOpen: boolean;
    page: PanelPage;
    currentSong: SongResult | null;
    playQueue: SongResult[];
    onPlaySong: (song: SongResult, queue: SongResult[]) => void;
    onRemoveQueueSong: (index: number) => void;
    onMoveQueueSong: (from: number, to: number) => void;
    onClearQueue: () => void;
    onOpenLocalLibrary: () => void;
};

const coverOf = (song: SongResult): string | undefined => {
    const cover = getProviderSongMetadata(song).coverUrl;
    return cover ? getSizedCoverUrl(cover, 112) : undefined;
};

const TRACK_ROW_HEIGHT = 64;

type TrackRowsProps = {
    songs: SongResult[];
    currentSong: SongResult | null;
    onPlay: (song: SongResult, songs: SongResult[]) => void;
    onAdd?: (song: SongResult) => void;
    onRemove?: (index: number) => void | Promise<void>;
    onMove?: (from: number, to: number) => void;
    storageKey?: string;
    secondaryText?: (song: SongResult, index: number) => string;
    onEndReached?: () => void;
};

type TrackRowProps = Omit<TrackRowsProps, 'storageKey'>;

const TrackRow = ({ index, style, songs, currentSong, onPlay, onAdd, onRemove, onMove, onDragStart, onDragOver, onDrop, onDragEnd, draggingIndex, dropIndex, secondaryText }: {
    index: number;
    style: React.CSSProperties;
    secondaryText?: (song: SongResult, index: number) => string;
    onMove?: (from: number, to: number) => void;
    onDragStart?: (index: number) => void;
    onDragOver?: (index: number) => void;
    onDrop?: (index: number) => void;
    onDragEnd?: () => void;
    draggingIndex?: number | null;
    dropIndex?: number | null;
} & TrackRowProps) => {
    const song = songs[index];
    if (!song) return null;
    const cover = coverOf(song);
    const active = currentSong?.id === song.id && currentSong?.name === song.name;
    const [isRemoving, setIsRemoving] = useState(false);
    return (
        <div data-track-index={index} style={{ ...style, paddingBottom: 6 }} onDragOver={event => { if (draggingIndex !== null && draggingIndex !== undefined) { event.preventDefault(); onDragOver?.(index); } }} onDrop={event => { event.preventDefault(); onDrop?.(index); }}>
            <div className={`group flex h-[58px] min-w-0 items-center gap-2 rounded-xl px-2 transition-colors ${draggingIndex === index ? 'bg-sky-500/10 ring-1 ring-sky-400/30 opacity-70' : dropIndex === index ? 'bg-sky-400/10 ring-1 ring-sky-300/30' : active ? 'bg-white/[0.09]' : 'hover:bg-white/[0.045]'}`}>
                {onMove && <button type="button" draggable onDragStart={event => { event.dataTransfer.effectAllowed = 'move'; event.dataTransfer.setData('text/plain', String(index)); onDragStart?.(index); }} onDragEnd={() => onDragEnd?.()} onTouchStart={() => onDragStart?.(index)} aria-label="拖动排序" title="拖动排序" className="grid h-8 w-6 shrink-0 cursor-grab touch-none place-items-center rounded-md text-white/25 hover:bg-white/10 hover:text-white active:cursor-grabbing"><GripVertical size={16} /></button>}
                <button type="button" onClick={() => onPlay(song, songs)} className="flex min-w-0 flex-1 items-center gap-3 text-left">
                    <span className="h-10 w-10 shrink-0 overflow-hidden rounded-lg bg-white/[0.06]">
                        {cover ? <img src={cover} alt="" className="h-full w-full object-cover" loading="lazy" /> : <span className="grid h-full w-full place-items-center opacity-35"><Music2 size={18} /></span>}
                    </span>
                    <span className="min-w-0 flex-1">
                        <span className="block truncate text-[13px] font-medium">{song.name}</span>
                        <span className="mt-0.5 block truncate text-[11px] text-white/45">{secondaryText?.(song, index) || getProviderSongMetadata(song).artists.map(artist => artist.name).join(' / ') || '未知艺术家'}</span>
                    </span>
                    {active && <span className="shrink-0 rounded-md bg-emerald-500/15 px-2 py-1 text-[10px] text-emerald-300">播放中</span>}
                    {!active && onMove && index === 0 && <span className="shrink-0 rounded-md bg-sky-500/10 px-2 py-1 text-[10px] text-sky-300/80">下一首</span>}
                </button>
                {onAdd && <button type="button" aria-label="添加到队列" title="添加到队列" onClick={() => onAdd(song)} className="grid h-8 w-8 shrink-0 place-items-center rounded-lg text-white/40 hover:bg-white/10 hover:text-white"><Plus size={16} /></button>}
                {onMove && <span className="flex shrink-0 items-center">
                    <button type="button" aria-label="上移" title="上移" disabled={index === 0} onClick={() => onMove(index, index - 1)} className="grid h-7 w-7 place-items-center rounded-md text-white/30 transition-colors hover:bg-white/10 hover:text-white disabled:opacity-15"><ArrowUp size={13} /></button>
                    <button type="button" aria-label="下移" title="下移" disabled={index === songs.length - 1} onClick={() => onMove(index, index + 1)} className="grid h-7 w-7 place-items-center rounded-md text-white/30 transition-colors hover:bg-white/10 hover:text-white disabled:opacity-15"><ArrowDown size={13} /></button>
                </span>}
                {onRemove && <button type="button" aria-label={isRemoving ? "正在移除" : "移除"} title={isRemoving ? "正在同步收藏状态…" : "移除"} disabled={isRemoving} onClick={async () => { setIsRemoving(true); try { await onRemove(index); } finally { setIsRemoving(false); } }} className="grid h-8 w-8 shrink-0 place-items-center rounded-lg text-white/35 transition-colors hover:bg-white/10 hover:text-white disabled:cursor-wait disabled:opacity-30"><Trash2 size={15} /></button>}
            </div>
        </div>
    );
};

const TrackRows: React.FC<TrackRowsProps> = ({ songs, currentSong, onPlay, onAdd, onRemove, onMove, storageKey = 'default', secondaryText, onEndReached }) => {
    const listRef = useListRef(null);
    const [draggingIndex, setDraggingIndex] = useState<number | null>(null);
    const [dropIndex, setDropIndex] = useState<number | null>(null);
    const finishDrag = (targetIndex: number) => {
        if (draggingIndex !== null && targetIndex !== draggingIndex) onMove?.(draggingIndex, targetIndex);
        setDraggingIndex(null);
        setDropIndex(null);
    };
    const rowProps = useMemo(() => ({
        songs, currentSong, onPlay, onAdd, onRemove, onMove, secondaryText, draggingIndex, dropIndex,
        onDragStart: (index: number) => { setDraggingIndex(index); setDropIndex(index); },
        onDragOver: (index: number) => setDropIndex(index),
        onDrop: (index: number) => finishDrag(dropIndex ?? index),
        onDragEnd: () => { setDraggingIndex(null); setDropIndex(null); },
    }), [songs, currentSong, onPlay, onAdd, onRemove, onMove, secondaryText, draggingIndex, dropIndex]);
    // react-window reads this once when its scroll element is created. Restoring in the parent
    // layout effect can run before the List exposes its element, leaving the list at row zero.
    const initialScrollOffset = trackListScrollPositions.get(storageKey) ?? 0;

    const hasRestoredInitialPosition = useRef(false);

    useEffect(() => {
        // Restore once when this collection first has data. Do not react to later playback
        // changes or song-array updates: after the initial restore, manual scrolling wins.
        if (hasRestoredInitialPosition.current || songs.length === 0) return;
        hasRestoredInitialPosition.current = true;

        const playingIndex = currentSong
            ? songs.findIndex(song => song.id === currentSong.id && song.name === currentSong.name)
            : -1;
        const targetIndex = playingIndex >= 0
            ? playingIndex
            : Math.min(songs.length - 1, Math.floor(initialScrollOffset / TRACK_ROW_HEIGHT));

        if (playingIndex < 0 && initialScrollOffset <= 0) return;
        listRef.current?.scrollToRow({ index: targetIndex, align: 'center', behavior: 'instant' });
    }, [currentSong, initialScrollOffset, listRef, songs]);

    return (
        <div className="h-full min-h-0 w-full" onScrollCapture={event => { const element = event.target as HTMLElement; if (element.scrollHeight - element.scrollTop - element.clientHeight < 320) onEndReached?.(); }} onTouchMove={event => {
            if (draggingIndex === null) return;
            const touch = event.touches[0];
            if (!touch) return;
            const target = document.elementFromPoint(touch.clientX, touch.clientY)?.closest<HTMLElement>('[data-track-index]');
            const index = Number(target?.dataset.trackIndex);
            if (Number.isInteger(index) && index >= 0 && index < songs.length) setDropIndex(index);
            event.preventDefault();
        }} onTouchEnd={() => { if (draggingIndex !== null) finishDrag(dropIndex ?? draggingIndex); }} onTouchCancel={() => { setDraggingIndex(null); setDropIndex(null); }}>
            <List
                listRef={listRef}
                rowCount={songs.length}
                rowHeight={TRACK_ROW_HEIGHT}
                rowComponent={TrackRow as any}
                rowProps={rowProps}
                overscanCount={6}
                className="custom-scrollbar"
                style={{ height: '100%', width: '100%' }}
                onScroll={event => {
                    trackListScrollPositions.set(storageKey, event.currentTarget.scrollTop);
                }}
            />
        </div>
    );
};

const PanelSearch: React.FC<{ localSongs: LocalSong[]; onPlay: (song: SongResult, queue: SongResult[]) => void }> = ({ localSongs, onPlay }) => {
    const { t } = useTranslation();
    const searchHistory = useSearchNavigationStore(state => state.searchHistory);
    const forgetSearchHistoryQuery = useSearchNavigationStore(state => state.forgetSearchHistoryQuery);
    const clearSearchHistory = useSearchNavigationStore(state => state.clearSearchHistory);
    const query = useSearchNavigationStore(state => state.searchQuery);
    const submittedQuery = useSearchNavigationStore(state => state.submittedQuery);
    const results = useSearchNavigationStore(state => state.searchResults ?? EMPTY_SEARCH_RESULTS);
    const currentSong = usePlaybackStore(state => state.currentSong);
    const setQueue = usePlaybackStore(state => state.setPlayQueue);
    const source = useSearchNavigationStore(state => state.searchSourceTab);
    const searching = useSearchNavigationStore(state => state.isSearching);
    const error = useSearchNavigationStore(state => state.searchError);
    const setQuery = useSearchNavigationStore(state => state.setSearchQuery);
    const submit = useSearchNavigationStore(state => state.submitSearch);
    const loadMore = useSearchNavigationStore(state => state.loadMoreSearchResults);
    const hasMore = useSearchNavigationStore(state => state.hasMore);
    const loadingMore = useSearchNavigationStore(state => state.isLoadingMore);
    const { sources, activeProviderId } = useSearchSources(localSongs.length > 0);
    const sourceLabel = useSearchSourceLabel();
    const selectedSource = sources.includes(source) ? source : (sources[0] ?? activeProviderId);
    const runHistoryQuery = (historyQuery: string) => {
        setQuery(historyQuery);
        const request = submit({ query: historyQuery, sourceTab: selectedSource, kind: 'song', returnView: 'player', deps: { localSongs, t: key => String(t(key)) } });
        useSearchNavigationStore.setState({ isSearchOpen: false });
        void request;
    };
    const run = (nextSource: SearchSource = selectedSource) => {
        if (!query.trim() || !nextSource) return;
        const request = submit({ query, sourceTab: nextSource, kind: 'song', returnView: 'player', deps: { localSongs, t: key => String(t(key)) } });
        // The panel owns this search surface; keep the app-level home overlay closed.
        useSearchNavigationStore.setState({ isSearchOpen: false });
        void request;
    };
    useEffect(() => {
        if (!source && selectedSource) {
            useSearchNavigationStore.setState({ searchSourceTab: selectedSource });
        }
    }, [selectedSource, source]);
    const count = useSearchNavigationStore(state => state.resultTotal);
    const onLoadMore = () => void loadMore({ deps: { localSongs, t: key => String(t(key)) } });
    return (
        <div className="flex h-full min-h-0 flex-col gap-3">
            <form onSubmit={event => { event.preventDefault(); run(); }} className="flex h-10 shrink-0 items-center gap-2 rounded-xl border border-white/10 bg-white/[0.045] px-3">
                <Search size={16} className="shrink-0 text-white/40" />
                <input value={query} onChange={event => setQuery(event.target.value)} placeholder="搜索歌曲、歌手或专辑" className="min-w-0 flex-1 bg-transparent text-[13px] outline-none placeholder:text-white/30" />
                <select aria-label="搜索音源" value={selectedSource} onChange={event => { const next = event.target.value as SearchSource; useSearchNavigationStore.setState({ searchSourceTab: next, searchKind: 'song' }); run(next); }} className="max-w-[104px] shrink-0 rounded-lg border border-white/10 bg-[#1b1c20] px-2 py-1.5 text-[11px] text-white/75">
                    {sources.map(item => <option key={item} value={item}>{sourceLabel(item)}</option>)}
                </select>
            </form>
            {searchHistory.length > 0 && (
                <section className="shrink-0 space-y-2">
                    <div className="flex items-center justify-between">
                        <span className="flex items-center gap-1.5 text-[11px] font-medium text-white/45"><History size={13} /> 最近搜索</span>
                        <button type="button" onClick={() => { if (window.confirm('确定清空全部搜索历史吗？')) clearSearchHistory(); }} className="text-[10px] text-white/30 transition-colors hover:text-white/70">清空</button>
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                        {searchHistory.slice(0, 8).map(item => (
                            <span key={item} className="inline-flex max-w-full items-center gap-1 rounded-lg border border-white/[0.07] bg-white/[0.035] pl-2.5 pr-1 py-1">
                                <button type="button" onClick={() => runHistoryQuery(item)} title={`搜索：${item}`} className="max-w-[180px] truncate text-[11px] text-white/60 transition-colors hover:text-white">{item}</button>
                                <button type="button" aria-label={`删除搜索历史：${item}`} title="删除这条历史" onClick={() => forgetSearchHistoryQuery(item)} className="grid h-5 w-5 shrink-0 place-items-center rounded text-white/25 transition-colors hover:bg-white/10 hover:text-white"><span className="text-sm leading-none">×</span></button>
                            </span>
                        ))}
                    </div>
                </section>
            )}
            <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
                <div className="mb-2 flex shrink-0 items-center justify-between text-[11px] text-white/40"><span>搜索结果{count !== null ? ` · ${count} 首` : results.length ? ` · ${results.length} 首` : ''}</span><button type="button" onClick={() => run()} title="重新搜索" className="p-1 hover:text-white"><RefreshCw size={13} /></button></div>
                <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
                    {searching && results.length > 0 && <div className="mb-2 rounded-lg bg-white/[0.045] px-3 py-2 text-[11px] text-white/45">正在搜索「{submittedQuery || query}」，已保留上次成功结果</div>}
                    {!searching && error && results.length > 0 && <div className="mb-2 flex items-center justify-between gap-2 rounded-lg border border-amber-300/10 bg-amber-300/[0.045] px-3 py-2"><span className="min-w-0 text-[11px] text-amber-100/65">本次搜索失败，仍显示上次成功结果</span><button type="button" onClick={() => run()} className="shrink-0 text-[11px] text-white/65 underline underline-offset-2 hover:text-white">重试</button></div>}
                    {results.length > 0 ? (
                        <TrackRows songs={results as SongResult[]} currentSong={currentSong} onPlay={onPlay} onAdd={song => setQueue(queue => [...queue, song])} storageKey="search-results" />
                    ) : (
                        <div className="flex min-h-[150px] flex-col items-center justify-center px-5 py-10 text-center">
                            <Search size={22} className="mb-3 text-white/25" />
                            <span className="text-xs font-medium text-white/65">{searching ? '正在搜索…' : error ? '搜索暂时无法完成' : submittedQuery ? '没有找到相关歌曲' : '搜索歌曲、歌手或专辑'}</span>
                            <span className="mt-2 max-w-[240px] text-[11px] leading-relaxed text-white/35">{searching ? '正在向所选音乐来源请求结果' : error || (submittedQuery ? `没有找到与「${submittedQuery}」匹配的歌曲，试试更短的关键词` : '输入关键词后按 Enter 开始搜索')}</span>
                            {!searching && error && submittedQuery && <button type="button" onClick={() => run()} className="mt-3 rounded-lg bg-white/[0.07] px-3 py-1.5 text-[11px] text-white/65 transition-colors hover:bg-white/[0.12]">重试搜索</button>}
                        </div>
                    )}
                    {hasMore && results.length > 0 && <button type="button" disabled={loadingMore} onClick={onLoadMore} className="w-full py-3 text-xs text-white/45 hover:text-white disabled:opacity-40">{loadingMore ? '加载中…' : '加载更多'}</button>}
                </div>
            </div>
        </div>
    );
};

const PlaylistRows: React.FC<{ playlists: FoliaPlaylistSummary[]; onSelect: (id: string) => void }> = ({ playlists, onSelect }) => (
    <div className="space-y-1.5">
        {playlists.map(playlist => (
            <button key={playlist.id} type="button" onClick={() => onSelect(playlist.id)} className="group flex w-full items-center gap-3 rounded-xl border border-transparent px-2.5 py-2.5 text-left transition-colors hover:border-white/[0.07] hover:bg-white/[0.055]">
                <span className="h-11 w-11 shrink-0 overflow-hidden rounded-lg border border-white/[0.06] bg-white/[0.055] shadow-sm">{playlist.coverUrl ? <img src={playlist.coverUrl} alt="" className="h-full w-full object-cover transition-transform duration-200 group-hover:scale-105" loading="lazy" /> : <span className="grid h-full w-full place-items-center"><ListMusic size={19} className="text-white/40" /></span>}</span>
                <span className="min-w-0 flex-1"><span className="block truncate text-[13px] font-medium text-white/85">{playlist.name}</span><span className="mt-1 block text-[11px] text-white/40">{playlist.entryCount} 首歌曲</span></span>
                <span className="grid h-7 w-7 shrink-0 place-items-center rounded-lg text-white/25 transition-colors group-hover:bg-white/[0.07] group-hover:text-white/75"><ChevronLeft size={15} className="rotate-180" /></span>
            </button>
        ))}
    </div>
);

const PanelLibraryTab: React.FC<Props> = ({ isOpen, page, currentSong, playQueue, onPlaySong, onRemoveQueueSong, onMoveQueueSong, onClearQueue, onOpenLocalLibrary }) => {
    const [localSongs, setLocalSongs] = useState<LocalSong[]>([]);
    const localSongResults = useMemo(() => buildLocalQueue(localSongs, undefined, undefined, LIST_ROW_COVER_SIZE), [localSongs]);
    const [selectedPlaylist, setSelectedPlaylist] = useState<string | null>(null);
    const [providerLikedSongs, setProviderLikedSongs] = useState<SongResult[]>([]);
    const [providerLikedNextOffset, setProviderLikedNextOffset] = useState(0);
    const [isProviderLikedLoading, setIsProviderLikedLoading] = useState(false);
    const [isProviderLikedLoadingMore, setIsProviderLikedLoadingMore] = useState(false);
    const [likedVisibleCount, setLikedVisibleCount] = useState(50);
    const providerLikedLoadLock = useRef(false);
    const [providerPlaylistSongs, setProviderPlaylistSongs] = useState<SongResult[]>([]);
    const [isProviderPlaylistLoading, setIsProviderPlaylistLoading] = useState(false);
    const [providerPlaylistError, setProviderPlaylistError] = useState(false);
    const [providerPlaylistRetry, setProviderPlaylistRetry] = useState(0);
    const playlists = useFoliaPlaylistsStore(state => state.playlists);
    const refreshPlaylists = useFoliaPlaylistsStore(state => state.refresh);
    const favorite = useFavoriteFoliaPlaylist();
    const favoriteContent = useFoliaPlaylistContent(page === 'liked' ? favorite?.id : selectedPlaylist);
    const accountState = useOnlineProviderAccountStore(state => state.accounts);
    const activeProvider = useOnlineProviderAccountStore(state => state.activeProviderId);
    const providerAccount = accountState[activeProvider];
    const providerPlaylists = (providerAccount?.collections ?? []).filter(collection => collection.type === 'playlist');
    const selectedProviderPlaylist = providerPlaylists.find(collection => String(collection.id) === selectedPlaylist) ?? null;
    const localSource = currentSong ? getPlaybackSourceRef(currentSong) : null;
    const [historyVersion, setHistoryVersion] = useState(0);
    const historyProviderId = localSource?.kind === 'online' ? localSource.providerId : activeProvider;
    const historyRecords = useMemo(() => {
        if (localSource?.kind === 'local') return recentPlayRecordsOf({ kind: 'local' });
        if (localSource?.kind === 'navidrome') return recentPlayRecordsOf({ kind: 'navidrome', accountId: navidromePlayAccount(getNavidromeConfig()) });
        if (localSource?.kind === 'stage') return [];
        const accountId = String(accountState[historyProviderId]?.user?.id ?? '');
        return historyProviderId ? recentPlayRecordsOf({ kind: 'online', providerId: historyProviderId, accountId }) : [];
    }, [accountState, historyProviderId, localSource?.kind, historyVersion]);
    const records = useMemo(() => historyRecords.map(record => record.song), [historyRecords]);
    const historyScope = useMemo<PlayScope | null>(() => {
        if (localSource?.kind === 'local') return { kind: 'local' };
        if (localSource?.kind === 'navidrome') return { kind: 'navidrome', accountId: navidromePlayAccount(getNavidromeConfig()) };
        if (localSource?.kind === 'stage') return null;
        if (!historyProviderId) return null;
        return {
            kind: 'online',
            providerId: historyProviderId,
            accountId: String(accountState[historyProviderId]?.user?.id ?? ''),
        };
    }, [accountState, historyProviderId, localSource?.kind]);
    const historySourceLabel = localSource?.kind === 'local'
        ? '本地音乐'
        : localSource?.kind === 'navidrome'
            ? 'Navidrome'
            : localSource?.kind === 'stage'
                ? '外部播放器'
                : historyProviderId === 'netease'
                    ? '网易云音乐'
                    : historyProviderId || '当前音源';
    const historySecondaryText = useMemo(() => (song: SongResult, index: number) => {
        const record = historyRecords[index];
        if (!record) return getProviderSongMetadata(song).artists.map(artist => artist.name).join(' / ') || '未知艺术家';
        const elapsed = Math.max(0, Date.now() - record.at);
        const minutes = Math.floor(elapsed / 60000);
        const timeLabel = minutes < 1 ? '刚刚播放' : minutes < 60 ? `${minutes} 分钟前播放` : minutes < 1440 ? `${Math.floor(minutes / 60)} 小时前播放` : `${Math.floor(minutes / 1440)} 天前播放`;
        const artists = getProviderSongMetadata(song).artists.map(artist => artist.name).join(' / ');
        return artists ? `${artists} · ${timeLabel}` : timeLabel;
    }, [historyRecords]);
    useEffect(() => watchRecentPlays(() => setHistoryVersion(version => version + 1)), []);
    useEffect(() => { if (page === 'liked') setLikedVisibleCount(50); }, [page]);
    useEffect(() => {
        if (!isOpen || (page !== 'local' && page !== 'search')) return;
        let alive = true;
        const refreshLocalSongs = () => {
            void getLocalSongs().then(songs => {
                if (alive) setLocalSongs(songs);
            });
        };
        refreshLocalSongs();
        window.addEventListener(LOCAL_MUSIC_UPDATED_EVENT, refreshLocalSongs);
        return () => {
            alive = false;
            window.removeEventListener(LOCAL_MUSIC_UPDATED_EVENT, refreshLocalSongs);
        };
    }, [isOpen, page]);
    useEffect(() => {
        if (isOpen) void refreshPlaylists();
    }, [isOpen, refreshPlaylists]);
    useEffect(() => {
        if (isOpen && page === 'history') setHistoryVersion(version => version + 1);
    }, [isOpen, page]);
    useEffect(() => {
        let alive = true;
        if (!selectedProviderPlaylist) {
            setProviderPlaylistSongs([]);
            setIsProviderPlaylistLoading(false);
            setProviderPlaylistError(false);
            return () => { alive = false; };
        }
        setProviderPlaylistSongs([]);
        setProviderPlaylistError(false);
        setIsProviderPlaylistLoading(true);
        void (async () => {
            const loaded: SongResult[] = [];
            let offset = 0;
            let hasMore = true;
            try {
                // Provider playlists may contain more than 100 tracks. Follow the provider's
                // pagination contract and publish each successful page progressively.
                while (hasMore && alive) {
                    const page = await omni.getCollectionTracks(selectedProviderPlaylist as OmniCollection, { limit: 100, offset });
                    loaded.push(...page.items as SongResult[]);
                    if (alive) setProviderPlaylistSongs([...loaded]);
                    hasMore = page.hasMore && page.nextOffset > offset;
                    offset = page.nextOffset;
                }
            } catch (error) {
                console.warn('[PlayerPanel] Failed to read provider playlist page:', {
                    providerId: selectedProviderPlaylist.providerId,
                    playlistId: selectedProviderPlaylist.id,
                    loaded: loaded.length,
                    error,
                });
                if (alive) setProviderPlaylistError(true);
            } finally {
                if (alive) setIsProviderPlaylistLoading(false);
            }
        })();
        return () => { alive = false; };
    }, [selectedProviderPlaylist, providerPlaylistRetry]);
    useEffect(() => {
        let alive = true;
        const ids = providerAccount?.likedSongIds ?? [];
        const signature = JSON.stringify(ids);
        const cached = activeProvider ? providerLikedSongsCache.get(activeProvider) : undefined;
        setProviderLikedNextOffset(0);
        if (!activeProvider || providerAccount?.status !== 'authenticated') {
            setProviderLikedSongs([]); setIsProviderLikedLoading(false);
            return () => { alive = false; };
        }
        if (ids.length === 0) {
            setProviderLikedSongs([]); setIsProviderLikedLoading(false);
            providerLikedSongsCache.set(activeProvider, { signature, songs: [] });
            return () => { alive = false; };
        }
        if (cached?.signature === signature) {
            setProviderLikedSongs(cached.songs); setProviderLikedNextOffset(cached.songs.length); setIsProviderLikedLoading(false);
            return () => { alive = false; };
        }
        const wantedIds = new Set(ids.map(String));
        const resolvedById = new Map<string, SongResult>();
        for (const song of cached?.songs ?? []) {
            const source = getPlaybackSourceRef(song);
            if (source.kind === 'online' && source.providerId === activeProvider && wantedIds.has(String(source.mediaId))) resolvedById.set(String(source.mediaId), song);
        }
        const initialIds = ids.slice(0, 50);
        const orderedInitial = () => initialIds.flatMap(id => { const song = resolvedById.get(String(id)); return song ? [song] : []; });
        setProviderLikedSongs(orderedInitial());
        setIsProviderLikedLoading(true);
        void (async () => {
            let allBatchesSucceeded = true;
            for (let offset = 0; offset < initialIds.length; offset += 25) {
                if (!alive) return;
                const batch = initialIds.slice(offset, offset + 25).filter(id => !resolvedById.has(String(id)));
                if (!batch.length) continue;
                try {
                    const details = await omni.getSongDetails(activeProvider, batch);
                    for (const detail of details) {
                        if (detail.status !== 'found') continue;
                        const song = detail.song as SongResult;
                        const source = getPlaybackSourceRef(song);
                        if (source.kind === 'online' && source.providerId === activeProvider && wantedIds.has(String(source.mediaId))) resolvedById.set(String(source.mediaId), song);
                    }
                    if (alive) setProviderLikedSongs(orderedInitial());
                } catch (error) {
                    allBatchesSucceeded = false;
                    console.warn('[PlayerPanel] Failed to read initial provider liked-song batch:', { providerId: activeProvider, offset, error });
                }
            }
            if (alive) {
                setProviderLikedNextOffset(initialIds.length);
                if (allBatchesSucceeded && ids.length <= 50) providerLikedSongsCache.set(activeProvider, { signature, songs: orderedInitial() });
            }
        })().finally(() => { if (alive) setIsProviderLikedLoading(false); });
        return () => { alive = false; };
    }, [activeProvider, providerAccount?.likedSongIds, providerAccount?.status]);

    const loadMoreProviderLikedSongs = async () => {
        const ids = providerAccount?.likedSongIds ?? [];
        if (!activeProvider || providerAccount?.status !== 'authenticated' || providerLikedLoadLock.current || providerLikedNextOffset >= ids.length) return;
        providerLikedLoadLock.current = true; setIsProviderLikedLoadingMore(true);
        const start = providerLikedNextOffset; const pageIds = ids.slice(start, start + 50); const signature = JSON.stringify(ids);
        try {
            const loaded: SongResult[] = [];
            for (let offset = 0; offset < pageIds.length; offset += 25) {
                const details = await omni.getSongDetails(activeProvider, pageIds.slice(offset, offset + 25));
                for (const detail of details) if (detail.status === 'found') loaded.push(detail.song as SongResult);
            }
            const merged = [...providerLikedSongs, ...loaded];
            const byId = new Map(merged.map(song => { const source = getPlaybackSourceRef(song); return [source.kind === 'online' ? String(source.mediaId) : String(song.id), song] as const; }));
            const ordered = ids.flatMap(id => { const song = byId.get(String(id)); return song ? [song] : []; });
            setProviderLikedSongs(ordered); setProviderLikedNextOffset(start + pageIds.length);
            setLikedVisibleCount(count => Math.min(ids.length, count + 50));
            if (start + pageIds.length >= ids.length) providerLikedSongsCache.set(activeProvider, { signature, songs: ordered });
        } catch (error) {
            console.warn('[PlayerPanel] Failed to load next provider liked-song page:', { providerId: activeProvider, offset: start, error });
        } finally { providerLikedLoadLock.current = false; setIsProviderLikedLoadingMore(false); }
    };
    const setQueue = usePlaybackStore(state => state.setPlayQueue);
    const queueAdd = (song: SongResult) => setQueue(queue => [...queue, song]);
    const header = (label: string, count?: number) => <div className="mb-2 flex items-center justify-between text-[11px] text-white/40"><span>{label}{count !== undefined ? ` · ${count} 首` : ''}</span>{page === 'queue' ? <button type="button" onClick={() => { if (playQueue.length > 0 && window.confirm(`确定清空全部 ${playQueue.length} 首队列歌曲吗？`)) onClearQueue(); }} disabled={playQueue.length === 0} className="text-white/40 transition-colors hover:text-red-300 disabled:cursor-not-allowed disabled:opacity-20">清空队列</button> : page === 'history' && records.length > 0 && historyScope ? <button type="button" onClick={() => { if (window.confirm('确定清空当前音源的播放历史吗？')) forgetPlays([historyScope], records.map(getPlaybackSongKey)); }} className="text-white/40 transition-colors hover:text-red-300">清空历史</button> : null}</div>;
    if (page === 'search') return <PanelSearch localSongs={localSongs} onPlay={onPlaySong} />;
    if (page === 'local') return (
        <div className="flex h-full min-h-0 flex-col">
            <div className="mb-2 flex shrink-0 items-center justify-between gap-2 text-[11px] text-white/40">
                <span>本地音乐 · {localSongs.length} 首</span>
                <button
                    type="button"
                    onClick={onOpenLocalLibrary}
                    className="inline-flex h-7 shrink-0 items-center gap-1.5 rounded-lg border border-white/10 bg-white/[0.06] px-2.5 text-[10px] font-medium text-white/65 transition-colors hover:border-white/20 hover:bg-white/[0.11] hover:text-white"
                    aria-label="打开本地音乐管理"
                    title="导入或管理本地音乐"
                >
                    <Plus size={13} />
                    导入 / 管理
                </button>
            </div>
            <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
                {localSongResults.length ? (
                    <TrackRows songs={localSongResults} currentSong={currentSong} onPlay={onPlaySong} onAdd={queueAdd} storageKey="local-library" />
                ) : (
                    <div className="flex h-full flex-col items-center justify-center px-5 text-center">
                        <div className="mb-4 grid h-14 w-14 place-items-center rounded-2xl border border-white/10 bg-white/[0.045] text-white/45"><Folder size={25} /></div>
                        <span className="text-[13px] font-medium text-white/80">还没有导入本地音乐</span>
                        <span className="mt-2 max-w-[230px] text-[11px] leading-relaxed text-white/35">使用上方「导入 / 管理」按钮添加音乐文件夹</span>
                    </div>
                )}
            </div>
        </div>
    );
    if (page === 'liked') {
        const hasProviderAccount = Boolean(activeProvider && providerAccount?.status === 'authenticated');
        const allLocalLikedSongs = favoriteContent.playlist?.entries.map(entry => entry.song) ?? [];
        const likedSongs = hasProviderAccount ? providerLikedSongs.slice(0, likedVisibleCount) : allLocalLikedSongs.slice(0, likedVisibleCount);
        const likedCount = hasProviderAccount ? (providerAccount?.likedSongIds.length ?? 0) : (favorite?.entryCount ?? likedSongs.length);
        const likedSourceLabel = hasProviderAccount
            ? (activeProvider === 'netease' ? '网易云音乐' : activeProvider === 'qq' ? 'QQ 音乐' : activeProvider)
            : 'Folia 收藏';
        const isLikedLoading = hasProviderAccount ? isProviderLikedLoading : !favoriteContent.isLoaded;
        const hasMoreLikedSongs = hasProviderAccount ? likedVisibleCount < (providerAccount?.likedSongIds.length ?? 0) : likedVisibleCount < allLocalLikedSongs.length;
        const loadMoreLikedSongs = () => {
            if (hasProviderAccount && providerLikedSongs.length <= likedVisibleCount) void loadMoreProviderLikedSongs();
            else setLikedVisibleCount(count => Math.min(likedCount, count + 50));
        };
        return (
            <div className="flex h-full min-h-0 flex-col">
                {header(`我喜欢 · ${likedSourceLabel}`, likedCount)}
                <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
                    {likedSongs.length > 0 ? (
                        <>
                        <TrackRows
                            songs={likedSongs}
                            currentSong={currentSong}
                            onPlay={onPlaySong}
                            onAdd={queueAdd}
                            onRemove={async index => {
                                const song = likedSongs[index];
                                if (!song) return;
                                const source = getPlaybackSourceRef(song);
                                const sourceName = hasProviderAccount
                                    ? (activeProvider === 'netease' ? '网易云音乐' : activeProvider === 'qq' ? 'QQ 音乐' : activeProvider)
                                    : 'Folia';
                                if (!window.confirm(`确定从 ${sourceName}「我喜欢」中移除《${song.name}》吗？`)) return;
                                try {
                                    if (!hasProviderAccount && favorite?.id) {
                                        await setFoliaSongFavorite(song, false);
                                        return;
                                    }
                                    if (hasProviderAccount && source.kind === 'online' && source.providerId === activeProvider && omni.canLikeSong(song)) {
                                        await omni.likeSong(song, false);
                                    }
                                } catch (error) {
                                    console.error('[PlayerPanel] Failed to remove liked song:', error);
                                    window.alert(hasProviderAccount
                                        ? '平台取消收藏失败，请检查网络或登录状态后重试'
                                        : '移除收藏失败，请稍后重试');
                                    throw error;
                                }
                            }}
                            storageKey={`liked:${hasProviderAccount ? activeProvider : favorite?.id ?? "local"}`}
                            onEndReached={hasMoreLikedSongs && !isProviderLikedLoadingMore ? loadMoreLikedSongs : undefined}
                        />
                        {hasMoreLikedSongs && <div className="py-3 text-center text-[11px] text-white/35">{isProviderLikedLoadingMore ? '正在加载接下来的 50 首…' : `已显示 ${likedSongs.length} 首，继续向下滚动加载`}</div>}
                        </>
                    ) : (
                        <div className="flex h-full flex-col items-center justify-center px-5 text-center">
                            <div className="mb-4 grid h-14 w-14 place-items-center rounded-2xl border border-white/10 bg-white/[0.045] text-white/40"><Music2 size={23} /></div>
                            <span className="text-[13px] font-medium text-white/75">{isLikedLoading ? '正在读取收藏…' : '还没有喜欢的歌曲'}</span>
                            <span className="mt-2 max-w-[230px] text-[11px] leading-relaxed text-white/35">{isLikedLoading ? '正在同步收藏歌曲和详细信息，请稍候' : hasProviderAccount ? '当前音乐平台暂时没有返回收藏歌曲' : '收藏的歌曲会集中显示在这里，方便随时播放'}</span>
                        </div>
                    )}
                </div>
            </div>
        );
    }
    if (page === 'playlists') {
        const localPlaylists = playlists.filter(item => !item.isFavorite);
        const selectedLocalPlaylist = localPlaylists.find(item => item.id === selectedPlaylist) ?? null;
        return (
            <div className="flex h-full min-h-0 flex-col">
                {header('歌单', providerPlaylists.length + localPlaylists.length)}
                <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
                    {selectedPlaylist ? (
                        <>
                            <button type="button" onClick={() => setSelectedPlaylist(null)} className="mb-3 inline-flex items-center gap-1 rounded-lg px-2 py-1.5 text-xs text-white/50 transition-colors hover:bg-white/[0.06] hover:text-white"><ChevronLeft size={14} /> 返回歌单</button>
                            <div className="mb-3 flex items-center gap-3 rounded-xl border border-white/[0.07] bg-white/[0.035] p-3">
                                <span className="grid h-11 w-11 shrink-0 place-items-center overflow-hidden rounded-lg bg-white/[0.06]">{(selectedProviderPlaylist?.coverUrl || selectedLocalPlaylist?.coverUrl) ? <img src={(selectedProviderPlaylist?.coverUrl || selectedLocalPlaylist?.coverUrl) as string} alt="" className="h-full w-full object-cover" /> : <ListMusic size={19} className="text-white/40" />}</span>
                                <span className="min-w-0"><span className="block truncate text-[13px] font-medium">{selectedProviderPlaylist?.name || selectedLocalPlaylist?.name || '歌单'}</span><span className="mt-1 block text-[11px] text-white/40">{selectedProviderPlaylist ? '在线歌单' : '本地歌单'}</span></span>
                            </div>
                            {selectedProviderPlaylist
                                ? (
                                    <>
                                        {providerPlaylistSongs.length > 0 && <TrackRows songs={providerPlaylistSongs} currentSong={currentSong} onPlay={onPlaySong} onAdd={queueAdd} storageKey={`provider-playlist:${selectedPlaylist}`} />}
                                        {isProviderPlaylistLoading && <div className="py-3 text-center text-[11px] text-white/35">已读取 {providerPlaylistSongs.length} 首，继续加载…</div>}
                                        {providerPlaylistError && <div className="flex flex-col items-center gap-2 py-4 text-center"><span className="text-[11px] text-amber-200/70">部分歌曲读取失败，已保留成功加载的 {providerPlaylistSongs.length} 首</span><button type="button" onClick={() => setProviderPlaylistRetry(value => value + 1)} className="rounded-lg bg-white/[0.07] px-3 py-1.5 text-[11px] text-white/70 transition-colors hover:bg-white/[0.12]">重新加载歌单</button></div>}
                                        {!isProviderPlaylistLoading && !providerPlaylistError && providerPlaylistSongs.length === 0 && <div className="py-8 text-center text-xs text-white/35">歌单暂无歌曲</div>}
                                    </>
                                )
                                : favoriteContent.playlist ? <TrackRows songs={favoriteContent.playlist.entries.map(entry => entry.song)} currentSong={currentSong} onPlay={onPlaySong} onAdd={queueAdd} storageKey={`folia-playlist:${selectedPlaylist}`} /> : <div className="py-8 text-center text-xs text-white/35">正在读取歌单…</div>}
                        </>
                    ) : (
                        <div className="space-y-4">
                            {providerPlaylists.length > 0 && <section><div className="mb-2 px-2 text-[10px] font-medium tracking-[0.12em] text-white/35">在线歌单</div><div className="space-y-1.5">{providerPlaylists.map(item => (
                                <button key={String(item.id)} type="button" onClick={() => setSelectedPlaylist(String(item.id))} className="group flex w-full items-center gap-3 rounded-xl border border-transparent px-2.5 py-2.5 text-left transition-colors hover:border-white/[0.07] hover:bg-white/[0.055]">
                                    <span className="h-11 w-11 shrink-0 overflow-hidden rounded-lg border border-white/[0.06] bg-white/[0.055]">{item.coverUrl ? <img src={item.coverUrl} alt="" className="h-full w-full object-cover transition-transform duration-200 group-hover:scale-105" loading="lazy" /> : <span className="grid h-full w-full place-items-center"><ListMusic size={19} className="text-white/40" /></span>}</span>
                                    <span className="min-w-0 flex-1"><span className="block truncate text-[13px] font-medium text-white/85">{item.name}</span><span className="mt-1 block text-[11px] text-white/40">{item.trackCount ?? 0} 首歌曲</span></span>
                                    <span className="grid h-7 w-7 shrink-0 place-items-center rounded-lg text-white/25 transition-colors group-hover:bg-white/[0.07] group-hover:text-white/75"><ChevronLeft size={15} className="rotate-180" /></span>
                                </button>
                            ))}</div></section>}
                            {localPlaylists.length > 0 && <section><div className="mb-2 px-2 text-[10px] font-medium tracking-[0.12em] text-white/35">本地歌单</div><PlaylistRows playlists={localPlaylists} onSelect={setSelectedPlaylist} /></section>}
                            {providerPlaylists.length === 0 && localPlaylists.length === 0 && <div className="py-10 text-center text-xs text-white/35">还没有创建歌单</div>}
                        </div>
                    )}
                </div>
            </div>
        );
    }
    if (page === 'history') return <div className="flex h-full min-h-0 flex-col">{header(`播放历史 · ${historySourceLabel}`, records.length)}<div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">{records.length ? <TrackRows songs={records} currentSong={currentSong} onPlay={onPlaySong} onAdd={queueAdd} storageKey="play-history" secondaryText={historySecondaryText} /> : <div className="flex h-full flex-col items-center justify-center px-5 text-center"><div className="mb-4 grid h-14 w-14 place-items-center rounded-2xl border border-white/10 bg-white/[0.045] text-white/40"><History size={24} /></div><span className="text-[13px] font-medium text-white/75">还没有播放记录</span><span className="mt-2 max-w-[220px] text-[11px] leading-relaxed text-white/35">播放过的歌曲会显示在这里，方便你快速找回最近听过的音乐</span></div>}</div></div>;
    return <div className="flex h-full min-h-0 flex-col">{header('队列', playQueue.length)}<div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">{playQueue.length ? <TrackRows songs={playQueue} currentSong={currentSong} onPlay={onPlaySong} onRemove={onRemoveQueueSong} onMove={onMoveQueueSong} storageKey="play-queue" /> : <div className="flex h-full flex-col items-center justify-center text-center"><div className="mb-3 grid h-14 w-14 place-items-center rounded-2xl border border-white/10 bg-white/[0.045] text-white/40"><ListMusic size={24} /></div><span className="text-[13px] font-medium text-white/75">播放队列为空</span><span className="mt-2 max-w-[220px] text-[11px] leading-relaxed text-white/35">从歌曲列表添加音乐，接下来播放的歌曲会显示在这里</span></div>}</div></div>;
};

export default PanelLibraryTab;
