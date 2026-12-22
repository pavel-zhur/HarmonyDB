// The addresses of the app's pages, each under the page's language (/<code>/…).

import { slug } from './slugs.ts';
import { language } from './words.ts';

export const home = `/${language}/`;

export const songsAddress = `/${language}/songs`;

export const requestsAddress = `/${language}/requests`;

export const privacyAddress = `/${language}/privacy`;

/** A song's page stands under its first artist's. */
export function songAddress(song: { artists: string[]; slug: string }): string {
    return `${artistAddress(song.artists[0] ?? '')}/${encodeURIComponent(song.slug)}`;
}

export function artistAddress(name: string): string {
    return `${songsAddress}/${encodeURIComponent(slug(name))}`;
}
