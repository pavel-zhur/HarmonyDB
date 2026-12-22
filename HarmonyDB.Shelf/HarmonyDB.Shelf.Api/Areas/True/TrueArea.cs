using System.Threading.RateLimiting;
using HarmonyDB.Common.ServiceAuth;
using HarmonyDB.Shelf.Api.Areas.Admin;
using HarmonyDB.Shelf.Api.Areas.Auth;
using HarmonyDB.Shelf.Api.Areas.Playlists.Services;
using HarmonyDB.Shelf.Api.Areas.True.Services;
using HarmonyDB.Shelf.Api.Foundation.Areas;
using HarmonyDB.Shelf.Api.Foundation.Network;
using HarmonyDB.Shelf.Api.Foundation.Permissions;
using HarmonyDB.Shelf.Model.Admin;
using HarmonyDB.Shelf.Model.True;
using Microsoft.Extensions.DependencyInjection.Extensions;
using Microsoft.Extensions.Options;

namespace HarmonyDB.Shelf.Api.Areas.True;

/// <summary>
/// The site True: the showcase's songs in its order, with the count of their openings; the requests for songs, taken
/// from anyone, and how whoever asked is to be told. The site is always a guest here. What it shows is chosen on the
/// admin site (its scope: <see cref="AdminArea.Scope"/>).
/// </summary>
public sealed class TrueArea : IShelfArea
{
    /// <summary>
    /// Taking requests: one limit for all addresses together.
    /// </summary>
    public const string RequestsRateLimit = "true-requests";

    /// <summary>
    /// Counting openings of songs: per client address.
    /// </summary>
    public const string VisitsRateLimit = "true-visits";

    public void AddServices(IServiceCollection services, IConfiguration configuration)
    {
        LibraryServices.Add(services, configuration);
        services.AddOptions<TrueOptions>().Bind(configuration.GetSection(TrueOptions.SectionName)).ValidateOnStart();
        services.TryAddEnumerable(ServiceDescriptor.Singleton<IValidateOptions<TrueOptions>, TrueOptionsValidator>());
        services.AddScoped<TrueSongs>();
        services.AddScoped<TrueSignIns>();
        services.AddScoped<TrueRequests>();
        services.AddScoped<TrueRequestsAdmin>();

        services.AddShelfRateLimit(RequestsRateLimit, context =>
        {
            var settings = context.RequestServices.GetRequiredService<IOptionsMonitor<TrueOptions>>().CurrentValue;
            return RateLimitPartition.GetFixedWindowLimiter(
                string.Empty,
                _ => new FixedWindowRateLimiterOptions { PermitLimit = settings.RequestsPermits, Window = settings.RequestsWindow, QueueLimit = 0 });
        });
        services.AddShelfRateLimit(VisitsRateLimit, context =>
        {
            var settings = context.RequestServices.GetRequiredService<IOptionsMonitor<TrueOptions>>().CurrentValue;
            return RateLimitPartition.GetFixedWindowLimiter(
                context.Connection.RemoteIpAddress?.ToString() ?? string.Empty,
                _ => new FixedWindowRateLimiterOptions { PermitLimit = settings.VisitsPermits, Window = settings.VisitsWindow, QueueLimit = 0 });
        });
    }

    public void MapEndpoints(IEndpointRouteBuilder endpoints)
    {
        var group = endpoints.MapGroup("/api/true").WithTags("True");

        group.MapGet("/songs", (TrueSongs songs, CancellationToken cancellationToken)
            => songs.ListAsync(cancellationToken)).WithName("ListTrueSongs");

        group.MapPost("/songs/{id:guid}/visits", async (Guid id, TrueSongs songs, CancellationToken cancellationToken) =>
        {
            await songs.CountVisitAsync(id, cancellationToken);
            return TypedResults.NoContent();
        }).AllowGuests().RequireRateLimiting(VisitsRateLimit).WithName("CountTrueSongVisit");

        group.MapGet("/requests", (TrueRequests requests, CancellationToken cancellationToken)
            => requests.ListAsync(cancellationToken)).WithName("ListTrueRequests");

        group.MapPost("/requests", (HttpContext context, SendTrueRequest request, TrueRequests requests, CancellationToken cancellationToken)
                => requests.SendAsync(request, context.Connection.RemoteIpAddress?.ToString(), cancellationToken))
            .AllowGuests().RequireRateLimiting(RequestsRateLimit).WithName("SendTrueRequest");

        group.MapPost("/requests/{id:guid}/notice", async (Guid id, TrueNoticeByEmail notice, TrueRequests requests, CancellationToken cancellationToken) =>
        {
            await requests.TellByEmailAsync(id, notice, cancellationToken);
            return TypedResults.NoContent();
        }).AllowGuests().RequireRateLimiting(AuthArea.SignInRateLimit).WithName("SetTrueRequestEmail");

        group.MapPost("/requests/{id:guid}/sign-in", (Guid id, StartTrueSignIn start, TrueRequests requests, CancellationToken cancellationToken)
                => requests.StartSignInAsync(id, start, cancellationToken))
            .AllowGuests().RequireRateLimiting(AuthArea.SignInRateLimit).WithName("StartTrueSignIn");

        // Where the providers send the browser back; not called by the site.
        group.MapGet("/sign-in/callback/{provider}", async (HttpContext context, string provider, TrueSignIns signIns, CancellationToken cancellationToken)
                => TypedResults.Redirect(await signIns.CallbackAsync(provider, context.Request.Query, cancellationToken)))
            .RequireRateLimiting(AuthArea.SignInRateLimit)
            .ExcludeFromDescription();

        var admin = endpoints.MapGroup("/internal/admin/true").RequireInternalScope(AdminArea.Scope).WithTags("Admin");

        admin.MapGet("/songs", (TrueSongs songs, CancellationToken cancellationToken)
            => songs.ReadAsync(cancellationToken)).WithName("AdminListTrueSongs");

        admin.MapPut("/songs/home", async (AdminSetTrueHomeSongs home, TrueSongs songs, CancellationToken cancellationToken) =>
        {
            await songs.SetHomeAsync(home, cancellationToken);
            return TypedResults.NoContent();
        }).WithName("AdminSetTrueHomeSongs");

        admin.MapGet("/requests", (TrueRequestsAdmin requests, CancellationToken cancellationToken)
            => requests.ListAsync(cancellationToken)).WithName("AdminListTrueRequests");

        admin.MapPost("/requests", (AdminTrueRequestFields fields, TrueRequestsAdmin requests, CancellationToken cancellationToken)
            => requests.CreateAsync(fields, cancellationToken)).WithName("AdminCreateTrueRequest");

        admin.MapPut("/requests/{id:guid}", (Guid id, AdminTrueRequestFields fields, TrueRequestsAdmin requests, CancellationToken cancellationToken)
            => requests.SetAsync(id, fields, cancellationToken)).WithName("AdminSetTrueRequest");

        admin.MapDelete("/requests/{id:guid}", async (Guid id, TrueRequestsAdmin requests, CancellationToken cancellationToken) =>
        {
            await requests.RemoveAsync(id, cancellationToken);
            return TypedResults.NoContent();
        }).WithName("AdminRemoveTrueRequest");
    }
}
