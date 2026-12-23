// The chords on the time line, on paper: what TimeView draws in one long line, in rows of whole bars, one under another, a
// second as wide in each.

import { useLayoutEffect, useMemo, useRef } from 'react';
import { player, usePlayer } from '../../player/controller';
import type { Piece } from '../piece';
import { ChordLabel, useChangeWords } from '../marks';
import { useChordsView } from '../../chords/view';
import { fitBlocks } from './TimeView';

const WAVE_H = 56, WAVE_RATIO = 2;
/** The longest a row is, seconds: chords still have room for their names. */
const ROW = 20;

interface Row { start: number; end: number }

function rowsOf(piece: Piece): Row[] {
    const bar = piece.duration / Math.max(1, piece.bars.length), count = [8, 4, 2].find(n => n * bar <= ROW) ?? 1;
    const rows: Row[] = [];
    for (let i = 0; i < piece.bars.length; i += count) {
        const last = Math.min(i + count, piece.bars.length) - 1;
        rows.push({ start: piece.bars[i]!.start, end: piece.bars[last]!.end });
    }
    return rows;
}

export function TimePaper({ piece }: { piece: Piece }) {
    const { wave } = usePlayer(), view = useChordsView(), changeWords = useChangeWords();
    const box = useRef<HTMLDivElement>(null);
    const rows = useMemo(() => rowsOf(piece), [piece]);
    const longest = Math.max(...rows.map(row => row.end - row.start));

    useLayoutEffect(() => {
        const style = getComputedStyle(box.current!);
        box.current!.querySelectorAll('canvas').forEach((canvas, i) => {
            const { start: from, end: to } = rows[i]!;
            canvas.width = canvas.clientWidth * WAVE_RATIO;
            canvas.height = WAVE_H * WAVE_RATIO;
            player.peaks?.draw(canvas.getContext('2d')!, { x: 0, y: 0, width: canvas.width, height: canvas.height, from, to, color: style.getPropertyValue('--line') });
        });
    }, [rows, wave]);
    useLayoutEffect(() => fitBlocks([...box.current!.querySelectorAll<HTMLElement>('.an-tch')]), [rows, view]);

    return (
        <div className="an-tpaper" ref={box}>
            {rows.map((row, r) => {
                const at = (time: number) => `${(time - row.start) / longest * 100}%`;
                /** What of it is in the row. */
                const place = (one: Row) => {
                    const start = Math.max(one.start, row.start);
                    return { left: at(start), width: `calc(${(Math.min(one.end, row.end) - start) / longest * 100}% - 2px)` };
                };
                const here = (one: Row) => one.start < row.end - 0.01 && one.end > row.start + 0.01;
                const changes = piece.changes.filter(change => change.time >= row.start - 0.01 && change.time < row.end - 0.01);
                return (
                    <div className="an-trow" key={r}>
                        {changes.length > 0 && (
                            <div className="an-trkeys">
                                {changes.map(change => (
                                    <span key={change.time} style={{ left: at(change.time) }}>{changeWords(change, change === piece.changes[0], piece.bars[change.bar]!.tempo?.beatUnit).join(' · ')}</span>
                                ))}
                            </div>
                        )}
                        <div className="an-trsec">{piece.sections.filter(here).map(one => <span key={one.start} className={`an-sk an-sk-${one.label ?? 'other'}`} style={place(one)}>{one.name}</span>)}</div>
                        <div className="an-trbars">
                            <canvas style={{ width: `${(row.end - row.start) / longest * 100}%`, height: WAVE_H }} />
                            {piece.bars.filter(here).map(bar => <span key={bar.index} className="an-tbar" style={{ left: at(bar.start) }}>{bar.number}</span>)}
                        </div>
                        <div className="an-trchords">
                            {piece.chords.filter(here).map(chord => (
                                <span key={chord.start} className={chord.name ? 'an-tch' : 'an-tch nc'} style={place(chord)}>
                                    {chord.name ? <ChordLabel name={chord.name} degree={chord.degree} /> : chord.kind === 'stop' ? '‖' : 'N.C.'}
                                </span>
                            ))}
                        </div>
                    </div>
                );
            })}
        </div>
    );
}
