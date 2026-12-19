namespace OneShelf.Illustrations.Api.Model;

public static class IllustrationsApiUrls
{
    public const string All = nameof(All);

    [Obsolete]
    public const string GetImage = nameof(GetImage);

    /// <summary>
    /// The copies of the illustrations, open to anyone: {Images}/{illustration id}/{size}.
    /// </summary>
    public const string Images = "images";

    // the new shelf's, to internal clients
    public const string ShelfPresets = nameof(ShelfPresets);
    public const string ShelfRead = nameof(ShelfRead);
    public const string ShelfGenerate = nameof(ShelfGenerate);
    public const string ShelfAliases = nameof(ShelfAliases);
    public const string ShelfCovers = nameof(ShelfCovers);
}