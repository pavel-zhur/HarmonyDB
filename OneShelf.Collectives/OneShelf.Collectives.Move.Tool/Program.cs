using System.Globalization;
using HarmonyDB.Shelf.Database;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using OneShelf.Collectives.Database;
using OneShelf.Collectives.Database.Models;
using OneShelf.Common.Database;

// The one-off move of the own chords written in the old shelf (Collectives, authored by a Telegram user) into the own
// chords authored by a name (AuthoredCollectives), in one transaction:
// - each moves with its id and every version as it is kept, so with its latest code: its id and its addresses stay;
// - its author becomes the name the shelf knows the person by (account: and the id of the account that has the
//   Telegram user's sign-in);
// - deleted ones do not move: they stay where they are, with the table;
// - one whose Telegram user has no account in the shelf stops the move, with nothing changed; so does one whose id is
//   taken among the authored ones;
// - the moved rows leave the old table. Run again, it finds nothing to move.
// Modes:
//   dry-run (default)  everything is done in a transaction that is rolled back; the report says what would be done
//   run                the same, kept
// Settings: ConnectionStrings:Collectives (the store's database, as the store's role), ConnectionStrings:Shelf.
var mode = args.FirstOrDefault() ?? "dry-run";
if (args.Length > 1 || mode is not ("dry-run" or "run"))
{
    Console.Error.WriteLine("Usage: OneShelf.Collectives.Move.Tool [dry-run | run]");
    return 2;
}

var configuration = new ConfigurationBuilder()
    .AddJsonFile("appsettings.json", optional: true)
    .AddEnvironmentVariables()
    .Build();

await using var store = ActivatorUtilities.CreateInstance<CollectivesDatabase>(
    new ServiceCollection().BuildServiceProvider(),
    new DbContextOptionsBuilder<CollectivesDatabase>()
        .UseDatabase(DatabaseProvider.PostgreSql, Required("ConnectionStrings:Collectives"), CollectivesDatabase.PostgreSqlMigrationsAssembly)
        .Options);
await using var shelf = new ShelfDbContext(new DbContextOptionsBuilder<ShelfDbContext>().UseShelfDatabase(Required("ConnectionStrings:Shelf")).Options);

await using var transaction = await store.Database.BeginTransactionAsync();
// nothing else writes the own chords while they move
await store.Database.ExecuteSqlRawAsync("""LOCK TABLE "Collectives", "AuthoredCollectives" IN EXCLUSIVE MODE""");

Console.WriteLine("Before:");
await ReportAsync();

var moving = await store.Collectives.AsNoTracking()
    .Where(x => x.LatestVisibility != CollectiveVisibility.Deleted)
    .OrderBy(x => x.CreatedByUserId).ThenBy(x => x.Id)
    .Select(x => new { x.Id, x.CreatedByUserId })
    .ToListAsync();
var ids = moving.Select(x => x.Id).ToList();

var telegramUsers = moving.Select(x => Telegram(x.CreatedByUserId)).Distinct().ToList();
var accounts = await shelf.AccountLogins.AsNoTracking()
    .Where(x => x.Provider == "telegram" && telegramUsers.Contains(x.Subject))
    .ToDictionaryAsync(x => x.Subject, x => x.AccountId);

var withoutAccount = moving.Where(x => !accounts.ContainsKey(Telegram(x.CreatedByUserId))).ToList();
if (withoutAccount.Count > 0)
{
    Console.WriteLine($"Stopped, nothing changed: the Telegram users of {withoutAccount.Count} own chords have no account in the shelf.");
    foreach (var x in withoutAccount)
        Console.WriteLine($"  {x.Id}  Telegram user {x.CreatedByUserId}");
    return 1;
}

var taken = await store.AuthoredCollectives.AsNoTracking().Where(x => ids.Contains(x.Id)).Select(x => x.Id).ToListAsync();
if (taken.Count > 0)
{
    Console.WriteLine($"Stopped, nothing changed: the ids of {taken.Count} own chords are taken among the authored ones.");
    foreach (var id in taken)
        Console.WriteLine($"  {id}");
    return 1;
}

Console.WriteLine($"Moving {moving.Count}:");
foreach (var group in moving.GroupBy(x => x.CreatedByUserId))
    Console.WriteLine($"  Telegram user {group.Key} -> {AccountSubjects.Of(accounts[Telegram(group.Key)])}: {group.Count()}");

foreach (var x in moving)
{
    var author = AccountSubjects.Of(accounts[Telegram(x.CreatedByUserId)]);
    // the versions as they are kept, not read and written anew
    await store.Database.ExecuteSqlInterpolatedAsync($"""
        INSERT INTO "AuthoredCollectives" ("Id", "Author", "Versions", "LatestVisibility")
        SELECT "Id", {author}, "Versions", "LatestVisibility" FROM "Collectives" WHERE "Id" = {x.Id}
        """);
}

var same = await store.Database.SqlQuery<int>($"""
    SELECT count(*)::int AS "Value" FROM "AuthoredCollectives" a JOIN "Collectives" c ON c."Id" = a."Id"
    WHERE a."Versions" = c."Versions" AND a."LatestVisibility" = c."LatestVisibility"
    """).SingleAsync();
if (same != moving.Count)
    throw new InvalidOperationException($"{same} of the {moving.Count} moved own chords are as they were.");

await store.Collectives.Where(x => ids.Contains(x.Id)).ExecuteDeleteAsync();

Console.WriteLine("After:");
await ReportAsync();

if (mode == "run")
{
    await transaction.CommitAsync();
    Console.WriteLine("Kept.");
}
else
{
    await transaction.RollbackAsync();
    Console.WriteLine("Rolled back (dry-run).");
}

return 0;

async Task ReportAsync()
{
    var old = await store.Collectives.GroupBy(x => x.LatestVisibility == CollectiveVisibility.Deleted).Select(x => new { Deleted = x.Key, Count = x.Count() }).ToListAsync();
    var authored = await store.AuthoredCollectives.GroupBy(x => x.LatestVisibility == CollectiveVisibility.Deleted).Select(x => new { Deleted = x.Key, Count = x.Count() }).ToListAsync();
    Console.WriteLine($"  Collectives:         {old.Sum(x => x.Count)} ({old.SingleOrDefault(x => x.Deleted)?.Count ?? 0} deleted)");
    Console.WriteLine($"  AuthoredCollectives: {authored.Sum(x => x.Count)} ({authored.SingleOrDefault(x => x.Deleted)?.Count ?? 0} deleted)");
}

static string Telegram(long userId) => userId.ToString(CultureInfo.InvariantCulture);

string Required(string key) => configuration[key] is { Length: > 0 } value ? value : throw new InvalidOperationException($"{key} is not set.");
