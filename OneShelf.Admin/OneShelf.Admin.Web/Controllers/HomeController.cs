using System.Diagnostics;
using HarmonyDB.Source.Api.Client.V2;
using HarmonyDB.Source.Api.Model.V2;
using Microsoft.AspNetCore.Mvc;
using OneShelf.Admin.Web.Models;
using OneShelf.Billing.Api.Client;
using OneShelf.Common;
using OneShelf.Illustrations.Api.Client;
using SixLabors.ImageSharp;
using SixLabors.ImageSharp.Formats.Png;
using SixLabors.ImageSharp.Processing;

namespace OneShelf.Admin.Web.Controllers
{
    public class HomeController : Controller
    {
        private readonly ILogger<HomeController> _logger;
        private readonly IllustrationsApiClient _illustrationsApiClient;
        private readonly BillingApiClient _billingApiClient;
        private readonly SourceV2Client _index;

        public HomeController(ILogger<HomeController> logger, IllustrationsApiClient illustrationsApiClient, BillingApiClient billingApiClient, SourceV2Client index)
        {
            _logger = logger;
            _illustrationsApiClient = illustrationsApiClient;
            _billingApiClient = billingApiClient;
            _index = index;
        }

        public IActionResult Index()
        {
            return View();
        }

        public IActionResult Privacy()
        {
            return View();
        }

        [ResponseCache(Duration = 0, Location = ResponseCacheLocation.None, NoStore = true)]
        public IActionResult Error()
        {
            return View(new ErrorViewModel { RequestId = Activity.Current?.Id ?? HttpContext.TraceIdentifier });
        }

        public async Task<IActionResult> Admin()
        {
            return View();
        }

        public async Task<IActionResult> ChordsTest()
        {
            return View();
        }
        
        [HttpGet]
        public async Task<IActionResult> Illustrations(int h = 96, IllustrationsModel.Mode mode = IllustrationsModel.Mode.None, int? justVersion = null, CancellationToken cancellationToken = default)
        {
            var all = await _illustrationsApiClient.All();

            var hidden = all.Responses.Count;
            all.Responses = all.Responses.Where(x => x.Value.LatestCreatedOn < DateTime.Now.AddHours(-h))
                .ToDictionary(x => x.Key, x => x.Value);
            hidden -= all.Responses.Count;
            
            // the illustrations are kept by the chords' ids: their titles are the headers the index gives anyone for them
            var headers = await _index.GetHeaders(new() { Subjects = [], Keys = [] }, all.Responses.Keys.ToList(), cancellationToken);
            var urlsToTitles = headers.Headers
                .Where(x => x.Header?.Title != null)
                .ToDictionary(x => x.Id, x => $"{string.Join(", ", x.Header!.Artists)} - {x.Header.Title}");

            return View(new IllustrationsModel(all, urlsToTitles, hidden, mode, all.Responses.Sum(x => x.Value.ImageIds.Sum(x => x.Value.Sum(x => x.Sum(x => x.Count)))), justVersion));
        }

        public async Task<IActionResult> Illustration(Guid id)
        {
            return File(await _illustrationsApiClient.GetImage(id), "image/jpeg");
        }

        public async Task<IActionResult> Billing(int? domainId)
        {
            var all = await _billingApiClient.All(domainId);

            for (var i = 0; i < all.Usages.Count; i++)
            {
                all.Usages[i] = all.Usages[i] with
                {
                    CreatedOn = all.Usages[i].CreatedOn!.Value.AddHours(3)
                };
            }

            return View(new BillingModel
            {
                All = all,
            });
        }

        public async Task<IActionResult> Png(PngModel pngModel)
        {
            using var image = Image.Load(await _illustrationsApiClient.GetImageCopy(pngModel.Id, 1024));

            foreach (var (compressionLevel, isLast) in new List<PngCompressionLevel> {
                         PngCompressionLevel.Level6,
                         PngCompressionLevel.Level7,
                         PngCompressionLevel.Level8,
                         PngCompressionLevel.Level9 }.WithIsLast())
            {
                image.Mutate(x => x.Resize(new Size(512)));
                await using var pngStream = new MemoryStream();
                await image.SaveAsync(pngStream, new PngEncoder
                {
                    CompressionLevel = compressionLevel
                });

                if (pngStream.Length < 510 * 1024 || isLast)
                {
                    return File(pngStream.ToArray(), "image/png", $"{Path.GetInvalidFileNameChars().Aggregate(pngModel.Title, (x, c) => x.Replace(c, '_'))}.png");
                }
            }

            throw new("Could not have happened.");
        }
    }
}