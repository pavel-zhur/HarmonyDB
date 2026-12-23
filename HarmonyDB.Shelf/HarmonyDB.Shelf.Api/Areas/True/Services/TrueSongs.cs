using HarmonyDB.Shelf.Api.Areas.App.Services;
using HarmonyDB.Shelf.Api.Areas.Playlists.Services;
using HarmonyDB.Shelf.Api.Foundation.Errors;
using HarmonyDB.Shelf.Database;
using HarmonyDB.Shelf.Database.Model;
using HarmonyDB.Shelf.Model.Admin;
using HarmonyDB.Shelf.Model.True;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Options;

namespace HarmonyDB.Shelf.Api.Areas.True.Services;

/// <summary>
/// The songs of the showcase playlist, as the site True lists them: with their languages, how often each is opened, and
/// which of them its home page shows.
/// </summary>
public sealed class TrueSongs(ShelfDbContext db, PlaylistGate gate, IOptionsMonitor<AppOptions> app)
{
    /// <summary>
    /// The songs, the most opened first, then the newest. The numbers themselves are not given.
    /// </summary>
    public async Task<IReadOnlyList<TrueSongRow>> ListAsync(CancellationToken cancellationToken)
        => (await ReadAsync(cancellationToken)).Select(x => new TrueSongRow
        {
            Id = x.Id,
            Title = x.Title,
            Artists = x.Artists,
            Language = x.Language,
            ChordsId = x.ChordsId,
            AddedAt = x.AddedAt,
            OnHome = x.OnHome,
        }).ToList();

    /// <summary>
    /// The same songs with everything kept of them; none when there is no showcase.
    /// </summary>
    public async Task<IReadOnlyList<AdminTrueSong>> ReadAsync(CancellationToken cancellationToken)
    {
        if (app.CurrentValue.ShowcasePlaylist is not { } playlistId)
            return [];

        await gate.ReadAsync(null, playlistId, null, cancellationToken);

        var songs = await db.PlaylistSongs.AsNoTracking().Where(x => x.PlaylistId == playlistId).SeenBy(null)
            .Select(x => new { x.Id, x.Title, x.Artists, x.AddedAt })
            .ToListAsync(cancellationToken);
        var chords = (await db.PlaylistSongItems.AsNoTracking().SeenBy(null)
                .Where(x => x.Song.PlaylistId == playlistId && x.Chords != null)
                .OrderBy(x => x.Position).ThenBy(x => x.Id)
                .Select(x => new { x.SongId, x.Chords!.Language, x.Chords.MadeBy, x.Chords.SourceId })
                .ToListAsync(cancellationToken))
            .ToLookup(x => x.SongId);
        var kept = await db.TrueSongs.AsNoTracking().Where(x => x.Song.PlaylistId == playlistId).ToDictionaryAsync(x => x.SongId, cancellationToken);

        return songs.Select(x => new AdminTrueSong
            {
                Id = x.Id,
                Title = x.Title,
                Artists = x.Artists,
                AddedAt = x.AddedAt,
                // the first variant is the one the site shows
                Language = chords[x.Id].FirstOrDefault()?.Language,
                MadeBy = chords[x.Id].FirstOrDefault()?.MadeBy,
                ChordsId = chords[x.Id].FirstOrDefault()?.SourceId,
                Visits = kept.GetValueOrDefault(x.Id)?.Visits ?? 0,
                OnHome = kept.GetValueOrDefault(x.Id)?.OnHome ?? false,
            })
            .OrderByDescending(x => x.Visits).ThenByDescending(x => x.AddedAt).ThenBy(x => x.Id)
            .ToList();
    }

    /// <summary>
    /// Counts one opening of the song's page.
    /// </summary>
    public async Task CountVisitAsync(Guid songId, CancellationToken cancellationToken)
    {
        var playlistId = app.CurrentValue.ShowcasePlaylist;
        if (playlistId == null || !await db.PlaylistSongs.Where(x => x.Id == songId && x.PlaylistId == playlistId).SeenBy(null).AnyAsync(cancellationToken))
            throw ShelfException.NotFound(TrueErrorCodes.NoSuchSong);

        // in one statement: openings come together
        await db.Database.ExecuteSqlAsync(
            $"INSERT INTO true_songs (song_id, visits, on_home) VALUES ({songId}, 1, false) ON CONFLICT (song_id) DO UPDATE SET visits = true_songs.visits + 1",
            cancellationToken);
    }

    /// <summary>
    /// Makes these the songs of the home page, and no others.
    /// </summary>
    public async Task SetHomeAsync(AdminSetTrueHomeSongs home, CancellationToken cancellationToken)
    {
        var chosen = home.SongIds.ToHashSet();
        if (!chosen.IsSubsetOf((await ReadAsync(cancellationToken)).Select(x => x.Id)))
            throw ShelfException.NotFound(TrueErrorCodes.NoSuchSong);

        var ids = chosen.ToArray();
        await using var transaction = await db.Database.BeginTransactionAsync(cancellationToken);
        await db.TrueSongs.Where(x => x.OnHome && !ids.Contains(x.SongId)).ExecuteUpdateAsync(x => x.SetProperty(s => s.OnHome, false), cancellationToken);
        await db.Database.ExecuteSqlAsync(
            $"INSERT INTO true_songs (song_id, visits, on_home) SELECT id, 0, true FROM unnest({ids}) AS id ON CONFLICT (song_id) DO UPDATE SET on_home = true",
            cancellationToken);
        await transaction.CommitAsync(cancellationToken);
    }
}
