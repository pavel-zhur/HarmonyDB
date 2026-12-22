using Microsoft.EntityFrameworkCore;

namespace HarmonyDB.Shelf.Database;

/// <summary>
/// The names a person is known by to the sources (the source contract's subjects): opaque to them, compared as strings.
/// The first is the person's name now: <c>account:</c> and the account's id. Then the accounts once merged into it.
/// </summary>
public static class AccountSubjects
{
    public static string Of(Guid accountId) => $"account:{accountId:D}";

    public static async Task<IReadOnlyList<string>> LoadAsync(ShelfDbContext db, Guid accountId, CancellationToken cancellationToken)
    {
        var merged = await db.AccountMerges.AsNoTracking().Where(x => x.IntoId == accountId)
            .OrderBy(x => x.MergedAt).Select(x => x.MergedId).ToListAsync(cancellationToken);

        return merged.Select(Of).Prepend(Of(accountId)).Distinct(StringComparer.Ordinal).ToList();
    }
}