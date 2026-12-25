// Guitar fingerings drawn from their text, one a line: "Em7 022030", the frets from the lowest string to the highest, x for a
// string that is not played; "Dm x-10-12-10-11-x" where a fret is over 9.

/** `name`: what is written over it, nothing when empty. */
export interface Fingering { name: string; frets: (number | null)[] }

const STRINGS = 6, FRETS = 4, STEP = 14, FRET = 17, TOP = 16, LEFT = 20;

/** null: it is not written so. */
export function readFingerings(text: string): Fingering[] | null {
    const read = text.split('\n').map(line => line.trim()).filter(Boolean).map(line => {
        const [, name, written] = /^(\S+)\s+([x\d-]+)$/i.exec(line) ?? [];
        const frets = written && (written.includes('-') ? written.split('-') : [...written]);
        if (!name || !frets || frets.length !== STRINGS || !frets.every(one => /^(x|\d+)$/i.test(one))) return null;
        return { name, frets: frets.map(one => (/x/i.test(one) ? null : Number(one))) };
    });
    return read.length && read.every(one => one !== null) ? read : null;
}

export function Grid({ name, frets }: Fingering) {
    const pressed = frets.filter((one): one is number => !!one), highest = Math.max(0, ...pressed);
    // near the nut from the nut; higher up from the lowest finger
    const first = highest <= FRETS ? 1 : Math.min(...pressed), rows = Math.max(FRETS, highest - first + 1);
    const x = (string: number) => LEFT + string * STEP, y = (fret: number) => TOP + (fret - first + 1) * FRET;
    const right = x(STRINGS - 1), bottom = TOP + rows * FRET;
    return (
        <figure className="fret">
            {name && <figcaption>{name}</figcaption>}
            <svg width={right + 10} height={bottom + 4} viewBox={`0 0 ${right + 10} ${bottom + 4}`} role="img" aria-label={`${name}: ${frets.map(one => one ?? 'x').join(' ')}`}>
                {frets.map((_, i) => <path key={i} d={`M${x(i)} ${TOP}V${bottom}`} />)}
                {Array.from({ length: rows + 1 }, (_, i) => <path key={i} className={i === 0 && first === 1 ? 'nut' : undefined} d={`M${LEFT} ${TOP + i * FRET}H${right}`} />)}
                {first > 1 && <text x={LEFT - 8} y={y(first) - FRET / 2 + 4} textAnchor="end">{first}</text>}
                {frets.map((fret, i) => (fret === null
                    ? <path key={i} d={`M${x(i) - 3} ${TOP - 11}l6 6m0 -6l-6 6`} />
                    : fret === 0
                        ? <circle key={i} className="open" cx={x(i)} cy={TOP - 8} r="3.2" />
                        : <circle key={i} className="finger" cx={x(i)} cy={y(fret) - FRET / 2} r="5" />))}
            </svg>
        </figure>
    );
}

export function Fingerings({ all }: { all: Fingering[] }) {
    return <div className="frets">{all.map((one, i) => <Grid key={i} {...one} />)}</div>;
}
