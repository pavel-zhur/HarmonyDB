namespace HarmonyDB.Source.Api.Model.V2.Contents;

/// <summary>
/// A song written out whole: its music in bars, the chords of one or more variants of it, and its page of words, each
/// chord tied to the syllable it comes with. Everything but the beats and the syllables stands at places in the bars
/// (<see cref="ChordPlace"/>), and the beats have the times.
/// </summary>
public record Arrangement
{
    /// <summary>
    /// Where the music ends, seconds: the last bar's end.
    /// </summary>
    public required double End { get; init; }

    public required IReadOnlyList<ArrangementBar> Bars { get; init; }

    /// <summary>
    /// Where the tempo changes little by little.
    /// </summary>
    public IReadOnlyList<TempoChange> TempoChanges { get; init; } = [];

    /// <summary>
    /// Where the recording fades away.
    /// </summary>
    public Stretch? FadeOut { get; init; }

    /// <summary>
    /// Where no chord sounds, or the band stops: the same in every variant.
    /// </summary>
    public IReadOnlyList<Silence> Silences { get; init; } = [];

    /// <summary>
    /// The parts of the song, in order; each lasts until the next begins.
    /// </summary>
    public IReadOnlyList<ArrangementSection> Sections { get; init; } = [];

    /// <summary>
    /// The chords, in one variant or several (as played, simpler); the first is the one shown until another is chosen.
    /// </summary>
    public required IReadOnlyList<ArrangementVariant> Variants { get; init; }

    /// <summary>
    /// The page, line after line.
    /// </summary>
    public required IReadOnlyList<ArrangementLine> Page { get; init; }
}

/// <summary>
/// A bar, with what changes in it: a mark holds until the next one of its kind.
/// </summary>
public record ArrangementBar
{
    /// <summary>
    /// The times of its beats, seconds; the first is where the bar begins. A beat is what the meter is counted in:
    /// n/d has n beats of the note d (6/8, 9/8, 12/8: 2, 3, 4 dotted ones), a sum its groups, a free bar the moments
    /// marked in it. Only the first bar (a pickup) and the last may have fewer beats than their meter.
    /// </summary>
    public required IReadOnlyList<double> Beats { get; init; }

    /// <summary>
    /// The meter: "4/4", "12/8", "2+2+3/8" (groups of unequal length), or "free" (no pulse); null: as before.
    /// </summary>
    public string? TimeSignature { get; init; }

    public IReadOnlyList<KeyMark> Keys { get; init; } = [];

    public IReadOnlyList<TempoMark> Tempos { get; init; } = [];

    /// <summary>
    /// Which notes swing from this bar on; null: as before.
    /// </summary>
    public Swing? Swing { get; init; }

    /// <summary>
    /// The beats that are held (a fermata), by their numbers counted from 1.
    /// </summary>
    public IReadOnlyList<int> Fermatas { get; init; } = [];
}

public enum Swing
{
    None,
    Eighths,
    Sixteenths,
}

public record KeyMark
{
    /// <summary>
    /// The beat of the bar, counted from 1.
    /// </summary>
    public required int Beat { get; init; }

    public Fraction? At { get; init; }

    /// <summary>
    /// A note and an optional "m"; null: no key from here on.
    /// </summary>
    public string? Key { get; init; }
}

public record TempoMark
{
    /// <summary>
    /// The beat of the bar, counted from 1.
    /// </summary>
    public required int Beat { get; init; }

    public Fraction? At { get; init; }

    /// <summary>
    /// Beats a minute, of the note the meter counts: a quarter in 4/4, a dotted quarter in 6/8, an eighth in 2+2+3/8.
    /// </summary>
    public required double Bpm { get; init; }
}

/// <summary>
/// From one place up to another; the end of the music is the first beat of the bar after the last.
/// </summary>
public record Stretch
{
    public required ChordPlace From { get; init; }

    public required ChordPlace To { get; init; }
}

public record TempoChange : Stretch
{
    public required TempoChangeKind Kind { get; init; }
}

public enum TempoChangeKind
{
    Slowing,
    Quickening,
}

public record Silence : Stretch
{
    /// <summary>
    /// <see cref="ChordSymbolKind.NoChord"/> or <see cref="ChordSymbolKind.Stop"/>.
    /// </summary>
    public required ChordSymbolKind Kind { get; init; }
}

/// <summary>
/// A part of the song: it has a label, a name, or both.
/// </summary>
public record ArrangementSection
{
    public required ChordPlace Place { get; init; }

    public SectionLabel? Label { get; init; }

    /// <summary>
    /// Its name as its maker wrote it; shown as it is.
    /// </summary>
    public string? Name { get; init; }
}

public record ArrangementVariant
{
    public required string Id { get; init; }

    public required string Name { get; init; }

    /// <summary>
    /// What it is for, when it is told.
    /// </summary>
    public string? Why { get; init; }

    public IReadOnlyList<ArrangementFingering> Fingerings { get; init; } = [];

    public required IReadOnlyList<ArrangementChord> Chords { get; init; }
}

public record ArrangementChord
{
    public required ChordPlace Place { get; init; }

    /// <summary>
    /// The chord's name with its bass ("Am7/G").
    /// </summary>
    public required string Name { get; init; }

    /// <summary>
    /// Its degree in the key in force ("I", "V / V", "bVII"), when the key is known.
    /// </summary>
    public string? Degree { get; init; }

    /// <summary>
    /// The notes sounded, from the lowest, with their octaves ("A2", "C#4").
    /// </summary>
    public required IReadOnlyList<string> Notes { get; init; }

    /// <summary>
    /// How it is taken: a fingering's id, and the name of one of its shapes.
    /// </summary>
    public IReadOnlyDictionary<string, string> Shapes { get; init; } = new Dictionary<string, string>();

    /// <summary>
    /// The other chords it may be, when its maker is not sure.
    /// </summary>
    public IReadOnlyList<string>? Unsure { get; init; }
}

/// <summary>
/// A way to take a variant's chords on an instrument.
/// </summary>
public record ArrangementFingering
{
    public required string Id { get; init; }

    public required string Name { get; init; }

    public string? Why { get; init; }

    public required FingeringInstrument Instrument { get; init; }

    /// <summary>
    /// The open strings, from the lowest, with their octaves.
    /// </summary>
    public required IReadOnlyList<string> Tuning { get; init; }

    /// <summary>
    /// The fret the capo is on where the song begins; 0: none.
    /// </summary>
    public int Capo { get; init; }

    /// <summary>
    /// Where in the song the capo is moved, in order.
    /// </summary>
    public IReadOnlyList<CapoChange> CapoChanges { get; init; } = [];

    /// <summary>
    /// How many semitones away from the recording it sounds, when it is played in another key.
    /// </summary>
    public int Transpose { get; init; }

    /// <summary>
    /// The shapes by their names: one number a string, from the lowest, counted from the capo; -1 a string not played, 0
    /// an open one.
    /// </summary>
    public required IReadOnlyDictionary<string, IReadOnlyList<int>> Shapes { get; init; }
}

public enum FingeringInstrument
{
    Guitar,
    Ukulele,
    Bass,
    Mandolin,
    Banjo,
}

public record CapoChange
{
    public required ChordPlace Place { get; init; }

    public required int Capo { get; init; }
}

/// <summary>
/// A line of the page. One with neither chords nor content is an empty line.
/// </summary>
public record ArrangementLine
{
    /// <summary>
    /// The music that goes with the line: every chord and silence that begins there is in it.
    /// </summary>
    public Stretch? Chords { get; init; }

    public IReadOnlyList<ArrangementPiece> Content { get; init; } = [];
}

/// <summary>
/// A piece of a line, one of four: a sung word, a text, the name of a section, or what changes at a place.
/// </summary>
public record ArrangementPiece
{
    /// <summary>
    /// A sung word by its syllables.
    /// </summary>
    public IReadOnlyList<SungSyllable>? Syllables { get; init; }

    /// <summary>
    /// A text of the maker's own, with its spaces.
    /// </summary>
    public string? Text { get; init; }

    /// <summary>
    /// Of a text: where it stands among the chords, when it stands there.
    /// </summary>
    public ChordPlace? Place { get; init; }

    /// <summary>
    /// The name of a section, by its index in <see cref="Arrangement.Sections"/>, counted from 0.
    /// </summary>
    public int? Section { get; init; }

    /// <summary>
    /// What changes at this place: the key, the meter, the tempo, the swing.
    /// </summary>
    public ChordPlace? Change { get; init; }

    /// <summary>
    /// Of a text or a change: a reader can do without it.
    /// </summary>
    public bool Unimportant { get; init; }

    /// <summary>
    /// Of a word: another voice sings it along.
    /// </summary>
    public bool SecondVoice { get; init; }

    /// <summary>
    /// Of a word: it is sung, and is no word ("la-la").
    /// </summary>
    public bool Wordless { get; init; }

    /// <summary>
    /// Of a word: what else it may be, when its maker is not sure.
    /// </summary>
    public IReadOnlyList<string>? Unsure { get; init; }

    public IReadOnlyList<TextStyle> Style { get; init; } = [];
}

public enum TextStyle
{
    Bold,
    Italic,
    Underline,
}

public record SungSyllable
{
    /// <summary>
    /// The syllable as written, with the space after it where there is one.
    /// </summary>
    public required string Text { get; init; }

    public required double Start { get; init; }

    public required double End { get; init; }

    /// <summary>
    /// When it is heard to fall, seconds: its vowel, not the consonants before it.
    /// </summary>
    public required double Center { get; init; }

    /// <summary>
    /// The chords, silences and texts that go with it, in order.
    /// </summary>
    public IReadOnlyList<SyllablePlace> Places { get; init; } = [];
}

public record SyllablePlace
{
    public required ChordPlace Place { get; init; }

    public required SyllableRelation Relation { get; init; }
}

/// <summary>
/// How a chord and its syllable are heard.
/// </summary>
public enum SyllableRelation
{
    /// <summary>At one moment.</summary>
    Together,

    /// <summary>The voice came earlier and waits for its chord.</summary>
    Anticipation,

    /// <summary>The voice is a little behind the chord.</summary>
    LaidBack,

    /// <summary>The voice holds the syllable, the harmony moves.</summary>
    Held,

    /// <summary>The voice goes to another note together with the chord.</summary>
    Melisma,

    /// <summary>The syllable is already being let go.</summary>
    Release,

    /// <summary>The chord leads in to the syllable.</summary>
    LeadIn,

    /// <summary>Between words.</summary>
    Rest,

    /// <summary>The phrase is sung, the chord answers.</summary>
    After,

    /// <summary>The band by itself.</summary>
    Alone,
}
