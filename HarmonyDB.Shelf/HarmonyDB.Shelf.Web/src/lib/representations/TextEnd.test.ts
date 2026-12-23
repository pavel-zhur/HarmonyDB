// A text's end (until when it is sung) and a word sung in syllables, as
// HarmonyDB.Common.Representations.OneShelf.Tests/TextEndTests.cs checks them on the .NET side: the same cases, the same
// expectations.

import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { sheetFromApi } from '../../chords/sheet';
import { camelCaseJsonSerializerOptions, deserialize, serialize } from '../common/dotnet/json/JsonSerializer';
import { NodeBase, NodeChord, NodeHtml, NodeText, RepresentationSettings } from './index';

const sheet = (...nodes: NodeBase[]) => new NodeHtml({ name: 'pre', children: nodes.map(x => x.asChild()) });
const chord = (value: string, time: number | null = null) => new NodeChord({ children: [new NodeText(value).asChild()], time });
const text = (value: string, time: number | null = null, end: number | null = null) => new NodeText(value, time, end);
const visible = (html: string) => html.replace(/<[^>]+>/g, '');
const settings = () => new RepresentationSettings();

/** "Superman", sung in three syllables, under a chord standing `indent` characters from the line's start. */
const superman = (indent: number) => sheet(
    text(' '.repeat(indent)), chord('C', 10.2), text('\n'),
    text('Su', 10, 10.2), text('per', 10.2, 10.5), text('man', 10.5, 11), text(' '), text('flies', 11.5));

describe('a text\'s end', () => {
    it('round-trips', () => {
        const json = '{"name":"pre","classes":null,"children":[{"nodeText":{"text":"love","time":12.31,"end":12.9}},{"nodeText":{"text":" you","time":13}}]}';
        const options = camelCaseJsonSerializerOptions;
        const value = deserialize(json, NodeHtml.json, options);
        const love = value.children[0]!.asNode() as NodeText;
        assert.deepEqual([love.time, love.end, (value.children[1]!.asNode() as NodeText).end], [12.31, 12.9, null]);
        assert.equal(serialize(value, NodeHtml.json, options), json);
        assert.equal(serialize(value.deepClone() as NodeHtml, NodeHtml.json, options), json);
    });

    it('comes from the API', () => {
        const value = sheetFromApi({ name: 'pre', children: [{ nodeText: { text: 'love', time: 12.31, end: 12.9 } }, { nodeText: { text: ' you', time: 13 } }] });
        assert.deepEqual(value.children.map(x => (x.asNode() as NodeText).end), [12.9, null]);
    });

    it('is drawn beside the time', () => {
        const html = sheet(text('love', 12.31, 12.9), text(' you', 13)).asHtml(settings());
        assert.ok(html.includes('<span data-time=\'12.31\' data-end=\'12.9\'>love</span>'));
        assert.ok(html.includes('<span data-time=\'13\'> you</span>'));
    });

    it('goes with its text into lines and joins', () => {
        assert.ok(sheet(text('\nla', 1, 2)).asHtml(settings()).includes('<span data-time=\'1\' data-end=\'2\'>la</span>'));

        const value = sheet(text('la', 1, 2), text(' '), text('li', 3, 4));
        value.fix0_Compress();
        assert.deepEqual(value.children.map(x => x.asNode() as NodeText).map(x => [x.text, x.time, x.end]), [['la ', 1, 2], ['li', 3, 4]]);
    });

    it('keeps syllables one word', () => {
        const value = superman(0);
        const html = value.asHtml(settings());
        // nothing stands between the syllables where a line could break
        assert.ok(html.includes('<span data-time=\'10.2\' data-end=\'10.5\'>per</span><span data-time=\'10.5\' data-end=\'11\'>man</span>'));
        assert.equal(visible(html), 'CSuperman flies');
        assert.equal(value.asLyrics(), 'Superman flies');
        assert.ok(value.asOneShelf(settings()).includes('Superman flies'));
    });

    it('lets a chord stand over a middle syllable', () => {
        const html = superman(2).asHtml(settings());
        assert.ok(html.includes('<span data-time=\'10\' data-end=\'10.2\'>Su</span><span class=\'flying\'><span class=\'flying2\'><b class=\'chord\' chord-index=\'0\' chord-custom=\'\' chord-data=\'[!3!]\' data-time=\'10.2\'>C</b></span></span><span data-time=\'10.2\' data-end=\'10.5\'>per</span><span data-time=\'10.5\' data-end=\'11\'>man</span>'));
        assert.equal(visible(html), 'SuCperman flies');
    });

    it('stays with the beginning of a syllable a chord stands inside', () => {
        const html = superman(3).asHtml(settings());
        assert.ok(html.includes('<span data-time=\'10\' data-end=\'10.2\'>Su</span><span data-time=\'10.2\' data-end=\'10.5\'>p</span><span class=\'flying\'><span class=\'flying2\'><b class=\'chord\' chord-index=\'0\' chord-custom=\'\' chord-data=\'[!3!]\' data-time=\'10.2\'>C</b></span></span>er<span data-time=\'10.5\' data-end=\'11\'>man</span>'));
    });

    it('is refused without its time or before it', () => {
        // any text, also one of spaces alone, whose time the lines let go of
        for (const [value, time, end] of [['la', null, 1], ['la', 2, 1], [' ', null, 1], ['\n', 3, 2]] as const) {
            const refused = sheet(text(value, time, end));
            assert.throws(() => refused.asHtml(settings()));
            assert.throws(() => refused.asLyrics());
            assert.throws(() => refused.asOneShelf(settings()));
        }
        assert.ok(sheet(text('la', 2, 2)).asHtml(settings()).includes('<span data-time=\'2\' data-end=\'2\'>la</span>'));
    });
});
