namespace HarmonyDB.Shelf.Model.Admin;

// The internal API of the admin site, for the site True: its requests, and the songs of its home page.

public enum AdminTrueRequestState
{
    Queued,
    Working,
    Done,
}

/// <summary>
/// What the admin sets in a request, all of it at once.
/// </summary>
public record AdminTrueRequestFields
{
    public required string Song { get; init; }

    public string? Link { get; init; }

    /// <summary>
    /// Shown with the request.
    /// </summary>
    public string? Name { get; init; }

    /// <summary>
    /// The admin's own note, never shown on the site.
    /// </summary>
    public string? Comment { get; init; }

    public required AdminTrueRequestState State { get; init; }

    public required bool Shown { get; init; }

    public required bool OnHome { get; init; }
}

public record AdminTrueRequest
{
    public required Guid Id { get; init; }

    public required AdminTrueRequestFields Fields { get; init; }

    public required DateTimeOffset CreatedAt { get; init; }

    /// <summary>
    /// The address it was sent from; null for one entered on the admin site.
    /// </summary>
    public string? IpAddress { get; init; }

    /// <summary>
    /// Whom to tell when the song is made; null when the person did not say.
    /// </summary>
    public AdminTrueNotice? Notice { get; init; }
}

public record AdminTrueNotice
{
    /// <summary>
    /// "telegram", "google": the person signed in there; "email": an address they typed.
    /// </summary>
    public required string Provider { get; init; }

    public string? Subject { get; init; }

    public string? DisplayName { get; init; }

    public string? Username { get; init; }

    public string? Email { get; init; }

    public required DateTimeOffset At { get; init; }
}

/// <summary>
/// A song of the showcase, with what the site keeps of it.
/// </summary>
public record AdminTrueSong
{
    public required Guid Id { get; init; }

    public required string Title { get; init; }

    public required IReadOnlyList<string> Artists { get; init; }

    public string? Language { get; init; }

    public string? MadeBy { get; init; }

    public string? ChordsId { get; init; }

    public required DateTimeOffset AddedAt { get; init; }

    public required long Visits { get; init; }

    public required bool OnHome { get; init; }
}

public record AdminSetTrueHomeSongs
{
    /// <summary>
    /// The songs of the home page, all of them: the others are taken off it.
    /// </summary>
    public required IReadOnlyList<Guid> SongIds { get; init; }
}
