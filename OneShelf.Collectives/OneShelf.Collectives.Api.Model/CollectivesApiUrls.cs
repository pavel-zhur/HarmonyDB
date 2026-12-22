namespace OneShelf.Collectives.Api.Model;

public static class CollectivesApiUrls
{
    // the own chords by their authors' names, and every one for their source, to internal clients
    public const string Items = nameof(Items);
    public const string OwnList = nameof(OwnList);
    public const string OwnGet = nameof(OwnGet);
    public const string OwnInsert = nameof(OwnInsert);
    public const string OwnUpdate = nameof(OwnUpdate);
    public const string OwnDelete = nameof(OwnDelete);
    public const string OwnRemovePrivate = nameof(OwnRemovePrivate);
}