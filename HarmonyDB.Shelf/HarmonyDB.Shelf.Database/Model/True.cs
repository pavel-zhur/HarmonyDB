using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace HarmonyDB.Shelf.Database.Model;

public enum TrueRequestState
{
    Queued,
    Working,

    /// <summary>
    /// The song is made: the request is kept for the admin site and is no longer listed.
    /// </summary>
    Done,
}

/// <summary>
/// A person's request for a song on the site True. Whoever asks needs no account; after asking they may say how to be
/// told once the song is made: by a sign-in at a provider, or by an e-mail address (<see cref="NoticeProvider"/> and on).
/// </summary>
public class TrueRequest
{
    /// <summary>
    /// The longest text of a field.
    /// </summary>
    public const int MaxText = 1000;

    public Guid Id { get; set; }

    /// <summary>
    /// The song and who plays it, as the person wrote it.
    /// </summary>
    public required string Song { get; set; }

    /// <summary>
    /// A recording, as the person gave it: any text, nothing is checked in it.
    /// </summary>
    public string? Link { get; set; }

    /// <summary>
    /// What the person asked to be called; shown with the request.
    /// </summary>
    public string? Name { get; set; }

    /// <summary>
    /// The admin's own note: never given out but to the admin site.
    /// </summary>
    public string? Comment { get; set; }

    public TrueRequestState State { get; set; }

    /// <summary>
    /// Whether the site shows it: a request sent by a person is not shown until the admin says so.
    /// </summary>
    public bool Shown { get; set; }

    /// <summary>
    /// Whether the site's home page shows it (while it is shown at all).
    /// </summary>
    public bool OnHome { get; set; }

    public DateTimeOffset CreatedAt { get; set; }

    /// <summary>
    /// The address it was sent from; null for one the admin entered.
    /// </summary>
    public string? IpAddress { get; set; }

    /// <summary>
    /// The hash of the key given to whoever sent it, which lets them say how to be told; null for one the admin entered.
    /// </summary>
    public byte[]? KeyHash { get; set; }

    /// <summary>
    /// How the person is to be told: the sign-in provider that proved who they are ("telegram", "google"), or "email"
    /// for an address they typed, which nothing proves. Null: they did not say.
    /// </summary>
    public string? NoticeProvider { get; set; }

    /// <summary>
    /// The person's stable id at the provider.
    /// </summary>
    public string? NoticeSubject { get; set; }

    public string? NoticeDisplayName { get; set; }

    public string? NoticeUsername { get; set; }

    public string? NoticeEmail { get; set; }

    public DateTimeOffset? NoticeAt { get; set; }
}

/// <summary>
/// A sign-in under way at a provider, started from a request to say who is to be told.
/// </summary>
public class TrueSignIn
{
    /// <summary>
    /// The state sent to the provider and given back by it.
    /// </summary>
    public required string State { get; set; }

    public Guid RequestId { get; set; }

    public TrueRequest Request { get; set; } = null!;

    public required string Provider { get; set; }

    public required string CodeVerifier { get; set; }

    public required string Nonce { get; set; }

    /// <summary>
    /// Where on the site to return to.
    /// </summary>
    public required string ReturnPath { get; set; }

    public DateTimeOffset ExpiresAt { get; set; }
}

/// <summary>
/// What the site True keeps of a song of the showcase playlist. A song without a row was never opened nor chosen.
/// </summary>
public class TrueSong
{
    public Guid SongId { get; set; }

    public PlaylistSong Song { get; set; } = null!;

    /// <summary>
    /// How many times the song's page was opened. For the order by popularity and the admin site: the number is not
    /// given to the site.
    /// </summary>
    public long Visits { get; set; }

    /// <summary>
    /// Whether the admin chose it for the site's home page.
    /// </summary>
    public bool OnHome { get; set; }
}

internal sealed class TrueRequestConfiguration : IEntityTypeConfiguration<TrueRequest>
{
    public void Configure(EntityTypeBuilder<TrueRequest> builder)
    {
        builder.ToTable("true_requests");
        builder.HasIndex(x => x.CreatedAt);
    }
}

internal sealed class TrueSignInConfiguration : IEntityTypeConfiguration<TrueSignIn>
{
    public void Configure(EntityTypeBuilder<TrueSignIn> builder)
    {
        builder.ToTable("true_sign_ins");
        builder.HasKey(x => x.State);
        builder.HasIndex(x => x.ExpiresAt);
        builder.HasOne(x => x.Request).WithMany().HasForeignKey(x => x.RequestId).OnDelete(DeleteBehavior.Cascade);
    }
}

internal sealed class TrueSongConfiguration : IEntityTypeConfiguration<TrueSong>
{
    public void Configure(EntityTypeBuilder<TrueSong> builder)
    {
        builder.ToTable("true_songs");
        builder.HasKey(x => x.SongId);
        // hidden with its song (see ITombstoned)
        builder.HasQueryFilter(x => x.Song.DeletedAt == null);
        builder.HasOne(x => x.Song).WithOne().HasForeignKey<TrueSong>(x => x.SongId).OnDelete(DeleteBehavior.Cascade);
    }
}
