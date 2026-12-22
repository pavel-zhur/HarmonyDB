using System.Globalization;
using HarmonyDB.Source.Api.Client.V2;
using OneShelf.Billing.Api.Client;
using OneShelf.Illustrations.Api.Client;
using OneShelf.Admin.Web.ShelfAdmin;

var builder = WebApplication.CreateBuilder(new WebApplicationOptions
{
    Args = args,
});

builder.Configuration.AddJsonFile("appsettings.Secrets.json", true);

// Add services to the container.
builder.Services.AddControllersWithViews().AddRazorRuntimeCompilation();

builder.Services
    .AddIllustrationsApiClient(builder.Configuration)
    .AddBillingApiClient(builder.Configuration)
    .AddShelfAdminClient(builder.Configuration)
    // the index, as an internal client: the headers of the illustrated chords
    .AddSourceV2Client(builder.Configuration.GetSection("Index"))
    .AddHttpClient();

var app = builder.Build();

app.UseRequestLocalization(o =>
{
    var defaultCulture = "en-US";
    o.SupportedCultures = new List<CultureInfo>
    {
        new(defaultCulture),
    };
    o.SetDefaultCulture(defaultCulture);
});

// Configure the HTTP request pipeline.
if (!app.Environment.IsDevelopment())
{
    app.UseExceptionHandler("/Home/Error");
    // The default HSTS value is 30 days. You may want to change this for production scenarios, see https://aka.ms/aspnetcore-hsts.
    app.UseHsts();
    app.UseHttpsRedirection();
}

app.UseStaticFiles();

app.UseRouting();

app.UseAuthorization();

app.MapControllerRoute(
    name: "default",
    pattern: "{controller=Home}/{action=Index}/{id?}");

app.Run();
