import React from 'react';
import { Search, Heart, ListMusic, Clock3, Music2 } from 'lucide-react';
import { locatePlayingSong } from './app/playing-song-locator/playingSongLocator';
import { useTranslation } from 'react-i18next';
import { Album, Artist, SongResult, Theme, PlayerState, ReplayGainMode, ThemeMode, VisualizerMode } from '../types';
import type { LibraryAccountController } from '../library/core/account/account.contract';
import PanelLibraryTab from './panelTab/PanelLibraryTab';
import { usePlaybackStore } from '../stores/usePlaybackStore';
import { useSearchNavigationStore } from '../stores/useSearchNavigationStore';
import PanelShell from './panelTab/shell/PanelShell';
import PanelHandle from './panelTab/shell/PanelHandle';
import SongActions from './panelTab/shell/SongActions';
import SongCredits from './panelTab/shell/SongCredits';
import SongHeader from './panelTab/shell/SongHeader';
import TabDock from './panelTab/shell/TabDock';
import type { SongLike } from './panelTab/shell/LikeButton';
import type { OnlineLyricsState } from '../types';
import type { AudioQualityPreference } from '../types/onlineMusic';
import type { ThemeSourceModel } from '../hooks/themeControllerState';
import { getPlaybackSourceRef } from '../utils/appPlaybackGuards';
import { canSaveQueueAsPlaylist } from '../utils/queueReorder';
import { canDislikeCurrentSong, resolveLikeAvailability } from '../utils/playerLikeAvailability';
import { usePlayerPanelTabShortcut } from '../hooks/usePlayerPanelTabShortcut';
import { countRender } from '../dev/renderCount';
import { useAppViewStore } from '../stores/useAppViewStore';

// src/components/UnifiedPanel.tsx
// The playing page's panel: which tabs there are for the playing song, and what each one is given.
// How it looks is in panelTab/shell (the frame, the song at the top, the tab row, the handle) and
// in the tabs themselves.

export type PanelTab = 'local' | 'search' | 'liked' | 'playlists' | 'history' | 'queue';

type UnifiedPanelPlaybackProps = {
    isOpen: boolean;
    onTabChange: (tab: PanelTab) => void;
    onToggle: () => void;
    onNavigateHome: () => void;
    onNavigateHomeDirect: () => void;
    coverUrl: string | null;
    currentSong: SongResult | null;
    onAlbumSelect: (song: SongResult, album: Album) => void;
    onSelectArtist: (song: SongResult, artist: Artist) => void;
    loopMode: 'off' | 'all' | 'one';
    onToggleLoop: () => void;
    onLike: () => void;
    isLiked: boolean;
    onGenerateAITheme: () => void;
    isGeneratingTheme: boolean;
    hasLyrics: boolean;
    canGenerateAITheme: boolean;
    theme: Theme;
    onThemeChange: (theme: Theme) => void;
    onBgModeChange: (mode: ThemeMode) => void;
    hasCustomTheme: boolean;
    themeSourceModel: ThemeSourceModel;
    onResetTheme: () => void;
    defaultTheme: Theme;
    daylightTheme: Theme;
    visualizerMode: VisualizerMode;
    onVisualizerModeChange: (mode: VisualizerMode) => void;
    onMatchOnline: () => void;
    onUpdateLocalLyrics: (content: string, isTranslation: boolean, fileName?: string) => void;
    onChangeLyricsSource: (source: 'local' | 'embedded' | 'online') => void;
    onlineLyricsState: OnlineLyricsState | null;
    onImportOnlineLyrics: (content: string, fileName: string) => void;
    onChangeOnlineLyricsSource: (source: 'online' | 'imported') => void;
    onMatchOnlineLyrics: () => void;
    onClearOnlineLyricsState: () => void;
    lyricTimelineOffsetMs: number;
    onLyricTimelineOffsetChange: (offsetMs: number) => void;
    replayGainMode: ReplayGainMode;
    onChangeReplayGainMode: (mode: ReplayGainMode) => void;
    isFmMode: boolean;
    fmModeLabel: string;
    onOpenFmModePicker?: () => void;
    onFmTrash: () => void;
    onNextTrack: () => void;
    onPrevTrack: () => void;
    playerState: PlayerState;
    onTogglePlay: () => void;
    volume: number;
    isMuted: boolean;
    onVolumePreview: (val: number) => void;
    onVolumeChange: (val: number) => void;
    onToggleMute: () => void;
    showOpenPanelCloseButton: boolean;
    isPanelGuideHotspotActive?: boolean;
    hideToggleButton?: boolean;
    isStageContext?: boolean;
    playbackControlsDisabled?: boolean;
    onOpenSettings?: () => void;
    onOpenCommandPalette?: () => void;
    isCommandPaletteOpen?: boolean;
    transparentPlayerBackground: boolean;
    onToggleTransparentPlayerBackground: (enable: boolean) => void;
};

type UnifiedPanelQueueProps = {
    playQueue: SongResult[];
    onPlaySong: (song: SongResult, queue: SongResult[]) => void;
    queueScrollRef: React.RefObject<HTMLDivElement | null>;
    onShuffle: () => void;
    onRemoveSong: (index: number) => void;
    onMoveSongToEnd: (index: number) => void;
    onMoveSongToNext: (index: number) => void;
    onOpenLattice?: () => void;
};

type UnifiedPanelAccountProps = {
    accountController: LibraryAccountController;
    audioQuality: AudioQualityPreference;
    onAudioQualityChange: (quality: AudioQualityPreference) => void;
    onSyncData: () => void;
    isSyncing: boolean;
    useCoverColorBg: boolean;
    onToggleCoverColorBg: (enable: boolean) => void;
    isDaylight: boolean;
    onToggleDaylight: () => void;
};

type UnifiedPanelLibraryProps = {
    onSaveCurrentQueueAsPlaylist: (name: string) => Promise<void>;
    onOpenCurrentLocalAlbum: () => void;
    onOpenCurrentLocalArtist: (entityId?: string) => void;
    onOpenCurrentNavidromeAlbum: () => void;
    onOpenCurrentNavidromeArtist: () => void;
    onCopySongInfoSuccess: () => void;
};

type UnifiedPanelProps = {
    playback: UnifiedPanelPlaybackProps;
    queue: UnifiedPanelQueueProps;
    library: UnifiedPanelLibraryProps;
    account: UnifiedPanelAccountProps;
};

const UnifiedPanel: React.FC<UnifiedPanelProps> = ({
    playback,
    queue,
    library,
    account,
}) => {
    countRender('UnifiedPanel');
    const { t } = useTranslation();
    // Read here and not handed down from App.tsx: a change of tab renders the panel, not the app.
    const currentTab = useAppViewStore(state => state.panelTab);
    // The player library is a fixed workspace panel; navigation actions may leave the player,
    // but nothing inside this panel should collapse it via the old floating toggle control.
    const onToggle = () => {};
    const {
        isOpen,
        onTabChange,
        onNavigateHome,
        onNavigateHomeDirect,
        coverUrl,
        currentSong,
        onAlbumSelect,
        onSelectArtist,
        loopMode,
        onToggleLoop,
        onLike,
        isLiked,
        onGenerateAITheme,
        isGeneratingTheme,
        hasLyrics,
        canGenerateAITheme,
        theme,
        onThemeChange,
        onBgModeChange,
        hasCustomTheme,
        themeSourceModel,
        defaultTheme,
        daylightTheme,
        visualizerMode,
        onVisualizerModeChange,
        onMatchOnline,
        onUpdateLocalLyrics,
        onChangeLyricsSource,
        onlineLyricsState,
        onImportOnlineLyrics,
        onChangeOnlineLyricsSource,
        onMatchOnlineLyrics,
        onClearOnlineLyricsState,
        lyricTimelineOffsetMs,
        onLyricTimelineOffsetChange,
        replayGainMode,
        onChangeReplayGainMode,
        isFmMode,
        fmModeLabel,
        onOpenFmModePicker,
        onFmTrash,
        onNextTrack,
        onPrevTrack,
        playerState,
        onTogglePlay,
        volume,
        isMuted,
        onVolumePreview,
        onVolumeChange,
        onToggleMute,
        showOpenPanelCloseButton,
        isPanelGuideHotspotActive = false,
        hideToggleButton = false,
        isStageContext = false,
        playbackControlsDisabled = false,
        onOpenSettings,
        onOpenCommandPalette,
        isCommandPaletteOpen = false,
        transparentPlayerBackground,
        onToggleTransparentPlayerBackground,
    } = playback;
    const { playQueue, onPlaySong, queueScrollRef, onShuffle, onRemoveSong, onMoveSongToEnd, onMoveSongToNext } = queue;
    const {
        onSaveCurrentQueueAsPlaylist,
        onOpenCurrentLocalAlbum,
        onOpenCurrentLocalArtist,
        onOpenCurrentNavidromeAlbum,
        onOpenCurrentNavidromeArtist,
        onCopySongInfoSuccess,
    } = library;
    const {
        accountController,
        audioQuality,
        onAudioQualityChange,
        onSyncData,
        isSyncing,
        useCoverColorBg,
        onToggleCoverColorBg,
        isDaylight,
        onToggleDaylight,
    } = account;

    const isStage = isStageContext || Boolean(currentSong && (currentSong as any).isStage === true);
    const isNavidrome = currentSong && (currentSong as any).isNavidrome === true;
    const isLocal = currentSong && !isNavidrome && (((currentSong as any).isLocal === true) || Boolean((currentSong as any).localRef?.songId));
    const playbackSourceRef = currentSong ? getPlaybackSourceRef(currentSong) : null;
    const isOnline = playbackSourceRef?.kind === 'online';
    const likeAvailability = resolveLikeAvailability(currentSong, playbackControlsDisabled, isStage);
    const likeDisabledReason = likeAvailability.reason
        ? t(likeAvailability.reason.key, likeAvailability.reason.params)
        : undefined;
    const likeDisabled = likeAvailability.disabled;

    const tabs: { id: PanelTab; label: string; icon: React.ComponentType<{ size?: number }> }[] = [
        { id: 'local', label: '本地', icon: Music2 },
        { id: 'search', label: '搜索', icon: Search },
        { id: 'liked', label: '我喜欢', icon: Heart },
        { id: 'playlists', label: '歌单', icon: ListMusic },
        { id: 'history', label: '历史', icon: Clock3 },
        { id: 'queue', label: '队列', icon: ListMusic },
    ];

    usePlayerPanelTabShortcut({
        isOpen,
        currentTab,
        availableTabs: tabs.map(tab => tab.id),
        onTabChange,
    });

    // Theme Helper
    // const isDaylight = theme.name === 'Daylight Default'; // Deprecated
    const isCover = false;
    const like: SongLike = { isLiked, onLike, disabled: likeDisabled, disabledReason: likeDisabledReason };
    const handleNavigateHome = () => {
        onToggle();
        onNavigateHomeDirect();
    };
    const handleLocatePlayingSong = () => {
        onToggle();
        locatePlayingSong();
    };

    // 关闭面板并导航回首页，同时打开设置页面
    const handleOpenSettings = () => {
        onToggle();
        onOpenSettings?.();
    };

    return (
        <PanelShell
            isOpen={isOpen}
            hasHandle={showOpenPanelCloseButton && !hideToggleButton}
            isCover={isCover}
            tabKey={currentTab}
            theme={theme}
            isDaylight={isDaylight}
            header={(
                <SongHeader
                    isBig={isCover}
                    currentSong={currentSong}
                    coverUrl={coverUrl}
                    like={like}
                    onShowCover={onToggle}
                >
                    <SongCredits
                        currentSong={currentSong}
                        onAlbumSelect={(song, album) => {
                            onAlbumSelect(song, album);
                            onToggle();
                        }}
                        onSelectArtist={(song, artist) => {
                            onSelectArtist(song, artist);
                            onToggle();
                        }}
                        onOpenCurrentLocalAlbum={() => {
                            onOpenCurrentLocalAlbum();
                            onToggle();
                        }}
                        onOpenCurrentLocalArtist={(entityId) => {
                            onOpenCurrentLocalArtist(entityId);
                            onToggle();
                        }}
                        onOpenCurrentNavidromeAlbum={() => {
                            onOpenCurrentNavidromeAlbum();
                            onToggle();
                        }}
                        onOpenCurrentNavidromeArtist={() => {
                            onOpenCurrentNavidromeArtist();
                            onToggle();
                        }}
                        onCopySongInfoSuccess={onCopySongInfoSuccess}
                    />
                    <SongActions
                        like={like}
                        onLocatePlayingSong={handleLocatePlayingSong}
                        onNavigateHome={handleNavigateHome}
                        onOpenSettings={onOpenSettings ? handleOpenSettings : undefined}
                    />
                </SongHeader>
            )}
            dock={<TabDock tabs={tabs} currentTab={currentTab} onTabChange={onTabChange} />}
            handle={(
                <PanelHandle
                    isOpen={isOpen}
                    onToggle={onToggle}
                    theme={theme}
                    isDaylight={isDaylight}
                    showOpenPanelCloseButton={showOpenPanelCloseButton}
                    isPanelGuideHotspotActive={isPanelGuideHotspotActive}
                    hideToggleButton={hideToggleButton}
                    onOpenCommandPalette={onOpenCommandPalette}
                    isCommandPaletteOpen={isCommandPaletteOpen}
                />
            )}
        >
            <div className="h-[var(--pn-tab-room)] min-h-[260px] w-full">
            <PanelLibraryTab
                isOpen={isOpen}
                page={currentTab}
                currentSong={currentSong}
                playQueue={playQueue}
                onPlaySong={onPlaySong}
                onRemoveQueueSong={onRemoveSong}
                onMoveQueueSong={(from, to) => {
                    if (to < 0 || to >= playQueue.length || from === to) return;
                    const nextQueue = [...playQueue];
                    const [movedSong] = nextQueue.splice(from, 1);
                    if (!movedSong) return;
                    nextQueue.splice(to, 0, movedSong);
                    usePlaybackStore.getState().setPlayQueue(nextQueue);
                }}
                onClearQueue={() => usePlaybackStore.getState().setPlayQueue([])}
                onOpenLocalLibrary={() => {
                    useSearchNavigationStore.getState().setHomeViewTab('local');
                    handleNavigateHome();
                }}
            />
            </div>
        </PanelShell>
    );
};

export default UnifiedPanel;
