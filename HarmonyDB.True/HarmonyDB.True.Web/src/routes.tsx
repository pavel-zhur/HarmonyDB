// The site's pages, under the page's language (/<code>/…): the home page, the songs, the requests, an artist, a song,
// privacy.

import { Link, Outlet, ScrollRestoration, type RouteObject } from 'react-router';
import { useTranslation } from 'react-i18next';
import { language } from './words.ts';
import { home } from './places.ts';
import { useHead } from './head.ts';
import { Header } from './Header.tsx';
import { Footer } from './Footer.tsx';
import { Home } from './Home.tsx';
import { SongsPage } from './SongsPage.tsx';
import { RequestsPage } from './RequestsPage.tsx';
import { SongPage } from './SongPage.tsx';
import { ArtistPage } from './ArtistPage.tsx';
import { PrivacyPage } from './PrivacyPage.tsx';
import { CookieStrip } from './CookieStrip.tsx';
import './true.css';

function Frame() {
    return (
        <>
            <Header />
            <Outlet />
            <Footer />
            <CookieStrip />
            <ScrollRestoration />
        </>
    );
}

function NoPage() {
    const { t } = useTranslation();
    useHead(t('noPage'), { missing: true });

    return (
        <main>
            <p className="page-said">{t('noPage')}</p>
            <p><Link className="page-back" to={home}>{t('toHome')}</Link></p>
        </main>
    );
}

export const routes: RouteObject[] = [
    {
        path: `/${language}`,
        element: <Frame />,
        children: [
            { index: true, element: <Home /> },
            { path: 'songs', element: <SongsPage /> },
            { path: 'requests', element: <RequestsPage /> },
            { path: 'songs/:artist', element: <ArtistPage /> },
            { path: 'songs/:artist/:song', element: <SongPage /> },
            { path: 'privacy', element: <PrivacyPage /> },
            { path: '*', element: <NoPage /> },
        ],
    },
];
