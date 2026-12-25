// The thread the pictures are drawn in (picture.ts): one after another, the pages meanwhile answered (server.ts). A thread
// of its own for the page it makes for itself, too (staves.ts).

import { parentPort } from 'node:worker_threads';
import type { Pictured, SitePictured } from '../src/pictured.ts';
import { sitePicture, songPicture } from './picture.ts';

export type Asked = { song: Pictured } | { site: SitePictured };
export type Answered = { id: number; picture: Uint8Array<ArrayBuffer> } | { id: number; failed: unknown };

let before: Promise<void> = Promise.resolve();
parentPort!.on('message', ({ id, asked }: { id: number; asked: Asked }) => {
    before = before.then(async () => {
        try {
            const picture = 'song' in asked ? await songPicture(asked.song) : sitePicture(asked.site);
            parentPort!.postMessage({ id, picture } satisfies Answered);
        } catch (failed) {
            parentPort!.postMessage({ id, failed } satisfies Answered);
        }
    });
});
