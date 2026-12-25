import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { fingerings } from '../../HarmonyDB.Shelf/HarmonyDB.Shelf.Web/build/fingerings.ts';
import { pages } from './build/pages.ts';

// the pictures of the chords' fingerings, split into small pieces at build time, as the shelf's
const model = fileURLToPath(new URL('../../HarmonyDB.Common/HarmonyDB.Common.Fingerings/Resources/fingerings.json', import.meta.url));

export default defineConfig(({ isSsrBuild }) => ({
    plugins: [react(), pages(), fingerings(model)],
    // the shelf's files lie outside this folder: they find their packages here, the same ones as the app
    resolve: {
        dedupe: [
            'react', 'react-dom', 'react-router', 'i18next', 'react-i18next', '@tanstack/react-query', 'openapi-fetch', 'opensheetmusicdisplay',
            '@soundtouchjs/core', 'qrcode-generator',
        ],
    },
    // the pages' server is whole in its files: it runs with no node_modules (docker/Dockerfile), and each language's copy
    // of the app has its own words (server/server.ts)
    ssr: { noExternal: true },
    build: {
        outDir: isSsrBuild ? 'dist/server' : 'dist/web',
        ...(isSsrBuild && { rollupOptions: { input: { server: 'server/server.ts', render: 'src/render.tsx' }, output: { entryFileNames: '[name].js' } } }),
        // every file a file of its own (no data: addresses: the page's content policy allows the app's own files only)
        assetsInlineLimit: 0,
    },
    server: {
        // the shelf's files the app takes (src/shelf.ts) lie outside this folder
        fs: { allow: ['.', '../../HarmonyDB.Shelf/HarmonyDB.Shelf.Web/src'] },
        // `npm run dev`: the stand's web server (docker/docker-compose.yml, true-web) answers the server's addresses
        proxy: {
            '/api': {
                target: process.env.TRUE_SITE ?? 'http://localhost:14110',
                // always a guest, as at the site itself (docker/nginx.conf): the browser may hold the shelf's session of the same host
                configure: proxy => {
                    proxy.on('proxyReq', request => request.removeHeader('cookie'));
                    proxy.on('proxyRes', answer => { delete answer.headers['set-cookie']; });
                },
            },
        },
    },
}));
