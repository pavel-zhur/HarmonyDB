// The privacy page.

import { useTranslation } from 'react-i18next';
import { useHead } from './head.ts';
import './pages.css';

export function PrivacyPage() {
    const { t } = useTranslation();
    useHead(t('privacy'));

    return (
        <main>
            <div className="page-head">
                <h1>{t('privacy')}</h1>
                <p>{t('privacyText')}</p>
            </div>
        </main>
    );
}
