// The header: the name, the menu, the language, the theme. The languages are a menu of plain links to this page's address in
// each — a search engine follows them, and the page comes anew with that language's head.

import { useEffect, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router';
import { useTranslation } from 'react-i18next';
import { languages } from './languages.ts';
import { addressIn, language, remember } from './words.ts';
import { home, requestsAddress, songsAddress } from './places.ts';
import { AskingHands } from './Marks.tsx';
import { useRequests } from './requests.ts';
import { useSongs } from './songs.ts';
import { useTheme } from './theme.ts';
import './header.css';

/** The natural sign: the note as it is, nothing raised and nothing lowered. */
export function Natural() {
    return (
        <svg className="header-sign" viewBox="0 0 10 24" aria-hidden="true">
            <path d="M2 1v17M8 6v17" strokeWidth="1.4" />
            <path d="M2 8.6l6-2.2M2 17.6l6-2.2" strokeWidth="2.6" />
        </svg>
    );
}

function Globe() {
    return (
        <svg className="header-icon" viewBox="0 0 20 20" aria-hidden="true">
            <circle cx="10" cy="10" r="7.5" />
            <path d="M2.5 10h15M10 2.5c2.4 2.2 3.6 4.7 3.6 7.5s-1.2 5.3-3.6 7.5c-2.4-2.2-3.6-4.7-3.6-7.5S7.6 4.7 10 2.5z" />
        </svg>
    );
}

function Sun() {
    return (
        <svg className="header-icon" viewBox="0 0 20 20" aria-hidden="true">
            <circle cx="10" cy="10" r="3.6" />
            <path d="M10 1.8v2.4M10 15.8v2.4M1.8 10h2.4M15.8 10h2.4M4.2 4.2l1.7 1.7M14.1 14.1l1.7 1.7M4.2 15.8l1.7-1.7M14.1 5.9l1.7-1.7" />
        </svg>
    );
}

function Moon() {
    return (
        <svg className="header-icon" viewBox="0 0 20 20" aria-hidden="true">
            <path d="M16.5 12.2A7 7 0 0 1 7.8 3.5a7 7 0 1 0 8.7 8.7z" />
        </svg>
    );
}

function Languages() {
    const { t } = useTranslation();
    const [open, setOpen] = useState(false);
    // the page shown now: the links lead to it in each language
    const here = useLocation();
    const menu = useRef<HTMLDivElement>(null);

    // open: a press outside it, or Escape, closes it
    useEffect(() => {
        if (!open) return;
        const outside = (event: PointerEvent) => {
            if (!menu.current?.contains(event.target as Node)) setOpen(false);
        };
        const escape = (event: KeyboardEvent) => {
            if (event.key === 'Escape') setOpen(false);
        };
        document.addEventListener('pointerdown', outside);
        document.addEventListener('keydown', escape);
        return () => {
            document.removeEventListener('pointerdown', outside);
            document.removeEventListener('keydown', escape);
        };
    }, [open]);

    return (
        <div className="header-languages" ref={menu}>
            <button
                className="header-control"
                type="button"
                aria-label={t('language')}
                aria-expanded={open}
                aria-controls="languages"
                onClick={() => setOpen(!open)}
            >
                <Globe />
                {languages.find(one => one.code === language)!.name}
            </button>
            <nav id="languages" aria-label={t('language')} hidden={!open}>
                {languages.map(one => (
                    <a
                        key={one.code}
                        href={addressIn(one.code, here)}
                        hrefLang={one.code}
                        lang={one.code}
                        aria-current={one.code === language ? 'true' : undefined}
                        onClick={() => remember(one.code)}
                    >
                        {one.name}
                    </a>
                ))}
            </nav>
        </div>
    );
}

/** What is made (its number is the list's), what is being made (the requests), and asking for one. */
function Menu() {
    const { t } = useTranslation();
    const songs = useSongs();
    const requests = useRequests();

    return (
        <nav className="header-menu" aria-label={t('menu')}>
            <Link to={songsAddress}>
                <b>{t('menuDone')}{Array.isArray(songs) && <> <i>{songs.length}</i></>}</b>
                <small>{t('menuDoneSince')}</small>
            </Link>
            <Link to={requestsAddress}>
                <b>{t('menuDoing')}{Array.isArray(requests) && requests.length > 0 && <> <i>{requests.length}</i></>}</b>
                <small>{t('menuDoingHow')}</small>
            </Link>
            <Link className="header-ask" to={requestsAddress}>
                <AskingHands />
                <b>{t('menuAsk')}</b>
                <small>{t('menuAskHow')}</small>
            </Link>
        </nav>
    );
}

export function Header() {
    const { t } = useTranslation();
    const [theme, choose] = useTheme();
    const other = theme === 'dark' ? 'light' : 'dark';
    const toOther = t(other === 'light' ? 'toLight' : 'toDark');

    return (
        <header className="header">
            <div className="header-notes" aria-hidden="true" />
            <Link className="header-name" to={home}>
                <Natural />
                True Chords
                <small>by HarmonyDB</small>
            </Link>
            <Menu />
            <Languages />
            <button
                className="header-control header-theme"
                type="button"
                aria-label={toOther}
                title={toOther}
                onClick={() => choose(other)}
            >
                {other === 'light' ? <Sun /> : <Moon />}
            </button>
        </header>
    );
}
