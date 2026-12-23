// True: the app's start in the browser. The page comes made by the server (server/), with the answers it was made of:
// the app takes both over. The server's calls (/api) are the shelf's API, read as a guest (docker/nginx.conf).

import { StrictMode } from 'react';
import { createRoot, hydrateRoot } from 'react-dom/client';
import { RouterProvider, createBrowserRouter } from 'react-router';
import i18n from 'i18next';
import { I18nextProvider } from 'react-i18next';
import '@fontsource-variable/piazzolla';
import '@fontsource-variable/piazzolla/wght-italic.css';
import '@fontsource-variable/onest';
import '@fontsource-variable/jetbrains-mono';
import { Answers, drawFrom } from './answers.ts';
import { startCounters } from './counters.ts';
import { routes } from './routes.tsx';
import { startScale } from './scale.ts';
import { loadWords } from './words.ts';

await loadWords();
startCounters();
startScale();
drawFrom(new Answers(JSON.parse(document.getElementById('answers')!.textContent!) as Record<string, unknown>));

const root = document.getElementById('root')!;
const app = (
    <StrictMode>
        <I18nextProvider i18n={i18n}>
            <RouterProvider router={createBrowserRouter(routes)} />
        </I18nextProvider>
    </StrictMode>
);
// `npm run dev` gives the page empty
if (import.meta.env.DEV) createRoot(root).render(app);
else hydrateRoot(root, app);
