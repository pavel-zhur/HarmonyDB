// Bars written together, every time they are played: a passage of 4 or 8 bars that comes again at once — from the beginning
// of a group of four — is written once, with how many times; the bars between such passages are passages played once.
//
//   passagesOf(bars, says)      says(bar): what is written in it — bars that say the same are the same

export interface Passage<T> { times: T[][] }

export function passagesOf<T>(bars: readonly T[], says: (bar: T) => string): Passage<T>[] {
    const written = bars.map(says), out: Passage<T>[] = [];
    let plain: T[] = [];
    const flush = () => {
        if (plain.length) out.push({ times: [plain] });
        plain = [];
    };
    const same = (from: number, to: number, length: number) => to + length <= bars.length && written.slice(from, from + length).every((one, k) => one === written[to + k]);
    for (let i = 0; i < bars.length;) {
        const length = plain.length % 4 === 0 && [4, 8].find(n => same(i, i + n, n));
        if (!length) {
            plain.push(bars[i++]!);
            continue;
        }
        flush();
        const first = i, times: T[][] = [];
        do times.push(bars.slice(i, i += length)); while (same(first, i, length));
        out.push({ times });
    }
    flush();
    return out;
}
