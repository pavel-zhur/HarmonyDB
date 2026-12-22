using HarmonyDB.Shelf.Api.Areas.Auth.Services;
using HarmonyDB.Shelf.Api.Areas.Auth.Services.Providers;
using HarmonyDB.Shelf.Api.Foundation.Errors;
using HarmonyDB.Shelf.Api.Foundation.SignIn;
using HarmonyDB.Shelf.Database;
using HarmonyDB.Shelf.Database.Model;
using HarmonyDB.Shelf.Model;
using HarmonyDB.Shelf.Model.Auth;
using HarmonyDB.Shelf.Model.True;
using Microsoft.AspNetCore.WebUtilities;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Options;

namespace HarmonyDB.Shelf.Api.Areas.True.Services;

/// <summary>
/// Signing in from a request, only to say who is to be told when the song is made: the providers are the shelf's, but
/// no account and no session come of it — what the provider says of the person is written into the request.
/// </summary>
public sealed class TrueSignIns(
    ShelfDbContext db,
    IEnumerable<ISignInProvider> providers,
    IOptionsMonitor<TrueOptions> options,
    TimeProvider time,
    ILogger<TrueSignIns> logger)
{
    private static readonly string[] Offered = [SignInProviders.Telegram, SignInProviders.Google];

    /// <summary>
    /// The providers a person may sign in with from a request now.
    /// </summary>
    public IReadOnlyList<string> Providers
        => options.CurrentValue.Origin == null ? [] : Offered.Where(x => providers.Any(p => p.Name == x && p.IsEnabled)).ToList();

    public async Task<TrueSignInStart> StartAsync(TrueRequest request, string providerName, string returnPath, CancellationToken cancellationToken)
    {
        if (!Providers.Contains(providerName))
            throw ShelfException.NotFound(AuthErrorCodes.UnknownProvider);
        if (!SignInFlowService.IsAppPath(returnPath))
            throw ShelfException.BadRequest(AuthErrorCodes.ReturnPathInvalid);

        var now = time.GetUtcNow();
        var signIn = new TrueSignIn
        {
            State = AuthTokens.NewToken(),
            RequestId = request.Id,
            Provider = providerName,
            CodeVerifier = AuthTokens.NewToken(),
            Nonce = AuthTokens.NewToken(),
            ReturnPath = returnPath,
            ExpiresAt = now + options.CurrentValue.SignInLifetime,
        };
        var redirectUrl = await providers.Single(x => x.Name == providerName).GetAuthorizationUrlAsync(AttemptOf(signIn), cancellationToken);

        // Those past their time are not kept.
        await db.TrueSignIns.Where(x => x.ExpiresAt <= now).ExecuteDeleteAsync(cancellationToken);
        db.TrueSignIns.Add(signIn);
        await db.SaveChangesAsync(cancellationToken);
        return new() { RedirectUrl = redirectUrl };
    }

    /// <summary>
    /// The provider's answer: where on the site to send the browser on, the outcome in the query's <c>notice</c>.
    /// </summary>
    public async Task<string> CallbackAsync(string providerName, IQueryCollection query, CancellationToken cancellationToken)
    {
        var state = query["state"].ToString();
        var now = time.GetUtcNow();
        var signIn = await db.TrueSignIns.AsNoTracking()
            .SingleOrDefaultAsync(x => x.State == state && x.Provider == providerName && x.ExpiresAt > now, cancellationToken);

        // An answer is taken once: of two that come together, one removes the row.
        if (signIn == null || await db.TrueSignIns.Where(x => x.State == state).ExecuteDeleteAsync(cancellationToken) == 0)
            return Returned("/", AuthErrorCodes.FlowInvalid);

        try
        {
            var provider = providers.Single(x => x.Name == signIn.Provider);
            var identity = await provider.CompleteAsync(AttemptOf(signIn), query.ToDictionary(x => x.Key, x => x.Value.ToString()), cancellationToken);
            var request = await db.TrueRequests.SingleAsync(x => x.Id == signIn.RequestId, cancellationToken);
            request.NoticeProvider = signIn.Provider;
            request.NoticeSubject = identity.Subject;
            request.NoticeDisplayName = identity.DisplayName;
            request.NoticeUsername = identity.Username;
            request.NoticeEmail = identity.Email;
            request.NoticeAt = now;
            await db.SaveChangesAsync(cancellationToken);
            return Returned(signIn.ReturnPath, "ok");
        }
        catch (SignInProviderException exception)
        {
            logger.LogWarning("A sign-in from a request by {Provider} failed: {Reason}", signIn.Provider, exception.Reason);
            return Returned(signIn.ReturnPath, exception.Code);
        }
        catch (Exception exception) when (exception is not OperationCanceledException)
        {
            // The browser goes back to the site in any case, never to an error page of the API.
            logger.LogError(exception, "A sign-in from a request by {Provider} broke.", signIn.Provider);
            return Returned(signIn.ReturnPath, ErrorCodes.InternalError);
        }
    }

    private SignInAttempt AttemptOf(TrueSignIn signIn)
        => new(signIn.State, signIn.CodeVerifier, signIn.Nonce, $"{options.CurrentValue.Origin}/api/true/sign-in/callback/{signIn.Provider}");

    private static string Returned(string path, string outcome) => QueryHelpers.AddQueryString(path, "notice", outcome);
}
