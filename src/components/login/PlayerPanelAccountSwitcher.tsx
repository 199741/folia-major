import React from 'react';
import { ChevronRight } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { providerDisplayName } from '../../i18n/providerName';
import type { LibraryAccountController } from '../../library/core/account/account.contract';
import { useLibraryAccountProviders } from '../../library/core/account/useLibraryAccount';
import { openLoginWindow } from './loginWindowStore';
import { AccountPicture, PlatformMark } from './PlatformMark';
import { pillProvider, rowStatus } from './platformRows';

// 播放页左侧面板顶部的平台入口。与其他入口共用同一个 LoginHost / openLoginWindow，
// 不在这里实现第二套登录流程；点击时默认定位到当前使用的平台。
const PlayerPanelAccountSwitcher: React.FC<{ account: LibraryAccountController }> = ({ account }) => {
    const { t } = useTranslation();
    const { providers, activeProviderId } = useLibraryAccountProviders(account);
    const provider = pillProvider(providers, activeProviderId);
    if (!provider) return null;

    const status = rowStatus(provider);
    const label = t('home.switchOnlineProvider');
    const platformName = providerDisplayName(t, provider);

    return (
        <button
            type="button"
            data-testid="player-panel-account-switcher"
            aria-label={`${label} · ${platformName}`}
            aria-haspopup="dialog"
            title={`${label} · ${platformName}`}
            onClick={event => openLoginWindow(provider.providerId, event.currentTarget.querySelector('[data-login-pill]'))}
            className="st-t-fast absolute right-0 top-1 z-20 inline-flex h-9 items-center gap-1.5 rounded-full px-1.5 text-[color:var(--st-t2)] transition-colors hover:bg-[var(--st-fill)] hover:text-[color:var(--st-t1)]"
            style={{ '--login-edge': 'var(--st-card)' } as React.CSSProperties}
        >
            <span data-login-pill={provider.providerId} className="inline-flex">
                {status === 'signed-in' && provider.user
                    ? <AccountPicture user={provider.user} size={28} providerId={provider.providerId} />
                    : <PlatformMark providerId={provider.providerId} label={platformName} size={28} ranOut={status === 'ran-out'} />}
            </span>
            <ChevronRight size={16} aria-hidden="true" />
        </button>
    );
};

export default PlayerPanelAccountSwitcher;
