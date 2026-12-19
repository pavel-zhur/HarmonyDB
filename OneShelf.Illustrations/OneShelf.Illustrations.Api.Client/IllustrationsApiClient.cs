using Microsoft.Extensions.Options;
using OneShelf.Common.Api.Client;
using OneShelf.Illustrations.Api.Model;

namespace OneShelf.Illustrations.Api.Client;

public class IllustrationsApiClient : ApiClientBase<IllustrationsApiClient>
{
    public IllustrationsApiClient(IHttpClientFactory httpClientFactory, IOptions<ApiClientOptions<IllustrationsApiClient>> options)
        : base(options, httpClientFactory)
    {
    }

    public async Task<AllResponse> All()
        => await PostWithCode<AllRequest, AllResponse>(IllustrationsApiUrls.All, new());

    public async Task<byte[]> GetImage(Guid id)
        => await PostWithCode<GetImageRequest>(IllustrationsApiUrls.GetImage, new()
        {
            Id = id,
        });

    /// <summary>
    /// A copy of an illustration (see <see cref="IllustrationsApiUrls.Images"/>), as JPEG.
    /// </summary>
    public async Task<byte[]> GetImageCopy(Guid id, int size)
        => await GetBytes($"{IllustrationsApiUrls.Images}/{id}/{size}");
}