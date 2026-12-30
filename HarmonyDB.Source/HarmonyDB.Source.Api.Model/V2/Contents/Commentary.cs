namespace HarmonyDB.Source.Api.Model.V2.Contents;

/// <summary>
/// What is told about a song and its analysis to those who read it: the harmony, the form, how it was worked out, what
/// is unsure. The same in each language it is written in.
/// </summary>
public record Commentary
{
    public required IReadOnlyList<CommentaryText> Texts { get; init; }
}

public record CommentaryText
{
    /// <summary>
    /// The language it is written in: a BCP 47 language tag ("en", "ru").
    /// </summary>
    public required string Language { get; init; }

    /// <summary>
    /// Markdown (GitHub's, with tables). Three blocks of code in it are drawings:
    /// <c>fingering</c> — guitar fingerings, one a line: a chord's name and its frets from the lowest string to the
    /// highest ("Em7 022030"; <c>x</c>: not played; parted by dashes where a fret is over 9);
    /// <c>score</c> — bars of the item's own <see cref="Score"/>: a line "bars 9-12", and "part Guitar" when not all
    /// the parts are wanted, a line for each that is;
    /// <c>musicxml</c> — other music, whole.
    /// </summary>
    public required string Markdown { get; init; }
}
