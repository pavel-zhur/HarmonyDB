// The addresses of the app's pages, each under the page's language (/<code>/…).

import { language } from './words.ts';

export const home = `/${language}/`;

export const songsAddress = `/${language}/songs`;

export const requestsAddress = `/${language}/requests`;

export function songAddress(songId: string): string {
    return `/${language}/songs/${encodeURIComponent(songId)}`;
}

export function artistAddress(name: string): string {
    return `/${language}/artists/${encodeURIComponent(name)}`;
}
