using System.Net.Mail;
using System.Security.Cryptography;
using HarmonyDB.Shelf.Api.Areas.Auth.Services;
using HarmonyDB.Shelf.Api.Foundation.Errors;
using HarmonyDB.Shelf.Database;
using HarmonyDB.Shelf.Database.Model;
using HarmonyDB.Shelf.Model.True;
using Microsoft.EntityFrameworkCore;

namespace HarmonyDB.Shelf.Api.Areas.True.Services;

/// <summary>
/// The requests for songs as the site True shows and takes them.
/// </summary>
public sealed class TrueRequests(ShelfDbContext db, TrueSignIns signIns, TimeProvider time)
{
    /// <summary>
    /// The way of being told that is an address the person typed, and no provider.
    /// </summary>
    public const string EmailNotice = "email";

    /// <summary>
    /// The requests the admin shows, those already made left out, by the song's name.
    /// </summary>
    public async Task<IReadOnlyList<TrueRequestRow>> ListAsync(CancellationToken cancellationToken)
    {
        var requests = await db.TrueRequests.AsNoTracking()
            .Where(x => x.Shown && x.State != TrueRequestState.Done)
            .OrderBy(x => x.Song).ThenBy(x => x.Id)
            .ToListAsync(cancellationToken);

        return requests.Select(x => new TrueRequestRow
        {
            Id = x.Id,
            Song = x.Song,
            Name = x.Name,
            Status = x.State == TrueRequestState.Working ? TrueRequestStatus.Working : TrueRequestStatus.Queued,
            CreatedAt = x.CreatedAt,
            OnHome = x.OnHome,
        }).ToList();
    }

    /// <summary>
    /// Takes a request. It is not shown until the admin says so.
    /// </summary>
    public async Task<SentTrueRequest> SendAsync(SendTrueRequest sent, string? ipAddress, CancellationToken cancellationToken)
    {
        var key = AuthTokens.NewToken();
        var request = new TrueRequest
        {
            Id = Guid.NewGuid(),
            Song = Required(sent.Song, "song"),
            Link = Optional(sent.Link, "link"),
            Name = Optional(sent.Name, "name"),
            State = TrueRequestState.Queued,
            CreatedAt = time.GetUtcNow(),
            IpAddress = ipAddress,
            KeyHash = AuthTokens.Hash(key),
        };
        db.TrueRequests.Add(request);
        await db.SaveChangesAsync(cancellationToken);

        return new() { Id = request.Id, Key = key, SignInProviders = signIns.Providers };
    }

    public async Task TellByEmailAsync(Guid id, TrueNoticeByEmail notice, CancellationToken cancellationToken)
    {
        var email = Required(notice.Email, "email");
        if (!MailAddress.TryCreate(email, out var address) || address.Address != email)
            throw ShelfException.BadRequest(TrueErrorCodes.EmailInvalid);

        var request = await FindAsync(id, notice.Key, cancellationToken);
        request.NoticeProvider = EmailNotice;
        request.NoticeSubject = null;
        request.NoticeDisplayName = null;
        request.NoticeUsername = null;
        request.NoticeEmail = email;
        request.NoticeAt = time.GetUtcNow();
        await db.SaveChangesAsync(cancellationToken);
    }

    public async Task<TrueSignInStart> StartSignInAsync(Guid id, StartTrueSignIn start, CancellationToken cancellationToken)
        => await signIns.StartAsync(await FindAsync(id, start.Key, cancellationToken), start.Provider, start.ReturnPath, cancellationToken);

    /// <summary>
    /// The request, for whoever holds its key.
    /// </summary>
    private async Task<TrueRequest> FindAsync(Guid id, string key, CancellationToken cancellationToken)
    {
        var request = await db.TrueRequests.SingleOrDefaultAsync(x => x.Id == id, cancellationToken);
        return request?.KeyHash != null && CryptographicOperations.FixedTimeEquals(request.KeyHash, AuthTokens.Hash(key))
            ? request
            : throw ShelfException.NotFound(TrueErrorCodes.NoSuchRequest);
    }

    internal static string Required(string? text, string field)
        => Optional(text, field) ?? throw ShelfException.BadRequest(TrueErrorCodes.TextMissing, new Dictionary<string, string> { ["field"] = field });

    internal static string? Optional(string? text, string field)
    {
        text = text?.Trim();
        if (string.IsNullOrEmpty(text))
            return null;

        // PostgreSQL keeps no zero character in a text
        text = text.Replace("\0", string.Empty);
        return text.Length <= TrueRequest.MaxText
            ? text
            : throw ShelfException.BadRequest(TrueErrorCodes.TextTooLong, new Dictionary<string, string> { ["field"] = field, ["max"] = $"{TrueRequest.MaxText}" });
    }
}
