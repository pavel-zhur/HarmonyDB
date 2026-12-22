// The foot of every page: where to follow the news, where to talk, where to write, and the privacy page.

import { Link } from 'react-router';
import { useTranslation } from 'react-i18next';
import { MailMark, TelegramMark } from './Marks.tsx';
import { privacyAddress } from './places.ts';

export function Footer() {
    const { t } = useTranslation();

    return (
        <footer className="footer">
            <a href="https://t.me/harmonydb"><TelegramMark />{t('telegramChannel')}</a>
            <a href="https://t.me/harmonydbchat"><TelegramMark />{t('telegramChat')}</a>
            <a href="mailto:completely.real@gmail.com"><MailMark />completely.real@gmail.com</a>
            <Link to={privacyAddress}>{t('privacy')}</Link>
        </footer>
    );
}
