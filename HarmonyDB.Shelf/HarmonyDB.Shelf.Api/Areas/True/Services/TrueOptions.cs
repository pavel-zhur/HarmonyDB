using Microsoft.Extensions.Options;

namespace HarmonyDB.Shelf.Api.Areas.True.Services;

/// <summary>
/// The configuration section <c>True</c>: the site True, which reads this API as a guest.
/// </summary>
public sealed class TrueOptions
{
    public const string SectionName = "True";

    /// <summary>
    /// The address the site is opened at, no slash at the end: the providers send a person who signs in from a request
    /// back to it. Not set (or empty): nobody can sign in from a request.
    /// </summary>
    public string? Origin
    {
        get => _origin;
        set => _origin = string.IsNullOrWhiteSpace(value) ? null : value.Trim();
    }

    private string? _origin;

    /// <summary>
    /// How many requests are taken in <see cref="RequestsWindow"/>, from all addresses together.
    /// </summary>
    public int RequestsPermits { get; set; } = 100;

    public TimeSpan RequestsWindow { get; set; } = TimeSpan.FromHours(1);

    /// <summary>
    /// How many openings of songs are counted from one address in <see cref="VisitsWindow"/>.
    /// </summary>
    public int VisitsPermits { get; set; } = 60;

    public TimeSpan VisitsWindow { get; set; } = TimeSpan.FromMinutes(1);

    /// <summary>
    /// How long a sign-in started from a request may take.
    /// </summary>
    public TimeSpan SignInLifetime { get; set; } = TimeSpan.FromMinutes(15);
}

internal sealed class TrueOptionsValidator : IValidateOptions<TrueOptions>
{
    public ValidateOptionsResult Validate(string? name, TrueOptions options)
        => options.Origin != null
           && (!Uri.TryCreate(options.Origin, UriKind.Absolute, out var origin) || origin.GetLeftPart(UriPartial.Authority) != options.Origin)
            ? ValidateOptionsResult.Fail($"{TrueOptions.SectionName}:{nameof(TrueOptions.Origin)} is not an origin (https://host, no slash at the end).")
            : ValidateOptionsResult.Success;
}
