import React from 'react';
import { AudioLines, Disc, SlidersHorizontal, ListMusic, FileAudio, FileText, Radio, Cloud } from 'lucide-react';
import { locatePlayingSong } from './app/playing-song-locator/playingSongLocator';
import { useTranslation } from 'react-i18next';
import ControlsTab from './panelTab/ControlsTab';
import QueueTab from './panelTab/QueueTab';
import AccountTab from './panelTab/AccountTab';
import LocalTab from './panelTab/LocalTab';
import FmTab from './panelTab/FmTab';
import NaviTab from './panelTab/NaviTab';
import OnlineLyricsTab from './panelTab/OnlineLyricsTab';
import { EmptyState } from './panelTab/shell/EmptyState';
import FloatingPanelHandle from './panelTab/shell/FloatingPanelHandle';
import FloatingPanelShell from './panelTab/shell/FloatingPanelShell';
import SongActions from './panelTab/shell/SongActions';
import SongCredits from './panelTab/shell/SongCredits';
import SongHeader from './panelTab/shell/SongHeader';
import TabDock from './panelTab/shell/TabDock';
import LikeButton, { type SongLike } from './panelTab/shell/LikeButton';
import { getPlaybackSourceRef } from '../utils/appPlaybackGuards';
import { canSaveQueueAsPlaylist } from '../utils/queueReorder';
import { canDislikeCurrentSong, resolveLikeAvailability } from '../utils/playerLikeAvailability';
import { usePlayerPanelTabShortcut } from '../hooks/usePlayerPanelTabShortcut';
import { FOLIUM_PANEL_TAB_PREFIX, FoliumPanelTabBody, useFoliumPanelTabs } from '../mods/folium/registries/playerPanelTabs';
import { countRender } from '../dev/renderCount';
import { openScratchpadQueueCanvas } from '../stores/useScratchpadStore';
import type { PlayerPanelViewModel } from './app/player-panel/buildPlayerPanelModel';

// src/components/UnifiedPanel.tsx
// The playing page's panel: which tabs there are for the playing song, and what each one is given.
// How it looks is in panelTab/shell (the frame, the song at the top, the tab row, the handle) and
// in the tabs themselves.

export type PanelTab = 'cover' | 'controls' | 'queue' | 'account' | 'local' | 'navi' | 'onlineLyrics'
    // Tabs registered by Folium mods (registries.playerPanelTabs).
    | `folium:${string}`;

const FloatingPlayerPanel: React.FC<{ model: PlayerPanelViewModel; embedded?: boolean }> = ({ model, embedded = false }) => {
    countRender('FloatingPlayerPanel');
    const { t } = useTranslation();
    // This restored player has its own open state and tab selection; it never controls the left workspace.
    const [isFloatingOpen, setIsFloatingOpen] = React.useState(false);
    const [currentTab, setCurrentTab] = React.useState<PanelTab>(embedded ? 'controls' : 'cover');
    const { playback, queue, library, account } = model.panelProps;
    const floatingPlayback = {
        ...playback,
        isOpen: embedded || isFloatingOpen,
        onToggle: embedded ? () => {} : () => setIsFloatingOpen(open => !open),
        onTabChange: setCurrentTab,
        showOpenPanelCloseButton: !embedded,
        hideToggleButton: embedded,
        isPanelGuideHotspotActive: false,
    };
    const {
        isOpen,
        onTabChange,
        onToggle,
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
    } = floatingPlayback;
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

    const foliumTabs = useFoliumPanelTabs();
    const tabs: { id: PanelTab; label: string; icon: React.ComponentType<{ size?: number }> }[] = [
        { id: 'cover' as PanelTab, label: t('panel.cover'), icon: Disc },
        { id: 'controls' as PanelTab, label: t('panel.controls'), icon: SlidersHorizontal },
        isFmMode 
            ? { id: 'queue' as PanelTab, label: t('home.radio'), icon: Radio }
            : { id: 'queue' as PanelTab, label: t('panel.playlist'), icon: ListMusic },
        { id: 'account' as PanelTab, label: t('panel.account'), icon: AudioLines },
    ];

    if (isLocal) {
        tabs.splice(1, 0, { id: 'local' as PanelTab, label: t('localMusic.folder'), icon: FileAudio });
    } else if (isNavidrome) {
        tabs.splice(1, 0, { id: 'navi' as PanelTab, label: 'Navidrome', icon: Cloud });
    } else if (isOnline) {
        tabs.splice(1, 0, { id: 'onlineLyrics' as PanelTab, label: t('localMusic.lyrics'), icon: FileText });
    }

    foliumTabs.forEach((tab) => tabs.push({ id: tab.id, label: tab.label, icon: tab.icon }));

    // A mod tab can vanish while open (mod disabled or reloaded): fall back to the cover tab.
    const currentTabExists = tabs.some((tab) => tab.id === currentTab);
    React.useEffect(() => {
        if (!currentTabExists && currentTab.startsWith(FOLIUM_PANEL_TAB_PREFIX)) {
            onTabChange('cover');
        }
    }, [currentTabExists, currentTab, onTabChange]);

    usePlayerPanelTabShortcut({
        isOpen,
        currentTab,
        availableTabs: tabs.map(tab => tab.id),
        onTabChange,
    });

    // Theme Helper
    // const isDaylight = theme.name === 'Daylight Default'; // Deprecated
    const isCover = currentTab === 'cover';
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
        <FloatingPanelShell
            embedded={embedded}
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
                    account={accountController}
                    onShowCover={() => onTabChange('cover')}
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
                    <LikeButton like={like} />
                    <SongActions
                        onLocatePlayingSong={handleLocatePlayingSong}
                        onNavigateHome={handleNavigateHome}
                        onOpenSettings={onOpenSettings ? handleOpenSettings : undefined}
                    />
                </SongHeader>
            )}
            dock={<TabDock tabs={tabs} currentTab={currentTab} onTabChange={onTabChange} />}
            handle={(
                <FloatingPanelHandle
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
            {currentTab === 'controls' && (
                <ControlsTab
                    loopMode={loopMode}
                    onToggleLoop={onToggleLoop}
                    onGenerateAITheme={onGenerateAITheme}
                    isGeneratingTheme={isGeneratingTheme}
                    canGenerateAITheme={canGenerateAITheme}
                    theme={theme}
                    onThemeChange={onThemeChange}
                    onBgModeChange={onBgModeChange}
                    hasCustomTheme={hasCustomTheme}
                    themeSourceModel={themeSourceModel}
                    defaultTheme={defaultTheme}
                    daylightTheme={daylightTheme}
                    visualizerMode={visualizerMode}
                    onVisualizerModeChange={onVisualizerModeChange}
                    useCoverColorBg={useCoverColorBg}
                    onToggleCoverColorBg={onToggleCoverColorBg}
                    transparentPlayerBackground={transparentPlayerBackground}
                    onToggleTransparentPlayerBackground={onToggleTransparentPlayerBackground}
                    isDaylight={isDaylight}
                    onToggleDaylight={onToggleDaylight}
                    volume={volume}
                    isMuted={isMuted}
                    onVolumePreview={onVolumePreview}
                    onVolumeChange={onVolumeChange}
                    onToggleMute={onToggleMute}
                    loopToggleDisabled={playbackControlsDisabled}
                    onClosePanel={onToggle}
                />
            )}
            {currentTab === 'queue' && (
                isFmMode ? (
                    <FmTab
                        playerState={playerState}
                        modeLabel={fmModeLabel}
                        onOpenModePicker={onOpenFmModePicker}
                        onOpenLattice={queue.onOpenLattice}
                        onTogglePlay={onTogglePlay}
                        onNextTrack={onNextTrack}
                        onPrevTrack={onPrevTrack}
                        onTrash={onFmTrash}
                        trashDisabled={playbackControlsDisabled || !canDislikeCurrentSong(currentSong)}
                        onLike={onLike}
                        isLiked={isLiked}
                        likeDisabled={likeDisabled}
                        likeDisabledReason={likeDisabledReason}
                    />
                ) : isStage ? (
                    <EmptyState icon={<Radio size={28} />}>
                        {playbackControlsDisabled
                            ? t('unifiedPanel.nowPlayingStageDescription')
                            : t('unifiedPanel.stageLocalInputDescription')}
                    </EmptyState>
                ) : (
                    <QueueTab
                        playQueue={playQueue}
                        currentSong={currentSong}
                        onPlaySong={onPlaySong}
                        queueScrollRef={queueScrollRef}
                        shouldScrollToCurrent={isOpen && currentTab === 'queue'}
                        onShuffle={onShuffle}
                        onRemoveSong={onRemoveSong}
                        onMoveSongToEnd={onMoveSongToEnd}
                        onMoveSongToNext={onMoveSongToNext}
                        onOpenLattice={queue.onOpenLattice}
                        // 在速记簿里展开队列：面板收起来，让开给展开的速记簿画布。
                        onOpenScratchpadQueue={() => {
                            openScratchpadQueueCanvas();
                            onToggle();
                        }}
                        canSavePlaylist={canSaveQueueAsPlaylist(currentSong, playQueue)}
                        onSaveCurrentQueueAsPlaylist={onSaveCurrentQueueAsPlaylist}
                        isDaylight={isDaylight}
                    />
                )
            )}
            {currentTab === 'account' && (
                <AccountTab
                    accountController={accountController}
                    audioQuality={audioQuality}
                    onAudioQualityChange={onAudioQualityChange}
                    onSyncData={onSyncData}
                    isSyncing={isSyncing}
                    onNavigateHome={() => {
                        onToggle();
                        onNavigateHome();
                    }}
                />
            )}
            {currentTab === 'local' && isLocal && (
                <LocalTab
                    // @ts-ignore
                    currentSong={currentSong}
                    onMatchOnline={onMatchOnline}
                    onUpdateLocalLyrics={onUpdateLocalLyrics}
                    onChangeLyricsSource={onChangeLyricsSource}
                    replayGainMode={replayGainMode}
                    onChangeReplayGainMode={onChangeReplayGainMode}
                    lyricTimelineOffsetMs={lyricTimelineOffsetMs}
                    onLyricTimelineOffsetChange={onLyricTimelineOffsetChange}
                    isDaylight={isDaylight}
                />
            )}
            {currentTab === 'navi' && isNavidrome && (
                <NaviTab
                    currentSong={currentSong}
                    hasLyrics={hasLyrics}
                    onMatchOnline={onMatchOnline}
                    lyricTimelineOffsetMs={lyricTimelineOffsetMs}
                    onLyricTimelineOffsetChange={onLyricTimelineOffsetChange}
                    replayGainMode={replayGainMode}
                    onChangeReplayGainMode={onChangeReplayGainMode}
                    isDaylight={isDaylight}
                />
            )}
            <FoliumPanelTabBody tab={currentTab} theme={theme} isDaylight={isDaylight} />
            {currentTab === 'onlineLyrics' && isOnline && currentSong && (
                <OnlineLyricsTab
                    song={currentSong}
                    onlineLyricsState={onlineLyricsState}
                    onImportLyrics={onImportOnlineLyrics}
                    onChangeLyricsSource={onChangeOnlineLyricsSource}
                    onMatchOnlineLyrics={onMatchOnlineLyrics}
                    onClearOnlineLyricsState={onClearOnlineLyricsState}
                    lyricTimelineOffsetMs={lyricTimelineOffsetMs}
                    onLyricTimelineOffsetChange={onLyricTimelineOffsetChange}
                    replayGainMode={replayGainMode}
                    onChangeReplayGainMode={onChangeReplayGainMode}
                    isDaylight={isDaylight}
                />
            )}
        </FloatingPanelShell>
    );
};

export default FloatingPlayerPanel;
