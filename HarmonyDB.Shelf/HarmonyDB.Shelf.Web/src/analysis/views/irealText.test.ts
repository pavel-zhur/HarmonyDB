// The chart made for iReal Pro and the band chart: on made-up bars and chords.

import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { madeTimeline, type MadeChord } from '../../testing/timeline';
import { pieceOf } from '../piece';
import { bandChartOf } from './band';
import { chordText, irealText, scrambled } from './irealText';

const four = (n: number) => Array.from({ length: n }, () => ({ meter: '4/4', beats: 4 }));
const chords = (names: string[]): MadeChord[] => names.map((name, bar) => ({ name, bar, beat: 1 }));
const about = { title: 'A = B', artists: ['One', 'Two'] };

describe('the iReal Pro text', () => {
    const piece = pieceOf(madeTimeline(four(9), chords(['Am7', 'D7', 'GM7', 'C', 'Am7', 'D7', 'GM7', 'C', 'F#m7b5']), [{ from: 0, to: 8, name: 'Verse', label: 'verse' }, { from: 8, to: 9, name: 'Chorus', label: 'chorus' }]));
    const link = irealText(piece, { ...about, name: name => name }), fields = decodeURIComponent(link.slice('irealb://'.length)).split('=');

    it('names the song and its artists, and parts its fields', () => {
        assert.ok(link.startsWith('irealb://'));
        assert.equal(fields.length, 10);
        assert.deepEqual(fields.slice(0, 2), ['A - B', 'One, Two']);
    });

    it('writes a passage played again in repeat signs, each part under its mark', () => {
        assert.equal(fields[6], '1r34LbKcu7' + scrambled('{*VT44A-7   |D7   |G^7   |C   }[*CF#h7   Z'));
    });

    it('writes the kinds as the app has them', () => {
        assert.deepEqual(['Bbm7', 'C/E', 'Dsus4', 'EM7', 'G7b13', 'D7#11', 'E+'].map(chordText), ['Bb-7', 'C/E', 'Dsus', 'E^7', 'G7b13', 'D7#11', 'E+']);
    });
});

describe('the band chart', () => {
    it('has the sections as its parts, their bars and chords', () => {
        const chart = bandChartOf(pieceOf(madeTimeline(four(3), chords(['C', 'F', 'G']), [{ from: 0, to: 2, name: 'Verse' }, { from: 2, to: 3, name: 'Chorus' }])));
        assert.deepEqual(chart.parts.map(part => part.name), ['Verse', 'Chorus']);
        for (const name of ['C', 'F', 'G']) assert.ok(JSON.stringify(chart).includes(`"${name}"`), name);
    });
});
