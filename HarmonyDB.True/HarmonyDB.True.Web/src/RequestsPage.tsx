// The requests' page: asking for a song, and what was asked.

import { useTranslation } from 'react-i18next';
import { useHead } from './head.ts';
import { Requests } from './Requests.tsx';
import './pages.css';

export function RequestsPage() {
    const { t } = useTranslation();
    useHead(t('menuAsk'), { description: `${t('ask')} ${t('askText')}` });

    return (
        <main>
            <Requests />
        </main>
    );
}
