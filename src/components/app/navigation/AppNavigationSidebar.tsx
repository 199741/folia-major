import { House, ListMusic, Music2, Settings } from 'lucide-react';
import { openSettings } from '../../../stores/useSettingsModalStore';
import { useUpdateIndicator } from '../../../hooks/useUpdateIndicator';
import type { AppView } from '../../../stores/useAppViewStore';

type AppNavigationSidebarProps = {
    currentView: AppView;
    isDaylight: boolean;
    onNavigateHome: () => void;
    onNavigatePlayer: () => void;
    onNavigateQueue: () => void;
};

type NavigationItem = {
    id: 'home' | 'player' | 'queue';
    label: string;
    icon: typeof House;
    onSelect: () => void;
};

export default function AppNavigationSidebar({
    currentView,
    isDaylight,
    onNavigateHome,
    onNavigatePlayer,
    onNavigateQueue,
}: AppNavigationSidebarProps) {
    const showUpdateIndicator = useUpdateIndicator();
    const items: NavigationItem[] = [
        { id: 'home', label: '首页', icon: House, onSelect: onNavigateHome },
        { id: 'player', label: '播放', icon: Music2, onSelect: onNavigatePlayer },
        { id: 'queue', label: '队列', icon: ListMusic, onSelect: onNavigateQueue },
    ];

    const surface = isDaylight
        ? 'border-black/10 bg-white/80 text-zinc-700 shadow-[0_12px_40px_rgba(0,0,0,0.08)]'
        : 'border-white/10 bg-[#111014]/80 text-zinc-300 shadow-[0_12px_40px_rgba(0,0,0,0.28)]';
    const inactive = isDaylight
        ? 'text-zinc-500 hover:bg-black/[0.05] hover:text-zinc-900'
        : 'text-zinc-400 hover:bg-white/[0.07] hover:text-white';

    return (
        <aside
            aria-label="主导航"
            data-testid="app-navigation-sidebar"
            className={`${currentView === 'player' ? 'hidden' : 'fixed left-3 top-10 bottom-3 z-[80] flex w-[68px] flex-col items-center rounded-2xl border backdrop-blur-2xl transition-colors duration-300'} ${surface}`}
        >
            <div
                className={`mt-3 flex h-10 w-10 items-center justify-center rounded-xl ${isDaylight ? 'bg-violet-600 text-white' : 'bg-violet-500/20 text-violet-200'}`}
                aria-label="Folia"
                title="Folia"
            >
                <span className="text-lg font-semibold tracking-tight">F</span>
            </div>

            <div className={`mx-3 my-4 h-px w-8 ${isDaylight ? 'bg-black/10' : 'bg-white/10'}`} />

            <nav className="flex w-full flex-1 flex-col items-center gap-2 px-2">
                {items.map(item => {
                    const active = currentView === item.id || (item.id === 'queue' && currentView === 'lattice');
                    const Icon = item.icon;
                    return (
                        <button
                            key={item.id}
                            type="button"
                            onClick={item.onSelect}
                            aria-label={item.label}
                            aria-current={active ? 'page' : undefined}
                            title={item.label}
                            data-nav-item={item.id}
                            className={`flex h-12 w-full flex-col items-center justify-center gap-1 rounded-xl text-[10px] font-medium transition-colors duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-400 ${active
                                ? (isDaylight ? 'bg-violet-600 text-white shadow-md shadow-violet-900/15' : 'bg-violet-500/20 text-violet-100 ring-1 ring-violet-300/15')
                                : inactive}`}
                        >
                            <Icon size={19} strokeWidth={active ? 2.2 : 1.8} aria-hidden="true" />
                            <span>{item.label}</span>
                        </button>
                    );
                })}
            </nav>

            <div className="mt-auto flex w-full flex-col items-center gap-2 px-2 pb-2">
                <button
                    type="button"
                    onClick={() => openSettings('help')}
                    aria-label="设置"
                    title={showUpdateIndicator ? "设置（有可用更新）" : "设置"}
                    data-testid="app-settings-button"
                    className={`flex h-12 w-full flex-col items-center justify-center gap-1 rounded-xl text-[10px] font-medium transition-colors duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-400 ${inactive}`}
                >
                    <span className="relative inline-flex">
                        <Settings size={19} strokeWidth={1.8} aria-hidden="true" />
                        {showUpdateIndicator && <span className="absolute -right-1 -top-1 h-2 w-2 rounded-full bg-violet-400 ring-2 ring-[var(--sidebar-surface,transparent)]" />}
                    </span>
                    <span>设置</span>
                </button>
                <div className={`flex h-8 w-8 items-center justify-center rounded-full text-[9px] font-semibold tracking-wider ${isDaylight ? 'bg-black/[0.05] text-zinc-500' : 'bg-white/[0.06] text-zinc-500'}`}>
                    FM
                </div>
            </div>
        </aside>
    );
}
