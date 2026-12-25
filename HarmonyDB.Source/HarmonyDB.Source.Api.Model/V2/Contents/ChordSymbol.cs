namespace HarmonyDB.Source.Api.Model.V2.Contents;

/// <summary>
/// What is written at a chord's place: a chord, no chord (the music goes on without one), or a stop (the band stops).
/// </summary>
public record ChordSymbol
{
    public required ChordSymbolKind Kind { get; init; }

    /// <summary>
    /// The chord's name with its bass ("Am7/G"), for <see cref="ChordSymbolKind.Chord"/> only.
    /// </summary>
    public string? Name { get; init; }
}

public enum ChordSymbolKind
{
    Chord,
    NoChord,
    Stop,
}
