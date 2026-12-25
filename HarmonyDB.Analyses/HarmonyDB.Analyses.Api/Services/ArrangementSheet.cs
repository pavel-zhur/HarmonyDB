using System.Globalization;
using System.Text;
using System.Text.RegularExpressions;
using HarmonyDB.Common.Representations.OneShelf;
using HarmonyDB.Source.Api.Model.V2.Contents;

namespace HarmonyDB.Analyses.Api.Services;

/// <summary>
/// The text with chords an arrangement makes, with the chords of its first variant as they sound. The web makes the same
/// for any way of reading it (HarmonyDB.Shelf.Web, src/analysis/views/arrangement/sheet.ts).
///
/// The page's lines, each in rows of the text: over sung words the chords stand in a row of their own, a chord over its
/// syllable's vowel; where one has no room after the one before it, its word moves right, whole, and a chord of the same
/// word goes after it. A row of chords alone has them one after another. A change of the key, the meter or the tempo stands
/// on a row of its own. What the maker marks as unimportant is left out.
/// </summary>
public sealed partial class ArrangementSheet
{
    /// <summary>
    /// A row of chords alone is broken here, columns.
    /// </summary>
    private const int Width = 56;

    private const double Same = 1e-6;

    private readonly Arrangement _arrangement;
    private readonly List<Chord> _things;
    private readonly Dictionary<long, Chord> _byPlace = [];
    private readonly Dictionary<long, Change> _changes = [];
    private readonly List<NodeChild> _children = [];

    /// <summary>
    /// The last row is of chords alone: words that are not under them stand apart from it.
    /// </summary>
    private bool _bare;

    private ArrangementSheet(Arrangement arrangement)
    {
        _arrangement = arrangement;
        _things = arrangement.Variants[0].Chords.Select(x => new Chord(x.Name, x.Degree, x.Place))
            .Concat(arrangement.Silences.Select(x => new Chord(x.Kind == ChordSymbolKind.Stop ? "X" : "N.C.", null, x.From)))
            .OrderBy(x => Order(x.Place))
            .ToList();
        foreach (var thing in _things) _byPlace[Id(thing.Place)] = thing;
        ReadChanges();
    }

    public static NodeHtml Of(Arrangement arrangement) => new ArrangementSheet(arrangement).Make();

    private abstract record Unit;

    /// <summary>
    /// A chord, or what is written where none sounds.
    /// </summary>
    private sealed record Chord(string Name, string? Degree, ChordPlace Place) : Unit;

    private sealed record Words(string Text, bool Unimportant, ChordPlace? Place) : Unit
    {
        public bool IsBlank => Text.Trim().Length == 0;

        public bool IsSaid => !Unimportant && !IsBlank;
    }

    private sealed record Heading(string Name) : Unit;

    private sealed record Change(ChordPlace Place) : Unit
    {
        public string? Key { get; set; }

        public bool Meter { get; set; }

        public SheetTempo? Tempo { get; set; }
    }

    private sealed record Syllable(SungSyllable Sung, IReadOnlyList<(SyllableRelation Relation, List<Unit> Items)> Places) : Unit;

    private enum Row
    {
        Other,
        Chords,
        Words,
    }

    private NodeHtml Make()
    {
        foreach (var line in _arrangement.Page)
        {
            if (line.Chords == null && line.Content.Count == 0) Add([]);
            else if (line.Content.Any(x => x.Syllables != null)) AddSung(line);
            else if (line.Chords is { } stretch) AddChords(line, stretch);
            else AddFree(line.Content.Select(Read).OfType<Unit>().ToList());
        }

        if (_children.Count > 0) _children.RemoveAt(_children.Count - 1);

        var keys = _arrangement.Bars.SelectMany(x => x.Keys).Select(x => x.Key).OfType<string>().Distinct().Select(SheetKey.Parse).ToList();
        return new()
        {
            Name = "pre",
            Keys = keys.Count > 0 ? keys : null,
            Times = new()
            {
                End = _arrangement.End,
                Bars = _arrangement.Bars.Select(x => new SheetBar { Beats = x.Beats, TimeSignature = x.TimeSignature }).ToList(),
            },
            Children = _children,
        };
    }

    // ---- the lines ----

    private void Add(IReadOnlyCollection<NodeChild> nodes, Row row = Row.Other)
    {
        if (row == Row.Words && _bare) _children.Add(Node("\n"));
        _children.AddRange(nodes);
        _children.Add(Node("\n"));
        _bare = row == Row.Chords;
    }

    private void AddMarks(IEnumerable<Unit> units)
    {
        var nodes = new List<NodeChild>();
        foreach (var change in units.OfType<Change>().Where(x => x.Key != null || x.Meter || x.Tempo != null))
        {
            if (nodes.Count > 0) nodes.Add(Node(" "));
            nodes.Add(new NodeMark { Key = change.Key == null ? null : SheetKey.Parse(change.Key), Tempo = change.Tempo, Meter = change.Meter, Place = Place(change.Place) }.AsChild());
        }

        if (nodes.Count > 0) Add(nodes);
    }

    private void AddFree(IReadOnlyList<Unit> pieces)
    {
        var heading = pieces.Any(x => x is Heading);
        var text = string.Concat(pieces.Select(x => x switch
        {
            Heading { Name: var name } => name,
            Words words when words.IsSaid || words.IsBlank => words.Text,
            _ => string.Empty,
        })).TrimEnd();

        if (!heading) AddMarks(pieces);
        if (text.Length > 0)
            Add([heading ? new NodeHtml { Name = "b", Children = [Node(text)] }.AsChild() : Node(text)], heading ? Row.Other : Row.Words);
        if (heading) AddMarks(pieces);
    }

    private void AddChords(ArrangementLine line, Stretch stretch)
    {
        // a text or a change before what begins at its place
        var items = line.Content
            .Select(x => (Place: x.Place ?? x.Change, Unit: Read(x)))
            .Where(x => x is { Place: not null, Unit: not null })
            .Select(x => (Place: x.Place!, Unit: x.Unit!))
            .Concat(_things
                .Where(x => Order(x.Place) >= Order(stretch.From) - Same && Order(x.Place) < Order(stretch.To) - Same)
                .Select(x => (x.Place, Unit: (Unit)x)))
            .OrderBy(x => Id(x.Place))
            .Select(x => x.Unit)
            .ToList();
        AddMarks(items);

        var nodes = new List<NodeChild>();
        var column = 0;
        foreach (var item in items)
        {
            var text = item switch
            {
                Chord chord => chord.Name,
                Words { IsSaid: true } words => words.Text.Trim(),
                _ => null,
            };
            if (text == null) continue;

            if (nodes.Count > 0 && column + 1 + Size(text) > Width)
            {
                Add(nodes, Row.Chords);
                nodes = [];
                column = 0;
            }

            if (nodes.Count > 0)
            {
                nodes.Add(Node(" "));
                column++;
            }

            nodes.Add(item is Chord written ? Node(written) : Node(text));
            column += Size(text);
        }

        if (nodes.Count > 0) Add(nodes, Row.Chords);

        var under = line.Content.Where(x => x.Place == null && x.Change == null).Select(Read).OfType<Unit>().ToList();
        if (under.Count == 0) return;

        // what the maker wrote under these chords
        _bare = false;
        AddFree(under);
    }

    private void AddSung(ArrangementLine line)
    {
        var pieces = ReadSung(line);
        var headings = pieces.Where(x => x is Heading).ToList();
        if (headings.Count > 0) AddFree(headings);
        AddMarks(pieces.SelectMany(x => x is Syllable syllable ? syllable.Places.SelectMany(p => p.Items) : [x]));

        var over = new WordsWithChords();
        var left = false;
        foreach (var piece in pieces)
        {
            if (piece is Words words)
            {
                // the space after what is left out goes with it
                if (words.IsSaid || words.IsBlank && !left) over.Write(words.Text);
                left = words is { IsBlank: false, IsSaid: false };
                continue;
            }

            if (piece is not Syllable { Sung: var sung } syllable) continue;

            left = false;
            var core = sung.Text.TrimEnd();
            List<List<Unit>> before = [], on = [], after = [];
            foreach (var (relation, items) in syllable.Places)
            {
                (relation switch
                {
                    SyllableRelation.Together or SyllableRelation.Anticipation or SyllableRelation.LaidBack => on,
                    SyllableRelation.Held or SyllableRelation.Melisma or SyllableRelation.Release => after,
                    SyllableRelation.LeadIn => before,
                    _ => TimeOf(items[0]) < sung.Start ? before : after,
                }).Add(items);
            }

            foreach (var items in before) over.PutBefore(items);
            var letters = core.EnumerateRunes().ToList();
            var first = Math.Max(0, letters.FindIndex(IsLetter));
            foreach (var items in on) over.Put(items, over.Column + Math.Max(VowelAt(sung.Text), first));
            over.Write(core, sung);
            foreach (var items in after) over.Put(items, over.Column);
            over.Write(sung.Text[core.Length..]);
        }

        if (over.Above.Count > 0) Add(Over(over.Above, x => x.Text.Trim(), x => Node(x.Text.Trim())), Row.Words);
        if (over.Flies.Count > 0) Add(Over(over.Flies, x => x.Name, Node));
        if (over.Text.Any(x => x.Text.Trim().Length > 0))
            Add(over.Text.Select(x => (x.Sung == null ? new NodeText(x.Text) : new NodeText(x.Text) { Time = x.Sung.Start, End = x.Sung.End }).AsChild()).ToList(), over.Flies.Count > 0 ? Row.Other : Row.Words);
    }

    /// <summary>
    /// A row over the words: each thing at its column.
    /// </summary>
    private static List<NodeChild> Over<T>(IEnumerable<(int Column, T Item)> things, Func<T, string> text, Func<T, NodeChild> node)
    {
        var nodes = new List<NodeChild>();
        var column = 0;
        foreach (var (at, item) in things)
        {
            if (at > column) nodes.Add(Node(new string(' ', at - column)));
            nodes.Add(node(item));
            column = at + Size(text(item));
        }

        return nodes;
    }

    /// <summary>
    /// The words of a line as they are written one after another, with what stands over them.
    /// </summary>
    private sealed class WordsWithChords
    {
        /// <summary>
        /// The word being written: where it begins, among the words and in columns.
        /// </summary>
        private int _word, _wordColumn;

        /// <summary>
        /// The first column free over the words, and over the chords.
        /// </summary>
        private int _free, _aboveFree;

        public int Column { get; private set; }

        public List<(string Text, SungSyllable? Sung)> Text { get; } = [];

        public List<(int Column, Chord Item)> Flies { get; } = [];

        public List<(int Column, Words Item)> Above { get; } = [];

        public void Write(string text, SungSyllable? sung = null)
        {
            if (text.Length == 0) return;
            Text.Add((text, sung));
            Column += Size(text);
            if (char.IsWhiteSpace(text[^1])) (_word, _wordColumn) = (Text.Count, Column);
        }

        /// <summary>
        /// The things of one place that is before the word written next: the word comes after where the chord begins.
        /// </summary>
        public void PutBefore(IReadOnlyList<Unit> items)
        {
            var begins = Column == _wordColumn;
            Put(items, begins && Column > 0 ? Column - 1 : Column);
            if (begins && Flies.Count > 0) Write(new(' ', Math.Max(0, Flies[^1].Column + 1 - Column)));
        }

        /// <summary>
        /// The things of one place: the chord over the column, the texts over the chord.
        /// </summary>
        public void Put(IReadOnlyList<Unit> items, int at)
        {
            foreach (var chord in items.OfType<Chord>()) at = Fly(chord, at);
            foreach (var words in items.OfType<Words>().Where(x => x.IsSaid))
            {
                at = Math.Max(at, _aboveFree);
                Above.Add((at, words));
                _aboveFree = at + Size(words.Text.Trim()) + 1;
            }
        }

        private int Fly(Chord chord, int at)
        {
            if (at < _free)
            {
                if (Flies[^1].Column < _wordColumn)
                {
                    var by = _free - at;
                    Text.Insert(_word++, (new(' ', by), null));
                    Column += by;
                    _wordColumn += by;
                }

                at = _free;
            }

            Flies.Add((at, chord));
            _free = at + Size(chord.Name) + 1;
            return at;
        }
    }

    // ---- what the arrangement has ----

    private Unit? Read(ArrangementPiece piece)
    {
        if (piece.Change is { } change) return _changes.GetValueOrDefault(Id(change));
        if (piece.Section is { } section) return new Heading(_arrangement.Sections[section].Name ?? string.Empty);
        return new Words(piece.Text!, piece.Unimportant, piece.Place);
    }

    /// <summary>
    /// The pieces of a line of sung words: the texts with a place go with the syllable that has it, and so does a change that
    /// comes with a chord written before it.
    /// </summary>
    private List<Unit> ReadSung(ArrangementLine line)
    {
        var placed = new Dictionary<long, List<Unit>>();
        var begun = new HashSet<long>();
        var others = new List<ArrangementPiece>();
        foreach (var piece in line.Content)
        {
            var goesWith = piece.Place ?? (piece.Change is { } change && begun.Contains(Id(change)) && _byPlace.ContainsKey(Id(change)) ? change : null);
            if (goesWith == null) others.Add(piece);
            else if (Read(piece) is { } unit)
            {
                if (!placed.TryGetValue(Id(goesWith), out var units)) placed[Id(goesWith)] = units = [];
                units.Add(unit);
            }

            begun.UnionWith((piece.Syllables ?? []).SelectMany(x => x.Places).Select(x => Id(x.Place)));
        }

        return others.SelectMany(piece => piece.Syllables == null
                ? [Read(piece)]
                : piece.Syllables.Select(syllable => (Unit?)new Syllable(syllable, syllable.Places
                    .Select(x => (x.Relation, Items: placed.GetValueOrDefault(Id(x.Place), []).Concat(_byPlace.TryGetValue(Id(x.Place), out var chord) ? [chord] : Array.Empty<Unit>()).ToList()))
                    .Where(x => x.Items.Count > 0)
                    .ToList())))
            .OfType<Unit>()
            .ToList();
    }

    /// <summary>
    /// What the bars say of the key, the meter and the tempo, by its place, where it is not what it was.
    /// </summary>
    private void ReadChanges()
    {
        Change At(ChordPlace place)
        {
            if (!_changes.TryGetValue(Id(place), out var change)) _changes[Id(place)] = change = new(place);
            return change;
        }

        string? meter = null, key = null;
        double? speed = null;
        for (var i = 0; i < _arrangement.Bars.Count; i++)
        {
            var bar = _arrangement.Bars[i];
            if (bar.TimeSignature != null && bar.TimeSignature != meter)
            {
                meter = bar.TimeSignature;
                At(new() { Bar = i, Beat = 1 }).Meter = true;
            }

            foreach (var mark in bar.Tempos)
            {
                var place = new ChordPlace { Bar = i, Beat = mark.Beat, At = mark.At };
                var (denominator, dotted) = NoteOf(meter);
                // another number for the same speed, as the meter counts another note, is no change
                var now = mark.Bpm / denominator * (dotted ? 1.5 : 1);
                var beside = _changes.GetValueOrDefault(Id(place))?.Meter == true || bar.Keys.Any(x => x.Beat == mark.Beat && Math.Abs(Into(x.At) - Into(mark.At)) < Same);
                if (speed is not { } before || Math.Abs(now - before) > Same || !beside) At(place).Tempo = new(mark.Bpm, denominator, dotted);
                speed = now;
            }

            foreach (var mark in bar.Keys)
            {
                if (mark.Key != key && mark.Key != null) At(new() { Bar = i, Beat = mark.Beat, At = mark.At }).Key = mark.Key;
                key = mark.Key;
            }
        }
    }

    /// <summary>
    /// The note a meter's tempo counts: a quarter in 4/4, a dotted quarter in 6/8, an eighth in 2+2+3/8.
    /// </summary>
    private static (int Denominator, bool Dotted) NoteOf(string? meter)
    {
        var parsed = Meter().Match(meter ?? string.Empty);
        if (!parsed.Success) return (4, false);
        var denominator = int.Parse(parsed.Groups[2].Value, CultureInfo.InvariantCulture);
        return parsed.Groups[1].Value is "6" or "9" or "12" ? (denominator / 2, true) : (denominator, false);
    }

    private double TimeOf(Unit item)
    {
        var place = item switch
        {
            Chord chord => chord.Place,
            Words words => words.Place!,
            Change change => change.Place,
            _ => throw new ArgumentOutOfRangeException(nameof(item)),
        };
        if (place.Bar >= _arrangement.Bars.Count) return _arrangement.End;

        var beats = _arrangement.Bars[place.Bar].Beats;
        var start = beats[place.Beat - 1];
        var next = place.Beat < beats.Count ? beats[place.Beat] : place.Bar + 1 < _arrangement.Bars.Count ? _arrangement.Bars[place.Bar + 1].Beats[0] : _arrangement.End;
        return start + Into(place.At) * (next - start);
    }

    private static double Into(Fraction? at) => at == null ? 0 : (double)at.Numerator / at.Denominator;

    /// <summary>
    /// Places in the order of the music.
    /// </summary>
    private static double Order(ChordPlace place) => place.Bar * 1000d + place.Beat + Into(place.At);

    private static long Id(ChordPlace place) => (long)Math.Floor(Order(place) * 1e5 + .5);

    // ---- the letters ----

    /// <summary>
    /// The place of the vowel a syllable is sung on among its characters; of one with no vowel, its first letter's.
    /// </summary>
    private static int VowelAt(string text)
    {
        var bare = text.EnumerateRunes().Select(x => x.ToString().ToLowerInvariant()).Select(x => x is "й" or "ў" ? x : x.Normalize(NormalizationForm.FormD)[..1]).ToList();
        bool Is(int i) => i >= 0 && i < bare.Count && Vowel().IsMatch(bare[i]);
        for (var i = 0; i < bare.Count; i++)
        {
            if (!Is(i)) continue;
            if (bare[i] == "y" && Is(i + 1)) continue; // ("you": the y is no vowel)
            if (bare[i] == "u" && i > 0 && bare[i - 1] == "q" && Is(i + 1)) continue; // ("queen")
            return i;
        }

        return Math.Max(0, text.EnumerateRunes().ToList().FindIndex(IsLetter));
    }

    private static bool IsLetter(Rune rune) => Rune.IsLetter(rune) || Rune.IsNumber(rune);

    private static int Size(string text) => text.EnumerateRunes().Count();

    private static NodeChild Node(string text) => new NodeText(text).AsChild();

    private static NodeChild Node(Chord chord)
    {
        var degrees = chord.Degree?.Split(" / ");
        return new NodeChord { Degree = degrees?[0], BassDegree = degrees?.ElementAtOrDefault(1), Place = Place(chord.Place), Children = [Node(chord.Name)] }.AsChild();
    }

    /// <summary>
    /// The sheet counts bars from 1, and writes a part of a beat "3/4".
    /// </summary>
    private static SheetPlace Place(ChordPlace place)
        => new(place.Bar + 1, place.Beat, place.At is { Numerator: > 0 } at ? $"{at.Numerator}/{at.Denominator}" : null);

    [GeneratedRegex(@"^([\d+]+)/(\d+)$")]
    private static partial Regex Meter();

    [GeneratedRegex("[aeiouyаеёиоуыэюяіїєæœøıαεηιουω]")]
    private static partial Regex Vowel();
}
