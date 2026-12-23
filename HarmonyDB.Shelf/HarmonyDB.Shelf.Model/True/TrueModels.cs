namespace HarmonyDB.Shelf.Model.True;

/// <summary>
/// A song of the showcase as the site True lists it.
/// </summary>
public record TrueSongRow
{
    public required Guid Id { get; init; }

    public required string Title { get; init; }

    public required IReadOnlyList<string> Artists { get; init; }

    /// <summary>
    /// The language the song is sung in, a BCP 47 language tag; null when it is not stated.
    /// </summary>
    public string? Language { get; init; }

    public required DateTimeOffset AddedAt { get; init; }

    /// <summary>
    /// The chords the site shows for it, those of its first variant; null when it has none.
    /// </summary>
    public string? ChordsId { get; init; }

    /// <summary>
    /// Whether it is chosen for the home page.
    /// </summary>
    public required bool OnHome { get; init; }
}

public enum TrueRequestStatus
{
    Queued,
    Working,
}

/// <summary>
/// A request for a song as the site shows it.
/// </summary>
public record TrueRequestRow
{
    public required Guid Id { get; init; }

    public required string Song { get; init; }

    /// <summary>
    /// What whoever asked is called; null when they did not say.
    /// </summary>
    public string? Name { get; init; }

    public required TrueRequestStatus Status { get; init; }

    public required DateTimeOffset CreatedAt { get; init; }

    /// <summary>
    /// Whether it is chosen for the home page.
    /// </summary>
    public required bool OnHome { get; init; }
}

/// <summary>
/// Asking for a song. Each text is at most 1000 characters long.
/// </summary>
public record SendTrueRequest
{
    public required string Song { get; init; }

    /// <summary>
    /// A recording: any text.
    /// </summary>
    public string? Link { get; init; }

    public string? Name { get; init; }
}

public record SentTrueRequest
{
    public required Guid Id { get; init; }

    /// <summary>
    /// Lets whoever sent the request say how to be told; given once.
    /// </summary>
    public required string Key { get; init; }

    /// <summary>
    /// The providers the person may sign in with to be told: "telegram", "google".
    /// </summary>
    public required IReadOnlyList<string> SignInProviders { get; init; }
}

/// <summary>
/// An e-mail address to tell when the song is made.
/// </summary>
public record TrueNoticeByEmail
{
    public required string Key { get; init; }

    public required string Email { get; init; }
}

public record StartTrueSignIn
{
    public required string Key { get; init; }

    public required string Provider { get; init; }

    /// <summary>
    /// The path on the site to return to; the outcome is added to its query as <c>notice</c>: "ok", or an error's code.
    /// </summary>
    public required string ReturnPath { get; init; }
}

public record TrueSignInStart
{
    /// <summary>
    /// Where to send the browser.
    /// </summary>
    public required string RedirectUrl { get; init; }
}
