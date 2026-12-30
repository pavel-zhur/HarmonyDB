using HarmonyDB.Index.Api.Model;
using HarmonyDB.Index.Api.Model.VExternal1.Main;
using HarmonyDB.Index.Api.Model.VExternal1.Tonalities;
using HarmonyDB.Source.Api.Model;
using Microsoft.Extensions.Options;
using OneShelf.Common.Api.Client;

namespace HarmonyDB.Index.Api.Client;

public class IndexApiClient : ApiClientBase<IndexApiClient>
{
    public IndexApiClient(IHttpClientFactory httpClientFactory, IOptions<ApiClientOptions<IndexApiClient>> options)
        : base(options, httpClientFactory)
    {
    }

    public async Task PingAll()
    {
        if (Options.ConditionalStreams?.Any() != true
            && Options.Endpoint == null)
        {
            return;
        }

        await Task.WhenAll((Options.ConditionalStreams?.Keys ?? Enumerable.Empty<string>())
            .Select(id => Ping(SourceApiUrls.V1Ping, id)));
    }

    public async Task<SongsByChordsResponse> SongsByChords(SongsByChordsRequest request, ApiTraceBag? apiTraceBag = null, CancellationToken cancellationToken = default)
        => await PostWithCode<SongsByChordsRequest, SongsByChordsResponse>(IndexApiUrls.VExternal1SongsByChords, request, cancellationToken, apiTraceBag: apiTraceBag, conditionalStreamId: "B");

    public async Task<SongsByHeaderResponse> SongsByHeader(SongsByHeaderRequest request, ApiTraceBag? apiTraceBag = null, CancellationToken cancellationToken = default)
        => await PostWithCode<SongsByHeaderRequest, SongsByHeaderResponse>(IndexApiUrls.VExternal1SongsByHeader, request, cancellationToken, apiTraceBag: apiTraceBag, conditionalStreamId: "B");

    public async Task<LoopsResponse> TonalitiesLoops(LoopsRequest request, ApiTraceBag? apiTraceBag = null, CancellationToken cancellationToken = default)
        => await PostWithCode<LoopsRequest, LoopsResponse>(IndexApiUrls.VExternal1TonalitiesLoops, request, cancellationToken, apiTraceBag: apiTraceBag, conditionalStreamId: "A");

    public async Task<SongsResponse> TonalitiesSongs(SongsRequest request, ApiTraceBag? apiTraceBag = null, CancellationToken cancellationToken = default)
        => await PostWithCode<SongsRequest, SongsResponse>(IndexApiUrls.VExternal1TonalitiesSongs, request, cancellationToken, apiTraceBag: apiTraceBag, conditionalStreamId: "C");

    public async Task<LoopResponse> TonalitiesLoop(LoopRequest request, ApiTraceBag? apiTraceBag = null, CancellationToken cancellationToken = default)
        => await PostWithCode<LoopRequest, LoopResponse>(IndexApiUrls.VExternal1TonalitiesLoop, request, cancellationToken, apiTraceBag: apiTraceBag, conditionalStreamId: "A");

    public async Task<SongResponse> TonalitiesSong(SongRequest request, ApiTraceBag? apiTraceBag = null, CancellationToken cancellationToken = default)
        => await PostWithCode<SongRequest, SongResponse>(IndexApiUrls.VExternal1TonalitiesSong, request, cancellationToken, apiTraceBag: apiTraceBag, conditionalStreamId: "A");
}