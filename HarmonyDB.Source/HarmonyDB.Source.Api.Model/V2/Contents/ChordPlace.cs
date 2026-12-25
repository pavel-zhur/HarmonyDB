namespace HarmonyDB.Source.Api.Model.V2.Contents;

/// <summary>
/// A place in the music.
/// </summary>
public record ChordPlace
{
    /// <summary>
    /// The bar, by its index in <see cref="Arrangement.Bars"/>, counted from 0.
    /// </summary>
    public required int Bar { get; init; }

    /// <summary>
    /// The beat of the bar, counted from 1.
    /// </summary>
    public required int Beat { get; init; }

    /// <summary>
    /// How far into the beat, an exact fraction ("1/2" the "and", "1/3" and "2/3" a triplet); null on the beat.
    /// </summary>
    public Fraction? At { get; init; }
}

public record Fraction
{
    public required int Numerator { get; init; }

    public required int Denominator { get; init; }
}
