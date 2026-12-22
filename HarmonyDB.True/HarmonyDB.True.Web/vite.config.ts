import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { pages } from './build/pages.ts';

export default defineConfig({
    plugins: [react(), pages()],
    build: {
        // every file a file of its own (no data: addresses: the page's content policy allows the app's own files only)
        assetsInlineLimit: 0,
    },
    server: {
        // the shelf's files the app takes (src/shelf.ts) lie outside this folder
        fs: { allow: ['.', '../../HarmonyDB.Shelf/HarmonyDB.Shelf.Web/src'] },
        // `npm run dev`: the stand's web server (docker/docker-compose.yml, true-web) answers the server's addresses
        proxy: {
            '/api': 'http://localhost:14110',
        },
    },
});
