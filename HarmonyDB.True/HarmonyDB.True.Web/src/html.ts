// The words written in HTML: its signs for letters made letters again. (Alone in its file: the pages' server takes it, and
// nothing of the app may come with it, for each language has the app to itself: server/server.ts.)

const letters: Record<string, string> = { lt: '<', gt: '>', quot: '"', amp: '&' };

export const wordsOf = (html: string) => html.replace(/&(?:#(\d+)|#x([\da-f]+)|(lt|gt|quot|amp));/gi, (_, number?: string, hex?: string, name?: string) => (
    name ? letters[name]! : String.fromCodePoint(number ? Number(number) : parseInt(hex!, 16))));
