using System.Net;
using System.Net.Http.Json;
using HarmonyDB.Common.ServiceAuth;
using HarmonyDB.Shelf.Api.Areas.Auth.Services.Providers;
using HarmonyDB.Shelf.Database.Model;
using HarmonyDB.Shelf.Model;
using HarmonyDB.Shelf.Model.Admin;
using HarmonyDB.Shelf.Model.Auth;
using HarmonyDB.Shelf.Model.True;
using HarmonyDB.Shelf.Tests.Auth;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.AspNetCore.TestHost;
using Microsoft.AspNetCore.WebUtilities;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.DependencyInjection.Extensions;

namespace HarmonyDB.Shelf.Tests.True;

/// <summary>
/// The site True: its songs and their order, the requests from the sending to the showing, how a person says how to be
/// told, and the limits.
/// </summary>
public sealed class TrueTests(ShelfDatabaseFixture database) : IClassFixture<ShelfDatabaseFixture>
{
    private const string AdminKey = "the-admin-sites-key-of-the-tests-0123456789";

    private static readonly Dictionary<string, string?> Settings = new()
    {
        ["InternalClients:1:Name"] = "admin",
        ["InternalClients:1:Key"] = AdminKey,
        ["InternalClients:1:Scopes:0"] = "shelf.admin",
        ["True:Origin"] = "https://true.example",
    };

    [DatabaseFact]
    public async Task ARequestIsShownOnlyWhenTheAdminSaysSoAndItsPrivatePartsNever()
    {
        await using var api = new AuthApiFactory(database.ConnectionString, "Development", Settings);
        var guest = api.NewBrowser();
        var admin = api.CreateClient();

        var sent = await SendAsync(guest, new() { Song = "  The Song  ", Link = "anything at all", Name = "Ann" });
        Assert.DoesNotContain(await guest.GetAsync<List<TrueRequestRow>>("/api/true/requests"), x => x.Id == sent.Id);

        var kept = Assert.Single(await AdminGetAsync<List<AdminTrueRequest>>(admin, "requests"), x => x.Id == sent.Id);
        Assert.Equal("The Song", kept.Fields.Song);
        Assert.Equal(AdminTrueRequestState.Queued, kept.Fields.State);
        Assert.False(kept.Fields.Shown);
        Assert.Null(kept.Notice);

        await AdminSetAsync(admin, sent.Id, kept.Fields with { Shown = true, OnHome = true, Comment = "a private comment", State = AdminTrueRequestState.Working });
        var response = await guest.SendAsync(HttpMethod.Get, "/api/true/requests");
        var text = await response.Content.ReadAsStringAsync();
        Assert.DoesNotContain("private", text);
        Assert.DoesNotContain("anything at all", text);
        var shown = Assert.Single(await guest.GetAsync<List<TrueRequestRow>>("/api/true/requests"), x => x.Id == sent.Id);
        Assert.Equal(("The Song", "Ann", TrueRequestStatus.Working, true), (shown.Song, shown.Name, shown.Status, shown.OnHome));

        // a song that is made is no longer asked for
        await AdminSetAsync(admin, sent.Id, kept.Fields with { Shown = true, State = AdminTrueRequestState.Done });
        Assert.DoesNotContain(await guest.GetAsync<List<TrueRequestRow>>("/api/true/requests"), x => x.Id == sent.Id);
    }

    [DatabaseFact]
    public async Task TheAdminEntersAndRemovesRequests()
    {
        await using var api = new AuthApiFactory(database.ConnectionString, "Development", Settings);
        var admin = api.CreateClient();
        var response = await AdminAsync(admin, HttpMethod.Post, "requests",
            new AdminTrueRequestFields { Song = "Entered", Comment = "whence", State = AdminTrueRequestState.Queued, Shown = true, OnHome = false });
        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        var entered = (await response.Content.ReadFromJsonAsync<AdminTrueRequest>(Browser.Json))!;
        Assert.Null(entered.IpAddress);
        Assert.Contains(await api.NewBrowser().GetAsync<List<TrueRequestRow>>("/api/true/requests"), x => x.Id == entered.Id);

        // one the admin entered has no key, so no guest says anything of it
        await Browser.AssertError(
            await api.NewBrowser().SendAsync(HttpMethod.Post, $"/api/true/requests/{entered.Id}/notice", new TrueNoticeByEmail { Key = "", Email = "a@b.example" }),
            HttpStatusCode.NotFound, TrueErrorCodes.NoSuchRequest);

        Assert.Equal(HttpStatusCode.NoContent, (await AdminAsync(admin, HttpMethod.Delete, $"requests/{entered.Id}")).StatusCode);
        Assert.Equal(HttpStatusCode.NotFound, (await AdminAsync(admin, HttpMethod.Delete, $"requests/{entered.Id}")).StatusCode);
    }

    [DatabaseFact]
    public async Task TextsAreRequiredAndLimited()
    {
        await using var api = new AuthApiFactory(database.ConnectionString, "Development", Settings);
        var guest = api.NewBrowser();
        await Browser.AssertError(await guest.SendAsync(HttpMethod.Post, "/api/true/requests", new SendTrueRequest { Song = "  " }), HttpStatusCode.BadRequest, TrueErrorCodes.TextMissing);
        await Browser.AssertError(await guest.SendAsync(HttpMethod.Post, "/api/true/requests", new SendTrueRequest { Song = "x", Link = new('x', 1001) }), HttpStatusCode.BadRequest, TrueErrorCodes.TextTooLong);
        await SendAsync(guest, new() { Song = new('x', 1000) });
    }

    [DatabaseFact]
    public async Task RequestsAreLimitedFromAllAddressesTogether()
    {
        await using var api = new AuthApiFactory(database.ConnectionString, "Development", new Dictionary<string, string?>(Settings) { ["True:RequestsPermits"] = "2" });
        await SendAsync(api.NewBrowser(), new() { Song = "one" });
        await SendAsync(api.NewBrowser(), new() { Song = "two" });
        await Browser.AssertError(await api.NewBrowser().SendAsync(HttpMethod.Post, "/api/true/requests", new SendTrueRequest { Song = "three" }), HttpStatusCode.TooManyRequests, ErrorCodes.TooManyRequests);
    }

    [DatabaseFact]
    public async Task WhoeverHoldsTheKeyLeavesAnEmail()
    {
        await using var api = new AuthApiFactory(database.ConnectionString, "Development", Settings);
        var guest = api.NewBrowser();
        var sent = await SendAsync(guest, new() { Song = "By mail" });
        var path = $"/api/true/requests/{sent.Id}/notice";

        await Browser.AssertError(await guest.SendAsync(HttpMethod.Post, path, new TrueNoticeByEmail { Key = "another", Email = "a@b.example" }), HttpStatusCode.NotFound, TrueErrorCodes.NoSuchRequest);
        await Browser.AssertError(await guest.SendAsync(HttpMethod.Post, path, new TrueNoticeByEmail { Key = sent.Key, Email = "not one" }), HttpStatusCode.BadRequest, TrueErrorCodes.EmailInvalid);
        Assert.Equal(HttpStatusCode.NoContent, (await guest.SendAsync(HttpMethod.Post, path, new TrueNoticeByEmail { Key = sent.Key, Email = "a@b.example" })).StatusCode);

        var notice = Assert.Single(await AdminGetAsync<List<AdminTrueRequest>>(api.CreateClient(), "requests"), x => x.Id == sent.Id).Notice!;
        Assert.Equal(("email", "a@b.example"), (notice.Provider, notice.Email));
    }

    [DatabaseFact]
    public async Task ASignInIsWrittenIntoTheRequestAndMakesNoAccount()
    {
        await using var plain = new AuthApiFactory(database.ConnectionString, "Development", Settings);
        await using var api = plain.WithWebHostBuilder(builder => builder.ConfigureTestServices(services =>
        {
            services.RemoveAll<ISignInProvider>();
            services.AddScoped<ISignInProvider, FakeGoogle>();
        }));
        var guest = new Browser(api.CreateClient(new WebApplicationFactoryClientOptions { HandleCookies = false, AllowAutoRedirect = false }));
        await using var db = database.CreateContext();
        var accounts = await db.Accounts.CountAsync();

        var sent = await SendAsync(guest, new() { Song = "By sign-in" });
        Assert.Equal(["google"], sent.SignInProviders);
        var path = $"/api/true/requests/{sent.Id}/sign-in";
        await Browser.AssertError(await guest.SendAsync(HttpMethod.Post, path, new StartTrueSignIn { Key = sent.Key, Provider = "telegram", ReturnPath = "/en/requests" }), HttpStatusCode.NotFound, AuthErrorCodes.UnknownProvider);
        await Browser.AssertError(await guest.SendAsync(HttpMethod.Post, path, new StartTrueSignIn { Key = sent.Key, Provider = "google", ReturnPath = "//evil.example" }), HttpStatusCode.BadRequest, AuthErrorCodes.ReturnPathInvalid);

        async Task<string> StartAsync()
        {
            var started = await guest.SendAsync(HttpMethod.Post, path, new StartTrueSignIn { Key = sent.Key, Provider = "google", ReturnPath = "/en/requests" });
            Assert.Equal(HttpStatusCode.OK, started.StatusCode);
            var query = QueryHelpers.ParseQuery(new Uri((await started.Content.ReadFromJsonAsync<TrueSignInStart>(Browser.Json))!.RedirectUrl).Query);
            Assert.Equal("https://true.example/api/true/sign-in/callback/google", query["redirect_uri"]);
            return query["state"]!;
        }

        // the person refuses, then agrees; an answer counts once
        var refused = await guest.SendAsync(HttpMethod.Get, $"/api/true/sign-in/callback/google?state={await StartAsync()}&error=access_denied");
        Assert.Equal($"/en/requests?notice={AuthErrorCodes.ProviderRefused}", refused.Headers.Location!.OriginalString);
        var answer = $"/api/true/sign-in/callback/google?state={await StartAsync()}&code=good";
        Assert.Equal("/en/requests?notice=ok", (await guest.SendAsync(HttpMethod.Get, answer)).Headers.Location!.OriginalString);
        Assert.Equal($"/?notice={AuthErrorCodes.FlowInvalid}", (await guest.SendAsync(HttpMethod.Get, answer)).Headers.Location!.OriginalString);

        var kept = await db.TrueRequests.SingleAsync(x => x.Id == sent.Id);
        Assert.Equal(("google", "subject-1", "Ann", "ann@mail.example"), (kept.NoticeProvider, kept.NoticeSubject, kept.NoticeDisplayName, kept.NoticeEmail));
        Assert.Equal(accounts, await db.Accounts.CountAsync());
        Assert.Empty(guest.Cookies.Keys.Where(x => x.Contains("session")));
    }

    [DatabaseFact]
    public async Task SongsGoByTheirOpeningsAndTheHomePagesAreChosen()
    {
        var playlist = new Playlist { Id = Guid.NewGuid(), Title = "Showcase", Access = PlaylistAccess.Public, CreatedAt = DateTimeOffset.UtcNow, UpdatedAt = DateTimeOffset.UtcNow, Owner = new() { Id = Guid.NewGuid(), DisplayName = "Owner", CreatedAt = DateTimeOffset.UtcNow } };
        var songs = new[] { ("Older", "en", 2), ("Newer", (string?)"ru", 1), ("Silent", null, 3) }.Select(x => new PlaylistSong
        {
            Id = Guid.NewGuid(),
            PlaylistId = playlist.Id,
            Title = x.Item1,
            Artists = ["Someone"],
            AddedAt = DateTimeOffset.UtcNow.AddDays(-x.Item3),
            Items =
            [
                new()
                {
                    Id = Guid.NewGuid(),
                    AddedAt = DateTimeOffset.UtcNow,
                    Chords = new() { Id = Guid.NewGuid(), SourceId = $"true-{x.Item1}", Language = x.Item2, MadeBy = "maker-1", CreatedAt = DateTimeOffset.UtcNow },
                },
            ],
        }).ToList();
        await using (var db = database.CreateContext())
        {
            db.Playlists.Add(playlist);
            db.PlaylistSongs.AddRange(songs);
            await db.SaveChangesAsync();
        }

        await using var api = new AuthApiFactory(database.ConnectionString, "Development", new Dictionary<string, string?>(Settings)
        {
            ["App:ShowcasePlaylistId"] = playlist.Id.ToString(),
            ["True:VisitsPermits"] = "3",
        });
        var guest = api.NewBrowser();
        var admin = api.CreateClient();

        // none opened yet: the newest first
        var listed = await guest.GetAsync<List<TrueSongRow>>("/api/true/songs");
        Assert.Equal(["Newer", "Older", "Silent"], listed.Select(x => x.Title));
        Assert.Equal(["ru", "en", null], listed.Select(x => x.Language));
        Assert.Equal(["true-Newer", "true-Older", "true-Silent"], listed.Select(x => x.ChordsId));

        await Browser.AssertError(await guest.SendAsync(HttpMethod.Post, $"/api/true/songs/{Guid.NewGuid()}/visits"), HttpStatusCode.NotFound, TrueErrorCodes.NoSuchSong);
        for (var i = 0; i < 2; i++)
            Assert.Equal(HttpStatusCode.NoContent, (await guest.SendAsync(HttpMethod.Post, $"/api/true/songs/{songs[2].Id}/visits")).StatusCode);
        Assert.Equal(HttpStatusCode.TooManyRequests, (await guest.SendAsync(HttpMethod.Post, $"/api/true/songs/{songs[0].Id}/visits")).StatusCode);

        Assert.Equal(HttpStatusCode.NoContent, (await AdminAsync(admin, HttpMethod.Put, "songs/home", new AdminSetTrueHomeSongs { SongIds = [songs[0].Id, songs[2].Id] })).StatusCode);
        Assert.Equal(HttpStatusCode.NoContent, (await AdminAsync(admin, HttpMethod.Put, "songs/home", new AdminSetTrueHomeSongs { SongIds = [songs[1].Id, songs[2].Id] })).StatusCode);
        Assert.Equal(HttpStatusCode.NotFound, (await AdminAsync(admin, HttpMethod.Put, "songs/home", new AdminSetTrueHomeSongs { SongIds = [Guid.NewGuid()] })).StatusCode);

        listed = await guest.GetAsync<List<TrueSongRow>>("/api/true/songs");
        Assert.Equal(["Silent", "Newer", "Older"], listed.Select(x => x.Title));
        Assert.Equal([true, true, false], listed.Select(x => x.OnHome));
        var first = (await AdminGetAsync<List<AdminTrueSong>>(admin, "songs"))[0];
        Assert.Equal((2, "maker-1"), (first.Visits, first.MadeBy));
    }

    [Fact]
    public async Task WithoutAShowcaseThereAreNoSongsAndTheAdminsPartIsTheAdminsAlone()
    {
        await using var api = new AuthApiFactory(null, "Production", Settings);
        Assert.Empty(await api.NewBrowser().GetAsync<List<TrueSongRow>>("/api/true/songs"));
        Assert.Equal(HttpStatusCode.Unauthorized, (await api.CreateClient().GetAsync("/internal/admin/true/requests")).StatusCode);
    }

    private static async Task<SentTrueRequest> SendAsync(Browser guest, SendTrueRequest request)
    {
        var response = await guest.SendAsync(HttpMethod.Post, "/api/true/requests", request);
        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        return (await response.Content.ReadFromJsonAsync<SentTrueRequest>(Browser.Json))!;
    }

    private static async Task<HttpResponseMessage> AdminAsync(HttpClient client, HttpMethod method, string path, object? body = null)
    {
        var request = new HttpRequestMessage(method, "/internal/admin/true/" + path);
        request.Headers.Add(InternalKeyDefaults.HeaderName, AdminKey);
        if (body != null)
            request.Content = JsonContent.Create(body, options: Browser.Json);
        return await client.SendAsync(request);
    }

    private static async Task<T> AdminGetAsync<T>(HttpClient client, string path)
    {
        var response = await AdminAsync(client, HttpMethod.Get, path);
        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        return (await response.Content.ReadFromJsonAsync<T>(Browser.Json))!;
    }

    private static async Task AdminSetAsync(HttpClient client, Guid id, AdminTrueRequestFields fields)
        => Assert.Equal(HttpStatusCode.OK, (await AdminAsync(client, HttpMethod.Put, $"requests/{id}", fields)).StatusCode);

    /// <summary>
    /// Stands for Google: any code proves the same person.
    /// </summary>
    private sealed class FakeGoogle : ISignInProvider
    {
        public string Name => "google";

        public bool IsEnabled => true;

        public bool SendsAway => true;

        public Task<string> GetAuthorizationUrlAsync(SignInAttempt attempt, CancellationToken cancellationToken)
            => Task.FromResult(QueryHelpers.AddQueryString("https://google.example/authorize", new Dictionary<string, string?>
            {
                ["state"] = attempt.State,
                ["redirect_uri"] = attempt.RedirectUri,
            }));

        public Task<SignInIdentity> CompleteAsync(SignInAttempt attempt, IReadOnlyDictionary<string, string> answer, CancellationToken cancellationToken)
            => answer.ContainsKey("error")
                ? throw SignInProviderException.Refused("google: refused")
                : Task.FromResult(new SignInIdentity("subject-1", "Ann") { Email = "ann@mail.example" });
    }
}
