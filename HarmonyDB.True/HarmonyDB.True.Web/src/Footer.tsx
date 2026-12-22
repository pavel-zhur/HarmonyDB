// The foot of every page: where to follow us and where to talk. The addresses are not known yet.

import { useTranslation } from 'react-i18next';
import { TelegramMark } from './Marks.tsx';

export function Footer() {
    const { t } = useTranslation();

    return (
        <footer className="footer">
            <a href="#"><TelegramMark />{t('telegramChannel')}</a>
            <a href="#"><TelegramMark />{t('telegramChat')}</a>
        </footer>
    );
}
