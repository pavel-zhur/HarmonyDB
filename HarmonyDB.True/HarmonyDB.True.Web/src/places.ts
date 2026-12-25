// The addresses of the app's pages, each under the page's language (/<code>/…).

import { slug } from './slugs.ts';
import type { View } from './song/views.ts';
import { language } from './words.ts';

export const home = `/${language}/`;

export const songsAddress = `/${language}/songs`;

export const requestsAddress = `/${language}/requests`;

export const privacyAddress = `/${language}/privacy`;

/** A song's page stands under its first artist's. */
export function songAddress(song: { artists: string[]; slug: string }): string {
    return `${artistAddress(song.artists[0] ?? '')}/${encodeURIComponent(song.slug)}`;
}

/**
 * The picture a link to a song, in this view, is shown with (server/server.ts): one in every language, but for what is told.
 * `part`: the score's part its tab is of, by its place in the score; null: the first there is.
 */
export function songPictureAddress(song: { artists: string[]; slug: string }, view: View = 'arrangement', part: number | null = null): string {
    const more = view === 'commentary' ? `-${language}` : view === 'tabs' && part !== null ? `-${part + 1}` : '';
    return `/pictures/${encodeURIComponent(slug(song.artists[0] ?? ''))}/${encodeURIComponent(song.slug)}${view === 'arrangement' ? '' : `/${view}${more}`}.png`;
}

export function artistAddress(name: string): string {
    return `${songsAddress}/${encodeURIComponent(slug(name))}`;
}
