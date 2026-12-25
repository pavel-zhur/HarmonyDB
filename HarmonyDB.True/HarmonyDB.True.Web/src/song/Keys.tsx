// A chord on the piano's keys: from the C at or under its lowest note to the B at or over its highest, what is pressed is lit.
//
//   <Keys pitches={[45, 52, 57, 60]} />   // MIDI pitches

const WHITE = 10, TALL = 44, BLACK = 6, SHORT = 27;
const WHITES = [0, 2, 4, 5, 7, 9, 11];

export function Keys({ pitches }: { pitches: readonly number[] }) {
    const from = Math.floor(Math.min(...pitches) / 12) * 12, to = Math.floor(Math.max(...pitches) / 12) * 12 + 12;
    const pressed = new Set(pitches), all = Array.from({ length: to - from }, (_, i) => from + i);
    const left = (pitch: number) => {
        const step = pitch % 12, place = WHITES.filter(one => one < step).length;
        return ((pitch - from - step) / 12 * WHITES.length + place) * WHITE;
    };
    const white = all.filter(pitch => WHITES.includes(pitch % 12)), black = all.filter(pitch => !WHITES.includes(pitch % 12));
    const width = white.length * WHITE + 1;
    return (
        <svg className="keys" width={width} height={TALL + 1} viewBox={`0 0 ${width} ${TALL + 1}`} aria-hidden="true">
            {white.map(pitch => <rect key={pitch} className={pressed.has(pitch) ? 'on' : undefined} x={left(pitch) + 0.5} y={0.5} width={WHITE} height={TALL} />)}
            {black.map(pitch => <rect key={pitch} className={pressed.has(pitch) ? 'black on' : 'black'} x={left(pitch) + 0.5 - BLACK / 2} y={0.5} width={BLACK} height={SHORT} />)}
        </svg>
    );
}
