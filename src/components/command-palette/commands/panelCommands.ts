import { Clock3, Heart, ListMusic, Music2, Search } from 'lucide-react';
import type { CommandPaletteCommand } from '../types';
import { createPanelCommand } from '../commandFactories';

// Commands for the six destinations in the independent player-library sidebar.
export const panelCommands: CommandPaletteCommand[] = [
    createPanelCommand('local', 'Panel: local', 'Open the local music library', ['local panel', 'local music', '本地音乐'], Music2),
    createPanelCommand('search', 'Panel: search', 'Search for songs', ['song search', 'search music', '搜索歌曲'], Search),
    createPanelCommand('liked', 'Panel: liked', 'Open liked songs', ['liked songs', 'favorites', '我喜欢', '收藏'], Heart),
    createPanelCommand('playlists', 'Panel: playlists', 'Open playlists', ['playlists', '歌单'], ListMusic),
    createPanelCommand('history', 'Panel: history', 'Open playback history', ['play history', 'recently played', '播放历史'], Clock3),
    createPanelCommand('queue', 'Panel: queue', 'Open the playback queue', ['queue panel', 'play queue', '队列'], ListMusic),
];
