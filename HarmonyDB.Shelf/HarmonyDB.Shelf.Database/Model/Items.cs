using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace HarmonyDB.Shelf.Database.Model;

/// <summary>
/// One item of chords from a source, ever referenced here: what marks, keys, notes and playlists attach to. It keeps
/// the item's header as the source last gave it on a reading by its id — the same for everyone — without the source's
/// label, which is each person's own (the device asks it of the source and keeps it).
/// </summary>
public class ChordsItem
{
    public Guid Id { get; set; }

    /// <summary>
    /// The source's opaque id of the item (source contract, version 2).
    /// </summary>
    public required string SourceId { get; set; }

    public string? Title { get; set; }

    public List<string> Artists { get; set; } = [];

    /// <summary>
    /// The old shelf's address of the item, as the import resolved it; never of own chords (their address may open them
    /// to whoever holds it). The only page shown to a person the item is not open to, as where it may be looked at: a
    /// page kept from a header is not, as it may open the item.
    /// </summary>
    public string? OldAddress { get; set; }

    /// <summary>
    /// The content kinds the item has, as the source contract's wire format writes them ("sheet", "arrangement" …).
    /// </summary>
    public List<string> Kinds { get; set; } = [];

    /// <summary>
    /// The language the song is sung in, a BCP 47 language tag ("en", "ru"), as the header states it.
    /// </summary>
    public string? Language { get; set; }

    /// <summary>
    /// Who made the item, as an opaque string, as the header names it.
    /// </summary>
    public string? MadeBy { get; set; }

    /// <summary>
    /// The music service's track the item was made from, as its header states it (kept with the header); null when it
    /// was not made from one the shelf plays.
    /// </summary>
    public Guid? MadeFromRecordingId { get; set; }

    public Recording? MadeFromRecording { get; set; }

    /// <summary>
    /// When recordings of the music services were last looked for for these chords (see <see cref="ChordsRecording"/>).
    /// </summary>
    public DateTimeOffset? RecordingsSearchedAt { get; set; }

    public DateTimeOffset CreatedAt { get; set; }
}

/// <summary>
/// A recording of a music service, ever referenced here, with its cached description.
/// </summary>
public class Recording
{
    public Guid Id { get; set; }

    public MusicService Service { get; set; }

    /// <summary>
    /// The track's id on the service.
    /// </summary>
    public required string ServiceId { get; set; }

    public string? Title { get; set; }

    public List<string> Artists { get; set; } = [];

    public double? DurationSeconds { get; set; }

    public string? CoverUrl { get; set; }

    public DateTimeOffset UpdatedAt { get; set; }
}

/// <summary>
/// The recordings found automatically for chords, on both services, best first: shared by everyone. A playlist keeps
/// its own choice in its songs' items.
/// </summary>
public class ChordsRecording
{
    public Guid ChordsId { get; set; }

    public ChordsItem Chords { get; set; } = null!;

    public Guid RecordingId { get; set; }

    public Recording Recording { get; set; } = null!;

    /// <summary>
    /// The order among the chords' recordings, from 0.
    /// </summary>
    public int Rank { get; set; }

    public DateTimeOffset FoundAt { get; set; }
}

internal sealed class ChordsItemConfiguration : IEntityTypeConfiguration<ChordsItem>
{
    public void Configure(EntityTypeBuilder<ChordsItem> builder)
    {
        builder.ToTable("chords");
        builder.HasIndex(x => x.SourceId).IsUnique();
        builder.HasIndex(x => x.MadeFromRecordingId);
        builder.HasOne(x => x.MadeFromRecording).WithMany().HasForeignKey(x => x.MadeFromRecordingId).OnDelete(DeleteBehavior.SetNull);
    }
}

internal sealed class RecordingConfiguration : IEntityTypeConfiguration<Recording>
{
    public void Configure(EntityTypeBuilder<Recording> builder)
    {
        builder.ToTable("recordings");
        builder.HasIndex(x => new { x.Service, x.ServiceId }).IsUnique();
    }
}

internal sealed class ChordsRecordingConfiguration : IEntityTypeConfiguration<ChordsRecording>
{
    public void Configure(EntityTypeBuilder<ChordsRecording> builder)
    {
        builder.ToTable("chords_recordings");
        builder.HasKey(x => new { x.ChordsId, x.RecordingId });
        builder.HasOne(x => x.Chords).WithMany().HasForeignKey(x => x.ChordsId).OnDelete(DeleteBehavior.Cascade);
        builder.HasOne(x => x.Recording).WithMany().HasForeignKey(x => x.RecordingId).OnDelete(DeleteBehavior.Cascade);
    }
}
