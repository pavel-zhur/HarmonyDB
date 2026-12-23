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

/** The picture a link to a song is shown with, one in every language (server/server.ts). */
export function songPictureAddress(song: { artists: string[]; slug: string }): string {
    return `/pictures/${encodeURIComponent(slug(song.artists[0] ?? ''))}/${encodeURIComponent(song.slug)}.png`;
}

export function artistAddress(name: string): string {
    return `${songsAddress}/${encodeURIComponent(slug(name))}`;
}
