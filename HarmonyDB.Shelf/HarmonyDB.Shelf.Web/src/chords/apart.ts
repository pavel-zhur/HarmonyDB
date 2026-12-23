// The chords over the words kept apart. Where a chord flies is reckoned in letters, before anything is drawn (NodeLine);
// how wide it and the letters are is known only here, once they are: a chord that would lie over the one before it is
// moved right of it, by as much as it takes; those that would hang past the sheet's edge are moved back left
// together. A row with no room for its chords even so has them smaller.
//
//   const stop = keepApart(sheet)      at once, and again when the sheet's size or its fonts change

/** Between two chords, of the size of their letters. */
const GAP = 0.3;
/** Chords this near in height, px, are of one row. */
const LEVEL = 5;

interface Flying { place: HTMLElement; chord: HTMLElement; left: number; top: number; width: number }

function settle(row: Flying[], from: number, to: number, gap: number, size: number): void {
    const need = row.reduce((sum, one) => sum + one.width, gap * (row.length - 1));
    const scale = Math.min(1, (to - from) / need);
    const wide = row.map(one => one.width * scale), at = row.map(one => one.left);
    for (let i = 1; i < row.length; i++) at[i] = Math.max(at[i]!, at[i - 1]! + wide[i - 1]! + gap * scale);
    let edge = to;
    for (let i = row.length - 1; i >= 0; i--) {
        at[i] = Math.min(at[i]!, edge - wide[i]!);
        edge = at[i]! - gap * scale;
    }
    row.forEach((one, i) => {
        if (Math.abs(at[i]! - one.left) > 0.5) one.place.style.left = `${(at[i]! - one.left) / size}px`;
        if (scale < 1) one.chord.style.fontSize = `${scale}em`;
    });
}

export function keepApart(sheet: HTMLElement): () => void {
    const places = [...sheet.querySelectorAll<HTMLElement>('.flying2')];
    const place = () => {
        for (const one of places) {
            one.style.left = '';
            (one.firstElementChild as HTMLElement).style.fontSize = '';
        }
        // (measured on the screen, moved in the page's own pixels: the interface may be drawn larger)
        const size = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--ui-scale')) || 1;
        const room = sheet.getBoundingClientRect(), gap = GAP * parseFloat(getComputedStyle(sheet).fontSize) * size;
        const rows: Flying[][] = [];
        let line: Element | null = null;
        for (const one of places) {
            const chord = one.firstElementChild as HTMLElement, box = chord.getBoundingClientRect(), row = rows[rows.length - 1];
            const flying = { place: one, chord, left: box.left, top: box.top, width: box.width }, of = one.closest('.chords-line');
            if (row && of === line && Math.abs(row[0]!.top - flying.top) < LEVEL) row.push(flying);
            else rows.push([flying]);
            line = of;
        }
        for (const row of rows) settle(row, room.left, room.right, gap, size);
    };
    place();
    const resized = new ResizeObserver(place);
    resized.observe(sheet);
    document.fonts.addEventListener('loadingdone', place);
    return () => {
        resized.disconnect();
        document.fonts.removeEventListener('loadingdone', place);
    };
}
