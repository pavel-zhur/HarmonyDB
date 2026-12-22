// The foot of every page: where to follow the news and where to talk.

import { useTranslation } from 'react-i18next';
import { TelegramMark } from './Marks.tsx';

export function Footer() {
    const { t } = useTranslation();

    return (
        <footer className="footer">
            <a href="https://t.me/harmonydb"><TelegramMark />{t('telegramChannel')}</a>
            <a href="https://t.me/harmonydbchat"><TelegramMark />{t('telegramChat')}</a>
        </footer>
    );
}
