// Where a chord symbol written with an offset stands in the score: the arithmetic of it, apart from the engraver
// (engraving.ts applies it to OSMD's measures). Data in, data out.
//
//   offsetPlace(lengths, measure, written, offset)  → { measure, at }: the measure the symbol's time falls in, and where
//                                                    in it (quarters from its start)
//   stopsOf(column, length, start, end)            → the places of a measure's moments, by the notes of its column
//   placeOf(stops, at)                             → where moment `at` stands among them
//   wideEnough(width, symbols, spacing)            → the measure's width, made wide enough for its lone symbols
//   placeSymbols(symbols, stops, spacing)          → each symbol's place in its measure
//
// A "lone" symbol stands at a time where no note of its staff begins (over a note held, or a rest).

/** A measure's moment and where it stands across the measure: `at` in whole notes from its start, `x` in measure units. */
export interface Stop { at: number; x: number }

/**
 * A symbol written in measure `measure` at `written` quarters from its start, `offset` quarters from there: the measure
 * its time is in, and where in it. An offset past either bar line goes on into the measures after (or before) it, by
 * their lengths (`lengths`, in quarters); it stays in the first or the last measure where the score has none further.
 */
export function offsetPlace(lengths: readonly number[], measure: number, written: number, offset: number): { measure: number; at: number } {
    let into = measure, time = written + offset;
    while (time >= lengths[into]! && into + 1 < lengths.length) {
        time -= lengths[into]!;
        into++;
    }
    while (time < 0 && into > 0) {
        into--;
        time += lengths[into]!;
    }
    return { measure: into, at: time };
}

/** A place of a staff in a measure: its moment (whole notes from the measure's start), across (measure units), what it holds. */
export interface StaffPlace {
    at: number;
    x: number;
    /** whether a note or a rest begins there */
    sounds: boolean;
    /** whether all that begins there is a rest of the whole measure (drawn in its middle, not at its moment) */
    wholeRest: boolean;
}

/**
 * Where each moment of a measure stands, by the places of its column (the measure on every staff of the system): where
 * the first note or rest of any staff at that time is — not a whole measure's rest; its start, where nothing begins, at
 * `start` (right after its clef and signatures); its end at `end`. `length`: the measure's length, in whole notes.
 */
export function stopsOf(column: readonly (readonly StaffPlace[])[], length: number, start: number, end: number): Stop[] {
    const found = new Map<number, number>();
    for (const places of column) {
        for (const p of places) {
            if (!p.sounds || p.wholeRest) continue;
            const was = found.get(p.at);
            if (was === undefined || p.x < was) found.set(p.at, p.x);
        }
    }
    if (!found.has(0)) found.set(0, start);
    found.set(length, end);
    return [...found].map(([at, x]) => ({ at, x })).sort((p, q) => p.at - q.at);
}

/** The place of moment `at` among `stops`, in proportion between the two around it. */
export function placeOf(stops: readonly Stop[], at: number): number {
    const before = stops.filter(p => p.at <= at).pop()!, after = stops.find(p => p.at > at)!;
    return before.x + (after.x - before.x) * (at - before.at) / (after.at - before.at);
}

/** A chord symbol of a measure, in the order the measure has them: its moment (a share of the measure, 0 … 1), its width, and whether it is lone. */
export interface SymbolAt { at: number; width: number; lone: boolean }

/**
 * A measure's width as the engraver reckons it (`width`), made wide enough for each lone symbol at its time — across the
 * measure in proportion, as nothing of it is placed yet — to end inside the measure and to begin after the symbol before
 * it, `spacing` apart.
 */
export function wideEnough(width: number, symbols: readonly SymbolAt[], spacing: number): number {
    let wide = width, before: SymbolAt | null = null;
    for (const symbol of symbols) {
        if (symbol.lone) {
            wide = Math.max(wide, symbol.width / (1 - symbol.at));
            if (before && symbol.at > before.at) wide = Math.max(wide, (before.width + spacing) / (symbol.at - before.at));
        }
        before = symbol;
    }
    return wide;
}

/**
 * Where each symbol of a measure stands, in turn: a lone one at its moment among the stops (`moment`, whole notes), but
 * never over the symbol before it (`spacing` after its end); one on a note where the engraver put it (`x`).
 */
export function placeSymbols(symbols: readonly ({ width: number } & ({ lone: true; moment: number } | { lone: false; x: number }))[], stops: readonly Stop[], spacing: number): number[] {
    let right = -Infinity;
    return symbols.map(symbol => {
        const x = symbol.lone ? Math.max(placeOf(stops, symbol.moment), right + spacing) : symbol.x;
        right = x + symbol.width;
        return x;
    });
}
