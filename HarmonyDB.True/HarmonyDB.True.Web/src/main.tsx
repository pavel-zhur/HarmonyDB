// True: the app's start. Its server's calls (/api) are the shelf's API, read as a guest (docker/nginx.conf). Its pages
// stand under the page's language (/<code>/…): the home page, the songs, the requests, a song, an artist.

import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { Navigate, Outlet, RouterProvider, ScrollRestoration, createBrowserRouter } from 'react-router';
import '@fontsource-variable/piazzolla';
import '@fontsource-variable/piazzolla/wght-italic.css';
import '@fontsource-variable/onest';
import { language, loadWords } from './words.ts';
import { home } from './places.ts';
import { Header } from './Header.tsx';
import { Footer } from './Footer.tsx';
import { Home } from './Home.tsx';
import { SongsPage } from './SongsPage.tsx';
import { RequestsPage } from './RequestsPage.tsx';
import { SongPage } from './SongPage.tsx';
import { ArtistPage } from './ArtistPage.tsx';
import './true.css';

function Frame() {
    return (
        <>
            <Header />
            <Outlet />
            <Footer />
            <ScrollRestoration />
        </>
    );
}

await loadWords();

const router = createBrowserRouter([
    {
        path: `/${language}`,
        element: <Frame />,
        children: [
            { index: true, element: <Home /> },
            { path: 'songs', element: <SongsPage /> },
            { path: 'requests', element: <RequestsPage /> },
            { path: 'songs/:artist/:song', element: <SongPage /> },
            { path: 'songs/:artist', element: <ArtistPage /> },
            { path: '*', element: <Navigate to={home} replace /> },
        ],
    },
]);

createRoot(document.getElementById('root')!).render(
    <StrictMode>
        <RouterProvider router={router} />
    </StrictMode>,
);
