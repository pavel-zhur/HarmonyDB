// A chord's degree on the lead sheet: after its name, smaller and raised, as the chord sheet shows it — on made-up chords.

import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { RepresentationSettings, SimplificationMode } from '../../../lib/representations/index';
import { madeTimeline } from '../../../testing/timeline';
import { pieceOf } from '../../piece';
import { degreeText, layoutSheet } from './layout';
import { musicOf, type Names } from './music';
import { shownDegree, withSigns } from './spelling';

const view = (init: { showDegrees?: boolean; simplification?: SimplificationMode } = {}) =>
    new RepresentationSettings({ simplification: init.simplification ?? SimplificationMode.None }, { showDegrees: init.showDegrees ?? true });

const namesIn = (settings: RepresentationSettings): Names => ({
    chord: name => withSigns(name), data: name => name, degree: degree => shownDegree(degree, settings), key: key => key, transposed: false,
});

/** The chord symbols of a made-up bar laid out: each as its name and its degree (the runs raised). */
function symbols(settings: RepresentationSettings) {
    const piece = pieceOf(madeTimeline([{ meter: '4/4', beats: 4 }], [
        { name: 'Bb/D', bar: 0, beat: 1, degree: 'bVII / II' },
        { name: 'C', bar: 0, beat: 3, degree: 'I' },
        { name: null, kind: 'noChord', bar: 0, beat: 4 },
    ]));
    const sheet = layoutSheet(musicOf(piece, null, namesIn(settings)), { width: 2000, space: 8, measure: (text, px) => text.length * px / 2, writing: 'slashes', said: said => said });
    return sheet.systems.flatMap(s => s.chords).map(c => ({
        name: c.runs.filter(r => !r.degree).map(r => r.text).join(''),
        degree: c.runs.filter(r => r.degree).map(r => (r.sign ? '*' : r.text)).join(''),
        raised: c.runs.filter(r => r.degree).every(r => r.degree!.raise > 0 && r.degree!.px < 1.9 * 8),
    }));
}

describe('a chord\'s degree on the lead sheet', () => {
    it('stands after its name, smaller and raised; N.C. has none', () => {
        const drawn = symbols(view());
        assert.deepEqual(drawn.map(s => s.degree), ['*VII/II', 'I', '']);
        assert.ok(drawn.every(s => s.raised));
    });

    it('is not written with degrees hidden', () => {
        assert.deepEqual(symbols(view({ showDegrees: false })).map(s => s.degree), ['', '', '']);
    });

    it('loses its bass\'s degree where the sheet drops the bass', () => {
        assert.equal(shownDegree('bVII / II', view({ simplification: SimplificationMode.RemoveBass })), 'bVII');
        assert.equal(shownDegree('bVII / II', view()), 'bVII/II');
        assert.equal(shownDegree(null, view()), null);
        assert.equal(shownDegree('V/V', view()), 'V/V');
    });

    it('has only a Roman degree\'s sharps and flats as signs', () => {
        assert.equal(degreeText('bVII/#IV'), '♭VII/♯IV');
        assert.equal(degreeText('V/V'), 'V/V');
        assert.equal(degreeText('sub b2'), 'sub b2');
    });
});
