using HarmonyDB.Shelf.Api.Foundation.Errors;
using HarmonyDB.Shelf.Database;
using HarmonyDB.Shelf.Database.Model;
using HarmonyDB.Shelf.Model.Admin;
using HarmonyDB.Shelf.Model.True;
using Microsoft.EntityFrameworkCore;

namespace HarmonyDB.Shelf.Api.Areas.True.Services;

/// <summary>
/// The requests of the site True for the admin site: all of them, whole; entering, changing and removing one.
/// </summary>
public sealed class TrueRequestsAdmin(ShelfDbContext db, TimeProvider time)
{
    /// <summary>
    /// The newest first.
    /// </summary>
    public async Task<IReadOnlyList<AdminTrueRequest>> ListAsync(CancellationToken cancellationToken)
        => (await db.TrueRequests.AsNoTracking().OrderByDescending(x => x.CreatedAt).ThenBy(x => x.Id).ToListAsync(cancellationToken))
            .Select(ToModel).ToList();

    public async Task<AdminTrueRequest> CreateAsync(AdminTrueRequestFields fields, CancellationToken cancellationToken)
    {
        var request = new TrueRequest { Id = Guid.NewGuid(), Song = string.Empty, CreatedAt = time.GetUtcNow() };
        Set(request, fields);
        db.TrueRequests.Add(request);
        await db.SaveChangesAsync(cancellationToken);
        return ToModel(request);
    }

    public async Task<AdminTrueRequest> SetAsync(Guid id, AdminTrueRequestFields fields, CancellationToken cancellationToken)
    {
        var request = await db.TrueRequests.SingleOrDefaultAsync(x => x.Id == id, cancellationToken) ?? throw ShelfException.NotFound(TrueErrorCodes.NoSuchRequest);
        Set(request, fields);
        await db.SaveChangesAsync(cancellationToken);
        return ToModel(request);
    }

    public async Task RemoveAsync(Guid id, CancellationToken cancellationToken)
    {
        if (await db.TrueRequests.Where(x => x.Id == id).ExecuteDeleteAsync(cancellationToken) == 0)
            throw ShelfException.NotFound(TrueErrorCodes.NoSuchRequest);
    }

    private static void Set(TrueRequest request, AdminTrueRequestFields fields)
    {
        request.Song = TrueRequests.Required(fields.Song, "song");
        request.Link = TrueRequests.Optional(fields.Link, "link");
        request.Name = TrueRequests.Optional(fields.Name, "name");
        request.Comment = TrueRequests.Optional(fields.Comment, "comment");
        request.State = Enum.Parse<TrueRequestState>(fields.State.ToString());
        request.Shown = fields.Shown;
        request.OnHome = fields.OnHome;
    }

    private static AdminTrueRequest ToModel(TrueRequest request) => new()
    {
        Id = request.Id,
        Fields = new()
        {
            Song = request.Song,
            Link = request.Link,
            Name = request.Name,
            Comment = request.Comment,
            State = Enum.Parse<AdminTrueRequestState>(request.State.ToString()),
            Shown = request.Shown,
            OnHome = request.OnHome,
        },
        CreatedAt = request.CreatedAt,
        IpAddress = request.IpAddress,
        Notice = request.NoticeProvider == null
            ? null
            : new()
            {
                Provider = request.NoticeProvider,
                Subject = request.NoticeSubject,
                DisplayName = request.NoticeDisplayName,
                Username = request.NoticeUsername,
                Email = request.NoticeEmail,
                At = request.NoticeAt!.Value,
            },
    };
}
