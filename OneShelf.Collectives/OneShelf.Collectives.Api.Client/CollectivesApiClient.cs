using Microsoft.Extensions.Options;
using OneShelf.Collectives.Api.Model;
using OneShelf.Collectives.Api.Model.VInternal;
using OneShelf.Common.Api.Client;

namespace OneShelf.Collectives.Api.Client;

public class CollectivesApiClient : ApiClientBase<CollectivesApiClient>
{
    public CollectivesApiClient(IHttpClientFactory httpClientFactory, IOptions<ApiClientOptions<CollectivesApiClient>> options)
        : base(options, httpClientFactory)
    {
    }

    /// <param name="collectiveIds">The ids to read; null for all.</param>
    /// <returns>The own chords of these ids (of all, when none are given) that exist and are not deleted, whoever wrote
    /// them: a Telegram user in the old shelf or an account of the new one.</returns>
    public async Task<ItemsResponse> Items(IReadOnlyCollection<Guid>? collectiveIds)
        => await PostWithCode<ItemsRequest, ItemsResponse>(CollectivesApiUrls.Items, new()
        {
            CollectiveIds = collectiveIds?.ToList(),
        });
}