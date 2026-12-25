using System.Net;
using System.Net.Http.Json;
using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using HarmonyDB.Analyses.Api;
using HarmonyDB.Analyses.Api.Models;
using HarmonyDB.Analyses.Api.Services;
using HarmonyDB.Common.Representations.OneShelf;
using HarmonyDB.Index.Api;
using HarmonyDB.Source.Api.Client.V2;
using HarmonyDB.Source.Api.Model.V2;
using HarmonyDB.Source.Api.Model.V2.Api;
using HarmonyDB.Source.Api.Model.V2.Contents;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Hosting;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.Logging;
using Microsoft.Extensions.Logging.Abstractions;
using Npgsql;
using OneShelf.Common.Api.Hosting;

namespace HarmonyDB.Analyses.Tests;

/// <summary>
/// The analyses module as the common application hosts it, beside the index that relays to it, on a real port and a
/// real PostgreSQL: a role and a schema of its own are made for the test (as CreateServiceRole.sql makes them) and
/// dropped after it. The server is given in ANALYSES_TEST_DATABASE (a superuser's connection string); without it the
/// tests are reported skipped.
/// </summary>
public sealed class AnalysesTests : IAsyncLifetime
{
    private const string WriteKey = "write-key-0123456789abcdefghijklmnopqrstuvwxyz";
    private const string IndexKey = "index-key-0123456789abcdefghijklmnopqrstuvwxyz";
    private const string ShelfKey = "shelf-key-0123456789abcdefghijklmnopqrstuvwxyz";
    private const string Template = "https://site.example/chords/{id}";

    private static readonly string? Server = Environment.GetEnvironmentVariable("ANALYSES_TEST_DATABASE");

    private static readonly Caller Guest = new() { Subjects = [], Keys = [] };

    private readonly string _role = $"analyses_test_{Guid.NewGuid():N}";
    private readonly string _folder = Path.Combine(Path.GetTempPath(), $"analyses-{Guid.NewGuid():N}");
    private WebApplication? _host;
    private HttpClient _write = null!;
    private SourceV2Client _index = null!;

    public async Task InitializeAsync()
    {
        if (Server == null) return;

        await Execute($"""CREATE ROLE "{_role}" LOGIN PASSWORD 'test'; CREATE SCHEMA "{_role}" AUTHORIZATION "{_role}"; ALTER ROLE "{_role}" SET search_path = "{_role}";""");
        Directory.CreateDirectory(_folder);

        // the relay calls the module over HTTP, as the common application does: on a port taken before
        var listener = new System.Net.Sockets.TcpListener(IPAddress.Loopback, 0);
        listener.Start();
        var port = ((IPEndPoint)listener.LocalEndpoint).Port;
        listener.Stop();

        var server = new NpgsqlConnectionStringBuilder(Server);
        var builder = WebApplication.CreateBuilder();
        builder.WebHost.UseUrls($"http://127.0.0.1:{port}");
        builder.Logging.ClearProviders();
        builder.Configuration.AddInMemoryCollection(new Dictionary<string, string?>
        {
            ["ConnectionStrings:AnalysesDatabase"] = new NpgsqlConnectionStringBuilder { Host = server.Host, Port = server.Port, Database = server.Database, Username = _role, Password = "test" }.ConnectionString,
            ["Analyses:AnalysesOptions:SourceKey"] = "analyses",
            ["Analyses:AnalysesOptions:SourceTitle"] = "Analyses",
            ["Analyses:AnalysesOptions:PublicUriTemplate"] = Template,
            ["Analyses:AnalysesOptions:FilesFolder"] = _folder,
            ["Analyses:AnalysesOptions:MaxFileBytes"] = "100000",
            ["Analyses:InternalClients:0:Name"] = "index",
            ["Analyses:InternalClients:0:Key"] = IndexKey,
            ["Analyses:InternalClients:0:Scopes:0"] = AnalysesOptions.SourceScope,
            ["Analyses:InternalClients:1:Name"] = "analyses",
            ["Analyses:InternalClients:1:Key"] = WriteKey,
            ["Analyses:InternalClients:1:Scopes:0"] = AnalysesOptions.WriteScope,
            ["Index:InternalClients:0:Name"] = "shelf",
            ["Index:InternalClients:0:Key"] = ShelfKey,
            ["Index:InternalClients:0:Scopes:0"] = "index",
            ["Index:RelayV2:Sources:0:Name"] = "analyses",
            ["Index:RelayV2:Sources:0:Endpoint"] = $"http://127.0.0.1:{port}/analyses/api/",
            ["Index:RelayV2:Sources:0:Key"] = IndexKey,
            ["Index:RelayV2:Sources:0:IdPrefixes:0"] = AnalysisStore.IdPrefix,
        });
        builder.AddApiModules(new IndexModule(), new AnalysesModule());

        _host = builder.Build();
        _host.MapApiModules();
        await _host.StartAsync();

        _write = new() { BaseAddress = new($"http://127.0.0.1:{port}/analyses/api/") };
        _write.DefaultRequestHeaders.Add("X-Internal-Key", WriteKey);
        _index = new(new HttpClient(), new()
        {
            Name = "index",
            Endpoint = new($"http://127.0.0.1:{port}/index/api/"),
            Key = ShelfKey,
            Timeout = TimeSpan.FromSeconds(30),
        }, NullLogger<SourceV2Client>.Instance);
    }

    public async Task DisposeAsync()
    {
        if (_host == null) return;

        await _host.DisposeAsync();
        NpgsqlConnection.ClearAllPools();
        await Execute($"""DROP SCHEMA "{_role}" CASCADE; DROP ROLE "{_role}";""");
        Directory.Delete(_folder, recursive: true);
    }

    [DatabaseFact]
    public async Task AnAnalysisIsPutWithItsFilesAndReadThroughTheIndex()
    {
        var recording = Bytes(5000, 1);
        var bass = Bytes(3000, 2);
        var put = await PutAsync("song-1", WithFiles(stems: true), new() { Service = "youtube", Id = "track-1" }, "maker-1", "pt-BR");
        Assert.Equal(AnalysisStore.IdOf("analyses", "song-1"), put.Id);
        Assert.Equal(["bass.flac", "recording.mp3"], put.Files);

        // until every file is kept, the recording is not had, and neither are its files
        await PutFileAsync(put.Id, "recording.mp3", "audio/mpeg", recording);
        Assert.DoesNotContain(ContentKind.Recording, (await HeaderAsync(put.Id)).Kinds);
        Assert.Null(await _index.GetFile(Guest, put.Id, "recording.mp3", null, false, null, null));

        await PutFileAsync(put.Id, "bass.flac", "audio/flac", bass);
        var header = await HeaderAsync(put.Id);
        Assert.Equal([ContentKind.Sheet, ContentKind.Recording, ContentKind.Arrangement], header.Kinds);
        Assert.Equal(("Am", "2/4", 60d), (header.Attributes.Key, header.Attributes.TimeSignature, header.Attributes.Bpm));
        Assert.Equal(new Uri($"https://site.example/chords/{put.Id}"), header.Address);
        Assert.True(header.IsPublic);
        Assert.Equal(("youtube", "track-1"), (header.MadeFrom!.Service, header.MadeFrom.Id));
        Assert.Equal(("maker-1", "pt-BR"), (header.MadeBy, header.Attributes.Language));

        var content = await _index.GetContent(Guest, put.Id, [ContentKind.Recording], null);
        // each file with the version of its bytes, which its ETag tells too
        Assert.Equal(("recording.mp3", Sha256(recording)), (content.Content!.Recording!.Audio.File!.Name, content.Content.Recording.Audio.File.Version));
        Assert.Equal(Sha256(bass), content.Content.Recording.Stems.Single().Audio.File!.Version);

        // the whole file, a part, the headers alone, a range of another version
        using (var whole = (await _index.GetFile(Guest, put.Id, "recording.mp3", null, false, null, null))!)
        {
            Assert.Equal(200, whole.StatusCode);
            Assert.Equal(recording, await ReadAsync(whole));
            Assert.Equal("audio/mpeg", whole.Headers["Content-Type"].Single());
            Assert.Equal($"\"{Sha256(recording)}\"", whole.Headers["ETag"].Single());
        }

        using (var part = (await _index.GetFile(Guest, put.Id, "bass.flac", null, false, "bytes=100-199", null))!)
        {
            Assert.Equal(206, part.StatusCode);
            Assert.Equal(bass[100..200], await ReadAsync(part));
        }

        using (var head = (await _index.GetFile(Guest, put.Id, "bass.flac", null, true, null, null))!)
            Assert.Equal((200, "3000"), (head.StatusCode, head.Headers["Content-Length"].Single()));

        using (var stale = (await _index.GetFile(Guest, put.Id, "bass.flac", null, false, "bytes=0-9", "\"other\""))!)
            Assert.Equal(200, stale.StatusCode);

        // a name the content does not give, an id that is not there
        Assert.Null(await _index.GetFile(Guest, put.Id, "drums.flac", null, false, null, null));
        Assert.Null(await _index.GetFile(Guest, AnalysisStore.IdPrefix + "0", "recording.mp3", null, false, null, null));

        // the public page's address resolves to the item
        var resolved = (await _index.Resolve(Guest, [new($"https://site.example/chords/{put.Id}"), new("https://site.example/chords/ha-0")])).Items;
        Assert.Equal([(ResolveState.Resolved, put.Id), (ResolveState.NotResolved, null)], resolved.Select(x => (x.State, x.Id)));

        Assert.Equal([put.Id], (await _index.Search(Guest, "Title song-1")).Headers.Select(x => x.Id));
        Assert.Equal(["analyses"], (await _index.GetSources(Guest)).Sources.Select(x => x.Key));
    }

    [DatabaseFact]
    public async Task PutAgainItKeepsItsIdAndLetsGoOfTheFilesItNoLongerNames()
    {
        var put = await PutAsync("song-2", WithFiles(stems: true), madeBy: "maker-1", language: "en");
        await PutFileAsync(put.Id, "recording.mp3", "audio/mpeg", Bytes(100, 3));
        await PutFileAsync(put.Id, "bass.flac", "audio/flac", Bytes(100, 4));
        var kept = Directory.GetFiles(_folder, "bass.flac.*", SearchOption.AllDirectories);
        Assert.Single(kept);

        var again = await PutAsync("song-2", WithFiles(stems: false));
        Assert.Equal(put.Id, again.Id);
        Assert.Equal(["recording.mp3"], again.Files);
        Assert.False(File.Exists(kept.Single()));
        var header = await HeaderAsync(put.Id);
        Assert.Contains(ContentKind.Recording, header.Kinds);
        // what is not told again is no longer stated
        Assert.Equal((null, null), (header.MadeBy, header.Attributes.Language));
        Assert.Null(await _index.GetFile(Guest, put.Id, "bass.flac", null, false, null, null));

        // a file sent again replaces the kept one
        await PutFileAsync(put.Id, "recording.mp3", "audio/mpeg", Bytes(200, 5));
        Assert.Equal(Sha256(Bytes(200, 5)), (await _index.GetContent(Guest, put.Id, [ContentKind.Recording], null)).Content!.Recording!.Audio.File!.Version);
        Assert.Single(Directory.GetFiles(_folder, "recording.mp3.*", SearchOption.AllDirectories));
        var files = await _write.GetFromJsonAsync<List<AnalysisFileInfo>>($"analyses/{put.Id}/files", SourceV2Json.Options);
        Assert.Equal(200, files!.Single().Bytes);
    }

    [DatabaseFact]
    public async Task WhatIsNotNamedOrTooLargeOrOfAnotherClientIsRefused()
    {
        var put = await PutAsync("song-3", WithFiles(stems: false));

        await AssertError(await _write.PutAsync($"analyses/{put.Id}/files/recording.mp3", Body(Bytes(10, 1), "audio/flac")), HttpStatusCode.BadRequest, AnalysesErrorCodes.FileNotNamed);
        await AssertError(await _write.PutAsync($"analyses/{put.Id}/files/other.mp3", Body(Bytes(10, 1), "audio/mpeg")), HttpStatusCode.BadRequest, AnalysesErrorCodes.FileNotNamed);
        await AssertError(await _write.PutAsync($"analyses/{put.Id}/files/recording.mp3", Body(Bytes(100_001, 1), "audio/mpeg")), HttpStatusCode.RequestEntityTooLarge, AnalysesErrorCodes.FileTooLarge);
        Assert.Empty(Directory.GetFiles(_folder, "*", SearchOption.AllDirectories));

        await AssertError(await _write.PutAsync("analyses", Json(new { key = "song-4", title = "x", artists = Array.Empty<string>(), content = new { } })), HttpStatusCode.BadRequest, AnalysesErrorCodes.ArrangementMissing);

        // a language that is not a language tag with its language in lower case, an empty maker
        foreach (var (madeBy, language) in new[] { ((string?)null, (string?)"EN"), (null, "english language"), (null, "e"), (null, ""), ("", "en") })
            await AssertError(await _write.PutAsync("analyses", Json(new PutAnalysisRequest { Key = "song-5", Title = "x", Content = WithFiles(stems: false), MadeBy = madeBy, Language = language })), HttpStatusCode.BadRequest, AnalysesErrorCodes.BadRequest);

        // the source's own key does not write
        using var index = new HttpClient { BaseAddress = _write.BaseAddress };
        index.DefaultRequestHeaders.Add("X-Internal-Key", IndexKey);
        Assert.Equal(HttpStatusCode.Forbidden, (await index.PutAsync("analyses", Json(new { }))).StatusCode);

        Assert.Equal(HttpStatusCode.NoContent, (await _write.DeleteAsync($"analyses/{put.Id}")).StatusCode);
        Assert.Equal(ItemState.NotOpen, (await _index.GetHeaders(Guest, [put.Id])).Headers.Single().State);
    }

    [DatabaseFact]
    public async Task TheSheetIsMadeOfTheArrangement()
    {
        var put = await PutAsync("song-6", WithFiles(stems: false));

        var content = (await _index.GetContent(Guest, put.Id, [ContentKind.Sheet], null)).Content!;
        Assert.Null(content.Arrangement);
        var sheet = content.Sheet!.Root;
        Assert.Equal(["Am"], sheet.Keys!.Select(x => x.Name));
        Assert.Equal("""
            Verse 1
            >Am    N.C.
            Super man flies
            """.ReplaceLineEndings("\n") + "\n", sheet.AsOneShelf(new()).ReplaceLineEndings("\n"));

        // the words keep until when they are sung
        Assert.Contains("""{"nodeText":{"text":"Su","time":0,"end":0.5}}""", JsonSerializer.Serialize(sheet.Children, SourceV2Json.Options));

        // a sheet is not put, nor an arrangement none can be made of
        var made = WithFiles(stems: false);
        foreach (var (refused, code) in new[]
                 {
                     (made with { Sheet = content.Sheet }, AnalysesErrorCodes.SheetNotAccepted),
                     (made with { Arrangement = made.Arrangement! with { Variants = [] } }, AnalysesErrorCodes.BadArrangement),
                     (made with { Arrangement = made.Arrangement! with { Bars = made.Arrangement!.Bars.Select(x => x with { Beats = [] }).ToList() } }, AnalysesErrorCodes.BadArrangement),
                     (made with { Arrangement = made.Arrangement! with { Silences = [new() { Kind = ChordSymbolKind.Stop, From = new() { Bar = 99, Beat = 1 }, To = new() { Bar = 99, Beat = 2 } }] } }, AnalysesErrorCodes.BadArrangement),
                 })
            await AssertError(await _write.PutAsync("analyses", Json(new PutAnalysisRequest { Key = "song-7", Title = "x", Artists = ["Artist"], Content = refused })), HttpStatusCode.BadRequest, code);
    }

    [DatabaseFact]
    public async Task WhatIsToldAboutTheSongIsHadInEachLanguageOnce()
    {
        static Content Told(params (string Language, string Markdown)[] texts)
            => WithFiles(stems: false) with { Commentary = new() { Texts = texts.Select(x => new CommentaryText { Language = x.Language, Markdown = x.Markdown }).ToList() } };

        var put = await PutAsync("song-8", Told(("en", "# Notes"), ("ru", "# Заметки")));
        Assert.Contains(ContentKind.Commentary, (await HeaderAsync(put.Id)).Kinds);
        var told = (await _index.GetContent(Guest, put.Id, [ContentKind.Commentary], null)).Content!.Commentary!;
        Assert.Equal([("en", "# Notes"), ("ru", "# Заметки")], told.Texts.Select(x => (x.Language, x.Markdown)));

        foreach (var refused in new[] { Told(), Told(("en", " ")), Told(("English", "x")), Told(("en", "x"), ("en", "y")) })
            await AssertError(await _write.PutAsync("analyses", Json(new PutAnalysisRequest { Key = "song-9", Title = "x", Content = refused })), HttpStatusCode.BadRequest, AnalysesErrorCodes.BadCommentary);

        await PutAsync("song-8", WithFiles(stems: false));
        Assert.DoesNotContain(ContentKind.Commentary, (await HeaderAsync(put.Id)).Kinds);
    }

    private static Arrangement Arrangement()
    {
        ChordPlace first = new() { Bar = 0, Beat = 1 }, second = new() { Bar = 0, Beat = 2 }, end = new() { Bar = 1, Beat = 1 };
        SungSyllable Sung(string text, double start, double until, params SyllablePlace[] places) => new() { Text = text, Start = start, End = until, Center = start, Places = places };
        return new()
        {
            End = 2,
            Bars = [new() { Beats = [0, 1], TimeSignature = "2/4", Keys = [new() { Beat = 1, Key = "Am" }], Tempos = [new() { Beat = 1, Bpm = 60 }] }],
            Silences = [new() { From = second, To = end, Kind = ChordSymbolKind.NoChord }],
            Sections = [new() { Place = first, Name = "Verse 1" }],
            Variants = [new() { Id = "full", Name = "Full", Chords = [new() { Place = first, Name = "Am", Degree = "I", Notes = ["A2", "C3"] }] }],
            Page =
            [
                new() { Content = [new() { Section = 0 }] },
                new()
                {
                    Chords = new() { From = first, To = end },
                    Content =
                    [
                        new() { Syllables = [Sung("Su", 0, 0.5, new SyllablePlace { Place = first, Relation = SyllableRelation.Together }), Sung("per ", 0.5, 0.8)] },
                        new() { Syllables = [Sung("man ", 1, 1.4, new SyllablePlace { Place = second, Relation = SyllableRelation.Together })] },
                        new() { Syllables = [Sung("flies", 1.5, 2)] },
                    ],
                },
            ],
        };
    }

    private static string Sha256(byte[] bytes) => Convert.ToHexString(SHA256.HashData(bytes)).ToLowerInvariant();

    private static Content WithFiles(bool stems) => new()
    {
        Arrangement = Arrangement(),
        Recording = new()
        {
            Audio = new() { File = new() { Name = "recording.mp3", ContentType = "audio/mpeg" } },
            Duration = 10,
            Stems = stems ? [new() { Stem = Stem.Bass, Audio = new() { File = new() { Name = "bass.flac", ContentType = "audio/flac" } } }] : [],
        },
    };

    private async Task<PutAnalysisResponse> PutAsync(string key, Content content, MusicServiceTrack? madeFrom = null, string? madeBy = null, string? language = null)
    {
        var response = await _write.PutAsync("analyses", Json(new PutAnalysisRequest { Key = key, Title = $"Title {key}", Artists = ["Artist"], Content = content, MadeFrom = madeFrom, MadeBy = madeBy, Language = language }));
        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        return (await response.Content.ReadFromJsonAsync<PutAnalysisResponse>(SourceV2Json.Options))!;
    }

    private async Task PutFileAsync(string id, string name, string contentType, byte[] bytes)
        => Assert.Equal(HttpStatusCode.OK, (await _write.PutAsync($"analyses/{id}/files/{name}", Body(bytes, contentType))).StatusCode);

    private async Task<Header> HeaderAsync(string id) => (await _index.GetHeaders(Guest, [id])).Headers.Single().Header!;

    private static async Task<byte[]> ReadAsync(SourceFile file)
    {
        await using var body = await file.ReadBodyAsync(CancellationToken.None);
        using var copy = new MemoryStream();
        await body.CopyToAsync(copy);
        return copy.ToArray();
    }

    private static async Task AssertError(HttpResponseMessage response, HttpStatusCode status, string code)
    {
        Assert.Equal(status, response.StatusCode);
        Assert.Equal(code, (await response.Content.ReadFromJsonAsync<AnalysesError>(SourceV2Json.Options))!.Code);
    }

    private static byte[] Bytes(int length, int seed) => Enumerable.Range(0, length).Select(x => (byte)(x * seed)).ToArray();

    private static ByteArrayContent Body(byte[] bytes, string contentType)
    {
        var body = new ByteArrayContent(bytes);
        body.Headers.ContentType = new(contentType);
        return body;
    }

    private static StringContent Json(object value) => new(JsonSerializer.Serialize(value, SourceV2Json.Options), Encoding.UTF8, "application/json");

    private static async Task Execute(string sql)
    {
        await using var connection = new NpgsqlConnection(Server);
        await connection.OpenAsync();
        await using var command = new NpgsqlCommand(sql, connection);
        await command.ExecuteNonQueryAsync();
    }
}

/// <summary>
/// A test that needs the PostgreSQL of ANALYSES_TEST_DATABASE; skipped without it.
/// </summary>
public sealed class DatabaseFactAttribute : FactAttribute
{
    public DatabaseFactAttribute()
    {
        if (Environment.GetEnvironmentVariable("ANALYSES_TEST_DATABASE") == null)
            Skip = "ANALYSES_TEST_DATABASE is not set.";
    }
}
